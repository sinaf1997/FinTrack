import asyncio
import shutil
import tempfile
import unittest
from contextlib import contextmanager
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from google.genai import errors

from app import gemini, ingest


DOCUMENTS = Path(__file__).resolve().parents[1] / "documents"


class FakeCursor:
    def __init__(self, connection: "FakeConnection") -> None:
        self.connection = connection
        self.result = None

    def __enter__(self) -> "FakeCursor":
        return self

    def __exit__(self, *_args: object) -> None:
        return None

    def execute(self, query: str, params: tuple[object, ...] = ()) -> "FakeCursor":
        if "SELECT id, status FROM documents WHERE content_hash" in query:
            self.result = next(
                (
                    (document["id"], document["status"])
                    for document in self.connection.documents.values()
                    if document["content_hash"] == params[0]
                ),
                None,
            )
        elif "SELECT id, status FROM documents WHERE filename" in query:
            self.result = next(
                (
                    (document["id"], document["status"])
                    for document in self.connection.documents.values()
                    if document["filename"] == params[0]
                ),
                None,
            )
        elif query.startswith("INSERT INTO documents"):
            document_id = f"doc-{self.connection.next_id}"
            self.connection.next_id += 1
            title, filename, content_hash, size = params
            self.connection.documents[document_id] = {
                "id": document_id,
                "title": title,
                "filename": filename,
                "content_hash": content_hash,
                "status": "processing",
                "size": size,
                "chunk_count": 0,
                "page_count": 0,
            }
            self.result = (document_id,)
        elif query.startswith("UPDATE documents SET title"):
            title, filename, content_hash, size, document_id = params
            self.connection.documents[document_id].update(
                title=title,
                filename=filename,
                content_hash=content_hash,
                status="processing",
                size=size,
                chunk_count=0,
                page_count=0,
            )
            self.result = None
        elif query.startswith("DELETE FROM document_chunks"):
            self.connection.chunks[params[0]] = []
            self.result = None
        elif query.startswith("INSERT INTO document_chunks"):
            if self.connection.fail_chunk_insert:
                raise RuntimeError("simulated database insert failure")
            document_id, chunk_index, page, content, embedding = params
            self.connection.chunks.setdefault(document_id, []).append(
                (chunk_index, page, content, embedding)
            )
            self.result = None
        elif query.startswith("UPDATE documents SET status='ready'"):
            count, page_count, content_hash, size, document_id = params
            self.connection.documents[document_id].update(
                status="ready",
                chunk_count=count,
                page_count=page_count,
                content_hash=content_hash,
                size=size,
            )
            self.result = None
        else:
            raise AssertionError(f"Unexpected SQL: {query}")
        return self

    def fetchone(self):
        return self.result


class FakeConnection:
    def __init__(self) -> None:
        self.documents: dict[str, dict[str, object]] = {}
        self.chunks: dict[str, list[tuple[object, ...]]] = {}
        self.next_id = 1
        self.fail_chunk_insert = False

    def cursor(self) -> FakeCursor:
        return FakeCursor(self)

    @contextmanager
    def transaction(self):
        docs_before = {key: value.copy() for key, value in self.documents.items()}
        chunks_before = {key: value.copy() for key, value in self.chunks.items()}
        try:
            yield
        except Exception:
            self.documents = docs_before
            self.chunks = chunks_before
            raise


class IngestionLifecycleTests(unittest.TestCase):
    def run_ingest(self, connection: FakeConnection, directory: Path) -> None:
        with patch.object(ingest, "close_cached_client", new_callable=AsyncMock) as close_client:
            asyncio.run(ingest._ingest_directory(connection, directory))
            close_client.assert_awaited_once()

    def test_one_large_pdf_uses_one_loop_and_skips_on_rerun(self) -> None:
        source = DOCUMENTS / "financial_education.pdf"
        with tempfile.TemporaryDirectory() as temp_dir:
            target = Path(temp_dir) / source.name
            shutil.copyfile(source, target)
            connection = FakeConnection()
            loop_ids: set[int] = set()
            batch_sizes: list[int] = []

            async def embed(texts: list[str], _task: str):
                loop_ids.add(id(asyncio.get_running_loop()))
                batch_sizes.append(len(texts))
                return gemini.GEMINI_EMBEDDING_MODEL, [[0.1] * 1536 for _ in texts]

            with patch.object(ingest, "generate_embeddings", side_effect=embed):
                self.run_ingest(connection, Path(temp_dir))
                self.assertEqual(len(connection.documents), 1)
                self.assertEqual(len(next(iter(connection.chunks.values()))), 334)
                self.assertEqual(batch_sizes, [100, 100, 100, 34])
                self.assertEqual(len(loop_ids), 1)

                batch_sizes.clear()
                self.run_ingest(connection, Path(temp_dir))
                self.assertEqual(batch_sizes, [])
                self.assertEqual(len(connection.documents), 1)

    def test_multiple_pdfs_are_ingested(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            directory = Path(temp_dir)
            shutil.copyfile(DOCUMENTS / "budgeting.pdf", directory / "budgeting.pdf")
            shutil.copyfile(DOCUMENTS / "saving.pdf", directory / "saving.pdf")
            connection = FakeConnection()

            async def embed(texts: list[str], _task: str):
                return gemini.GEMINI_EMBEDDING_MODEL, [[0.2] * 1536 for _ in texts]

            with patch.object(ingest, "generate_embeddings", side_effect=embed):
                self.run_ingest(connection, directory)

            self.assertEqual(len(connection.documents), 2)
            self.assertEqual(
                {doc["status"] for doc in connection.documents.values()},
                {"ready"},
            )

    def test_temporary_gemini_server_error_retries_with_response_details(self) -> None:
        class FakeModels:
            calls = 0

            async def embed_content(self, **_kwargs):
                self.calls += 1
                if self.calls == 1:
                    raise errors.APIError(503, {"message": "temporary upstream outage"})
                return SimpleNamespace(
                    embeddings=[SimpleNamespace(values=[0.3] * 1536)]
                )

        models = FakeModels()
        client = SimpleNamespace(aio=SimpleNamespace(models=models))
        with (
            patch.object(gemini, "_get_client", return_value=client),
            patch.object(gemini.asyncio, "sleep", new_callable=AsyncMock),
        ):
            model, vectors = asyncio.run(
                gemini.generate_embeddings(["chunk"], "document")
            )

        self.assertEqual(model, gemini.GEMINI_EMBEDDING_MODEL)
        self.assertEqual(len(vectors), 1)
        self.assertEqual(models.calls, 2)

    def test_database_failure_rolls_back_old_document_and_chunks(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            directory = Path(temp_dir)
            target = directory / "budgeting.pdf"
            target.write_bytes(b"changed content")
            connection = FakeConnection()
            connection.documents["existing"] = {
                "id": "existing",
                "title": "Budgeting",
                "filename": "budgeting.pdf",
                "content_hash": "old-hash",
                "status": "ready",
                "size": 20,
                "chunk_count": 1,
                "page_count": 1,
            }
            connection.chunks["existing"] = [(0, 1, "preserved chunk", "[0.1]")]
            connection.fail_chunk_insert = True

            async def extract(_upload, _limit):
                return {"pages": 1, "chunks": [{"index": 0, "page": 1, "content": "new chunk"}]}

            async def embed(texts: list[str], _task: str):
                return gemini.GEMINI_EMBEDDING_MODEL, [[0.4] * 1536 for _ in texts]

            with (
                patch.object(ingest, "extract_document", side_effect=extract),
                patch.object(ingest, "generate_embeddings", side_effect=embed),
                patch.object(ingest, "close_cached_client", new_callable=AsyncMock),
            ):
                with self.assertRaisesRegex(RuntimeError, "simulated database insert failure"):
                    asyncio.run(ingest._ingest_directory(connection, directory))

            self.assertEqual(connection.documents["existing"]["status"], "ready")
            self.assertEqual(
                connection.chunks["existing"],
                [(0, 1, "preserved chunk", "[0.1]")],
            )

    def test_async_client_can_be_closed_in_its_event_loop(self) -> None:
        gemini._get_client.cache_clear()
        with patch.object(gemini, "GEMINI_API_KEY", "unit-test-key"):
            client = gemini._get_client()
            asyncio.run(gemini.close_cached_client())
        self.assertEqual(gemini._get_client.cache_info().currsize, 0)
        self.assertIsNotNone(client)


if __name__ == "__main__":
    unittest.main()

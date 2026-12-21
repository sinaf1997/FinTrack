import asyncio
import hashlib
import io
import os
from pathlib import Path
from typing import Any

import psycopg
from fastapi import UploadFile

from app.config import AI_INTERNAL_KEY, RAG_DOCUMENTS_DIR, RAG_MAX_FILE_MB
from app.gemini import close_cached_client, generate_embeddings
from app.rag import extract_document


SUPPORTED = {".pdf", ".txt", ".md", ".markdown"}
BATCH_SIZE = 100


def vector_text(values: list[float]) -> str:
    return "[" + ",".join(str(value) for value in values) + "]"


async def _embed_chunks(chunks: list[dict[str, Any]]) -> list[list[float]]:
    embeddings: list[list[float]] = []
    for offset in range(0, len(chunks), BATCH_SIZE):
        batch = chunks[offset:offset + BATCH_SIZE]
        _model, batch_embeddings = await generate_embeddings(
            [str(chunk["content"]) for chunk in batch],
            "document",
        )
        embeddings.extend(batch_embeddings)
    if len(embeddings) != len(chunks):
        raise RuntimeError(
            f"Embedding count mismatch: expected {len(chunks)}, received {len(embeddings)}"
        )
    return embeddings


def _find_existing(cursor: Any, filename: str, content_hash: str) -> tuple[Any, str] | None:
    by_hash = cursor.execute(
        "SELECT id, status FROM documents WHERE content_hash = %s LIMIT 1",
        (content_hash,),
    ).fetchone()
    if by_hash and by_hash[1] == "ready":
        return by_hash[0], "ready"
    if by_hash:
        return by_hash[0], str(by_hash[1])

    by_filename = cursor.execute(
        "SELECT id, status FROM documents WHERE filename = %s LIMIT 1",
        (filename,),
    ).fetchone()
    if by_filename:
        return by_filename[0], str(by_filename[1])
    return None


def _store_document(
    connection: psycopg.Connection[Any],
    *,
    existing: tuple[Any, str] | None,
    filename: str,
    title: str,
    content_hash: str,
    data_size: int,
    page_count: int,
    chunks: list[dict[str, Any]],
    embeddings: list[list[float]],
) -> None:
    with connection.transaction():
        with connection.cursor() as cursor:
            if existing:
                document_id = existing[0]
                cursor.execute(
                    "UPDATE documents SET title=%s, filename=%s, content_hash=%s, status='processing', "
                    "error_message=NULL, chunk_count=0, page_count=0, size_bytes=%s WHERE id=%s",
                    (title, filename, content_hash, data_size, document_id),
                )
            else:
                document_id = cursor.execute(
                    "INSERT INTO documents (title, filename, content_hash, status, chunk_count, page_count, size_bytes) "
                    "VALUES (%s, %s, %s, 'processing', 0, 0, %s) RETURNING id",
                    (title, filename, content_hash, data_size),
                ).fetchone()[0]

            cursor.execute("DELETE FROM document_chunks WHERE document_id = %s", (document_id,))
            for chunk, embedding in zip(chunks, embeddings, strict=True):
                cursor.execute(
                    "INSERT INTO document_chunks (document_id, chunk_index, page, content, embedding) "
                    "VALUES (%s, %s, %s, %s, %s::vector)",
                    (
                        document_id,
                        chunk["index"],
                        chunk.get("page"),
                        chunk["content"],
                        vector_text(embedding),
                    ),
                )
            cursor.execute(
                "UPDATE documents SET status='ready', error_message=NULL, chunk_count=%s, "
                "page_count=%s, content_hash=%s, size_bytes=%s WHERE id=%s",
                (len(chunks), page_count, content_hash, data_size, document_id),
            )


async def _ingest_directory(
    connection: psycopg.Connection[Any],
    directory: Path,
) -> None:
    try:
        for path in sorted(directory.iterdir()):
            if not path.is_file() or path.suffix.lower() not in SUPPORTED:
                continue
            data = path.read_bytes()
            if len(data) > RAG_MAX_FILE_MB * 1024 * 1024:
                print(f"REJECT {path.name}: file exceeds {RAG_MAX_FILE_MB} MB")
                continue

            content_hash = hashlib.sha256(data).hexdigest()
            with connection.cursor() as cursor:
                existing = _find_existing(cursor, path.name, content_hash)
            if existing and existing[1] == "ready":
                print(f"SKIP {path.name} (already processed)")
                continue

            upload = UploadFile(file=io.BytesIO(data), filename=path.name)
            extracted = await extract_document(upload, RAG_MAX_FILE_MB)
            chunks = extracted.get("chunks")
            if not isinstance(chunks, list) or not chunks:
                raise RuntimeError(f"No text chunks were extracted from {path.name}")

            embeddings = await _embed_chunks(chunks)
            title = path.stem.replace("-", " ").replace("_", " ")
            _store_document(
                connection,
                existing=existing,
                filename=path.name,
                title=title,
                content_hash=content_hash,
                data_size=len(data),
                page_count=extracted.get("pages") or 0,
                chunks=chunks,
                embeddings=embeddings,
            )
            print(f"READY {path.name} ({len(chunks)} chunks)")
    finally:
        await close_cached_client()


def main() -> None:
    if not AI_INTERNAL_KEY:
        raise RuntimeError("AI_INTERNAL_KEY is not configured")
    database_url = os.getenv("DATABASE_URL", "").strip()
    if not database_url:
        raise RuntimeError("DATABASE_URL is not configured")
    ssl_mode = "disable" if os.getenv("DATABASE_SSL", "require").lower() == "disable" else "require"

    directory = Path(RAG_DOCUMENTS_DIR)
    if not directory.is_dir():
        raise RuntimeError(f"Document directory not found: {directory}")

    with psycopg.connect(database_url, sslmode=ssl_mode) as connection:
        asyncio.run(_ingest_directory(connection, directory))


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(f"Ingestion failed: {error}")
        raise SystemExit(1) from error

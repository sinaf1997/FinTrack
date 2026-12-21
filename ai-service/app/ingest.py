import hashlib
import asyncio
import io
import os
from pathlib import Path

import psycopg
from fastapi import UploadFile

from app.config import AI_INTERNAL_KEY, RAG_DOCUMENTS_DIR, RAG_MAX_FILE_MB
from app.gemini import generate_embeddings
from app.rag import extract_document


SUPPORTED = {".pdf", ".txt", ".md", ".markdown"}


def vector_text(values: list[float]) -> str:
    return "[" + ",".join(str(value) for value in values) + "]"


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
        for path in sorted(directory.iterdir()):
            if not path.is_file() or path.suffix.lower() not in SUPPORTED:
                continue
            data = path.read_bytes()
            if len(data) > RAG_MAX_FILE_MB * 1024 * 1024:
                print(f"REJECT {path.name}: file exceeds {RAG_MAX_FILE_MB} MB")
                continue

            content_hash = hashlib.sha256(data).hexdigest()
            with connection.cursor() as cursor:
                existing = cursor.execute(
                    "SELECT id, status FROM documents WHERE content_hash = %s LIMIT 1",
                    (content_hash,),
                ).fetchone()
                if existing and existing[1] == "ready":
                    print(f"SKIP {path.name} (already processed)")
                    continue

                upload = UploadFile(file=io.BytesIO(data), filename=path.name)
                extracted = asyncio.run(extract_document(upload, RAG_MAX_FILE_MB))
                chunks = extracted.get("chunks")
                if not isinstance(chunks, list) or not chunks:
                    raise RuntimeError(f"No text chunks were extracted from {path.name}")

                embeddings: list[list[float]] = []
                texts = [str(chunk["content"]) for chunk in chunks]
                for offset in range(0, len(texts), 100):
                    batch = texts[offset:offset + 100]
                    _model, batch_embeddings = asyncio.run(
                        generate_embeddings(batch, "document")
                    )
                    embeddings.extend(batch_embeddings)

                title = path.stem.replace("-", " ").replace("_", " ")
                if existing:
                    document_id = existing[0]
                    cursor.execute(
                        "UPDATE documents SET title=%s, filename=%s, content_hash=%s, status='processing', "
                        "error_message=NULL, chunk_count=0, page_count=0, size_bytes=%s WHERE id=%s",
                        (title, path.name, content_hash, len(data), document_id),
                    )
                else:
                    document_id = cursor.execute(
                        "INSERT INTO documents (title, filename, content_hash, status, chunk_count, page_count, size_bytes) "
                        "VALUES (%s, %s, %s, 'processing', 0, 0, %s) RETURNING id",
                        (title, path.name, content_hash, len(data)),
                    ).fetchone()[0]

                cursor.execute("DELETE FROM document_chunks WHERE document_id = %s", (document_id,))
                for index, chunk in enumerate(chunks):
                    embedding = embeddings[index]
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
                    (
                        len(chunks),
                        extracted.get("pages") or 0,
                        content_hash,
                        len(data),
                        document_id,
                    ),
                )
            connection.commit()
            print(f"READY {path.name} ({len(chunks)} chunks)")


if __name__ == "__main__":
    main()

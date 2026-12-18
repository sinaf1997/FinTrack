import asyncio
import io
import re
from typing import Literal

from fastapi import HTTPException, UploadFile
from pypdf import PdfReader

MAX_PDF_PAGES = 300
MIN_CHUNK_LENGTH = 40
MAX_CHUNKS = 500


def _text_bytes(data: bytes) -> str:
    try:
        return data.decode("utf-8")
    except UnicodeDecodeError:
        return data.decode("latin-1")


def _split_units(text: str) -> list[str]:
    normalized = re.sub(r"\n{3,}", "\n\n", text).strip()
    if not normalized:
        return []
    units = re.split(r"(?<=[.!?])(?:\s+|\n+)|(?=^#{1,6}\s)|\n{2,}", normalized, flags=re.MULTILINE)
    return [unit.strip() for unit in units if unit.strip()]


def chunk_text(text: str, page: int | None = None) -> list[dict[str, object]]:
    units = _split_units(text)
    chunks: list[dict[str, object]] = []
    current = ""

    for unit in units:
        candidate = f"{current}\n\n{unit}".strip() if current else unit
        if len(candidate) <= 1000:
            current = candidate
            continue
        if current:
            chunks.append({"index": len(chunks), "page": page, "content": current})
        current = unit
        while len(current) > 1000:
            split_at = current.rfind(" ", 0, 1001)
            if split_at <= 850:
                split_at = 1000
            piece = current[:split_at].strip()
            if piece:
                chunks.append({"index": len(chunks), "page": page, "content": piece})
            current = current[max(0, split_at - 150):].strip()

    if current:
        chunks.append({"index": len(chunks), "page": page, "content": current})

    filtered = [
        {"index": index, "page": chunk["page"], "content": chunk["content"]}
        for index, chunk in enumerate(chunk for chunk in chunks if len(str(chunk["content"])) >= MIN_CHUNK_LENGTH)
    ]
    return filtered[:MAX_CHUNKS]


def _extract_pdf(data: bytes) -> dict[str, object]:
    try:
        reader = PdfReader(io.BytesIO(data), strict=False)
    except Exception as exc:
        raise HTTPException(status_code=400, detail={"code": "RAG_INVALID_FILE", "message": "File could not be parsed as a PDF."}) from exc
    if len(reader.pages) > MAX_PDF_PAGES:
        raise HTTPException(status_code=400, detail={"code": "RAG_PDF_TOO_MANY_PAGES", "message": "PDF exceeds 300 pages."})
    all_chunks: list[dict[str, object]] = []
    readable = False
    for page_number, page in enumerate(reader.pages, start=1):
        text = (page.extract_text() or "").strip()
        if text:
            readable = True
        all_chunks.extend(chunk_text(text, page_number))
        if len(all_chunks) >= MAX_CHUNKS:
            all_chunks = all_chunks[:MAX_CHUNKS]
            break
    if not readable:
        raise HTTPException(status_code=422, detail={"code": "RAG_NO_TEXT", "message": "No extractable text was found in the PDF."})
    all_chunks = [
        {"index": index, "page": chunk["page"], "content": chunk["content"]}
        for index, chunk in enumerate(all_chunks[:MAX_CHUNKS])
    ]
    return {"pages": len(reader.pages), "chunks": all_chunks}


async def extract_document(file: UploadFile, max_file_mb: int) -> dict[str, object]:
    filename = (file.filename or "").lower()
    data = await file.read()
    if len(data) > max_file_mb * 1024 * 1024:
        raise HTTPException(status_code=413, detail={"code": "RAG_FILE_TOO_LARGE", "message": "Document exceeds 10 MB."})

    kind: Literal["pdf", "text", "markdown"]
    if filename.endswith(".pdf"):
        kind = "pdf"
        if not data.startswith(b"%PDF"):
            raise HTTPException(status_code=400, detail={"code": "RAG_INVALID_FILE", "message": "File is not a valid PDF."})
    elif filename.endswith(".txt"):
        kind = "text"
    elif filename.endswith(".md") or filename.endswith(".markdown"):
        kind = "markdown"
    else:
        raise HTTPException(status_code=400, detail={"code": "RAG_UNSUPPORTED_TYPE", "message": "Only PDF, TXT, and Markdown files are supported."})

    if kind == "pdf":
        return await asyncio.to_thread(_extract_pdf, data)

    text = _text_bytes(data)
    if not text.strip():
        raise HTTPException(status_code=422, detail={"code": "RAG_NO_TEXT", "message": "No extractable text was found in the document."})
    return {"pages": None, "chunks": chunk_text(text, None)}

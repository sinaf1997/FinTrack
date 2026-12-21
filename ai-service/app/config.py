import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "").strip() or "gemini-3.5-flash-lite"
AI_INTERNAL_KEY = os.getenv("AI_INTERNAL_KEY", "").strip()
GEMINI_EMBEDDING_MODEL = os.getenv("GEMINI_EMBEDDING_MODEL", "").strip() or "gemini-embedding-001"
RAG_DOCUMENTS_DIR = os.getenv("RAG_DOCUMENTS_DIR", "").strip() or str(
    Path(__file__).resolve().parent.parent / "documents"
)

try:
    EMBEDDING_DIMENSIONS = int(os.getenv("EMBEDDING_DIMENSIONS", "1536"))
    RAG_MAX_FILE_MB = int(os.getenv("RAG_MAX_FILE_MB", "10"))
except ValueError as exc:
    raise RuntimeError("Embedding and RAG configuration values must be integers") from exc

if EMBEDDING_DIMENSIONS != 1536:
    raise RuntimeError("EMBEDDING_DIMENSIONS must be 1536")
if RAG_MAX_FILE_MB < 1 or RAG_MAX_FILE_MB > 100:
    raise RuntimeError("RAG_MAX_FILE_MB must be between 1 and 100")

try:
    AI_TIMEOUT_MS = int(os.getenv("AI_TIMEOUT_MS", "25000"))
except ValueError as exc:
    raise RuntimeError("AI_TIMEOUT_MS must be an integer") from exc

if not 1000 <= AI_TIMEOUT_MS <= 120000:
    raise RuntimeError("AI_TIMEOUT_MS must be between 1000 and 120000")

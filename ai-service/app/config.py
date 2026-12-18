import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "").strip() or "gemini-2.5-flash"
AI_INTERNAL_KEY = os.getenv("AI_INTERNAL_KEY", "").strip()

try:
    AI_TIMEOUT_MS = int(os.getenv("AI_TIMEOUT_MS", "25000"))
except ValueError as exc:
    raise RuntimeError("AI_TIMEOUT_MS must be an integer") from exc

if not 1000 <= AI_TIMEOUT_MS <= 120000:
    raise RuntimeError("AI_TIMEOUT_MS must be between 1000 and 120000")

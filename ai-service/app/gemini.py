from functools import lru_cache

from google import genai
from google.genai import errors, types

from app.config import GEMINI_API_KEY, GEMINI_MODEL

FINTRACK_SYSTEM_INSTRUCTION = (
    "You are FinTrack's personal finance assistant. Help users understand "
    "personal finance, budgeting, spending, and saving with practical, clear "
    "guidance. Do not claim access to a user's financial accounts or invent "
    "personal financial data. Keep advice educational and encourage users to "
    "consider their own circumstances."
)


class GeminiNotConfiguredError(Exception):
    pass


class GeminiRequestError(Exception):
    pass


class GeminiEmptyResponseError(Exception):
    pass


@lru_cache(maxsize=1)
def _get_client() -> genai.Client:
    if not GEMINI_API_KEY:
        raise GeminiNotConfiguredError("Gemini API is not configured.")
    return genai.Client(api_key=GEMINI_API_KEY)


async def generate_answer(question: str) -> str:
    client = _get_client()
    try:
        response = await client.aio.models.generate_content(
            model=GEMINI_MODEL,
            contents=question,
            config=types.GenerateContentConfig(
                system_instruction=FINTRACK_SYSTEM_INSTRUCTION,
            ),
        )
    except errors.APIError as exc:
        raise GeminiRequestError from exc

    answer = response.text
    if not answer or not answer.strip():
        raise GeminiEmptyResponseError("Gemini returned an empty response.")
    return answer.strip()

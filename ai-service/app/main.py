from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field, field_validator

from app.config import GEMINI_API_KEY
from app.gemini import (
    GeminiEmptyResponseError,
    GeminiNotConfiguredError,
    GeminiRequestError,
    generate_answer,
)

app = FastAPI(title="FinTrack AI Service", version="1.0.0")


class HealthResponse(BaseModel):
    status: str
    gemini_configured: bool


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=4000)

    @field_validator("question")
    @classmethod
    def question_must_not_be_blank(cls, value: str) -> str:
        question = value.strip()
        if not question:
            raise ValueError("Question must not be blank.")
        return question


class ChatResponse(BaseModel):
    answer: str


@app.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    return HealthResponse(status="ok", gemini_configured=bool(GEMINI_API_KEY))


@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest) -> ChatResponse:
    try:
        answer = await generate_answer(request.question)
    except GeminiNotConfiguredError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except (GeminiRequestError, GeminiEmptyResponseError) as exc:
        raise HTTPException(
            status_code=502,
            detail="Gemini could not provide an answer. Please try again later.",
        ) from exc
    return ChatResponse(answer=answer)

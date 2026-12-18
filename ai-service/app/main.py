import asyncio
import logging
import secrets
import time
from contextlib import asynccontextmanager
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import Depends, FastAPI, Header, HTTPException, Request, UploadFile, File
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, FiniteFloat, field_validator

from app.config import AI_INTERNAL_KEY, GEMINI_API_KEY, RAG_MAX_FILE_MB
from app.gemini import (
    FALLBACK_ANSWER,
    GeminiNotConfiguredError,
    GeminiRequestError,
    generate_answer,
    generate_embeddings,
    generate_rag_answer,
)
from app.rag import extract_document

logger = logging.getLogger(__name__)
_gemini_health_checked_at = 0.0
_gemini_health_status = "unknown"
_gemini_health_lock = asyncio.Lock()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    missing = [
        name
        for name, value in (
            ("GEMINI_API_KEY", GEMINI_API_KEY),
            ("AI_INTERNAL_KEY", AI_INTERNAL_KEY),
        )
        if not value
    ]
    if missing:
        logger.error("AI service configuration is incomplete; missing environment variable names: %s", ", ".join(missing))
    else:
        logger.info("FinTrack AI service configured; Gemini model is set")
    yield


app = FastAPI(
    title="FinTrack AI Service",
    version="1.0.0",
    lifespan=lifespan,
)


class HealthResponse(BaseModel):
    status: Literal["ok"]


class GeminiHealthResponse(BaseModel):
    gemini: Literal["ok", "error", "unknown"]


class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question: str = Field(min_length=1, max_length=500)

    @field_validator("question")
    @classmethod
    def question_must_not_be_blank(cls, value: str) -> str:
        question = value.strip()
        if not question:
            raise ValueError("Question must not be blank.")
        return question


class ChatResponse(BaseModel):
    answer: str


class EmbedRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    texts: list[str] = Field(min_length=1, max_length=100)
    task: Literal["document", "query"]

    @field_validator("texts")
    @classmethod
    def texts_must_be_valid(cls, values: list[str]) -> list[str]:
        cleaned = [value.strip() for value in values]
        if any(not value for value in cleaned):
            raise ValueError("Text values must not be blank.")
        if any(len(value) > 10000 for value in cleaned):
            raise ValueError("Text values must not exceed 10000 characters.")
        return cleaned


class EmbedResponse(BaseModel):
    model: str
    dimensions: int
    embeddings: list[list[float]]


class RagChunk(BaseModel):
    index: int = Field(ge=0)
    page: int | None = None
    content: str = Field(min_length=1)


class RagExtractResponse(BaseModel):
    pages: int | None
    chunks: list[RagChunk]


class RagAnswerRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question: str = Field(min_length=1, max_length=500)
    excerpts: list[dict[str, object]] = Field(min_length=1, max_length=20)
    financial_data: dict[str, object] | None = None

    @field_validator("question")
    @classmethod
    def rag_question_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Question must not be blank.")
        return value


class RagAnswerResponse(BaseModel):
    answer: str


class ExpenseCategory(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: str = Field(min_length=1, max_length=120)
    amount: FiniteFloat = Field(ge=0)


class MonthlyComparison(BaseModel):
    model_config = ConfigDict(extra="forbid")

    previous_period: str = Field(min_length=1, max_length=80)
    previous_income: FiniteFloat = Field(ge=0)
    previous_expenses: FiniteFloat = Field(ge=0)
    previous_balance: FiniteFloat
    income_change_percent: FiniteFloat | None
    expenses_change_percent: FiniteFloat | None


class BudgetCategory(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: str = Field(min_length=1, max_length=120)
    budgeted: FiniteFloat = Field(ge=0)
    spent: FiniteFloat = Field(ge=0)
    remaining: FiniteFloat
    percent_used: FiniteFloat = Field(ge=0)


class BudgetPerformance(BaseModel):
    model_config = ConfigDict(extra="forbid")

    total_budgeted: FiniteFloat = Field(ge=0)
    spent_against_budgets: FiniteFloat = Field(ge=0)
    remaining: FiniteFloat
    categories: list[BudgetCategory] = Field(max_length=100)
    categories_truncated: bool = False


class SavingsGoalProgress(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=120)
    target_amount: FiniteFloat = Field(ge=0)
    saved: FiniteFloat = Field(ge=0)
    remaining: FiniteFloat = Field(ge=0)
    percent_complete: FiniteFloat = Field(ge=0, le=100)


class SavingsProgress(BaseModel):
    model_config = ConfigDict(extra="forbid")

    total_target: FiniteFloat = Field(ge=0)
    total_saved: FiniteFloat = Field(ge=0)
    remaining: FiniteFloat = Field(ge=0)
    contributed_this_month: FiniteFloat = Field(ge=0)
    goals: list[SavingsGoalProgress] = Field(max_length=100)
    goals_truncated: bool = False


class DailyBreakdownEntry(BaseModel):
    model_config = ConfigDict(extra="forbid")

    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    weekday: str = Field(max_length=12)
    income: FiniteFloat = Field(ge=0)
    expenses: FiniteFloat = Field(ge=0)
    transaction_count: int = Field(ge=0)


class HighestSpendingDay(BaseModel):
    model_config = ConfigDict(extra="forbid")

    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    weekday: str = Field(max_length=12)
    amount: FiniteFloat = Field(ge=0)


class RecentTransaction(BaseModel):
    model_config = ConfigDict(extra="forbid")

    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    time: str = Field(pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")
    weekday: str = Field(max_length=12)
    type: Literal["income", "expense"]
    category: str = Field(min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=60)
    amount: FiniteFloat = Field(ge=0)


class FinancialSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    period: str = Field(min_length=1, max_length=80)
    timezone: str | None = Field(default=None, max_length=100)
    current_date: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    period_start: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    period_end: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    currency: Literal["ETB", "USD", "EUR", "GBP"]
    transaction_count: int | None = Field(default=None, ge=0)
    total_income: FiniteFloat = Field(ge=0)
    total_expenses: FiniteFloat = Field(ge=0)
    remaining_balance: FiniteFloat
    expenses_by_category: list[ExpenseCategory] = Field(max_length=100)
    expenses_by_category_truncated: bool = False
    monthly_comparison: MonthlyComparison | None = None
    budget_performance: BudgetPerformance | None = None
    savings_progress: SavingsProgress | None = None
    daily_breakdown: list[DailyBreakdownEntry] = Field(default_factory=list, max_length=31)
    highest_spending_day: HighestSpendingDay | None = None
    recent_transactions: list[RecentTransaction] = Field(default_factory=list, max_length=20)


class InternalChatRequest(ChatRequest):
    model_config = ConfigDict(extra="forbid")

    financial_data: FinancialSummary


def _request_id(value: str | None) -> str:
    if value:
        try:
            return str(UUID(value))
        except ValueError:
            pass
    return str(uuid4())


async def require_internal_key(
    internal_key: Annotated[str | None, Header(alias="X-Internal-Key")] = None,
) -> None:
    if not AI_INTERNAL_KEY:
        raise HTTPException(
            status_code=503,
            detail={"code": "AI_MISCONFIGURED", "message": "AI service authentication is not configured."},
        )
    if internal_key is None or not secrets.compare_digest(
        internal_key.encode("utf-8"),
        AI_INTERNAL_KEY.encode("utf-8"),
    ):
        raise HTTPException(
            status_code=401,
            detail={"code": "AI_INTERNAL_AUTH", "message": "Internal authentication failed."},
        )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(
    _request: Request,
    _exc: RequestValidationError,
) -> JSONResponse:
    return JSONResponse(
        status_code=400,
        content={"code": "AI_BAD_REQUEST", "message": "Invalid AI request."},
    )


@app.exception_handler(HTTPException)
async def http_error_handler(
    _request: Request,
    exc: HTTPException,
) -> JSONResponse:
    detail = exc.detail
    if isinstance(detail, dict) and "code" in detail and "message" in detail:
        content = detail
    else:
        content = {"code": "AI_UPSTREAM_ERROR", "message": "AI request failed."}
    return JSONResponse(status_code=exc.status_code, content=content, headers=exc.headers)


async def answer_question(
    question: str,
    request_id: str,
    financial_data: dict[str, object] | None = None,
) -> ChatResponse:
    try:
        answer = await generate_answer(question, financial_data, request_id)
    except GeminiNotConfiguredError as exc:
        logger.error("Gemini configuration error request_id=%s", request_id)
        raise HTTPException(
            status_code=500,
            detail={"code": "AI_MISCONFIGURED", "message": "AI assistant is not configured correctly."},
        ) from exc
    except GeminiRequestError as exc:
        if exc.code == "AI_RATE_LIMITED":
            raise HTTPException(
                status_code=429,
                detail={"code": exc.code, "message": "The AI assistant is temporarily rate limited."},
            ) from exc
        if exc.code == "AI_MISCONFIGURED":
            raise HTTPException(
                status_code=500,
                detail={"code": exc.code, "message": "AI assistant is not configured correctly."},
            ) from exc
        if exc.code == "AI_TIMEOUT":
            raise HTTPException(
                status_code=504,
                detail={"code": exc.code, "message": "The AI assistant timed out."},
            ) from exc
        raise HTTPException(
            status_code=502,
            detail={"code": "AI_UPSTREAM_ERROR", "message": "The AI provider could not complete the request."},
        ) from exc
    return ChatResponse(answer=answer)


@app.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    return HealthResponse(status="ok")


@app.get(
    "/health/gemini",
    response_model=GeminiHealthResponse,
    dependencies=[Depends(require_internal_key)],
)
async def gemini_health(
    request: Request,
) -> GeminiHealthResponse:
    global _gemini_health_checked_at, _gemini_health_status

    now = time.monotonic()
    if now - _gemini_health_checked_at < 60:
        return GeminiHealthResponse(gemini=_gemini_health_status)

    async with _gemini_health_lock:
        now = time.monotonic()
        if now - _gemini_health_checked_at < 60:
            return GeminiHealthResponse(gemini=_gemini_health_status)
        try:
            answer = await generate_answer(
                "Reply with OK only.",
                request_id=_request_id(request.headers.get("X-Request-ID")),
            )
            _gemini_health_status = "error" if answer == FALLBACK_ANSWER else "ok"
        except (GeminiNotConfiguredError, GeminiRequestError):
            _gemini_health_status = "error"
        _gemini_health_checked_at = time.monotonic()
    return GeminiHealthResponse(gemini=_gemini_health_status)


@app.post(
    "/chat",
    response_model=ChatResponse,
)
async def chat(request: ChatRequest, raw_request: Request) -> ChatResponse:
    return await answer_question(
        request.question,
        _request_id(raw_request.headers.get("X-Request-ID")),
    )


@app.post(
    "/internal/chat",
    response_model=ChatResponse,
    dependencies=[Depends(require_internal_key)],
)
async def internal_chat(request: InternalChatRequest, raw_request: Request) -> ChatResponse:
    return await answer_question(
        request.question,
        _request_id(raw_request.headers.get("X-Request-ID")),
        request.financial_data.model_dump(mode="json"),
    )


@app.post(
    "/internal/rag/extract",
    response_model=RagExtractResponse,
    dependencies=[Depends(require_internal_key)],
)
async def rag_extract(file: UploadFile = File(...)) -> RagExtractResponse:
    result = await extract_document(file, RAG_MAX_FILE_MB)
    return RagExtractResponse(
        pages=result["pages"],
        chunks=result["chunks"],
    )


@app.post(
    "/internal/embed",
    response_model=EmbedResponse,
    dependencies=[Depends(require_internal_key)],
)
async def rag_embed(request: EmbedRequest) -> EmbedResponse:
    try:
        model, embeddings = await generate_embeddings(request.texts, request.task)
    except GeminiNotConfiguredError as exc:
        raise HTTPException(
            status_code=500,
            detail={"code": "AI_MISCONFIGURED", "message": "AI assistant is not configured correctly."},
        ) from exc
    except GeminiRequestError as exc:
        if exc.code == "AI_EMBEDDING_DIMENSION":
            raise HTTPException(
                status_code=500,
                detail={"code": "AI_EMBEDDING_DIMENSION", "message": "Embedding model did not return 1536 dimensions."},
            ) from exc
        if exc.code == "AI_RATE_LIMITED":
            raise HTTPException(
                status_code=429,
                detail={"code": "AI_RATE_LIMITED", "message": "The embedding provider is temporarily rate limited."},
            ) from exc
        raise HTTPException(
            status_code=502,
            detail={"code": exc.code, "message": "The embedding provider could not complete the request."},
        ) from exc
    return EmbedResponse(model=model, dimensions=1536, embeddings=embeddings)


@app.post(
    "/internal/rag/answer",
    response_model=RagAnswerResponse,
    dependencies=[Depends(require_internal_key)],
)
async def rag_answer(request: RagAnswerRequest, raw_request: Request) -> RagAnswerResponse:
    try:
        answer = await generate_rag_answer(
            request.question,
            request.excerpts,
            _request_id(raw_request.headers.get("X-Request-ID")),
            request.financial_data,
        )
    except GeminiNotConfiguredError as exc:
        raise HTTPException(
            status_code=500,
            detail={"code": "AI_MISCONFIGURED", "message": "AI assistant is not configured correctly."},
        ) from exc
    except GeminiRequestError as exc:
        raise HTTPException(
            status_code=502,
            detail={"code": exc.code, "message": "The AI provider could not complete the request."},
        ) from exc
    return RagAnswerResponse(answer=answer)

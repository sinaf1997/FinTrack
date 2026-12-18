import asyncio
import io
import threading
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from fastapi import UploadFile
import httpx
from fastapi.testclient import TestClient
from google.genai import errors

from app import gemini, main
from app.rag import extract_document


class GeminiRetryTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.semaphore_patcher = patch.object(
            gemini,
            "_gemini_semaphore",
            asyncio.Semaphore(gemini._GEMINI_MAX_CONCURRENT_REQUESTS),
        )
        self.semaphore_patcher.start()
        self.addCleanup(self.semaphore_patcher.stop)

    async def test_sdk_retries_are_disabled_in_favor_of_bounded_application_retries(self) -> None:
        fake_client = object()
        with patch.object(gemini.genai, "Client", return_value=fake_client) as constructor:
            gemini._get_client.cache_clear()
            try:
                self.assertIs(gemini._get_client(), fake_client)
                options = constructor.call_args.kwargs["http_options"]
                self.assertEqual(options.retry_options.attempts, 1)
                self.assertEqual(options.timeout, gemini._GEMINI_ATTEMPT_TIMEOUT_MS)
            finally:
                gemini._get_client.cache_clear()

    async def test_retries_temporary_server_errors_then_succeeds(self) -> None:
        response = object()
        operation = AsyncMock(side_effect=[
            errors.APIError(500, {"error": {"message": "internal server error"}}),
            errors.APIError(503, {"error": {"message": "temporarily unavailable"}}),
            response,
        ])

        with patch.object(gemini.asyncio, "sleep", new_callable=AsyncMock):
            result = await gemini._call_gemini(operation, "request-1", "test")

        self.assertIs(result, response)
        self.assertEqual(operation.await_count, 3)

    async def test_retries_rate_limit_then_succeeds(self) -> None:
        response = object()
        operation = AsyncMock(side_effect=[
            errors.APIError(429, {"error": {"message": "quota busy"}}),
            response,
        ])

        with patch.object(gemini.asyncio, "sleep", new_callable=AsyncMock):
            result = await gemini._call_gemini(operation, "request-2", "test")

        self.assertIs(result, response)
        self.assertEqual(operation.await_count, 2)

    async def test_permanent_provider_error_is_not_retried(self) -> None:
        operation = AsyncMock(
            side_effect=errors.APIError(400, {"error": {"message": "invalid request"}})
        )

        with self.assertRaises(gemini.GeminiRequestError) as raised:
            await gemini._call_gemini(operation, "request-3", "test")

        self.assertEqual(raised.exception.code, "AI_MISCONFIGURED")
        self.assertEqual(raised.exception.status_code, 400)
        self.assertEqual(operation.await_count, 1)

    async def test_provider_error_logs_redact_configured_secrets(self) -> None:
        operation = AsyncMock(side_effect=errors.APIError(
            400,
            {"error": {"message": "invalid key=private-key-value"}},
        ))

        with (
            patch.object(gemini, "GEMINI_API_KEY", "private-key-value"),
            self.assertLogs(gemini.logger, level="ERROR") as captured,
        ):
            with self.assertRaises(gemini.GeminiRequestError):
                await gemini._call_gemini(operation, "request-secret", "test")

        self.assertIn("[REDACTED]", captured.output[0])
        self.assertNotIn("private-key-value", captured.output[0])

    async def test_network_errors_are_retried_with_a_bounded_attempt_count(self) -> None:
        operation = AsyncMock(side_effect=httpx.ConnectError("connection reset"))

        with patch.object(gemini.asyncio, "sleep", new_callable=AsyncMock):
            with self.assertRaises(gemini.GeminiRequestError) as raised:
                await gemini._call_gemini(operation, "request-4", "test")

        self.assertEqual(raised.exception.code, "AI_UPSTREAM_ERROR")
        self.assertEqual(operation.await_count, gemini._GEMINI_MAX_ATTEMPTS)

    async def test_timeouts_are_reported_as_gateway_timeouts(self) -> None:
        operation = AsyncMock(side_effect=httpx.ReadTimeout("provider timed out"))

        with patch.object(gemini.asyncio, "sleep", new_callable=AsyncMock):
            with self.assertRaises(gemini.GeminiRequestError) as raised:
                await gemini._call_gemini(operation, "request-5", "test")

        self.assertEqual(raised.exception.code, "AI_TIMEOUT")
        self.assertEqual(raised.exception.status_code, 504)
        self.assertEqual(operation.await_count, gemini._GEMINI_MAX_ATTEMPTS)

    async def test_parallel_requests_respect_the_gemini_concurrency_limit(self) -> None:
        active = 0
        maximum_active = 0

        async def operation() -> object:
            nonlocal active, maximum_active
            active += 1
            maximum_active = max(maximum_active, active)
            await asyncio.sleep(0.01)
            active -= 1
            return object()

        results = await asyncio.gather(*(
            gemini._call_gemini(operation, f"request-{index}", "test")
            for index in range(gemini._GEMINI_MAX_CONCURRENT_REQUESTS * 2)
        ))

        self.assertEqual(len(results), gemini._GEMINI_MAX_CONCURRENT_REQUESTS * 2)
        self.assertLessEqual(maximum_active, gemini._GEMINI_MAX_CONCURRENT_REQUESTS)


class AssistantRequestTests(unittest.TestCase):
    def setUp(self) -> None:
        self.overrides = main.app.dependency_overrides.copy()
        main.app.dependency_overrides[main.require_internal_key] = lambda: None
        self.client = TestClient(main.app)

    def tearDown(self) -> None:
        main.app.dependency_overrides.clear()
        main.app.dependency_overrides.update(self.overrides)

    @staticmethod
    def financial_data() -> dict[str, object]:
        return {
            "period": "December 2026",
            "currency": "USD",
            "total_income": 1000,
            "total_expenses": 300,
            "remaining_balance": 700,
            "expenses_by_category": [],
        }

    def test_internal_chat_returns_financial_answer(self) -> None:
        with patch.object(main, "generate_answer", new_callable=AsyncMock, return_value="You have $700 remaining."):
            response = self.client.post(
                "/internal/chat",
                json={"question": "How much do I have left?", "financial_data": self.financial_data()},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"answer": "You have $700 remaining."})

    def test_internal_rag_returns_document_answer(self) -> None:
        with patch.object(main, "generate_rag_answer", new_callable=AsyncMock, return_value="Build an emergency fund [1]."):
            response = self.client.post(
                "/internal/rag/answer",
                json={
                    "question": "How do I build an emergency fund?",
                    "excerpts": [{"index": 0, "content": "Save consistently."}],
                },
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"answer": "Build an emergency fund [1]."})

    def test_upstream_rate_limit_is_returned_as_429(self) -> None:
        with patch.object(
            main,
            "generate_answer",
            new_callable=AsyncMock,
            side_effect=gemini.GeminiRequestError("AI_RATE_LIMITED", 429),
        ):
            response = self.client.post(
                "/internal/chat",
                json={"question": "How much did I spend?", "financial_data": self.financial_data()},
            )

        self.assertEqual(response.status_code, 429)
        self.assertEqual(response.json()["code"], "AI_RATE_LIMITED")

    def test_temporary_upstream_failure_is_returned_as_503(self) -> None:
        with patch.object(
            main,
            "generate_answer",
            new_callable=AsyncMock,
            side_effect=gemini.GeminiRequestError("AI_UPSTREAM_ERROR", 503),
        ):
            response = self.client.post(
                "/internal/chat",
                json={"question": "How much did I spend?", "financial_data": self.financial_data()},
            )

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["code"], "AI_UPSTREAM_ERROR")


class AssistantConcurrencyTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.overrides = main.app.dependency_overrides.copy()
        main.app.dependency_overrides[main.require_internal_key] = lambda: None
        self.semaphore_patcher = patch.object(
            gemini,
            "_gemini_semaphore",
            asyncio.Semaphore(gemini._GEMINI_MAX_CONCURRENT_REQUESTS),
        )
        self.semaphore_patcher.start()
        self.addCleanup(self.semaphore_patcher.stop)

    async def asyncTearDown(self) -> None:
        main.app.dependency_overrides.clear()
        main.app.dependency_overrides.update(self.overrides)

    async def test_internal_chat_accepts_sequential_requests(self) -> None:
        requests_seen = 0

        async def generate(question: str, _data: dict[str, object], request_id: str) -> str:
            nonlocal requests_seen

            async def provider_call() -> str:
                nonlocal requests_seen
                requests_seen += 1
                return f"Answer {requests_seen}: {question}"

            return await gemini._call_gemini(provider_call, request_id, "generate_content")

        transport = httpx.ASGITransport(app=main.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            with patch.object(main, "generate_answer", side_effect=generate):
                responses = [
                    await client.post(
                        "/internal/chat",
                        json={
                            "question": f"Question {index}",
                            "financial_data": AssistantRequestTests.financial_data(),
                        },
                    )
                    for index in range(5)
                ]

        self.assertTrue(all(response.status_code == 200 for response in responses))
        self.assertEqual(requests_seen, 5)

    async def test_internal_chat_accepts_simultaneous_requests_with_limited_gemini_calls(self) -> None:
        active = 0
        maximum_active = 0

        async def generate(_question: str, _data: dict[str, object], request_id: str) -> str:
            async def provider_call() -> str:
                nonlocal active, maximum_active
                active += 1
                maximum_active = max(maximum_active, active)
                await asyncio.sleep(0.01)
                active -= 1
                return "Answer"

            return await gemini._call_gemini(provider_call, request_id, "generate_content")

        transport = httpx.ASGITransport(app=main.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            with patch.object(main, "generate_answer", side_effect=generate):
                responses = await asyncio.gather(*(
                    client.post(
                        "/internal/chat",
                        json={
                            "question": f"Question {index}",
                            "financial_data": AssistantRequestTests.financial_data(),
                        },
                    )
                    for index in range(gemini._GEMINI_MAX_CONCURRENT_REQUESTS * 2)
                ))

        self.assertTrue(all(response.status_code == 200 for response in responses))
        self.assertLessEqual(maximum_active, gemini._GEMINI_MAX_CONCURRENT_REQUESTS)


class GeminiPromptTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.semaphore_patcher = patch.object(
            gemini,
            "_gemini_semaphore",
            asyncio.Semaphore(gemini._GEMINI_MAX_CONCURRENT_REQUESTS),
        )
        self.semaphore_patcher.start()
        self.addCleanup(self.semaphore_patcher.stop)

    async def test_financial_and_rag_prompts_still_work_sequentially(self) -> None:
        financial_response = SimpleNamespace(text="Your spending is within budget.")
        rag_response = SimpleNamespace(text="An emergency fund covers unexpected costs [1].")
        generate_content = AsyncMock(side_effect=[financial_response, rag_response])
        client = SimpleNamespace(
            aio=SimpleNamespace(models=SimpleNamespace(generate_content=generate_content))
        )
        data = {"total_expenses": 300}

        with patch.object(gemini, "_get_client", return_value=client):
            financial_answer = await gemini.generate_answer(
                "How much did I spend?", data, "request-financial"
            )
            rag_answer = await gemini.generate_rag_answer(
                "What is an emergency fund?",
                [{"source": 1, "content": "It covers unexpected costs."}],
                "request-rag",
            )

        self.assertEqual(financial_answer, financial_response.text)
        self.assertEqual(rag_answer, rag_response.text)
        self.assertEqual(generate_content.await_count, 2)
        financial_prompt = generate_content.await_args_list[0].kwargs["contents"]
        rag_prompt = generate_content.await_args_list[1].kwargs["contents"]
        self.assertIn('"total_expenses": 300', financial_prompt)
        self.assertIn("unexpected costs", rag_prompt)

    async def test_embeddings_still_use_the_configured_dimensions(self) -> None:
        values = [0.1] * gemini.EMBEDDING_DIMENSIONS
        embed_content = AsyncMock(
            return_value=SimpleNamespace(embeddings=[SimpleNamespace(values=values)])
        )
        client = SimpleNamespace(
            aio=SimpleNamespace(models=SimpleNamespace(embed_content=embed_content))
        )

        with patch.object(gemini, "_get_client", return_value=client):
            model, embeddings = await gemini.generate_embeddings(
                ["A financial education chunk."],
                "document",
                "request-embedding",
            )

        self.assertEqual(model, gemini.GEMINI_EMBEDDING_MODEL)
        self.assertEqual(len(embeddings), 1)
        self.assertEqual(len(embeddings[0]), gemini.EMBEDDING_DIMENSIONS)


class RagExtractionTests(unittest.IsolatedAsyncioTestCase):
    async def test_pdf_parsing_runs_off_the_fastapi_event_loop_thread(self) -> None:
        parser_thread: int | None = None

        def fake_pdf_reader(*_args: object, **_kwargs: object) -> object:
            nonlocal parser_thread
            parser_thread = threading.get_ident()
            return SimpleNamespace(
                pages=[SimpleNamespace(
                    extract_text=lambda: (
                        "A sufficiently long financial education passage for a document chunk."
                    )
                )]
            )

        upload = UploadFile(filename="guide.pdf", file=io.BytesIO(b"%PDF-1.4"))
        event_loop_thread = threading.get_ident()
        with patch("app.rag.PdfReader", side_effect=fake_pdf_reader):
            result = await extract_document(upload, 10)

        self.assertEqual(result["pages"], 1)
        self.assertEqual(len(result["chunks"]), 1)
        self.assertNotEqual(parser_thread, event_loop_thread)


if __name__ == "__main__":
    unittest.main()

"""Ragas metric adapters for this app's OpenAI-compatible providers."""

from __future__ import annotations

import json
import time
from collections.abc import Callable
from typing import Any

import httpx


def build_ragas_metrics(
    *,
    llm_base_url: str,
    llm_api_key: str,
    llm_model: str,
    embedding_base_url: str,
    embedding_api_key: str,
    embedding_model: str,
    record_call: Callable[..., None],
) -> tuple[Any, Any, Any, Callable[[], None]]:
    """Build Ragas metrics with per-provider-call telemetry."""
    import instructor
    from openai import OpenAI
    from ragas.embeddings import OpenAIEmbeddings
    from ragas.llms import llm_factory
    from ragas.metrics.collections import AnswerRelevancy, FactualCorrectness, Faithfulness

    def tracked_http_client(stage: str, base_url: str) -> httpx.Client:
        def on_request(request: httpx.Request) -> None:
            request.extensions["ragas_started"] = time.perf_counter()

        def on_response(response: httpx.Response) -> None:
            request = response.request
            started = request.extensions.get("ragas_started", time.perf_counter())
            try:
                request_data = json.loads(request.content.decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError):
                request_data = {}
            try:
                response.read()
                response_data = response.json()
            except (ValueError, httpx.ResponseNotRead):
                response_data = {}
            model = str(request_data.get("model") or (llm_model if stage == "evaluation_judge" else embedding_model))
            messages = request_data.get("messages", [])
            prompt_text = json.dumps(messages, ensure_ascii=False) if messages else request.content.decode("utf-8", errors="replace")
            choices = response_data.get("choices") or []
            completion = ""
            if choices:
                completion = str((choices[0].get("message") or {}).get("content") or "")
            record_call(
                stage=stage,
                model=model,
                base_url=base_url,
                started=started,
                status="completed" if response.status_code < 400 else "failed",
                usage=response_data.get("usage"),
                prompt_text=prompt_text,
                completion_text=completion,
                error_code=None if response.status_code < 400 else f"http_{response.status_code}",
            )
            request.extensions["ragas_recorded"] = True

        class TrackedClient(httpx.Client):
            def send(self, request: httpx.Request, **kwargs: Any) -> httpx.Response:
                try:
                    return super().send(request, **kwargs)
                except Exception as error:
                    if not request.extensions.get("ragas_recorded"):
                        try:
                            request_data = json.loads(request.content.decode("utf-8"))
                        except (UnicodeDecodeError, json.JSONDecodeError):
                            request_data = {}
                        messages = request_data.get("messages", [])
                        prompt_text = json.dumps(messages, ensure_ascii=False) if messages else request.content.decode("utf-8", errors="replace")
                        model = str(request_data.get("model") or (llm_model if stage == "evaluation_judge" else embedding_model))
                        record_call(
                            stage=stage,
                            model=model,
                            base_url=base_url,
                            started=request.extensions.get("ragas_started", time.perf_counter()),
                            status="failed",
                            prompt_text=prompt_text,
                            error_code=type(error).__name__,
                        )
                        request.extensions["ragas_recorded"] = True
                    raise

        return TrackedClient(event_hooks={"request": [on_request], "response": [on_response]})

    judge_client = OpenAI(
        api_key=llm_api_key,
        base_url=llm_base_url,
        http_client=tracked_http_client("evaluation_judge", llm_base_url),
        max_retries=0,
    )
    evaluator_llm = llm_factory(
        llm_model,
        provider="openai",
        client=judge_client,
        mode=instructor.Mode.MD_JSON,
        temperature=0,
    )

    embeddings_client = OpenAI(
        api_key=embedding_api_key,
        base_url=embedding_base_url,
        http_client=tracked_http_client("evaluation_embedding", embedding_base_url),
        max_retries=0,
    )
    evaluator_embeddings = OpenAIEmbeddings(client=embeddings_client, model=embedding_model)

    def close_clients() -> None:
        judge_client.close()
        embeddings_client.close()

    return (
        Faithfulness(llm=evaluator_llm),
        AnswerRelevancy(llm=evaluator_llm, embeddings=evaluator_embeddings),
        FactualCorrectness(llm=evaluator_llm, language="chinese"),
        close_clients,
    )

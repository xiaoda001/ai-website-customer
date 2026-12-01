from __future__ import annotations

import asyncio
import time
from typing import Any, Awaitable, Callable, TypedDict

from langgraph.graph import END, START, StateGraph
from app.intent.classifier import fallback_intents


RETRIEVAL_FALLBACK_ANSWER = (
    "抱歉，我暂时无法查询知识资料，不能准确回答这个问题。你可以稍后再试，或联系人工客服继续处理。"
)


class ChatWorkflowState(TypedDict, total=False):
    message: str
    history: list[dict[str, Any]]
    summary: str
    role: str
    result_limit: int
    page_routes: dict[str, tuple[str, str]]
    unclear_clarification: str
    tasks: list[dict[str, Any]]
    pages: list[dict[str, str]]
    handoff: bool
    knowledge_tasks: list[dict[str, Any]]
    product_count_requested: bool
    product_count_result: dict[str, Any] | None
    hits_by_query: list[tuple[str, list[dict[str, Any]]]]
    retrieved_hits: list[dict[str, Any]]
    retrieval_ms: float | None
    retrieval_details: list[dict[str, Any]]
    retrieval_errors: list[dict[str, str]]
    planner_ms: float | None
    answer: str | None
    flow: str
    error_code: str | None
    error_message: str | None
    query_planning_ms: float | None
    query_planning_status: str
    query_plan: list[dict[str, Any]]
    classify: Callable[..., Awaitable[list[dict[str, Any]]]]
    plan_knowledge: Callable[[list[dict[str, Any]]], Awaitable[list[dict[str, Any]]]]
    count_products: Callable[[], Any]
    search: Callable[[str, str, int], list[dict[str, Any]]]
    emit_status: Callable[[dict[str, Any]], Awaitable[None]]


def build_chat_workflow():
    """Build the chat planner and tool-routing graph.

    Authentication and role-based retrieval remain in the API service. The graph only
    receives the role already resolved by the server and delegates to existing tools.
    """

    async def classify(state: ChatWorkflowState) -> dict[str, Any]:
        started = time.perf_counter()
        try:
            tasks = await state["classify"]()
        except Exception:
            # Keep the last-resort route explicit if an unexpected classifier error escapes.
            tasks = fallback_intents(str(state.get("message") or ""))
            return {
                "tasks": tasks,
                "planner_ms": round((time.perf_counter() - started) * 1000, 1),
                "classification_status": "failed",
                "classification_error_code": "intent_classification_failed",
            }
        return {
            "tasks": tasks,
            "planner_ms": round((time.perf_counter() - started) * 1000, 1),
            "classification_status": "completed",
        }

    async def plan(state: ChatWorkflowState) -> dict[str, Any]:
        tasks = state["tasks"]
        page_keys = list(dict.fromkeys(
            task["page_key"] for task in tasks
            if task.get("intent") == "navigate" and task.get("page_key") in state.get("page_routes", {})
        ))
        page_routes = state.get("page_routes", {})
        knowledge_tasks = [task for task in tasks if task.get("intent") == "knowledge_qa"]
        planned_tasks = knowledge_tasks
        planning_status = "skipped"
        planning_ms = 0.0
        if knowledge_tasks:
            started = time.perf_counter()
            try:
                planned_tasks = await state["plan_knowledge"](knowledge_tasks)
                planning_status = "completed" if planned_tasks != knowledge_tasks else "unchanged"
            except Exception:
                # A planner outage must not prevent a normal single-query retrieval.
                planned_tasks = knowledge_tasks
                planning_status = "failed_fallback"
            planning_ms = round((time.perf_counter() - started) * 1000, 1)
        return {
            "pages": [{"key": key, "title": page_routes[key][0], "href": page_routes[key][1]} for key in page_keys],
            "handoff": any(task.get("intent") == "handoff" for task in tasks),
            "knowledge_tasks": planned_tasks,
            "query_plan": planned_tasks,
            "query_planning_status": planning_status,
            "query_planning_ms": planning_ms,
            "product_count_requested": any(task.get("intent") == "product_count" for task in tasks),
        }

    def first_route(state: ChatWorkflowState) -> str:
        if state.get("product_count_requested"):
            return "count_products"
        return "retrieve" if state.get("knowledge_tasks") else "direct_reply"

    async def count_products(state: ChatWorkflowState) -> dict[str, Any]:
        await state["emit_status"]({"stage": "retrieving"})
        try:
            result = await asyncio.to_thread(state["count_products"])
            return {"product_count_result": result}
        except Exception:
            return {
                "error_code": "product_catalog_unavailable",
                "error_message": "暂时无法读取产品页面的类别信息，请稍后重试。",
            }

    def after_product_route(state: ChatWorkflowState) -> str:
        if state.get("error_code"):
            return "finish_error"
        return "retrieve" if state.get("knowledge_tasks") else "direct_reply"

    async def retrieve(state: ChatWorkflowState) -> dict[str, Any]:
        await state["emit_status"]({"stage": "retrieving"})
        started = time.perf_counter()
        knowledge_tasks = state.get("knowledge_tasks", [])
        per_query_limit = max(1, state["result_limit"] // len(knowledge_tasks))
        merged_hits: dict[str, dict[str, Any]] = {}
        hits_by_query: list[tuple[str, list[dict[str, Any]]]] = []
        retrieval_details: list[dict[str, Any]] = []
        retrieval_errors: list[dict[str, str]] = []
        for index, task in enumerate(knowledge_tasks, 1):
            await state["emit_status"]({
                "stage": "retrieving", "current": index, "total": len(knowledge_tasks),
            })
            query = str(task.get("query") or state["message"]).strip()[:500]
            try:
                hits = await asyncio.to_thread(state["search"], query, state["role"], per_query_limit)
            except Exception as error:
                hits_by_query.append((query, []))
                retrieval_details.append({
                    "query": query,
                    "depends_on": task.get("depends_on", []),
                    "results": [],
                    "error_code": "knowledge_search_failed",
                    "error_type": type(error).__name__,
                })
                retrieval_errors.append({"query": query, "error_type": type(error).__name__})
                continue
            reliable_hits = [hit for hit in hits if hit.get("score", 0) >= 0.05]
            hits_by_query.append((query, reliable_hits))
            retrieval_details.append({
                "query": query,
                "depends_on": task.get("depends_on", []),
                "results": [{
                    "chunk_id": str(hit.get("chunk_id", "")),
                    "title": str(hit.get("title", ""))[:300],
                    "score": round(float(hit.get("score", 0)), 5),
                    "classification": str(hit.get("classification", "")),
                    "excerpt": str(hit.get("content", ""))[:500],
                } for hit in reliable_hits],
            })
            for hit in reliable_hits:
                merged_hits.setdefault(hit["chunk_id"], hit)

        # One bounded recovery round: retry only subquestions that had no usable
        # evidence, combining their focused query with the user's original wording.
        for index, (query, query_hits) in enumerate(hits_by_query):
            if query_hits or len(knowledge_tasks) <= 1:
                continue
            retry_query = f"{query} {state['message']}".strip()[:500]
            retrieval_details[index]["retry_query"] = retry_query
            try:
                retry_hits = await asyncio.to_thread(
                    state["search"], retry_query, state["role"], per_query_limit,
                )
            except Exception as error:
                retrieval_details[index]["retry_error_code"] = "knowledge_search_failed"
                retrieval_details[index]["retry_error_type"] = type(error).__name__
                retrieval_errors.append({"query": retry_query, "error_type": type(error).__name__})
                continue
            reliable_retry_hits = [hit for hit in retry_hits if hit.get("score", 0) >= 0.05]
            retrieval_details[index]["retry_results"] = [{
                "chunk_id": str(hit.get("chunk_id", "")),
                "title": str(hit.get("title", ""))[:300],
                "score": round(float(hit.get("score", 0)), 5),
                "classification": str(hit.get("classification", "")),
                "excerpt": str(hit.get("content", ""))[:500],
            } for hit in reliable_retry_hits]
            if reliable_retry_hits:
                hits_by_query[index] = (query, reliable_retry_hits)
                retrieval_details[index].pop("error_code", None)
                retrieval_details[index].pop("error_type", None)
                retrieval_errors = [
                    error for error in retrieval_errors
                    if error["query"] not in {query, retry_query}
                ]
                for hit in reliable_retry_hits:
                    merged_hits.setdefault(hit["chunk_id"], hit)

        if retrieval_errors and not merged_hits:
            return {
                "retrieval_ms": round((time.perf_counter() - started) * 1000, 1),
                "error_code": "retrieval_unavailable",
                "error_message": "知识检索服务暂时不可用，请稍后重试。",
                "retrieval_errors": retrieval_errors,
                "retrieval_details": retrieval_details,
            }
        return {
            "hits_by_query": hits_by_query,
            "retrieved_hits": list(merged_hits.values()),
            "retrieval_details": retrieval_details,
            "retrieval_errors": retrieval_errors,
            "retrieval_ms": round((time.perf_counter() - started) * 1000, 1),
        }

    def after_retrieval_route(state: ChatWorkflowState) -> str:
        if state.get("error_code"):
            return "retrieval_fallback"
        return "no_evidence" if not state.get("retrieved_hits") else "knowledge_ready"

    def retrieval_fallback(_: ChatWorkflowState) -> dict[str, Any]:
        return {"answer": RETRIEVAL_FALLBACK_ANSWER, "flow": "retrieval_fallback"}

    def direct_reply(state: ChatWorkflowState) -> dict[str, Any]:
        messages = []
        for task in state["tasks"]:
            intent = task.get("intent")
            if intent == "smalltalk":
                messages.append("你好！有什么想了解的？")
            elif intent == "identity":
                messages.append("我是云迹科技官网的智能客服，可以帮你了解产品、使用方法和售后信息，也可以帮你找到官网页面；需要人工服务时，我可以为你转接。")
            elif intent == "navigate":
                title = state.get("page_routes", {}).get(task.get("page_key"), ("相关页面", ""))[0]
                messages.append(f"可以，点击下方卡片即可前往{title}。")
            elif intent == "handoff":
                messages.append("可以联系人工客服，请填写下方信息。")
            elif intent == "product_count" and state.get("product_count_result"):
                result = state["product_count_result"]
                categories = "、".join(result["categories"])
                messages.append(f"产品页面目前展示了 {result['count']} 类：{categories}。")
            elif intent == "unclear":
                messages.append(state.get("unclear_clarification", "我还没能确定你的意思，可以再具体说一下吗？"))
        return {
            "answer": "\n\n".join(dict.fromkeys(messages)) or "我还没能确定你的意思，可以再具体说一下吗？",
            "flow": "direct",
        }

    def no_evidence(state: ChatWorkflowState) -> dict[str, Any]:
        answer = "我暂时没有在可访问的资料中找到可靠依据。你可以补充产品型号或换个问法，也可以联系人工客服继续处理。"
        result = state.get("product_count_result")
        if result:
            categories = "、".join(result["categories"])
            answer = f"产品页面目前展示了 {result['count']} 类：{categories}。\n\n{answer}"
        return {"answer": answer, "flow": "no_evidence"}

    def knowledge_ready(_: ChatWorkflowState) -> dict[str, Any]:
        return {"flow": "knowledge"}

    def finish_error(_: ChatWorkflowState) -> dict[str, Any]:
        return {"flow": "error"}

    builder = StateGraph(ChatWorkflowState)
    builder.add_node("classify", classify)
    builder.add_node("plan", plan)
    builder.add_node("count_products", count_products)
    builder.add_node("retrieve", retrieve)
    builder.add_node("direct_reply", direct_reply)
    builder.add_node("no_evidence", no_evidence)
    builder.add_node("retrieval_fallback", retrieval_fallback)
    builder.add_node("knowledge_ready", knowledge_ready)
    builder.add_node("finish_error", finish_error)
    builder.add_edge(START, "classify")
    builder.add_edge("classify", "plan")
    builder.add_conditional_edges("plan", first_route, {
        "count_products": "count_products",
        "retrieve": "retrieve",
        "direct_reply": "direct_reply",
    })
    builder.add_conditional_edges("count_products", after_product_route, {
        "finish_error": "finish_error",
        "retrieve": "retrieve",
        "direct_reply": "direct_reply",
    })
    builder.add_conditional_edges("retrieve", after_retrieval_route, {
        "retrieval_fallback": "retrieval_fallback",
        "no_evidence": "no_evidence",
        "knowledge_ready": "knowledge_ready",
    })
    for node in ("direct_reply", "no_evidence", "retrieval_fallback", "knowledge_ready", "finish_error"):
        builder.add_edge(node, END)
    return builder.compile()


chat_workflow = build_chat_workflow()

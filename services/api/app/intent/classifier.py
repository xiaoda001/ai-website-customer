from __future__ import annotations

import json
import re
import time
from pathlib import Path
from typing import Any, Callable

import httpx


_ROOT = Path(__file__).parent
_CONFIG = json.loads((_ROOT / "config.json").read_text(encoding="utf-8"))
_PROMPT = (_ROOT / "prompts" / "intent_classifier.md").read_text(encoding="utf-8")
UNCLEAR_CLARIFICATION = (
    "我还没能确定你的意思。你是想了解产品或售后信息、打开某个页面，还是联系人工客服？"
)
PAGE_ROUTES: dict[str, tuple[str, str]] = {
    key: (value["title"], value["href"])
    for key, value in _CONFIG["page_routes"].items()
}
_ALLOWED_INTENTS = {
    "smalltalk",
    "identity",
    "navigate",
    "knowledge_qa",
    "product_count",
    "handoff",
    "unclear",
}


def _normalize(text: str) -> str:
    return re.sub(r"[\s，。！？!?、,.；;：:]+", "", text.lower()).strip()


def _simple_rule(message: str) -> list[dict[str, Any]] | None:
    """Short-circuit only when the whole message is an obvious single intent."""
    normalized = _normalize(message)
    if normalized in {_normalize(item) for item in _CONFIG["handoff_exact_phrases"]}:
        return [{"intent": "handoff"}]
    if normalized in {_normalize(item) for item in _CONFIG["smalltalk_exact_phrases"]}:
        return [{"intent": "smalltalk"}]
    if normalized in {_normalize(item) for item in _CONFIG["identity_exact_phrases"]}:
        return [{"intent": "identity"}]

    # The displayed category count is structured page data, so route it to its tool.
    product_count_patterns = (
        r"(?:目前|现在)?(?:产品页面|产品页|页面)?(?:上)?(?:有|展示了)?"
        r"(?:多少个|多少类|多少种|几个|几类|几种|几款)产品(?:类别|类)?(?:呢)?",
        r"产品(?:类别|分类)?(?:数量|总数)(?:是多少|有多少)?(?:呢)?",
        r"产品有(?:多少个|多少类|多少种|几个|几类|几种|几款)(?:呢)?",
    )
    if any(re.fullmatch(pattern, normalized) for pattern in product_count_patterns):
        return [{"intent": "product_count"}]

    # Company facts are clear knowledge questions even when the intent model is unavailable.
    company_fact_patterns = (
        r"(?:公司|企业|品牌).{0,12}(?:成立|创立|创建|建立|历史|总部|地址|电话|业务|发展|简介)",
        r"(?:什么时候|何时)?(?:成立|创立|创建|建立).{0,12}(?:公司|企业|品牌)",
    )
    if any(re.search(pattern, normalized) for pattern in company_fact_patterns):
        return [{"intent": "knowledge_qa", "query": message.strip()[:500]}]

    aliases = [
        (alias, page_key)
        for page_key, values in _CONFIG["page_aliases"].items()
        for alias in values
    ]
    verbs = sorted(_CONFIG["navigation_verbs"], key=len, reverse=True)
    aliases.sort(key=lambda item: len(item[0]), reverse=True)
    verb_pattern = "|".join(re.escape(item) for item in verbs)
    for alias, page_key in aliases:
        alias_pattern = re.escape(alias)
        pattern = rf"^(?:请)?(?:帮我)?(?:{verb_pattern})(?:一下)?{alias_pattern}(?:页面|页)?(?:看看|吧)?$"
        if re.fullmatch(pattern, normalized):
            return [{"intent": "navigate", "page_key": page_key}]
    return None


def fallback_intents(message: str) -> list[dict[str, Any]]:
    """Resolve only clear, safe intents after the classifier model is unavailable."""
    direct = _simple_rule(message)
    if direct is not None:
        return direct

    normalized = _normalize(message)
    if re.search(r"(?:找|联系|转接|转|需要|要求).{0,8}(?:人工|人工服务|人工客服|客服人员)|(?:人工|人工服务|人工客服|客服人员).{0,8}(?:联系|转接|帮忙)", normalized):
        return [{"intent": "handoff"}]

    # Do not turn page navigation or unrelated questions into knowledge searches.
    verbs = "|".join(re.escape(item) for item in _CONFIG["navigation_verbs"])
    if verbs and re.search(rf"(?:{verbs}).{{0,12}}(?:页面|页|中心|官网|我们)", normalized):
        return [{"intent": "unclear"}]

    domain_terms = ("公司", "企业", "云迹", "产品", "设备", "机器人", "售后", "保修", "型号", "说明书", "服务")
    information_terms = (
        "什么", "怎么", "如何", "为什么", "多少", "多久", "是否", "能否", "有没有", "介绍",
        "说明", "功能", "价格", "参数", "使用", "安装", "清洗", "故障", "维修", "保养",
        "地址", "电话", "成立", "创立", "历史", "总部", "业务", "简介", "时间", "哪",
    )
    if any(term in normalized for term in domain_terms) and any(term in normalized for term in information_terms):
        return [{"intent": "knowledge_qa", "query": message.strip()[:500]}]
    return [{"intent": "unclear"}]


def _apply_fallback(tasks: list[dict[str, Any]], message: str) -> list[dict[str, Any]]:
    if not any(task.get("intent") == "unclear" for task in tasks):
        return tasks
    certain_tasks = [task for task in tasks if task.get("intent") != "unclear"]
    fallback = fallback_intents(message)
    if fallback[0].get("intent") == "unclear":
        return certain_tasks or fallback
    return _validate_tasks({"tasks": [*certain_tasks, *fallback]}, message)


def _resolve_clarification_reply(
    message: str, history: list[dict[str, str]]
) -> list[dict[str, Any]] | None:
    """Resolve common short answers to the explicit clarification shown by this chat."""
    if not history or history[-1].get("role") != "assistant":
        return None
    if _normalize(str(history[-1].get("content", ""))) != _normalize(UNCLEAR_CLARIFICATION):
        return None

    reply = _normalize(message)
    page_replies = {
        "产品中心": "products",
        "产品页": "products",
        "产品页面": "products",
        "打开产品页面": "products",
        "售后页面": "support",
        "售后支持页面": "support",
        "打开售后页面": "support",
        "联系我们页面": "contact",
        "联系页面": "contact",
        "关于我们页面": "about",
    }
    page_key = page_replies.get(reply)
    if page_key:
        return [{"intent": "navigate", "page_key": page_key}]

    if reply in {"人工", "人工服务", "人工客服", "联系人工", "联系人工服务", "联系人工客服", "找客服", "联系客服"}:
        return [{"intent": "handoff"}]

    if reply in {"产品", "产品信息", "了解产品", "售后", "售后信息", "了解售后"}:
        # The preceding user message is the question the clarification interrupted.
        previous_user = next(
            (item for item in reversed(history[:-1]) if item.get("role") == "user"),
            None,
        )
        query = str(previous_user.get("content", "")).strip() if previous_user else ""
        return [{"intent": "knowledge_qa", "query": (query or message).strip()[:500]}]
    return None


def _parse_json(content: str) -> dict[str, Any]:
    content = content.strip()
    if content.startswith("```"):
        content = re.sub(r"^```(?:json)?\s*|\s*```$", "", content, flags=re.IGNORECASE)
    try:
        value = json.loads(content)
    except json.JSONDecodeError:
        start, end = content.find("{"), content.rfind("}")
        if start < 0 or end <= start:
            raise
        value = json.loads(content[start : end + 1])
    if not isinstance(value, dict):
        raise ValueError("意图识别结果不是 JSON 对象")
    return value


def _validate_tasks(value: dict[str, Any], original_message: str) -> list[dict[str, Any]]:
    raw_tasks = value.get("tasks")
    if not isinstance(raw_tasks, list):
        raise ValueError("意图识别结果缺少 tasks 列表")

    tasks: list[dict[str, Any]] = []
    seen: set[tuple[str, str]] = set()
    for raw in raw_tasks:
        if not isinstance(raw, dict):
            continue
        intent = raw.get("intent")
        if intent not in _ALLOWED_INTENTS:
            continue
        task: dict[str, Any] = {"intent": intent}
        if intent == "knowledge_qa":
            query = str(raw.get("query") or original_message).strip()[:500]
            if not query:
                continue
            task["query"] = query
        elif intent == "navigate":
            page_key = raw.get("page_key")
            if page_key not in PAGE_ROUTES:
                continue
            task["page_key"] = page_key
        signature = (intent, str(task.get("query") or task.get("page_key") or ""))
        if signature not in seen:
            seen.add(signature)
            tasks.append(task)

    if not tasks:
        return [{"intent": "unclear"}]
    return tasks


async def classify_intents(
    message: str,
    history: list[dict[str, str]],
    *,
    summary: str = "",
    base_url: str,
    api_key: str,
    model: str,
    on_model_call: Callable[[dict[str, Any]], None] | None = None,
    on_decision: Callable[[str], None] | None = None,
) -> list[dict[str, Any]]:
    clarification_reply = _resolve_clarification_reply(message, history)
    if clarification_reply is not None:
        if on_decision:
            on_decision("context")
        return clarification_reply

    direct = _simple_rule(message)
    if direct is not None:
        if on_decision:
            on_decision("rule")
        return direct
    if not (base_url and api_key and model):
        if on_decision:
            on_decision("fallback")
        return fallback_intents(message)

    page_lines = "\n".join(f"- {key}: {title}" for key, (title, _) in PAGE_ROUTES.items())
    system_prompt = _PROMPT.replace("{{PAGES}}", page_lines)
    if summary:
        system_prompt += f"\n客服会话摘要（只用于理解指代，不是事实来源）：\n{summary}"
    messages: list[dict[str, str]] = [{"role": "system", "content": system_prompt}]
    for item in history[-8:]:
        if item.get("role") in {"user", "assistant"}:
            messages.append({"role": item["role"], "content": str(item.get("content", ""))[:2000]})
    messages.append({"role": "user", "content": message})

    call_started = time.perf_counter()
    prompt_text = json.dumps(messages, ensure_ascii=False)
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(
                f"{base_url.rstrip('/')}/chat/completions",
                headers={"Authorization": f"Bearer {api_key}"},
                json={
                    "model": model,
                    "messages": messages,
                    "temperature": 0,
                    "max_tokens": max(1600, min(4096, len(message) * 2)),
                },
            )
            response.raise_for_status()
            response_body = response.json()
    except httpx.HTTPStatusError as error:
        status_code = error.response.status_code
        if on_model_call:
            on_model_call({"started": call_started, "status": "failed", "prompt_text": prompt_text,
                           "error_code": f"intent_http_{status_code}"})
        if on_decision:
            on_decision("fallback")
        return fallback_intents(message)
    except httpx.TimeoutException:
        if on_model_call:
            on_model_call({"started": call_started, "status": "failed", "prompt_text": prompt_text,
                           "error_code": "intent_timeout"})
        if on_decision:
            on_decision("fallback")
        return fallback_intents(message)
    except httpx.RequestError:
        if on_model_call:
            on_model_call({"started": call_started, "status": "failed", "prompt_text": prompt_text,
                           "error_code": "intent_connection_error"})
        if on_decision:
            on_decision("fallback")
        return fallback_intents(message)
    except Exception:
        if on_model_call:
            on_model_call({"started": call_started, "status": "failed", "prompt_text": prompt_text,
                           "error_code": "intent_provider_error"})
        if on_decision:
            on_decision("fallback")
        return fallback_intents(message)
    choices = response_body.get("choices", [])
    content = str(choices[0].get("message", {}).get("content") or "") if choices else ""
    if on_model_call:
        on_model_call({"started": call_started, "status": "completed", "prompt_text": prompt_text,
                       "completion_text": content, "usage": response_body.get("usage")})
    try:
        tasks = _validate_tasks(_parse_json(content), message)
    except (json.JSONDecodeError, TypeError, ValueError):
        tasks = [{"intent": "unclear"}]
    resolved = _apply_fallback(tasks, message)
    if on_decision:
        on_decision("fallback" if resolved != tasks or any(task.get("intent") == "unclear" for task in tasks) else "model")
    return resolved

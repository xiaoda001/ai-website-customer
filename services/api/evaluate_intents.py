from __future__ import annotations

import asyncio
import argparse
import json
from pathlib import Path
from typing import Any

import httpx

from app.config import settings
from app.intent import classify_intents


CASES_PATH = Path(__file__).parent / "app" / "intent" / "evaluation_cases.json"


def check_case(expected: list[dict[str, Any]], actual: list[dict[str, Any]]) -> list[str]:
    errors: list[str] = []
    if len(expected) != len(actual):
        errors.append(f"任务数量：预期 {len(expected)}，实际 {len(actual)}")
    for index, wanted in enumerate(expected):
        if index >= len(actual):
            break
        got = actual[index]
        if wanted["intent"] != got.get("intent"):
            errors.append(f"第 {index + 1} 项意图：预期 {wanted['intent']}，实际 {got.get('intent')}")
            continue
        if "page_key" in wanted and wanted["page_key"] != got.get("page_key"):
            errors.append(f"第 {index + 1} 项页面：预期 {wanted['page_key']}，实际 {got.get('page_key')}")
        query = str(got.get("query", "")).casefold()
        for term in wanted.get("query_terms", []):
            if str(term).casefold() not in query:
                errors.append(f"第 {index + 1} 项检索问题缺少关键词：{term}")
    return errors


async def run(selected_ids: set[str] | None = None) -> int:
    cases = json.loads(CASES_PATH.read_text(encoding="utf-8"))
    if selected_ids:
        cases = [case for case in cases if case["id"] in selected_ids]
        found_ids = {case["id"] for case in cases}
        missing_ids = selected_ids - found_ids
        if missing_ids:
            print(f"未知样例 ID：{', '.join(sorted(missing_ids))}")
            return 2
    model_configured = bool(settings.llm_base_url and settings.llm_api_key and settings.llm_model)
    passed = failed = skipped = 0

    for case in cases:
        if case.get("requires_model") and not model_configured:
            skipped += 1
            print(f"SKIP {case['id']} (模型评测不可用)")
            continue
        try:
            actual = await classify_intents(
                case["message"],
                case.get("history", []),
                base_url=settings.llm_base_url,
                api_key=settings.llm_api_key,
                model=settings.llm_model,
            )
        except httpx.HTTPError as error:
            skipped += 1
            print(f"BLOCKED {case['id']} ({type(error).__name__})；本条未验证，继续队列下一条")
            continue
        except Exception as error:
            failed += 1
            print(f"ERROR {case['id']} ({type(error).__name__})；本条失败，继续队列下一条")
            continue

        errors = check_case(case["expected"], actual)
        if errors:
            failed += 1
            print(f"FAIL {case['id']}: {'；'.join(errors)}")
            print(f"  实际结果：{json.dumps(actual, ensure_ascii=False)}")
        else:
            passed += 1
            print(f"PASS {case['id']}")

    total = len(cases)
    print(f"\n结果：通过 {passed}，失败 {failed}，跳过 {skipped}，总计 {total}")
    if skipped:
        print("模型评测未完整运行；检查模型服务配置和网络后重新执行。")
    return 1 if failed or skipped else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="按队列逐条验证意图识别样例")
    parser.add_argument("--case", action="append", dest="case_ids", help="只运行指定样例 ID；可重复传入")
    args = parser.parse_args()
    raise SystemExit(asyncio.run(run(set(args.case_ids) if args.case_ids else None)))

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from app.config import PROJECT_ROOT


_CATALOG_PATH = (
    PROJECT_ROOT
    / "apps"
    / "web"
    / "src"
    / "features"
    / "site"
    / "product-categories.json"
)


def get_product_category_count() -> dict[str, Any]:
    """Return the count and names of categories currently displayed on the products page."""
    categories = json.loads(_CATALOG_PATH.read_text(encoding="utf-8"))
    if not isinstance(categories, list):
        raise ValueError("产品类别目录必须是列表")

    names = [
        str(item["title"]).strip()
        for item in categories
        if isinstance(item, dict) and str(item.get("title", "")).strip()
    ]
    if not names:
        raise ValueError("产品类别目录为空")
    return {"count": len(names), "categories": names, "unit": "类"}

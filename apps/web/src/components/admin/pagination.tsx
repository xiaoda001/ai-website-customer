"use client";

import { useState } from "react";

export function usePagination<T>(items: readonly T[], initialPageSize = 10) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * pageSize;

  return {
    items: items.slice(start, start + pageSize),
    page: currentPage,
    pageCount,
    pageSize,
    total: items.length,
    setPage: (nextPage: number) => setPage(Math.max(1, Math.min(nextPage, pageCount))),
    setPageSize: (nextPageSize: number) => {
      setPageSize(nextPageSize);
      setPage(1);
    },
  };
}

type PaginationState = ReturnType<typeof usePagination<unknown>>;

export function AdminPagination({
  pagination,
}: {
  pagination: PaginationState;
}) {
  const { page, pageCount, pageSize, total, setPage, setPageSize } = pagination;
  if (total <= pageSize) return null;

  const pageStart = Math.max(1, Math.min(pageCount - 4, page - 2));
  const pages = Array.from({ length: Math.min(5, pageCount) }, (_, index) => pageStart + index);

  return (
    <nav aria-label="列表分页" className="admin-pagination">
      <span className="admin-pagination-summary">共 {total} 条 · 第 {page} / {pageCount} 页</span>
      <div className="admin-pagination-controls">
        <button aria-label="上一页" disabled={page <= 1} onClick={() => setPage(page - 1)} type="button">上一页</button>
        {pages.map((pageNumber) => (
          <button
            aria-current={pageNumber === page ? "page" : undefined}
            className={pageNumber === page ? "active" : ""}
            key={pageNumber}
            onClick={() => setPage(pageNumber)}
            type="button"
          >
            {pageNumber}
          </button>
        ))}
        <button aria-label="下一页" disabled={page >= pageCount} onClick={() => setPage(page + 1)} type="button">下一页</button>
      </div>
      <label className="admin-page-size">
        每页
        <select onChange={(event) => setPageSize(Number(event.target.value))} value={pageSize}>
          <option value={10}>10 条</option>
          <option value={20}>20 条</option>
          <option value={50}>50 条</option>
        </select>
      </label>
    </nav>
  );
}

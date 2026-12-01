"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import type {
  DocumentClassification,
  DocumentRecord,
  PendingDocumentUpload,
} from "./admin-types";
import { AdminPagination, usePagination } from "./pagination";

const maxFileSize = 20 * 1024 * 1024;

const localizedManualNames: Record<string, string> = {
  "PUBLIC-29-R1-product-manual.md": "R1 室内配送机器人产品手册",
  "PUBLIC-30-C3-product-manual.md": "C3 室内洗地机器人产品手册",
  "PUBLIC-31-X1-product-manual.md": "X1 室内清洁机器人产品手册",
};

function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function fileTitle(filename: string) {
  return localizedManualNames[filename] ?? filename.replace(/\.[^.]+$/, "");
}

function fileDetail(filename: string) {
  return localizedManualNames[filename] ? "产品手册文件（Markdown）" : filename;
}

function documentFormat(filename: string) {
  return filename.match(/\.([^.]+)$/)?.[1]?.toUpperCase() ?? "文件";
}

function formatDocumentTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "时间未知" : date.toLocaleString("zh-CN");
}

const classificationNames: Record<DocumentClassification, string> = {
  public: "公开 · 访客和员工",
  internal: "内部 · 主管和管理员",
  confidential: "机密 · 仅管理员",
};

const stageNames: Record<string, string> = {
  queued: "排队中",
  uploaded: "已接收",
  preparing: "准备索引",
  extracting: "解析文件",
  chunking: "整理文本",
  embedding: "生成向量",
  indexing: "写入索引",
  publishing: "发布索引",
  ready: "已就绪",
  failed: "失败",
  deleting: "删除中",
};

export function DocumentsPanel({
  busy,
  documents,
  notice,
  uploadProgress,
  onDelete,
  onBulkDelete,
  onActivateVersion,
  onRetry,
  onPreview,
  onRename,
  onClearNotice,
  onReload,
  onReindex,
  onUpload,
}: {
  busy: boolean;
  documents: DocumentRecord[];
  notice: string;
  uploadProgress: { current: number; total: number } | null;
  onDelete: (document: DocumentRecord) => void;
  onBulkDelete: (documents: DocumentRecord[]) => Promise<void>;
  onActivateVersion: (document: DocumentRecord) => void;
  onRetry: (document: DocumentRecord) => void;
  onPreview: (id: string) => Promise<{ content: string; truncated: boolean }>;
  onRename: (id: string, name: string) => Promise<void>;
  onClearNotice: () => void;
  onReload: () => void;
  onReindex: () => void;
  onUpload: (files: PendingDocumentUpload[]) => Promise<number>;
}) {
  const documentPagination = usePagination(documents);
  const fileInput = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<PendingDocumentUpload[]>([]);
  const [fileError, setFileError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [previewDocument, setPreviewDocument] = useState<DocumentRecord | null>(null);
  const [previewContent, setPreviewContent] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [previewTruncated, setPreviewTruncated] = useState(false);
  const [editingDocumentId, setEditingDocumentId] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [renameError, setRenameError] = useState("");
  const [renaming, setRenaming] = useState(false);
  const previewRequestId = useRef(0);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([]);
  const uploadingRef = useRef(false);
  const selectPageRef = useRef<HTMLInputElement>(null);
  const uploadReviewPagination = usePagination(files);
  const deletableDocuments = documents.filter((document) => !["processing", "deleting"].includes(document.status));
  const deletableDocumentIds = new Set(deletableDocuments.map((document) => document.id));
  const validSelectedIds = selectedDocumentIds.filter((id) => deletableDocumentIds.has(id));
  const selectedDocuments = documents.filter((document) => validSelectedIds.includes(document.id));
  const currentPageDeletable = documentPagination.items.filter((document) => !["processing", "deleting"].includes(document.status));
  const currentPageSelectedCount = currentPageDeletable.filter((document) => validSelectedIds.includes(document.id)).length;

  useEffect(() => {
    if (selectPageRef.current) {
      selectPageRef.current.indeterminate = currentPageSelectedCount > 0 && currentPageSelectedCount < currentPageDeletable.length;
    }
  }, [currentPageDeletable.length, currentPageSelectedCount]);

  useEffect(() => {
    if (files.length === 0) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && !uploadingRef.current) setFiles([]);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [files.length]);

  useEffect(() => {
    if (!previewDocument) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        previewRequestId.current += 1;
        setPreviewDocument(null);
      }
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [previewDocument]);

  async function openPreview(document: DocumentRecord) {
    const requestId = ++previewRequestId.current;
    setPreviewDocument(document);
    setPreviewContent("");
    setPreviewError("");
    setPreviewTruncated(false);
    setPreviewLoading(true);
    try {
      const result = await onPreview(document.id);
      if (previewRequestId.current !== requestId) return;
      setPreviewContent(result.content);
      setPreviewTruncated(result.truncated);
    } catch (error) {
      if (previewRequestId.current !== requestId) return;
      setPreviewError(error instanceof Error ? error.message : "读取资料失败");
    } finally {
      if (previewRequestId.current === requestId) setPreviewLoading(false);
    }
  }

  function startRename(document: DocumentRecord) {
    setDisplayName(document.display_name);
    setRenameError("");
    setEditingDocumentId(document.id);
  }

  async function saveDisplayName(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    if (renaming) return;
    setRenameError("");
    setRenaming(true);
    try {
      await onRename(id, displayName.trim());
      setEditingDocumentId(null);
    } catch (error) {
      setRenameError(error instanceof Error ? error.message : "保存名称失败");
    } finally {
      setRenaming(false);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (selected.length === 0) return;
    onClearNotice();

    const oversized = selected.find((item) => item.size > maxFileSize);
    if (oversized) {
      setFiles([]);
      setFileError(oversized.name + " 超过 20 MB。请重新选择较小的文件。 ");
      return;
    }

    setFiles(selected.map((file) => ({ file, classification: "public" })));
    setFileError("");
  }

  function updateClassification(index: number, value: DocumentClassification) {
    setFiles((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, classification: value } : item,
      ),
    );
  }

  async function confirmUpload() {
    if (files.length === 0 || uploading) return;
    uploadingRef.current = true;
    setUploading(true);
    let submitted = 0;
    try {
      submitted = await onUpload(files);
    } finally {
      uploadingRef.current = false;
      setUploading(false);
    }
    if (submitted >= files.length) setFiles([]);
    else if (submitted > 0) setFiles((current) => current.slice(submitted));
  }

  return (
    <>
      <div className="admin-title admin-title-compact">
        <div className="admin-title-actions">
          <h1>知识资料</h1>
          <button
            className="button button-primary upload-submit"
            disabled={busy || uploading}
            onClick={() => fileInput.current?.click()}
            type="button"
          >
            {busy && uploadProgress ? `提交中 ${uploadProgress.current}/${uploadProgress.total}` : "上传资料"}
          </button>
        </div>
        <input
          accept=".pdf,.docx,.txt,.md,.csv"
          aria-hidden="true"
          className="file-input-hidden"
          id="knowledge-file-input"
          multiple
          onChange={handleFileChange}
          ref={fileInput}
          tabIndex={-1}
          type="file"
        />
      </div>
      {fileError && <p className="upload-error" role="alert">{fileError}</p>}
      {busy && uploadProgress && (
        <div className="upload-progress-compact" aria-live="polite">
          <progress max={uploadProgress.total} value={uploadProgress.current} />
          <span>正在提交 {uploadProgress.current}/{uploadProgress.total} 份到后台队列</span>
        </div>
      )}

      {files.length > 0 && (
        <div
          className="upload-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !uploading) setFiles([]);
          }}
        >
          <section
            aria-labelledby="upload-modal-title"
            aria-modal="true"
            className="upload-modal"
            role="dialog"
          >
            <div className="upload-modal-heading">
              <div>
                <p className="eyebrow">UPLOAD REVIEW</p>
                <h2 id="upload-modal-title">确认批量上传</h2>
                <p>检查文件，并为每一份资料单独设置谁可以检索。</p>
              </div>
              <button
                aria-label="关闭上传确认窗口"
                className="upload-modal-close"
                disabled={uploading}
                onClick={() => setFiles([])}
                type="button"
              >
                ×
              </button>
            </div>

            <div className="upload-modal-summary">
              <strong>{files.length} 份资料</strong>
              <span>
                总大小 {formatFileSize(files.reduce((total, item) => total + item.file.size, 0))}
              </span>
              <button
                className="text-action"
                disabled={uploading}
                onClick={() => fileInput.current?.click()}
                type="button"
              >
                重新选择
              </button>
            </div>

            <div className="upload-review-table-wrap">
              <table className="upload-review-table">
                <thead>
                  <tr>
                    <th>文件</th>
                    <th>大小</th>
                    <th>可见范围</th>
                    <th aria-label="操作" />
                  </tr>
                </thead>
                <tbody>
                  {uploadReviewPagination.items.map(({ file, classification }, index) => {
                    const fileIndex = (uploadReviewPagination.page - 1) * uploadReviewPagination.pageSize + index;
                    return <tr key={file.name + file.size + fileIndex}>
                      <td>
                          <strong title={file.name}>{fileTitle(file.name)}</strong>
                          <small>{fileDetail(file.name)}</small>
                      </td>
                      <td>{formatFileSize(file.size)}</td>
                      <td>
                        <label className="sr-only" htmlFor={"file-scope-" + index}>
                          {file.name} 的可见范围
                        </label>
                        <select
                          disabled={uploading}
                          id={"file-scope-" + index}
                          onChange={(event) =>
                            updateClassification(
                              fileIndex,
                              event.currentTarget.value as DocumentClassification,
                            )
                          }
                          value={classification}
                        >
                          {Object.entries(classificationNames).map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <button
                          aria-label={"移除 " + file.name}
                          className="upload-remove-file"
                          disabled={uploading}
                          onClick={() =>
                            setFiles((current) =>
                              current.filter((_, itemIndex) => itemIndex !== fileIndex),
                            )
                          }
                          type="button"
                        >
                          移除
                        </button>
                      </td>
                    </tr>;
                  })}
                </tbody>
              </table>
              <AdminPagination pagination={uploadReviewPagination} />
            </div>

            {busy && uploadProgress && (
              <div className="upload-modal-progress" aria-live="polite">
                <progress max={uploadProgress.total} value={uploadProgress.current} />
                <span>
                  正在提交第 {Math.min(uploadProgress.current + 1, uploadProgress.total)}/
                  {uploadProgress.total} 份
                </span>
              </div>
            )}
            {notice && !busy && (
              <p className="upload-modal-notice" role="status">
                {notice}
              </p>
            )}

            <div className="upload-modal-footer">
              <button
                className="button button-quiet"
                disabled={uploading}
                onClick={() => setFiles([])}
                type="button"
              >
                取消
              </button>
              <button
                className="button button-primary"
                disabled={busy || uploading || files.length === 0}
                onClick={() => void confirmUpload()}
                type="button"
              >
                {uploading || busy
                  ? "正在提交…"
                  : "确认并上传 " + files.length + " 份资料"}
              </button>
            </div>
          </section>
        </div>
      )}

      {previewDocument && (
        <div
          className="trace-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              previewRequestId.current += 1;
              setPreviewDocument(null);
            }
          }}
        >
          <section aria-labelledby="document-preview-title" aria-modal="true" className="trace-modal document-preview-modal" role="dialog">
            <header className="trace-modal-heading">
              <div>
                <h2 id="document-preview-title">{previewDocument.display_name}</h2>
                <p>{documentFormat(previewDocument.filename)} · 第 {previewDocument.version_number} 版</p>
              </div>
              <button aria-label="关闭预览" className="upload-modal-close" onClick={() => { previewRequestId.current += 1; setPreviewDocument(null); }} type="button">×</button>
            </header>
            <div className="trace-modal-body document-preview-body" aria-live="polite">
              {previewLoading ? <p className="trace-muted">正在读取资料…</p>
                : previewError ? <p className="trace-detail-error" role="alert">{previewError}</p>
                  : previewContent ? <>
                    {previewTruncated && <p className="document-preview-truncated">内容较长，仅显示前 120,000 个字符。</p>}
                    <pre className="document-preview-content">{previewContent}</pre>
                  </>
                    : <p className="trace-muted">这份资料没有可预览的文本内容。</p>}
            </div>
          </section>
        </div>
      )}

      <section className="admin-panel table-panel">
        <div className="panel-heading">
          <div>
            <h2>
              全部资料 <span className="count-badge">{documents.length}</span>
            </h2>
          </div>
          <div className="documents-panel-actions">
            {validSelectedIds.length > 0 && (
              <span className="selection-count" aria-live="polite">已选 {validSelectedIds.length} 份</span>
            )}
            {validSelectedIds.length < deletableDocuments.length && (
              <button
                className="button button-primary button-compact"
                onClick={() => setSelectedDocumentIds(deletableDocuments.map((document) => document.id))}
                type="button"
              >
                全选全部
              </button>
            )}
            {validSelectedIds.length > 0 && (
              <button className="button button-primary button-compact" onClick={() => setSelectedDocumentIds([])} type="button">
                清空选择
              </button>
            )}
            {validSelectedIds.length > 0 && (
              <button
                className="button button-primary button-compact bulk-delete-action"
                disabled={busy || bulkDeleting}
                onClick={async () => {
                  if (selectedDocuments.length === 0) return;
                  if (confirm(`确定删除选中的 ${selectedDocuments.length} 份资料及其索引吗？此操作不可撤销。`)) {
                    setBulkDeleting(true);
                    try {
                      await onBulkDelete(selectedDocuments);
                      setSelectedDocumentIds([]);
                    } finally {
                      setBulkDeleting(false);
                    }
                  }
                }}
                type="button"
              >
                {bulkDeleting ? "正在删除…" : "批量删除"}
              </button>
            )}
            <button
              className="button button-primary button-compact"
              disabled={busy}
              onClick={onReindex}
              type="button"
            >
              重建语义索引
            </button>
            <button className="button button-primary button-compact" onClick={onReload} type="button">
              刷新 ↻
            </button>
          </div>
        </div>
        <div className="table-scroll">
          <table className="documents-table">
            <thead>
              <tr>
                <th>
                  <label className="document-select-label">
                    <input
                      aria-label="选择当前页可删除的资料"
                      checked={currentPageDeletable.length > 0 && currentPageSelectedCount === currentPageDeletable.length}
                      disabled={bulkDeleting || currentPageDeletable.length === 0}
                      onChange={(event) => {
                        const checked = event.currentTarget.checked;
                        const pageIds = currentPageDeletable.map((document) => document.id);
                        setSelectedDocumentIds((current) => checked
                          ? Array.from(new Set([...current, ...pageIds]))
                          : current.filter((id) => !pageIds.includes(id)));
                      }}
                      ref={selectPageRef}
                      type="checkbox"
                    />
                    <span>本页</span>
                  </label>
                </th>
                <th>资料名称</th>
                <th>可见范围</th>
                <th>片段</th>
                <th>状态</th>
                <th>文件时间</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {documentPagination.items.map((document) => (
                <tr key={document.id}>
                  <td>
                    <label className="document-select-label">
                      <input
                        aria-label={`选择${document.display_name}`}
                      checked={validSelectedIds.includes(document.id)}
                        disabled={bulkDeleting || ["processing", "deleting"].includes(document.status)}
                        onChange={(event) => {
                          const checked = event.currentTarget.checked;
                          setSelectedDocumentIds((current) => checked
                            ? [...current, document.id]
                            : current.filter((id) => id !== document.id));
                        }}
                        type="checkbox"
                      />
                    </label>
                  </td>
                  <td>
                    {editingDocumentId === document.id ? (
                      <form
                        className="document-rename-form"
                        onKeyDown={(event) => {
                          if (event.key === "Escape" && !renaming) setEditingDocumentId(null);
                        }}
                        onSubmit={(event) => void saveDisplayName(event, document.id)}
                      >
                        <input
                          aria-label="显示名称"
                          autoFocus
                          disabled={renaming}
                          maxLength={200}
                          onChange={(event) => setDisplayName(event.currentTarget.value)}
                          required
                          type="text"
                          value={displayName}
                        />
                        <button className="text-action" disabled={renaming || !displayName.trim()} type="submit">保存</button>
                        <button className="text-action" disabled={renaming} onClick={() => setEditingDocumentId(null)} type="button">取消</button>
                        {renameError && <small className="error-text" role="alert">{renameError}</small>}
                      </form>
                    ) : (
                      <button className="document-title-preview" onClick={() => void openPreview(document)} type="button">{document.display_name}</button>
                    )}
                    <small>{documentFormat(document.filename)}</small>
                    <small>
                      {document.status === "ready"
                        ? document.is_current ? "当前版本" : "历史版本"
                        : document.status === "failed" ? "未发布" : "待发布"}
                      {" · "}第 {document.version_number} 版
                    </small>
                  </td>
                  <td>
                    <span className="pill neutral">
                      {document.classification === "public"
                        ? "公开"
                        : document.classification === "internal"
                          ? "内部"
                          : "机密"}
                    </span>
                  </td>
                  <td>{document.chunk_count}</td>
                  <td>
                    <span className={"pill " + document.status}>
                      {document.status === "ready"
                        ? document.is_current ? "当前版本" : "历史版本"
                        : document.status === "failed"
                          ? "失败"
                          : stageNames[document.stage] || "处理中"}
                    </span>
                    {document.error && (
                      <small className="error-text">{document.error}</small>
                    )}
                    {document.status === "failed" && (
                      <small>处理尝试 {document.attempt_count} 次</small>
                    )}
                  </td>
                  <td>
                    {document.source_modified_at ? (
                      <small>修改 {formatDocumentTime(document.source_modified_at)}</small>
                    ) : document.source_created_at ? (
                      <small>生成 {formatDocumentTime(document.source_created_at)}</small>
                    ) : (
                      <small>上传 {formatDocumentTime(document.created_at)}</small>
                    )}
                    {document.source_created_at && document.source_modified_at && (
                      <small>生成 {formatDocumentTime(document.source_created_at)}</small>
                    )}
                  </td>
                  <td>
                    <button
                      className="text-action"
                      disabled={renaming || editingDocumentId === document.id || document.status === "deleting"}
                      onClick={() => startRename(document)}
                      type="button"
                    >
                      修改名称
                    </button>{" "}
                    {document.status === "failed" && (
                      <button
                        className="text-action"
                        disabled={busy}
                        onClick={() => onRetry(document)}
                        type="button"
                      >
                        重试
                      </button>
                    )}{" "}
                    {document.status === "ready" && !document.is_current && (
                      <button
                        className="text-action"
                        disabled={busy}
                        onClick={() => onActivateVersion(document)}
                        type="button"
                      >
                        设为当前
                      </button>
                    )}{" "}
                    <button
                      className="delete-action"
                      disabled={document.status === "processing" || document.status === "deleting"}
                      onClick={() => onDelete(document)}
                      type="button"
                    >
                      删除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {documents.length === 0 && (
            <div className="empty-state">资料列表为空</div>
          )}
        </div>
        <AdminPagination pagination={documentPagination} />
      </section>
    </>
  );
}

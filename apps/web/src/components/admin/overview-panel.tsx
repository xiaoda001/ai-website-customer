import type {
  AdminTab,
  DocumentRecord,
  Evaluation,
  AdminUser,
} from "./admin-types";

export function OverviewPanel({
  docs,
  evaluation,
  onTabChange,
  users,
}: {
  docs: DocumentRecord[];
  evaluation: Evaluation | null;
  onTabChange: (tab: AdminTab) => void;
  users: AdminUser[];
}) {
  const readyDocuments = docs.filter((document) => document.status === "ready");
  const latestRun = evaluation?.last_run;

  return (
    <>
      <div className="admin-title">
        <h1>管理总览</h1>
      </div>
      <div className="admin-stat-grid">
        <article>
          <span>已索引资料</span>
          <strong>{readyDocuments.length}</strong>
        </article>
        <article>
          <span>知识片段</span>
          <strong>{evaluation?.source_chunks ?? 0}</strong>
        </article>
        <article>
          <span>员工账号</span>
          <strong>{users.length}</strong>
        </article>
        <article>
          <span>评测样本</span>
          <strong>{evaluation?.case_count ?? 0}</strong>
        </article>
      </div>

      <div className="admin-home-grid">
        <section className="admin-panel">
          <div className="panel-heading">
            <div>
              <h2>最近添加的资料</h2>
            </div>
            <button
              className="text-action"
              onClick={() => onTabChange("documents")}
              type="button"
            >
              管理资料 →
            </button>
          </div>
          {docs.slice(0, 4).map((document) => (
            <div className="mini-row" key={document.id}>
              <span className="doc-symbol">▤</span>
              <div>
                <b>{document.title}</b>
                <small>
                  {document.filename} · {document.chunk_count} 个片段
                </small>
              </div>
              <span className={`pill ${document.status}`}>
                {document.status === "ready"
                  ? "已就绪"
                  : document.status === "failed"
                    ? "失败"
                    : "处理中"}
              </span>
            </div>
          ))}
          {docs.length === 0 && <div className="empty-state">还没有资料</div>}
        </section>

        <section className="admin-panel quality-panel">
          <h2>检索评测</h2>
          <div className="quality-number">
            {latestRun
              ? `${Math.round((latestRun.passed / latestRun.total) * 100)}%`
              : "—"}
          </div>
          <button
            className="button button-primary"
            onClick={() => onTabChange("evaluation")}
            type="button"
          >
            查看评测
          </button>
        </section>
      </div>
    </>
  );
}

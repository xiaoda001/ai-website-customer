import type { Handoff } from "./admin-types";
import { AdminPagination, usePagination } from "./pagination";

export function HandoffsPanel({
  handoffs,
  onReload,
  onResolve,
}: {
  handoffs: Handoff[];
  onReload: () => void;
  onResolve: (handoff: Handoff) => void;
}) {
  const handoffPagination = usePagination(handoffs);
  const pendingCount = handoffs.filter(
    (handoff) => handoff.status === "pending",
  ).length;

  return (
    <>
      <div className="admin-title">
        <h1>人工转接</h1>
      </div>
      <section className="admin-panel table-panel">
        <div className="panel-heading">
          <div>
            <h2>
              转接请求{" "}
              <span className="count-badge">{pendingCount} 待处理</span>
            </h2>
          </div>
          <button className="text-action" onClick={onReload} type="button">
            刷新 ↻
          </button>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>提交时间</th>
                <th>称呼</th>
                <th>联系方式</th>
                <th>身份</th>
                <th>问题描述</th>
                <th>状态</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {handoffPagination.items.map((handoff) => (
                <tr key={handoff.id}>
                  <td>
                    {new Date(handoff.created_at).toLocaleString("zh-CN")}
                  </td>
                  <td>{handoff.name}</td>
                  <td>{handoff.contact}</td>
                  <td>{handoff.role_label}</td>
                  <td>{handoff.message}</td>
                  <td>
                    <span
                      className={`pill ${handoff.status === "pending" ? "processing" : "ready"}`}
                    >
                      {handoff.status === "pending" ? "待处理" : "已完成"}
                    </span>
                  </td>
                  <td>
                    <button
                      className="delete-action"
                      onClick={() => onResolve(handoff)}
                      type="button"
                    >
                      {handoff.status === "pending" ? "标记完成" : "重新打开"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {handoffs.length === 0 && (
            <div className="empty-state">目前没有人工转接请求。</div>
          )}
        </div>
        <AdminPagination pagination={handoffPagination} />
      </section>
    </>
  );
}

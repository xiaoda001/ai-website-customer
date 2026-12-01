import { useState, type FormEvent } from "react";
import type { AdminUser } from "./admin-types";
import { AdminPagination, usePagination } from "./pagination";

export function UsersPanel({
  onChangeRole,
  onCreate,
  onToggle,
  users,
  busy,
}: {
  onChangeRole: (user: AdminUser, role: string) => void;
  onCreate: (event: FormEvent<HTMLFormElement>) => Promise<boolean>;
  onToggle: (user: AdminUser) => void;
  users: AdminUser[];
  busy: boolean;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const userPagination = usePagination(users);

  async function submitCreate(event: FormEvent<HTMLFormElement>) {
    if (await onCreate(event)) setCreateOpen(false);
  }

  return (
    <>
      <div className="admin-title admin-title-actions">
        <h1>员工账号</h1>
        <button className="button button-primary" onClick={() => setCreateOpen(true)} type="button">
          创建账号
        </button>
      </div>
      {createOpen && (
        <div className="trace-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setCreateOpen(false); }}>
          <section aria-labelledby="create-user-modal-title" aria-modal="true" className="trace-modal user-create-modal" role="dialog">
            <header className="trace-modal-heading">
              <div>
                <h2 id="create-user-modal-title">创建员工账号</h2>
                <p>填写员工信息并设置初始密码。</p>
              </div>
              <button aria-label="关闭" className="upload-modal-close" disabled={busy} onClick={() => setCreateOpen(false)} type="button">×</button>
            </header>
            <div className="trace-modal-body">
              <form className="user-create-form" onSubmit={submitCreate}>
                <label>
                  登录账号
                  <input minLength={3} name="username" required />
                </label>
                <label>
                  员工姓名
                  <input name="display_name" required />
                </label>
                <label>
                  初始密码
                  <input minLength={12} name="password" required type="password" />
                </label>
                <label>
                  角色
                  <select name="role">
                    <option value="customer_service">客服专员</option>
                    <option value="supervisor">客服主管</option>
                    <option value="admin">管理员</option>
                  </select>
                </label>
                <button className="button button-primary" disabled={busy} type="submit">
                  创建账号
                </button>
              </form>
            </div>
          </section>
        </div>
      )}

      <section className="admin-panel table-panel">
        <div className="panel-heading">
          <div>
            <h2>
              账号列表 <span className="count-badge">{users.length}</span>
            </h2>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>员工</th>
                <th>登录账号</th>
                <th>角色</th>
                <th>状态</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {userPagination.items.map((user) => (
                <tr key={user.id}>
                  <td>
                    <b>{user.display_name}</b>
                  </td>
                  <td>{user.username}</td>
                  <td>
                    <select
                      aria-label={`${user.username} 的角色`}
                      className="role-select"
                      onChange={(event) =>
                        onChangeRole(user, event.target.value)
                      }
                      value={user.role}
                    >
                      <option value="customer_service">客服专员</option>
                      <option value="supervisor">客服主管</option>
                      <option value="admin">管理员</option>
                    </select>
                  </td>
                  <td>{user.active ? "正常" : "已停用"}</td>
                  <td>
                    <button
                      className="delete-action"
                      onClick={() => onToggle(user)}
                      type="button"
                    >
                      {user.active ? "停用" : "启用"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <AdminPagination pagination={userPagination} />
      </section>
    </>
  );
}

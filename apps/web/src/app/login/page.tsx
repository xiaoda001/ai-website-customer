"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { getApiUrl } from "../../lib/api-url";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const response = await fetch(`${getApiUrl()}/api/auth/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.detail || "登录失败");
      router.push(data.user.role === "admin" ? "/admin" : "/support");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "登录失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-layout">
      <div className="auth-brand-panel">
        <Link className="brand brand-light" href="/">
          <span aria-hidden="true" className="brand-mark">
            <i />
            <i />
            <i />
          </span>
          <b>云迹科技</b>
        </Link>
        <h1>
          让每一次服务
          <br />
          都有可靠依据
        </h1>
        <div className="auth-decoration">YUNJI</div>
      </div>
      <div className="auth-form-panel">
        <form className="auth-form" onSubmit={submit}>
          <h2>欢迎回来</h2>
          <label>
            账号
            <input
              autoComplete="username"
              onChange={(event) => setUsername(event.target.value)}
              required
              value={username}
            />
          </label>
          <label>
            密码
            <input
              autoComplete="current-password"
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>
          {error && <p className="form-error">{error}</p>}
          <button
            className="button button-primary auth-submit"
            disabled={busy}
            type="submit"
          >
            {busy ? "正在登录…" : "登录员工工作台"}
          </button>
          <Link className="back-link" href="/">
            ← 返回云迹科技首页
          </Link>
        </form>
      </div>
    </section>
  );
}

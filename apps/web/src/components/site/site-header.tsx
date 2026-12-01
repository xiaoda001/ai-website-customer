"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getApiUrl } from "../../lib/api-url";
import { BrandMark } from "./brand-mark";

const navigation = [
  ["首页", "/"],
  ["产品中心", "/products"],
  ["售后支持", "/support"],
  ["关于我们", "/about"],
  ["联系我们", "/contact"],
] as const;

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    fetch(`${getApiUrl()}/api/auth/me`, { credentials: "include" })
      .then((response) => response.json())
      .then((data) => setIsAdmin(data.user?.role === "admin"))
      .catch(() => setIsAdmin(false));
  }, []);

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" href="/">
            <BrandMark />
            <b>云迹科技</b>
          </Link>
          <nav className="desktop-nav">
            {navigation.map(([label, href]) => (
              <Link href={href} key={href}>
                {label}
              </Link>
            ))}
          </nav>
          <div className="header-actions">
            <Link
              className="button button-small"
              href={isAdmin ? "/admin" : "/login"}
            >
              {isAdmin ? "管理后台" : "员工登录"}
            </Link>
            <button
              aria-expanded={menuOpen}
              aria-label={menuOpen ? "关闭导航菜单" : "打开导航菜单"}
              className="menu-toggle"
              onClick={() => setMenuOpen((open) => !open)}
              type="button"
            >
              {menuOpen ? "×" : "☰"}
            </button>
          </div>
        </div>
      </header>
      <nav
        aria-label="移动端主导航"
        className={`mobile-nav ${menuOpen ? "open" : ""}`}
      >
        {navigation.map(([label, href]) => (
          <Link
            aria-current={pathname === href ? "page" : undefined}
            className={pathname === href ? "active" : undefined}
            href={href}
            key={href}
            onClick={() => setMenuOpen(false)}
          >
            {label}
            <span>→</span>
          </Link>
        ))}
      </nav>
    </>
  );
}

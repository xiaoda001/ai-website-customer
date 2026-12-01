"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ChatEntry } from "../chat/chat-entry";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");

  return (
    <>
      {!isAdminPage && <SiteHeader />}
      <main className={`page-content${isAdminPage ? " admin-page-content" : ""}`}>
        {children}
      </main>
      {!isAdminPage && <SiteFooter />}
      {!isAdminPage && <ChatEntry />}
    </>
  );
}

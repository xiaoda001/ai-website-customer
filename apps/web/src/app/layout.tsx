import type { Metadata } from "next";
import "./globals.css";
import { SiteShell } from "../components/site/site-shell";

export const metadata: Metadata = {
  title: "云迹科技 | 让清洁更简单",
  description: "云迹科技专注智能清洁电器，让清洁更简单，让生活更从容。",
};
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN">
      <body>
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}

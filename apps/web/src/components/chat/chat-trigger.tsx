"use client";

import type { ReactNode } from "react";

export function ChatTrigger({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  return (
    <button
      className={className}
      onClick={() => window.dispatchEvent(new Event("open-yunji-chat"))}
      type="button"
    >
      {children}
    </button>
  );
}

export type Citation = {
  title: string;
  excerpt: string;
  classification: string;
};
export type RelatedPage = {
  title: string;
  href: string;
};
export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  pages?: RelatedPage[];
  /** Kept for compatibility with older API responses. */
  page?: RelatedPage | null;
  handoff?: boolean;
  handoffSubmitted?: boolean;
  status?: string;
};

import type { ReactNode } from "react";

const inlinePattern = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*\n]+\*|_[^_\n]+_)/g;

function safeHref(value: string) {
  try {
    const url = new URL(value, "https://local.invalid");
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? value : null;
  } catch {
    return null;
  }
}

function inline(text: string): ReactNode[] {
  return text.split(inlinePattern).filter(Boolean).map((part, index) => {
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const href = safeHref(link[2].trim());
      return href ? <a href={href} key={index} rel="noreferrer" target="_blank">{link[1]}</a> : part;
    }
    if ((part.startsWith("**") && part.endsWith("**")) || (part.startsWith("__") && part.endsWith("__"))) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`")) return <code key={index}>{part.slice(1, -1)}</code>;
    if ((part.startsWith("*") && part.endsWith("*")) || (part.startsWith("_") && part.endsWith("_"))) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

export function MarkdownContent({ content }: { content: string }) {
  const visibleContent = content
    .replace(/[ \t]*\[S\d+\]/gi, "")
    .replace(/[ \t]*\[S\d*$/i, "");
  const lines = visibleContent.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];
  let listKind: "ul" | "ol" | null = null;
  let code: string[] | null = null;
  const flushParagraph = () => {
    if (paragraph.length) blocks.push(<p key={`p-${blocks.length}`}>{inline(paragraph.join(" "))}</p>);
    paragraph = [];
  };
  const flushList = () => {
    if (!listKind || !list.length) return;
    const items = list.map((item, index) => <li key={index}>{inline(item)}</li>);
    blocks.push(listKind === "ul" ? <ul key={`l-${blocks.length}`}>{items}</ul> : <ol key={`l-${blocks.length}`}>{items}</ol>);
    list = [];
    listKind = null;
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (code) {
      if (/^```/.test(trimmed)) {
        blocks.push(<pre key={`c-${blocks.length}`}><code>{code.join("\n")}</code></pre>);
        code = null;
      } else code.push(line);
      continue;
    }
    if (/^```/.test(trimmed)) {
      flushParagraph(); flushList(); code = [];
      continue;
    }
    if (!trimmed) { flushParagraph(); flushList(); continue; }
    const heading = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      flushParagraph(); flushList();
      const level = heading[1].length;
      const Tag = `h${level}` as "h1";
      blocks.push(<Tag key={`h-${blocks.length}`}>{inline(heading[2])}</Tag>);
      continue;
    }
    const bullet = trimmed.match(/^[-*+]\s+(.+)$/);
    const numbered = trimmed.match(/^\d+[.)]\s+(.+)$/);
    const nextKind = bullet ? "ul" : numbered ? "ol" : null;
    if (nextKind) {
      flushParagraph();
      if (listKind && listKind !== nextKind) flushList();
      listKind = nextKind;
      list.push((bullet?.[1] ?? numbered?.[1])!);
      continue;
    }
    const quote = trimmed.match(/^>\s?(.*)$/);
    if (quote) {
      flushParagraph(); flushList();
      blocks.push(<blockquote key={`q-${blocks.length}`}>{inline(quote[1])}</blockquote>);
      continue;
    }
    if (/^(---+|\*\*\*+|___+)$/.test(trimmed)) {
      flushParagraph(); flushList(); blocks.push(<hr key={`hr-${blocks.length}`} />);
      continue;
    }
    flushList(); paragraph.push(trimmed);
  }
  if (code) blocks.push(<pre key={`c-${blocks.length}`}><code>{code.join("\n")}</code></pre>);
  flushParagraph(); flushList();
  return <div className="markdown-content">{blocks}</div>;
}

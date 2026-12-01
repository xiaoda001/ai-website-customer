"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { FormEvent } from "react";
import type { ChatMessage } from "./chat-types";
import { MarkdownContent } from "./markdown-content";
import { useChat } from "./use-chat";
export default function ChatWidget({
  opened,
  setOpened,
}: {
  opened: boolean;
  setOpened: (value: boolean) => void;
}) {
  const scrollContainer = useRef<HTMLDivElement>(null);
  const chat = useChat();
  useEffect(() => {
    scrollContainer.current?.scrollTo({
      top: scrollContainer.current.scrollHeight,
      behavior: "smooth",
    });
  }, [chat.messages, opened]);
  return (
    <aside
      aria-hidden={!opened}
      className="chat-panel"
      id="chat"
      style={{ display: opened ? "flex" : "none" }}
    >
      <div className="chat-head">
        <div className="chat-avatar">云</div>
        <div>
          <strong>云迹智能客服</strong>
        </div>
        <button
          aria-label="清空对话"
          className="chat-clear"
          disabled={chat.busy || !chat.ready}
          onClick={chat.clearConversation}
          type="button"
        >
          清空
        </button>
        <button
          aria-label="关闭"
          onClick={() => setOpened(false)}
          type="button"
        >
          ×
        </button>
      </div>
      <div className="chat-messages" ref={scrollContainer}>
        {chat.messages.map((message, index) => (
          <MessageRow
            handoffError={chat.handoffError}
            handoffOpen={chat.handoffOpen}
            key={index}
            message={message}
            onHandoffOpenChange={chat.setHandoffOpen}
            onHandoffSubmit={chat.submitHandoff}
            previousMessage={chat.messages[index - 1]}
          />
        ))}
      </div>
      <form className="chat-compose" onSubmit={chat.send}>
        <input
          maxLength={4000}
          onChange={(event) => chat.setInput(event.target.value)}
          placeholder="请输入你的问题…"
          value={chat.input}
        />
        <button
          aria-label="发送"
          disabled={!chat.input.trim() || chat.busy || !chat.ready}
          type="submit"
        >
          ↑
        </button>
      </form>
      <p aria-live="polite" className="chat-memory-note">
        {chat.handoffError || `客服对话会在服务器保存 ${chat.memoryDays} 天，可随时清空。`}
      </p>
    </aside>
  );
}
function MessageRow({
  handoffError,
  handoffOpen,
  message,
  onHandoffOpenChange,
  onHandoffSubmit,
  previousMessage,
}: {
  handoffError: string;
  handoffOpen: boolean;
  message: ChatMessage;
  onHandoffOpenChange: (open: boolean) => void;
  onHandoffSubmit: (event: FormEvent<HTMLFormElement>) => void;
  previousMessage?: ChatMessage;
}) {
  return (
    <div className={`chat-row ${message.role}`}>
      <div className="chat-bubble">
        {message.content ? message.role === "assistant" ? (
          <MarkdownContent content={message.content} />
        ) : message.content : (
          <span className="typing">{message.status || "正在整理答案…"}</span>
        )}
        {message.citations && message.citations.length > 0 && (
          <div className="citations">
            <b>参考资料</b>
            {message.citations.slice(0, 3).map((citation, index) => (
              <details key={`${citation.title}-${index}`}>
                <summary>{citation.title}</summary>
                <p>{citation.excerpt}</p>
              </details>
            ))}
          </div>
        )}
        {(message.pages?.length ? message.pages : message.page ? [message.page] : []).map((page) => (
          <Link className="page-card" href={page.href} key={page.href}>
            查看相关页面 <strong>{page.title} →</strong>
          </Link>
        ))}
        {message.handoff && !message.handoffSubmitted && (
          <div className="handoff-box">
            <button
              className="handoff-open"
              onClick={() => onHandoffOpenChange(!handoffOpen)}
              type="button"
            >
              {handoffOpen ? "收起转接表单" : "联系人工客服"}
            </button>
            {handoffOpen && (
              <form className="handoff-form" onSubmit={onHandoffSubmit}>
                <input
                  maxLength={80}
                  name="name"
                  placeholder="怎么称呼你"
                  required
                />
                <input
                  maxLength={160}
                  minLength={5}
                  name="contact"
                  placeholder="手机号或邮箱"
                  required
                />
                <textarea
                  defaultValue={previousMessage?.content || ""}
                  maxLength={2000}
                  name="message"
                  placeholder="请简单描述问题"
                  required
                />
                <button type="submit">提交转接请求</button>
                {handoffError && <small>{handoffError}</small>}
              </form>
            )}
          </div>
        )}
        {message.handoff && message.handoffSubmitted && (
          <p className="handoff-note">
            转接请求已提交，客服人员会通过你留下的联系方式跟进。
          </p>
        )}
      </div>
    </div>
  );
}

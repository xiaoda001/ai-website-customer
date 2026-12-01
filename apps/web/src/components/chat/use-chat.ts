"use client";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { ChatMessage } from "./chat-types";
import { getApiUrl } from "../../lib/api-url";
const welcomeMessage: ChatMessage = {
  role: "assistant",
  content: "你好，我是云迹智能客服。可以问我产品功能、使用方法或售后服务。",
};
export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([welcomeMessage]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [handoffError, setHandoffError] = useState("");
  const [ready, setReady] = useState(false);
  const [memoryDays, setMemoryDays] = useState(7);
  const [conversationId, setConversationId] = useState("");
  const typingQueue = useRef<string[]>([]);
  const sessionRequest = useRef<Promise<{
    conversation_id: string;
    messages: ChatMessage[];
    memory_days: number;
  }> | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (!sessionRequest.current) {
      sessionRequest.current = fetch(`${getApiUrl()}/api/chat/session`, { credentials: "include" })
        .then(async (response) => {
          if (!response.ok) throw new Error("无法读取客服会话");
          return response.json();
        });
    }
    sessionRequest.current
      .then((data) => {
        if (cancelled) return;
        setConversationId(data.conversation_id || "");
        setMessages(data.messages?.length ? data.messages : [welcomeMessage]);
        setMemoryDays(data.memory_days || 7);
      })
      .catch(() => {
        if (!cancelled) setMessages([welcomeMessage]);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (typingQueue.current.length === 0) return;
      const fragment = typingQueue.current.splice(0, 2).join("");
      setMessages((current) => {
        const last = current[current.length - 1];
        if (!last || last.role !== "assistant") return current;
        return [
          ...current.slice(0, -1),
          { ...last, content: last.content + fragment, status: undefined },
        ];
      });
    }, 40);
    return () => {
      window.clearInterval(timer);
      typingQueue.current = [];
    };
  }, []);

  async function clearConversation() {
    if (busy) return;
    try {
      const response = await fetch(`${getApiUrl()}/api/chat/session`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!response.ok) throw new Error("清空对话失败，请重试。");
      const data = await response.json();
      setConversationId(data.conversation_id || "");
      setMessages([welcomeMessage]);
      setHandoffOpen(false);
      setHandoffError("");
    } catch (error) {
      setHandoffError(error instanceof Error ? error.message : "清空对话失败，请重试。");
    }
  }

  async function send(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const question = input.trim();
    if (!question || busy || !ready) return;
    typingQueue.current = [];
    setHandoffOpen(false);
    setHandoffError("");
    setMessages([
      ...messages.slice(-100),
      { role: "user", content: question },
      { role: "assistant", content: "" },
    ]);
    setInput("");
    setBusy(true);
    try {
      const response = await fetch(`${getApiUrl()}/api/chat/stream`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: question,
          conversation_id: conversationId || null,
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.detail || "暂时无法连接客服，请稍后重试。");
      }
      const reader = response.body?.getReader();
      if (!reader) throw new Error("浏览器无法读取流式回答");
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";
        for (const block of events) {
          const eventType = block.match(/^event: (.+)$/m)?.[1];
          const dataLine = block.match(/^data: (.+)$/m)?.[1];
          if (!dataLine) continue;
          const data = JSON.parse(dataLine);
          if (eventType === "session_reset") {
            setConversationId(data.conversation_id || "");
            setMessages([
              welcomeMessage,
              { role: "user", content: question },
              { role: "assistant", content: "" },
            ]);
          }
          if (eventType === "status") {
            const status =
              data.stage === "classifying"
                ? "正在判断你的需求…"
                : data.stage === "retrieving"
                ? data.total > 1
                  ? `正在查找第 ${data.current} / ${data.total} 项资料…`
                  : "正在查找相关资料…"
                : "正在生成回答…";
            updateLastMessage((message) => ({ ...message, status }));
          }
          if (eventType === "delta") {
            const text = typeof data.text === "string" ? data.text : "";
            for (const character of text) typingQueue.current.push(character);
          }
          if (eventType === "done") {
            updateLastMessage((message) => ({
              ...message,
              citations: data.citations || [],
              pages: data.pages || (data.page ? [data.page] : []),
              page: data.page,
              handoff: data.handoff,
              status: undefined,
            }));
          }
          if (eventType === "error") throw new Error(data.message);
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "客服请求失败";
      typingQueue.current = [];
      updateLastMessage((lastMessage) => ({
        ...lastMessage,
        content: message,
      }));
    } finally {
      while (typingQueue.current.length > 0) {
        await new Promise<void>((resolve) => window.setTimeout(resolve, 40));
      }
      setBusy(false);
    }
  }
  async function submitHandoff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setHandoffError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch(`${getApiUrl()}/api/support/handoffs`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          contact: form.get("contact"),
          message: form.get("message"),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "提交失败");
      updateLastMessage((message) => ({ ...message, handoffSubmitted: true }));
      setHandoffOpen(false);
    } catch (error) {
      setHandoffError(
        error instanceof Error ? error.message : "提交失败，请重试",
      );
    }
  }
  function updateLastMessage(update: (message: ChatMessage) => ChatMessage) {
    setMessages((current) =>
      current.map((message, index) =>
        index === current.length - 1 ? update(message) : message,
      ),
    );
  }
  return {
    busy,
    clearConversation,
    handoffError,
    handoffOpen,
    input,
    messages,
    memoryDays,
    ready,
    send,
    setHandoffOpen,
    setInput,
    submitHandoff,
  };
}

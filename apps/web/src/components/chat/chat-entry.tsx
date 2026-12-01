"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const ChatWidget = dynamic(() => import("./chat-widget"), {
  loading: () => null,
});
export function ChatEntry() {
  const [opened, setOpened] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  useEffect(() => {
    const openChat = () => {
      setHasOpened(true);
      setOpened(true);
    };
    const handleHashChange = () => {
      if (window.location.hash === "#chat") openChat();
    };
    window.addEventListener("open-yunji-chat", openChat);
    window.addEventListener("hashchange", handleHashChange);
    handleHashChange();
    return () => {
      window.removeEventListener("open-yunji-chat", openChat);
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, []);
  function toggleChat() {
    setHasOpened(true);
    setOpened((current) => !current);
  }
  return (
    <>
      <button
        aria-label={opened ? "关闭智能客服" : "打开智能客服"}
        className="chat-launcher"
        onClick={toggleChat}
        type="button"
      >
        {opened ? "×" : "◌"}
        <span className="chat-ping" />
      </button>
      {hasOpened && <ChatWidget opened={opened} setOpened={setOpened} />}
    </>
  );
}

"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import PasswordDialog from "@/components/PasswordDialog";
import {
  AlertIcon,
  HeartIcon,
  KeyIcon,
  RefreshIcon,
  SendIcon,
} from "@/components/icons";
import { useAccessPassword } from "@/hooks/useAccessPassword";
import {
  REPARENTING_CHAT_LIMITS,
  formatChatTime,
  type ReparentingChatMessage,
  type ReparentingChatRole,
  type ReparentingChatTurn,
} from "@/lib/reparentingChat";
import {
  clearReparentingChat,
  createId,
  readReparentingChat,
  saveReparentingChat,
} from "@/lib/storage";

const MAX_MESSAGE_LENGTH = REPARENTING_CHAT_LIMITS.maxMessageLength;

const STARTERS = [
  "今天真的好累。",
  "我被领导说了，心里堵得慌。",
  "我不知道自己怎么了。",
] as const;

type ChatPayload = { reply?: unknown; error?: string };

function makeMessage(
  role: ReparentingChatRole,
  content: string,
): ReparentingChatMessage {
  return {
    id: createId(),
    role,
    content,
    createdAt: new Date().toISOString(),
  };
}

function appendMessage(
  messages: ReparentingChatMessage[],
  role: ReparentingChatRole,
  content: string,
): ReparentingChatMessage[] {
  return [...messages, makeMessage(role, content)].slice(
    -REPARENTING_CHAT_LIMITS.maxMessages,
  );
}

/** 只取到最后一个用户消息，并按服务端上限裁剪上下文，避免长对话被 400。 */
function buildRequestHistory(
  messages: ReparentingChatMessage[],
): ReparentingChatTurn[] {
  let end = messages.length;
  while (end > 0 && messages[end - 1].role !== "user") end -= 1;

  const picked: ReparentingChatTurn[] = [];
  let total = 0;
  for (let index = end - 1; index >= 0; index -= 1) {
    const { role, content } = messages[index];
    if (picked.length >= REPARENTING_CHAT_LIMITS.maxMessages) break;
    if (total + content.length > REPARENTING_CHAT_LIMITS.maxTotalChars) break;
    picked.unshift({ role, content });
    total += content.length;
  }
  return picked;
}

export default function ReparentingPage() {
  const [hydrated, setHydrated] = useState(false);
  const {
    password,
    dialogOpen: passwordDialogOpen,
    error: passwordError,
    openDialog: openPasswordDialog,
    closeDialog: closePasswordDialog,
    submit: handlePasswordSubmit,
    invalidate: invalidatePassword,
  } = useAccessPassword();

  const [messages, setMessages] = useState<ReparentingChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pendingHistoryRef = useRef<ReparentingChatTurn[] | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect --
       首次挂载时从 LocalStorage 恢复聊天记录，属于与外部系统同步的一次性初始化，
       且必须放在 effect 里避免服务端渲染与客户端 HTML 不一致。 */
    setMessages(readReparentingChat());
    setHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveReparentingChat(messages);
  }, [hydrated, messages]);

  useEffect(() => {
    const container = scrollRef.current;
    if (!hydrated || !container) return;

    const frame = window.requestAnimationFrame(() => {
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [hydrated, loading, messages]);

  useEffect(() => {
    const textarea = inputRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
  }, [input]);

  const requestReply = useCallback(
    async (history: ReparentingChatTurn[]) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/reparenting-chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-access-password": password,
          },
          body: JSON.stringify({ messages: history }),
          signal: controller.signal,
        });

        let payload: ChatPayload = {};
        try {
          payload = (await response.json()) as ChatPayload;
        } catch {
          payload = {};
        }

        if (response.status === 401) {
          pendingHistoryRef.current = history;
          invalidatePassword(payload.error ?? "密码错误，请重新输入。");
          return;
        }

        if (!response.ok) {
          setError(payload.error ?? "刚刚没接住你的话，再试一次好吗？");
          return;
        }

        const reply = typeof payload.reply === "string" ? payload.reply.trim() : "";
        if (!reply) {
          setError("这次没有收到回复，再发一次试试？");
          return;
        }

        setMessages((current) => appendMessage(current, "assistant", reply));
      } catch {
        if (!controller.signal.aborted) {
          setError("网络好像有点不稳，再试一次好吗？");
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setLoading(false);
        }
      }
    },
    [invalidatePassword, password],
  );

  /* 密码弹窗确认后，自动补发密码失效前那条消息，不用让用户重说一遍。 */
  useEffect(() => {
    if (!password || !pendingHistoryRef.current) return;
    const history = pendingHistoryRef.current;
    pendingHistoryRef.current = null;
    void requestReply(history);
  }, [password, requestReply]);

  const sendMessage = useCallback(
    (raw: string) => {
      const content = raw.trim();
      if (!content || loading) return;

      if (content.length > MAX_MESSAGE_LENGTH) {
        setError(`一次说 ${MAX_MESSAGE_LENGTH} 字以内就好，慢慢来。`);
        return;
      }

      setError(null);
      const nextMessages = appendMessage(messages, "user", content);
      setMessages(nextMessages);
      setInput("");

      if (!password) {
        pendingHistoryRef.current = buildRequestHistory(nextMessages);
        openPasswordDialog();
        return;
      }

      void requestReply(buildRequestHistory(nextMessages));
    },
    [loading, messages, openPasswordDialog, password, requestReply],
  );

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      sendMessage(input);
    },
    [input, sendMessage],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLTextAreaElement>) => {
      if (
        event.key !== "Enter" ||
        event.shiftKey ||
        event.nativeEvent.isComposing
      ) {
        return;
      }
      event.preventDefault();
      if (!loading && input.trim()) sendMessage(input);
    },
    [input, loading, sendMessage],
  );

  const handleRetry = useCallback(() => {
    if (loading) return;

    const history = buildRequestHistory(messages);
    if (history.length === 0) {
      setError("再说一句吧，我在听。");
      return;
    }

    if (!password) {
      pendingHistoryRef.current = history;
      openPasswordDialog();
      return;
    }

    void requestReply(history);
  }, [loading, messages, openPasswordDialog, password, requestReply]);

  const handleNewChat = useCallback(() => {
    if (
      messages.length > 0 &&
      !window.confirm("开启新对话后，当前聊天记录会从本机清空。要重新开始吗？")
    ) {
      return;
    }

    pendingHistoryRef.current = null;
    const controller = abortRef.current;
    abortRef.current = null;
    controller?.abort();

    setMessages([]);
    setInput("");
    setLoading(false);
    setError(null);
    clearReparentingChat();

    window.requestAnimationFrame(() => inputRef.current?.focus());
  }, [messages.length]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  if (!hydrated) {
    return (
      <div className="flex h-[calc(100dvh-3.5rem)] flex-col items-center justify-center gap-4 bg-[#fbf4ec]">
        <div className="flex h-14 w-14 animate-pulse items-center justify-center rounded-[1.25rem] bg-[#bd6f52] text-white shadow-lg shadow-[#bd6f52]/25">
          <HeartIcon className="h-7 w-7" />
        </div>
        <p className="text-sm text-[#a58a7b]">正在为你留一盏小灯…</p>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col bg-[#fbf4ec] text-[#4f3d34]">
      <div className="mx-auto flex h-full w-full max-w-3xl flex-col px-3 sm:px-6">
        <header className="flex shrink-0 items-center justify-between gap-2 pb-3 pt-4 sm:pt-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[1.15rem] bg-gradient-to-br from-[#bd6f52] to-[#dfa184] text-white shadow-[0_12px_28px_-14px_rgba(166,94,68,0.65)] sm:h-11 sm:w-11">
              <HeartIcon className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">
                温柔再抚育
              </h1>
              <p className="truncate text-[11px] text-[#9b7c6b] sm:text-xs">
                我在呢，慢慢说，不用急
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleNewChat}
              disabled={messages.length === 0 && !input.trim() && !loading}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-[#e8d6c9] bg-white/70 px-2.5 text-xs font-semibold text-[#8f6d5c] shadow-sm transition hover:border-[#d8ab96] hover:text-[#a65e44] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#bd6f52]/20 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RefreshIcon className="h-4 w-4" />
              <span className="hidden sm:inline">开启新对话</span>
              <span className="sm:hidden">新对话</span>
            </button>
            <button
              type="button"
              onClick={openPasswordDialog}
              aria-label="设置访问密码"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e8d6c9] bg-white/70 text-[#8f6d5c] shadow-sm transition hover:border-[#d8ab96] hover:text-[#a65e44] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#bd6f52]/20 sm:w-auto sm:gap-1.5 sm:px-2.5"
            >
              <KeyIcon className="h-4 w-4" />
              <span className="hidden text-xs font-semibold sm:inline">密码</span>
            </button>
          </div>
        </header>

        <div className="mb-2 flex shrink-0 items-start gap-2 rounded-2xl border border-[#ecd9c8] bg-white/60 px-3 py-2 text-[11.5px] leading-5 text-[#7b6152] shadow-sm">
          <HeartIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#bd6f52]" />
          <p className="min-w-0">
            不用组织语言，说一句也可以。请隐去姓名、单位等信息；聊天记录只保存在本机。
          </p>
        </div>

        <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-[1.75rem] border border-b-0 border-[#eddccf] bg-[#fffaf6]/85 shadow-[0_24px_60px_-40px_rgba(120,78,55,0.5)]">
          <div className="flex shrink-0 items-center justify-between border-b border-[#f0e1d5] px-4 py-2">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#8a6a58]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500/80" />
              陪着你
            </span>
            <span className="text-[10.5px] text-[#b09a8d]">记录只存本机</span>
          </div>

          <div
            ref={scrollRef}
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-5"
          >
            {messages.length === 0 ? (
              <ChatWelcome onPick={sendMessage} disabled={loading} />
            ) : (
              <div className="space-y-4">
                <div className="text-center">
                  <span className="rounded-full bg-[#f6e8dc] px-2.5 py-1 text-[10px] text-[#a58a7b]">
                    对话会自动保存在本机
                  </span>
                </div>
                {messages.map((message) => (
                  <ChatBubble key={message.id} message={message} />
                ))}
                {loading ? <TypingBubble /> : null}
              </div>
            )}
          </div>

          <div className="shrink-0 border-t border-[#f0e1d5] bg-[#fffaf5] px-3 pb-[calc(env(safe-area-inset-bottom)_+_0.75rem)] pt-2.5 sm:px-4">
            {error ? (
              <ErrorNotice
                message={error}
                onRetry={handleRetry}
                retryDisabled={loading}
              />
            ) : null}

            <form onSubmit={handleSubmit} className="flex items-end gap-2">
              <label htmlFor="reparenting-chat-input" className="sr-only">
                输入想说的话
              </label>
              <textarea
                ref={inputRef}
                id="reparenting-chat-input"
                value={input}
                onChange={(event) => {
                  setInput(event.target.value);
                  setError(null);
                }}
                onKeyDown={handleKeyDown}
                rows={1}
                maxLength={MAX_MESSAGE_LENGTH}
                placeholder="说一句就好，我在听…"
                className="max-h-32 min-h-11 flex-1 resize-none overflow-y-auto rounded-2xl border border-[#ead8c8] bg-[#fffaf6] px-3.5 py-2.5 text-[15px] leading-6 text-[#4f3d34] outline-none transition placeholder:text-[#b7a094] focus:border-[#d28c6d] focus:bg-white focus:ring-4 focus:ring-[#d28c6d]/10"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="发送"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#bd6f52] text-white shadow-[0_12px_26px_-14px_rgba(166,94,68,0.9)] transition hover:bg-[#aa6045] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#bd6f52]/25 disabled:cursor-not-allowed disabled:bg-[#d8c6ba] disabled:shadow-none"
              >
                {loading ? <LoadingSpinner /> : <SendIcon className="h-5 w-5" />}
              </button>
            </form>

            <div className="mt-1.5 flex items-center justify-between gap-2 px-0.5 text-[10px] leading-4 text-[#b09a8d]">
              <span className="truncate">Enter 发送 · Shift + Enter 换行</span>
              <span className="shrink-0">AI 陪伴，不替代专业帮助</span>
            </div>
          </div>
        </section>
      </div>

      <PasswordDialog
        key={`password-dialog-${passwordDialogOpen ? "open" : "closed"}`}
        open={passwordDialogOpen}
        dismissible={Boolean(password)}
        initialPassword={password}
        error={passwordError}
        onCancel={closePasswordDialog}
        onSubmit={handlePasswordSubmit}
      />
    </div>
  );
}

function AssistantAvatar() {
  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#bd6f52] text-white shadow-sm">
      <HeartIcon className="h-4 w-4" />
    </div>
  );
}

function UserAvatar() {
  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#ead8c8] text-[11px] font-semibold text-[#8a5a43]">
      我
    </div>
  );
}

function ChatWelcome({
  onPick,
  disabled,
}: {
  onPick: (text: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="flex h-full min-h-[320px] flex-col justify-center gap-4">
      <div className="flex items-start gap-2.5">
        <AssistantAvatar />
        <div className="max-w-[85%] rounded-2xl rounded-tl-md border border-[#f0dfd1] bg-white px-3.5 py-2.5 text-[14px] leading-6 text-[#5b453a] shadow-sm">
          你来了呀。今天不管发生了什么，都可以慢慢说给我听。
        </div>
      </div>
      <div className="pl-11">
        <p className="mb-2 text-[11.5px] text-[#a58a7b]">
          不知道从哪说起？可以试试：
        </p>
        <div className="flex flex-wrap gap-2">
          {STARTERS.map((starter) => (
            <button
              key={starter}
              type="button"
              disabled={disabled}
              onClick={() => onPick(starter)}
              className="rounded-full border border-[#e7cbb9] bg-white/80 px-3 py-1.5 text-xs text-[#8a5a43] transition hover:border-[#d28c6d] hover:bg-[#fff1e8] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {starter}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function ChatBubble({ message }: { message: ReparentingChatMessage }) {
  const isUser = message.role === "user";

  return (
    <div className={`flex items-start gap-2.5 ${isUser ? "flex-row-reverse" : ""}`}>
      {isUser ? <UserAvatar /> : <AssistantAvatar />}
      <div
        className={`flex max-w-[82%] flex-col ${
          isUser ? "items-end" : "items-start"
        }`}
      >
        <div
          className={`whitespace-pre-wrap break-words rounded-2xl border px-3.5 py-2.5 text-[14px] leading-6 shadow-sm ${
            isUser
              ? "rounded-tr-md border-[#bd6f52] bg-[#bd6f52] text-white"
              : "rounded-tl-md border-[#f0dfd1] bg-white text-[#5b453a]"
          }`}
        >
          {message.content}
        </div>
        <time
          dateTime={message.createdAt}
          className="mt-1 px-1 text-[10px] text-[#b09a8d]"
        >
          {formatChatTime(message.createdAt)}
        </time>
      </div>
    </div>
  );
}

function TypingBubble() {
  return (
    <div className="flex items-start gap-2.5" role="status" aria-label="正在回复">
      <AssistantAvatar />
      <div className="flex items-center gap-1 rounded-2xl rounded-tl-md border border-[#f0dfd1] bg-white px-3.5 py-3 shadow-sm">
        <span className="sr-only">正在回复</span>
        {[0, 150, 300].map((delay) => (
          <span
            key={delay}
            className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#c99b84]"
            style={{ animationDelay: `${delay}ms` }}
          />
        ))}
      </div>
    </div>
  );
}

function ErrorNotice({
  message,
  onRetry,
  retryDisabled,
}: {
  message: string;
  onRetry: () => void;
  retryDisabled: boolean;
}) {
  return (
    <div
      role="alert"
      className="mb-2 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11.5px] leading-5 text-rose-800"
    >
      <AlertIcon className="h-3.5 w-3.5 shrink-0" />
      <span className="min-w-0 flex-1 break-words">{message}</span>
      <button
        type="button"
        onClick={onRetry}
        disabled={retryDisabled}
        className="shrink-0 rounded-lg bg-white/80 px-2 py-1 text-[11px] font-semibold text-rose-700 disabled:opacity-50"
      >
        重试
      </button>
    </div>
  );
}

function LoadingSpinner() {
  return (
    <span
      aria-hidden
      className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
    />
  );
}

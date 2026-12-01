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
import { useLanguage } from "@/lib/i18n";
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
  const { language, t } = useLanguage();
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
            "x-response-lang": language,
          },
          body: JSON.stringify({ messages: history, lang: language }),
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
          invalidatePassword(
            payload.error ?? t("reparenting.errors.password"),
          );
          return;
        }

        if (!response.ok) {
          setError(payload.error ?? t("reparenting.errors.failed"));
          return;
        }

        const reply = typeof payload.reply === "string" ? payload.reply.trim() : "";
        if (!reply) {
          setError(t("reparenting.errors.emptyReply"));
          return;
        }

        setMessages((current) => appendMessage(current, "assistant", reply));
      } catch {
        if (!controller.signal.aborted) {
          setError(t("reparenting.errors.network"));
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setLoading(false);
        }
      }
    },
    [invalidatePassword, language, password, t],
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
        setError(t("reparenting.errors.tooLong", { max: MAX_MESSAGE_LENGTH }));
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
    [loading, messages, openPasswordDialog, password, requestReply, t],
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
      setError(t("reparenting.errors.emptyHistory"));
      return;
    }

    if (!password) {
      pendingHistoryRef.current = history;
      openPasswordDialog();
      return;
    }

    void requestReply(history);
  }, [loading, messages, openPasswordDialog, password, requestReply, t]);

  const handleNewChat = useCallback(() => {
    if (
      messages.length > 0 &&
      !window.confirm(t("reparenting.errors.confirmNewChat"))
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
  }, [messages.length, t]);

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
        <p className="text-base text-[#a58a7b]">{t("reparenting.init")}</p>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col bg-[#fbf4ec] text-[#4f3d34]">
      <div className="mx-auto flex h-full w-full max-w-3xl flex-col px-3 sm:px-6">
        <header className="flex shrink-0 items-center justify-between gap-2 pb-2 pt-3 sm:pt-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[1.15rem] bg-gradient-to-br from-[#bd6f52] to-[#dfa184] text-white shadow-[0_12px_28px_-14px_rgba(166,94,68,0.65)] sm:h-11 sm:w-11">
              <HeartIcon className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <h1 className="truncate text-xl font-bold tracking-tight text-[#4f3d34] sm:text-2xl">
              {t("reparenting.title")}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleNewChat}
              disabled={messages.length === 0 && !input.trim() && !loading}
              className="flex h-10 items-center gap-1.5 rounded-xl border border-[#e8d6c9] bg-white/70 px-3 text-[13px] font-semibold text-[#8f6d5c] shadow-sm transition hover:border-[#d8ab96] hover:text-[#a65e44] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#bd6f52]/20 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RefreshIcon className="h-4 w-4" />
              <span className="hidden sm:inline">{t("reparenting.newChat")}</span>
              <span className="sm:hidden">{t("reparenting.newChatShort")}</span>
            </button>
            <button
              type="button"
              onClick={openPasswordDialog}
              aria-label={t("reparenting.passwordAria")}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#e8d6c9] bg-white/70 text-[#8f6d5c] shadow-sm transition hover:border-[#d8ab96] hover:text-[#a65e44] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#bd6f52]/20 sm:w-auto sm:gap-1.5 sm:px-3"
            >
              <KeyIcon className="h-4 w-4" />
              <span className="hidden text-[13px] font-semibold sm:inline">
                {t("reparenting.password")}
              </span>
            </button>
          </div>
        </header>

        <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-[1.75rem] border border-b-0 border-[#eddccf] bg-[#fffaf6]/85 shadow-[0_24px_60px_-40px_rgba(120,78,55,0.5)]">
          <div
            ref={scrollRef}
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 py-5 sm:px-5"
          >
            {messages.length === 0 ? (
              <ChatWelcome onPick={sendMessage} disabled={loading} />
            ) : (
              <div className="space-y-5">
                {messages.map((message) => (
                  <ChatBubble key={message.id} message={message} />
                ))}
                {loading ? <TypingBubble /> : null}
              </div>
            )}
          </div>

          <div className="shrink-0 border-t border-[#f0e1d5] bg-[#fffaf5] px-3 pb-[calc(env(safe-area-inset-bottom)_+_0.75rem)] pt-3 sm:px-4">
            {error ? (
              <ErrorNotice
                message={error}
                onRetry={handleRetry}
                retryDisabled={loading}
              />
            ) : null}

            <form onSubmit={handleSubmit} className="flex items-end gap-2">
              <label htmlFor="reparenting-chat-input" className="sr-only">
                {t("reparenting.inputLabel")}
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
                placeholder={t("reparenting.placeholder")}
                className="max-h-32 min-h-12 flex-1 resize-none overflow-y-auto rounded-2xl border border-[#ead8c8] bg-[#fffaf6] px-4 py-3 text-base leading-relaxed text-[#4f3d34] outline-none transition placeholder:text-[#b7a094] focus:border-[#d28c6d] focus:bg-white focus:ring-4 focus:ring-[#d28c6d]/10"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label={t("reparenting.sendAria")}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#bd6f52] text-white shadow-[0_12px_26px_-14px_rgba(166,94,68,0.9)] transition hover:bg-[#aa6045] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#bd6f52]/25 disabled:cursor-not-allowed disabled:bg-[#d8c6ba] disabled:shadow-none"
              >
                {loading ? <LoadingSpinner /> : <SendIcon className="h-5 w-5" />}
              </button>
            </form>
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
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#bd6f52] text-white shadow-sm">
      <HeartIcon className="h-4.5 w-4.5" />
    </div>
  );
}

function UserAvatar() {
  const { t } = useLanguage();

  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#ead8c8] text-xs font-semibold text-[#8a5a43]">
      {t("reparenting.userAvatar")}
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
  const { t, tList } = useLanguage();
  const starters = tList("reparenting.starters");

  return (
    <div className="flex h-full min-h-[320px] flex-col justify-center gap-5">
      <div className="flex items-start gap-2.5">
        <AssistantAvatar />
        <div className="max-w-[85%] rounded-2xl rounded-tl-md border border-[#f0dfd1] bg-white px-4 py-3 text-base leading-relaxed text-[#5b453a] shadow-sm">
          {t("reparenting.welcome")}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 pl-11">
        {starters.map((starter) => (
          <button
            key={starter}
            type="button"
            disabled={disabled}
            onClick={() => onPick(starter)}
            className="rounded-full border border-[#e7cbb9] bg-white/80 px-3.5 py-2 text-sm text-[#8a5a43] transition hover:border-[#d28c6d] hover:bg-[#fff1e8] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {starter}
          </button>
        ))}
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
          className={`whitespace-pre-wrap break-words rounded-2xl border px-4 py-3 text-base leading-relaxed shadow-sm ${
            isUser
              ? "rounded-tr-md border-[#bd6f52] bg-[#bd6f52] text-white"
              : "rounded-tl-md border-[#f0dfd1] bg-white text-[#5b453a]"
          }`}
        >
          {message.content}
        </div>
        <time
          dateTime={message.createdAt}
          className="mt-1.5 px-1 text-[11px] text-[#b09a8d]"
        >
          {formatChatTime(message.createdAt)}
        </time>
      </div>
    </div>
  );
}

function TypingBubble() {
  const { t } = useLanguage();

  return (
    <div className="flex items-start gap-2.5" role="status" aria-label={t("reparenting.typing")}>
      <AssistantAvatar />
      <div className="flex items-center gap-1 rounded-2xl rounded-tl-md border border-[#f0dfd1] bg-white px-3.5 py-3 shadow-sm">
        <span className="sr-only">{t("reparenting.typing")}</span>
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
  const { t } = useLanguage();

  return (
    <div
      role="alert"
      className="mb-2 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm leading-relaxed text-rose-800"
    >
      <AlertIcon className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1 break-words">{message}</span>
      <button
        type="button"
        onClick={onRetry}
        disabled={retryDisabled}
        className="shrink-0 rounded-lg bg-white/80 px-2.5 py-1 text-[13px] font-semibold text-rose-700 disabled:opacity-50"
      >
        {t("reparenting.retry")}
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

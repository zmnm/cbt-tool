"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import PasswordDialog from "@/components/PasswordDialog";
import {
  AlertIcon,
  ChatIcon,
  CheckIcon,
  CopyIcon,
  HeartIcon,
  KeyIcon,
  MicIcon,
  SparklesIcon,
  StopIcon,
  SunIcon,
  TrashIcon,
  VolumeIcon,
} from "@/components/icons";
import { useAccessPassword } from "@/hooks/useAccessPassword";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import {
  buildReparentingSpeech,
  buildReparentingText,
  isReparentingEmpty,
  normalizeReparenting,
  type ReparentingResult,
} from "@/lib/reparenting";
import { readReparentingDraft, saveReparentingDraft } from "@/lib/storage";
import { formatDateTime } from "@/lib/types";

const MIN_LENGTH = 10;
const MAX_LENGTH = 4000;

const EXAMPLE_TEXT =
  "今天开完会以后，我一直觉得自己说错了话。回到家还是心慌，脑子里反复出现领导皱眉的样子。我是不是又让人失望了？越想越觉得自己什么都做不好。";

type AnalyzePayload = { result?: unknown; error?: string };

/** 语音片段追加：自动补一个中文逗号，并遵守长度上限。 */
function appendTranscript(previous: string, addition: string, limit: number): string {
  const base = previous.replace(/\s+$/, "");
  if (!base) return addition.slice(0, limit);
  const separator = /[，。！？；、,.!?;:：\n]$/.test(base) ? "" : "，";
  return `${base}${separator}${addition}`.slice(0, limit);
}

function fallbackCopy(text: string): boolean {
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "0";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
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
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [result, setResult] = useState<ReparentingResult | null>(null);
  const [resultCreatedAt, setResultCreatedAt] = useState("");
  const [copied, setCopied] = useState(false);
  const pendingAnalyzeRef = useRef(false);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect --
       首次挂载时从 LocalStorage 恢复再抚育草稿，属于与外部系统同步的一次性初始化，
       且必须放在 effect 里避免服务端渲染与客户端 HTML 不一致。 */
    setText(readReparentingDraft());
    setHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => saveReparentingDraft(text), 300);
    return () => window.clearTimeout(timer);
  }, [hydrated, text]);

  const handleSpeechFinal = useCallback((transcript: string) => {
    const cleaned = transcript.trim();
    if (!cleaned) return;
    setError(null);
    setText((previous) => appendTranscript(previous, cleaned, MAX_LENGTH));
  }, []);

  const handleSpeechError = useCallback((message: string) => {
    setSpeechError(message);
  }, []);

  const {
    listening,
    interim,
    toggle: toggleSpeech,
    stop: stopListening,
  } = useSpeechRecognition({
    lang: "zh-CN",
    onFinal: handleSpeechFinal,
    onError: handleSpeechError,
  });

  const handleToggleSpeech = useCallback(() => {
    setSpeechError(null);
    toggleSpeech();
  }, [toggleSpeech]);

  const handleTtsError = useCallback((message: string) => {
    setTtsError(message);
  }, []);

  const {
    speaking,
    speak: speakText,
    stop: stopSpeaking,
  } = useSpeechSynthesis({
    lang: "zh-CN",
    rate: 0.9,
    pitch: 1.03,
    onError: handleTtsError,
  });


  const handleAnalyze = useCallback(async () => {
    stopListening();
    stopSpeaking();

    const trimmed = text.trim();
    if (trimmed.length < MIN_LENGTH) {
      setError(`请至少写下 ${MIN_LENGTH} 个字。哪怕只是一句“我今天好累”，也可以。`);
      return;
    }

    if (trimmed.length > MAX_LENGTH) {
      setError(`内容有点长（当前 ${trimmed.length} 字），请精简到 ${MAX_LENGTH} 字以内。`);
      return;
    }

    if (!password) {
      pendingAnalyzeRef.current = true;
      openPasswordDialog();
      return;
    }

    setLoading(true);
    setError(null);
    setTtsError(null);
    setCopyError(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-access-password": password,
        },
        body: JSON.stringify({ complaint: trimmed, mode: "reparenting" }),
      });

      let payload: AnalyzePayload = {};
      try {
        payload = (await response.json()) as AnalyzePayload;
      } catch {
        payload = {};
      }

      if (response.status === 401) {
        pendingAnalyzeRef.current = false;
        invalidatePassword(payload.error ?? "密码错误，请重新输入。");
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "暂时没能写出回信，请稍后重试。");
        return;
      }

      const normalized = normalizeReparenting(payload.result);
      if (isReparentingEmpty(normalized)) {
        setError("这封回信暂时是空的，请再补充一点此刻的感受后重试。");
        return;
      }

      setResult(normalized);
      setResultCreatedAt(new Date().toISOString());
      setCopied(false);

      if (window.matchMedia("(max-width: 1023px)").matches) {
        window.requestAnimationFrame(() => {
          resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
    } catch {
      setError("网络请求失败，请检查网络连接后重试。");
    } finally {
      setLoading(false);
    }
  }, [
    invalidatePassword,
    openPasswordDialog,
    password,
    stopListening,
    stopSpeaking,
    text,
  ]);

  useEffect(() => {
    if (!pendingAnalyzeRef.current || !password) return;
    pendingAnalyzeRef.current = false;
    void handleAnalyze();
  }, [handleAnalyze, password]);

  const handleToggleRead = useCallback(() => {
    if (!result) return;

    if (speaking) {
      stopSpeaking();
      return;
    }

    setTtsError(null);
    speakText(buildReparentingSpeech(result));
  }, [result, speaking, speakText, stopSpeaking]);

  const handleCopy = useCallback(async () => {
    if (!result) return;

    setCopyError(null);
    const content = buildReparentingText(result, resultCreatedAt || undefined);

    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(content);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) ok = fallbackCopy(content);

    if (!ok) {
      setCopyError("复制失败，请手动选择回信文字复制。");
      return;
    }

    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }, [result, resultCreatedAt]);

  const handleFillExample = useCallback(() => {
    stopListening();
    setText(EXAMPLE_TEXT);
    setError(null);
  }, [stopListening]);

  const handleClear = useCallback(() => {
    stopListening();
    stopSpeaking();
    setText("");
    setResult(null);
    setResultCreatedAt("");
    setError(null);
    setSpeechError(null);
    setTtsError(null);
    setCopyError(null);
    setCopied(false);
    saveReparentingDraft("");
  }, [stopListening, stopSpeaking]);

  if (!hydrated) {
    return (
      <div className="flex min-h-[calc(100dvh-3.5rem)] flex-col items-center justify-center gap-4 bg-[#fbf4ec]">
        <div className="flex h-14 w-14 animate-pulse items-center justify-center rounded-[1.25rem] bg-[#bd6f52] text-white shadow-lg shadow-[#bd6f52]/25">
          <HeartIcon className="h-7 w-7" />
        </div>
        <p className="text-sm text-[#a58a7b]">正在为你留一盏小灯…</p>
      </div>
    );
  }


  return (
    <div className="relative min-h-[calc(100dvh-3.5rem)] overflow-x-hidden bg-[#fbf4ec] text-[#4f3d34] selection:bg-[#e7b9a3]/40">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#f1d8c8]/60 blur-3xl" />
        <div className="absolute -left-28 top-64 h-64 w-64 rounded-full bg-[#f5e7cf]/70 blur-3xl" />
        <div className="absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-[#fff8f1]/80 to-transparent" />
      </div>

      <div className="relative mx-auto w-full max-w-6xl px-4 sm:px-6">
        <header className="flex items-start justify-between gap-3 pt-6 sm:pt-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[1.25rem] bg-gradient-to-br from-[#bd6f52] to-[#dfa184] text-white shadow-[0_12px_28px_-14px_rgba(166,94,68,0.65)]">
              <HeartIcon className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-semibold tracking-tight text-[#4f3d34] sm:text-xl">
                温柔再抚育
              </h1>
              <p className="mt-0.5 truncate text-xs text-[#9b7c6b] sm:text-[13px]">
                把自己重新养一遍 · 先不解决问题，只好好接住你
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openPasswordDialog}
            aria-label="设置访问密码"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e8d6c9] bg-white/70 text-[#8f6d5c] shadow-sm backdrop-blur transition hover:border-[#d8ab96] hover:text-[#a65e44] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#bd6f52]/20 sm:w-auto sm:gap-1.5 sm:px-3"
          >
            <KeyIcon className="h-4.5 w-4.5" />
            <span className="hidden text-sm font-medium sm:inline">密码</span>
          </button>
        </header>

        <main className="mt-5 grid gap-5 pb-14 lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] lg:items-start lg:gap-6">
          <div className="space-y-4">
            <div className="flex gap-2.5 rounded-2xl border border-[#ecd9c8] bg-white/65 px-3.5 py-3 text-[#7b6152] shadow-sm">
              <HeartIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#bd6f52]" />
              <p className="text-[12.5px] leading-5">
                <span className="font-semibold">这里不需要讲得有条理。</span>
                你可以只说一句“我今天好累”，也可以把委屈一股脑倒出来。请隐去姓名、单位、联系方式等可识别信息。
              </p>
            </div>

            <section className="rounded-[1.75rem] border border-[#eddccf] bg-white/80 p-4 shadow-[0_20px_50px_-32px_rgba(120,78,55,0.45)] backdrop-blur sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[#4f3d34]">此刻，你想放下什么？</h2>
                  <p className="mt-0.5 text-[11px] leading-4 text-[#a58a7b]">
                    不用组织语言，也不用先讲道理
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={handleFillExample}
                    className="flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[#a65e44] transition hover:bg-[#fff1e8]"
                  >
                    <SparklesIcon className="h-3.5 w-3.5" />
                    试试示例
                  </button>
                  <button
                    type="button"
                    onClick={handleClear}
                    disabled={text.length === 0}
                    className="flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[#b09a8d] transition hover:bg-[#f8eee6] hover:text-[#80675a] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <TrashIcon className="h-3.5 w-3.5" />
                    清空
                  </button>
                </div>
              </div>

              <label htmlFor="reparenting-complaint" className="sr-only">
                倾诉此刻的委屈或困惑
              </label>
              <textarea
                id="reparenting-complaint"
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  setError(null);
                }}
                rows={8}
                maxLength={MAX_LENGTH}
                placeholder="比如：今天开完会，我一直觉得自己说错了话。回到家还是心慌，脑子里反复出现领导皱眉的样子……（想到哪儿说到哪儿就好）"
                className="mt-3 w-full resize-y rounded-2xl border border-[#ead8c8] bg-[#fffaf6] p-3.5 text-base leading-7 text-[#4f3d34] outline-none transition placeholder:text-[#b7a094] focus:border-[#d28c6d] focus:bg-white focus:ring-4 focus:ring-[#d28c6d]/10"
              />


              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#b09a8d]">
                <span className="truncate">你不需要一次说清楚，慢慢来就好</span>
                <span className={text.length > MAX_LENGTH - 200 ? "text-rose-500" : undefined}>
                  {text.length}/{MAX_LENGTH}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleToggleSpeech}
                  aria-pressed={listening}
                  className={`flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#bd6f52]/20 ${
                    listening
                      ? "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                      : "border-[#e7c9b8] bg-[#fff4ec] text-[#a65e44] hover:bg-[#ffefe4]"
                  }`}
                >
                  {listening ? <StopIcon className="h-4 w-4" /> : <MicIcon className="h-4 w-4" />}
                  {listening ? "停止语音输入" : "语音输入"}
                </button>
                <span className="flex items-center gap-1.5 text-[11px] leading-4 text-[#b09a8d]">
                  {listening ? (
                    <>
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-500" />
                      我在听，你可以慢慢说
                    </>
                  ) : (
                    <>不方便打字时，可以直接说给我听</>
                  )}
                </span>
              </div>

              {listening ? (
                <p
                  aria-live="polite"
                  className="mt-1.5 line-clamp-2 rounded-lg bg-[#fff1e8] px-2.5 py-1.5 text-[12px] leading-5 text-[#8a5a43]"
                >
                  {interim ? `我听见了：${interim}` : "请开始说话，停顿后会自动续听…"}
                </p>
              ) : null}

              {speechError ? (
                <div
                  role="alert"
                  className="mt-1.5 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11.5px] leading-5 text-amber-900"
                >
                  <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0 break-words">{speechError}</span>
                </div>
              ) : (
                <p className="mt-1 text-[10.5px] leading-4 text-[#b09a8d]">
                  语音识别由浏览器提供，音频可能上传至浏览器厂商服务器；敏感内容建议手动输入。
                </p>
              )}

              {error ? (
                <div
                  role="alert"
                  className="mt-3 flex gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-[13px] leading-5 text-rose-700"
                >
                  <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="min-w-0 break-words">{error}</span>
                </div>
              ) : null}

              <button
                type="button"
                onClick={handleAnalyze}
                disabled={loading || text.trim().length < MIN_LENGTH}
                className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#bd6f52] text-[15px] font-semibold text-white shadow-[0_14px_30px_-16px_rgba(166,94,68,0.8)] transition hover:bg-[#aa6045] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#bd6f52]/25 disabled:cursor-not-allowed disabled:bg-[#d8c6ba] disabled:shadow-none"
              >
                {loading ? (
                  <>
                    <LoadingSpinner />
                    正在把那些委屈轻轻接住…
                  </>
                ) : (
                  <>
                    <HeartIcon className="h-5 w-5" />
                    请给我一封温柔的回信
                  </>
                )}
              </button>

              <p className="mt-3 text-center text-[11px] leading-4 text-[#b09a8d]">
                回信由大模型生成，仅作情绪陪伴与自我觉察辅助，不替代专业诊断与治疗。
              </p>
            </section>
          </div>

          <section ref={resultRef} className="min-w-0 scroll-mt-20 lg:scroll-mt-24">
            {loading ? (
              <ReparentingLoading />
            ) : result ? (
              <ReparentingLetter
                result={result}
                createdAt={resultCreatedAt}
                copied={copied}
                speaking={speaking}
                ttsError={ttsError}
                copyError={copyError}
                onToggleRead={handleToggleRead}
                onCopy={handleCopy}
              />
            ) : (
              <ReparentingEmpty />
            )}
          </section>
        </main>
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


function LoadingSpinner() {
  return (
    <span
      aria-hidden
      className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
    />
  );
}

function ReparentingLoading() {
  return (
    <div className="relative flex min-h-[420px] flex-col items-center justify-center overflow-hidden rounded-[2rem] border border-[#eddccf] bg-white/55 px-6 py-12 text-center shadow-[0_24px_60px_-40px_rgba(120,78,55,0.45)]">
      <div aria-hidden className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#f3d8ca]/50 blur-2xl" />
      <div className="relative flex h-20 w-20 items-center justify-center rounded-[1.75rem] bg-[#fff4ec] text-[#bd6f52] shadow-inner">
        <span className="absolute inset-0 animate-pulse rounded-[1.75rem] border border-[#e7bda9]" />
        <HeartIcon className="h-9 w-9 animate-pulse" />
      </div>
      <p className="mt-5 text-base font-semibold text-[#5b463b]">正在把那些委屈，轻轻接住…</p>
      <p className="mt-2 max-w-xs text-sm leading-6 text-[#9b7c6b]">
        不用着急，先陪你慢慢呼吸。回信写好以后，会在这里等你。
      </p>
      <div className="mt-5 flex gap-1.5" aria-hidden>
        <span className="h-2 w-2 animate-bounce rounded-full bg-[#d59a7f] [animation-delay:-0.3s]" />
        <span className="h-2 w-2 animate-bounce rounded-full bg-[#d59a7f] [animation-delay:-0.15s]" />
        <span className="h-2 w-2 animate-bounce rounded-full bg-[#d59a7f]" />
      </div>
    </div>
  );
}

function ReparentingEmpty() {
  return (
    <div className="relative flex min-h-[420px] flex-col items-center justify-center overflow-hidden rounded-[2rem] border border-[#eddccf] bg-white/55 px-6 py-12 text-center shadow-[0_24px_60px_-40px_rgba(120,78,55,0.45)]">
      <div aria-hidden className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#f3d8ca]/55 blur-2xl" />
      <div aria-hidden className="absolute -bottom-14 -left-10 h-40 w-40 rounded-full bg-[#f5e7cf]/80 blur-2xl" />

      <div className="relative flex h-20 w-20 items-center justify-center rounded-[1.75rem] bg-[#fff6ef] text-[#bd6f52] shadow-[inset_0_0_0_1px_rgba(231,189,169,0.5)]">
        <HeartIcon className="h-9 w-9" />
      </div>
      <h2 className="relative mt-5 text-xl font-semibold tracking-tight text-[#4f3d34]">
        这里有一盏小灯，等你把话说完
      </h2>
      <p className="relative mt-2 max-w-sm text-sm leading-7 text-[#8b7062]">
        你可以说今天受的委屈、说不出口的害怕，也可以只说一句“我有点累”。
        不用先变好，也不用证明什么，此刻的你就可以被好好接住。
      </p>
      <div className="relative mt-5 flex flex-wrap justify-center gap-2">
        <span className="rounded-full bg-[#fff3eb] px-3 py-1.5 text-[11px] font-medium text-[#a65e44]">
          不需要完美表达
        </span>
        <span className="rounded-full bg-[#f9efe2] px-3 py-1.5 text-[11px] font-medium text-[#9a714f]">
          不会被评判
        </span>
        <span className="rounded-full bg-[#f3f6ee] px-3 py-1.5 text-[11px] font-medium text-[#6f7f5a]">
          草稿只存本机
        </span>
      </div>
      <p className="relative mt-6 flex items-center gap-1.5 text-[11px] text-[#b09a8d]">
        <SunIcon className="h-3.5 w-3.5" />
        慢慢来，今天只要照顾到一点点，就已经很好了
      </p>
    </div>
  );
}


type LetterTone = "blush" | "cream" | "sand" | "peach";

const LETTER_TONES: Record<
  LetterTone,
  { card: string; icon: string; step: string }
> = {
  blush: {
    card: "border-[#f0d5cc] bg-[#fff7f3]",
    icon: "bg-[#f8ddd3] text-[#a65e44]",
    step: "text-[#c0836d]",
  },
  cream: {
    card: "border-[#eee0c9] bg-[#fffcf5]",
    icon: "bg-[#f7ebd3] text-[#a97945]",
    step: "text-[#b99767]",
  },
  sand: {
    card: "border-[#e9ddcf] bg-[#fffaf4]",
    icon: "bg-[#f1e5d6] text-[#94704f]",
    step: "text-[#b19575]",
  },
  peach: {
    card: "border-[#f0dad0] bg-[#fff8f4]",
    icon: "bg-[#fbe3d8] text-[#bd6f52]",
    step: "text-[#c58e77]",
  },
};

type LetterCardProps = {
  step: string;
  title: string;
  icon: ReactNode;
  tone: LetterTone;
  children: ReactNode;
};

function LetterCard({ step, title, icon, tone, children }: LetterCardProps) {
  const colors = LETTER_TONES[tone];

  return (
    <section
      className={`rounded-[1.75rem] border p-4 shadow-[0_18px_45px_-38px_rgba(120,78,55,0.5)] sm:p-5 ${colors.card}`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${colors.icon}`}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <p className={`text-[10px] font-semibold tracking-[0.2em] ${colors.step}`}>
            {step}
          </p>
          <h3 className="mt-0.5 text-[15px] font-semibold text-[#4f3d34]">{title}</h3>
        </div>
      </div>
      <div className="mt-3 sm:pl-[3.25rem]">{children}</div>
    </section>
  );
}


type ReparentingLetterProps = {
  result: ReparentingResult;
  createdAt: string;
  copied: boolean;
  speaking: boolean;
  ttsError: string | null;
  copyError: string | null;
  onToggleRead: () => void;
  onCopy: () => void;
};

function ReparentingLetter({
  result,
  createdAt,
  copied,
  speaking,
  ttsError,
  copyError,
  onToggleRead,
  onCopy,
}: ReparentingLetterProps) {
  const dateLabel = createdAt ? formatDateTime(createdAt) : "";
  const questions =
    result.gentle_socratic_questions.length > 0
      ? result.gentle_socratic_questions
      : ["如果愿意，我们一起看看：刚才你心里第一句话是什么？"];

  return (
    <article className="space-y-3">
      <div className="rounded-[1.75rem] border border-[#eddccf] bg-white/80 p-4 shadow-[0_18px_45px_-38px_rgba(120,78,55,0.5)] backdrop-blur sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#b17a61]">
              A letter for you
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-[#4f3d34]">
              写给此刻的你
            </h2>
            {dateLabel ? (
              <p className="mt-1 text-[11px] text-[#a58a7b]">
                {dateLabel} · 你可以慢慢读，也可以先放着
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleRead}
              aria-pressed={speaking}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-[#d9ab95] bg-[#fff3eb] px-3 text-xs font-semibold text-[#a65e44] shadow-sm transition hover:bg-[#ffebe0] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#bd6f52]/20"
            >
              {speaking ? <StopIcon className="h-4 w-4" /> : <VolumeIcon className="h-4 w-4" />}
              {speaking ? "停止朗读" : "🔊 温柔语音朗读"}
            </button>
            <button
              type="button"
              onClick={onCopy}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-[#e4d5c8] bg-white/75 px-3 text-xs font-semibold text-[#80675a] shadow-sm transition hover:border-[#d8bfae] hover:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#bd6f52]/15"
            >
              {copied ? <CheckIcon className="h-4 w-4 text-emerald-600" /> : <CopyIcon className="h-4 w-4" />}
              {copied ? "已复制" : "复制回信"}
            </button>
          </div>
        </div>

        {ttsError ? (
          <div
            role="alert"
            className="mt-3 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] leading-5 text-amber-900"
          >
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words">{ttsError}</span>
          </div>
        ) : null}

        {copyError ? (
          <div
            role="alert"
            className="mt-2 flex gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] leading-5 text-rose-700"
          >
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words">{copyError}</span>
          </div>
        ) : null}
      </div>

      <LetterCard
        step="01 · 先接住你的情绪"
        title="先让这些感受，有个地方落下"
        icon={<ChatIcon className="h-5 w-5" />}
        tone="blush"
      >
        <p className="text-[15px] leading-7 text-[#5b463b]">
          {result.warm_greeting || "我在。你可以慢慢说，不用急着把事情讲清楚。"}
        </p>
      </LetterCard>

      <LetterCard
        step="02 · 无条件的安抚"
        title="你不需要靠完美，来换一份爱"
        icon={<HeartIcon className="h-5 w-5" />}
        tone="cream"
      >
        <p className="text-[15px] leading-7 text-[#5b463b]">
          {result.unconditional_soothing ||
            "你现在的感受是真实的。这不是你的错，你不需要先变得完美，才值得被温柔对待。"}
        </p>
      </LetterCard>


      <LetterCard
        step="03 · 陪你轻轻觉察"
        title="如果愿意，我们一起轻轻看看"
        icon={<SunIcon className="h-5 w-5" />}
        tone="sand"
      >
        <ol className="space-y-3">
          {questions.map((question, index) => (
            <li key={`${index}-${question.slice(0, 12)}`} className="flex gap-2.5">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f1e5d6] text-[11px] font-semibold text-[#94704f]">
                {index + 1}
              </span>
              <p className="text-[14.5px] leading-7 text-[#5b463b]">{question}</p>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-[11.5px] leading-5 text-[#a58a7b]">
          不用急着回答，也不用现在就找到答案。愿意的时候，再把它们轻轻放在心里就好。
        </p>
      </LetterCard>

      <LetterCard
        step="04 · 给内在小孩的拥抱"
        title="此刻，只做一件很小很小的事"
        icon={<HeartIcon className="h-5 w-5" />}
        tone="peach"
      >
        <p className="text-[15px] leading-7 text-[#5b463b]">
          {result.tiny_self_care || "先把肩膀放松一点，慢慢呼一口气，再给自己倒一杯温水。"}
        </p>
        <div className="mt-3 rounded-2xl bg-white/60 px-3.5 py-3 text-[12px] leading-5 text-[#94705f]">
          不需要做到，也不需要现在就好起来。愿意的话，先把这一分钟留给自己。
        </div>
      </LetterCard>

      <p className="px-2 pt-1 text-center text-[11px] leading-5 text-[#a58a7b]">
        这封回信由 AI 生成，愿它在此刻轻轻陪你一会儿；它不能替代专业心理帮助。
        若你正处在危险中，请立刻联系可信任的人，或当地急救 / 危机干预资源。
      </p>
    </article>
  );
}


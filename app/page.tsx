"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import HistoryPanel from "@/components/HistoryPanel";
import PasswordDialog from "@/components/PasswordDialog";
import ResultView from "@/components/ResultView";
import SocraticWorkbench from "@/components/SocraticWorkbench";
import {
  AlertIcon,
  BrainIcon,
  ChatIcon,
  CheckIcon,
  HistoryIcon,
  KeyIcon,
  ListIcon,
  MicIcon,
  SparklesIcon,
  StopIcon,
  TrashIcon,
} from "@/components/icons";
import { useAccessPassword } from "@/hooks/useAccessPassword";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import {
  buildAnalysisText,
  isResultEmpty,
  normalizeAnalysis,
  type AnalysisResult,
  type HistoryEntry,
} from "@/lib/types";
import {
  HISTORY_LIMIT,
  createId,
  readDraft,
  readHistory,
  saveDraft,
  saveHistory,
  type InputMode,
} from "@/lib/storage";

const MIN_LENGTH = 10;
const MAX_LENGTH = 4000;
const GUIDED_FIELD_MAX_LENGTH = 1200;

const EXAMPLE_GUIDED = {
  situation: "上周四上午部门周会，我汇报到一半，看到领导皱眉、同事低头看手机。",
  thoughts: "我又搞砸了；他们一定觉得我很水；下次一定会被优化。",
  reactions:
    "焦虑 85 分、羞耻 70 分；手心出汗、心跳加快、肩颈发紧、连续失眠；会后回避在群里发言，周末反复改 PPT。",
};

const EXAMPLE_COMPLAINT = `来访者，女，29 岁，互联网公司产品经理（已脱敏）。近三个月反复失眠、心悸，担心自己在周会上汇报时「说错话被看穿能力不行」。
情境：上周四部门周会，汇报到一半看到领导皱眉、同事低头看手机。
自动思维：「我又搞砸了」「他们一定觉得我很水」「下次一定会被优化」。
情绪：焦虑 85 分，羞耻 70 分；身体：手心出汗、心跳加快、肩颈发紧。
行为：匆匆结束汇报，会后反复回看聊天记录，回避在群里发言，周末反复改 PPT。`;

type Toast = { id: number; message: string };

type AnalyzePayload = { result?: unknown; error?: string };

type GuidedFieldKey = "situation" | "thoughts" | "reactions";
type ActiveFieldKey = GuidedFieldKey | "free";
type GuidedValues = Record<GuidedFieldKey, string>;

const FIELD_LABELS: Record<ActiveFieldKey, string> = {
  situation: "触发情景",
  thoughts: "脑海里的想法",
  reactions: "情绪与身心反应",
  free: "自由口述",
};

function composeGuidedComplaint(values: GuidedValues): string {
  const sections: Array<[string, string]> = [
    ["触发情景（发生了什么）", values.situation],
    ["脑海里的想法（自动思维）", values.thoughts],
    ["情绪与身心反应（症状）", values.reactions],
  ];

  return sections
    .map(([label, value]) => [label, value.trim()] as const)
    .filter(([, value]) => value.length > 0)
    .map(([label, value]) => `【${label}】\n${value}`)
    .join("\n\n");
}

function composeComplaint(
  mode: InputMode,
  freeText: string,
  values: GuidedValues,
): string {
  return mode === "guided" ? composeGuidedComplaint(values) : freeText.trim();
}

/** 只统计用户真正输入的字数，避免结构化标签凑够最小长度。 */
function countContentChars(mode: InputMode, freeText: string, values: GuidedValues): number {
  if (mode === "free") return freeText.trim().length;
  return [values.situation, values.thoughts, values.reactions].reduce(
    (total, value) => total + value.trim().length,
    0,
  );
}

/** 语音片段追加：自动补一个中文逗号，并遵守字段长度上限。 */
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

export default function Home() {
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
  const [inputMode, setInputMode] = useState<InputMode>("guided");
  const [situation, setSituation] = useState("");
  const [thoughts, setThoughts] = useState("");
  const [reactions, setReactions] = useState("");
  const [freeText, setFreeText] = useState("");
  const [activeField, setActiveField] = useState<ActiveFieldKey>("situation");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [resultCreatedAt, setResultCreatedAt] = useState("");
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [socraticOpen, setSocraticOpen] = useState(false);
  const [socraticSeed, setSocraticSeed] = useState("");
  const [socraticSession, setSocraticSession] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const pendingAnalyzeRef = useRef(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect --
       首次挂载时需要从 LocalStorage 恢复草稿与历史，属于与外部系统同步的一次性初始化，
       且必须放在 effect 里避免服务端渲染与客户端 HTML 不一致。 */
    const draft = readDraft();
    setInputMode(draft.mode);
    setSituation(draft.situation);
    setThoughts(draft.thoughts);
    setReactions(draft.reactions);
    setFreeText(draft.freeText);
    setActiveField(draft.mode === "free" ? "free" : "situation");
    setHistory(readHistory());
    setHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      saveDraft({ mode: inputMode, situation, thoughts, reactions, freeText });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [freeText, hydrated, inputMode, reactions, situation, thoughts]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const guidedValues = useMemo<GuidedValues>(
    () => ({ situation, thoughts, reactions }),
    [situation, thoughts, reactions],
  );

  const complaint = useMemo(
    () => composeComplaint(inputMode, freeText, guidedValues),
    [freeText, guidedValues, inputMode],
  );

  const contentChars = useMemo(
    () => countContentChars(inputMode, freeText, guidedValues),
    [freeText, guidedValues, inputMode],
  );

  const activeFieldLabel = FIELD_LABELS[activeField];

  const appendToActiveField = useCallback(
    (text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      setError(null);

      if (activeField === "situation") {
        setSituation((previous) => appendTranscript(previous, cleaned, GUIDED_FIELD_MAX_LENGTH));
      } else if (activeField === "thoughts") {
        setThoughts((previous) => appendTranscript(previous, cleaned, GUIDED_FIELD_MAX_LENGTH));
      } else if (activeField === "reactions") {
        setReactions((previous) => appendTranscript(previous, cleaned, GUIDED_FIELD_MAX_LENGTH));
      } else {
        setFreeText((previous) => appendTranscript(previous, cleaned, MAX_LENGTH));
      }
    },
    [activeField],
  );

  const handleSpeechFinal = useCallback(
    (text: string) => {
      appendToActiveField(text);
    },
    [appendToActiveField],
  );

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

  const copyText = useCallback(
    async (text: string, message = "已复制到剪贴板"): Promise<boolean> => {
      if (!text.trim()) {
        setToast({ id: Date.now(), message: "暂无可复制的内容" });
        return false;
      }

      let ok = false;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
          ok = true;
        }
      } catch {
        ok = false;
      }
      if (!ok) ok = fallbackCopy(text);

      setToast({ id: Date.now(), message: ok ? message : "复制失败，请手动选择文本复制" });
      return ok;
    },
    [],
  );

  const handleAnalyze = useCallback(async () => {
    stopListening();
    const trimmed = complaint.trim();

    if (contentChars < MIN_LENGTH) {
      setError(
        inputMode === "guided"
          ? `请至少填写 ${MIN_LENGTH} 个字：先描述发生了什么，再补充当时的想法与情绪反应。`
          : `请至少输入 ${MIN_LENGTH} 个字，描述具体情境、想法与感受。`,
      );
      return;
    }

    if (trimmed.length > MAX_LENGTH) {
      setError(`内容过长（当前 ${trimmed.length} 字），请精简到 ${MAX_LENGTH} 字以内后重试。`);
      return;
    }

    if (!password) {
      pendingAnalyzeRef.current = true;
      openPasswordDialog();
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-access-password": password,
        },
        body: JSON.stringify({ complaint: trimmed, mode: "cbt" }),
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
        setError(payload.error ?? "分析失败，请稍后重试。");
        return;
      }

      const normalized = normalizeAnalysis(payload.result);
      if (isResultEmpty(normalized)) {
        setError("模型返回内容为空，请补充更详细的情境与想法后重试。");
        return;
      }

      const createdAt = new Date().toISOString();
      setResult(normalized);
      setResultCreatedAt(createdAt);
      setCopiedAll(false);

      const entry: HistoryEntry = {
        id: createId(),
        createdAt,
        complaint: trimmed,
        result: normalized,
      };
      setHistory((previous) => {
        const next = [entry, ...previous].slice(0, HISTORY_LIMIT);
        saveHistory(next);
        return next;
      });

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
    complaint,
    contentChars,
    inputMode,
    invalidatePassword,
    openPasswordDialog,
    password,
    stopListening,
  ]);

  useEffect(() => {
    if (!pendingAnalyzeRef.current || !password) return;
    pendingAnalyzeRef.current = false;
    void handleAnalyze();
  }, [password, handleAnalyze]);

  const handleCopyAll = useCallback(async () => {
    if (!result) return;
    const ok = await copyText(
      buildAnalysisText(complaint, result, resultCreatedAt || undefined),
      "已复制完整笔记",
    );
    if (ok) {
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 2000);
    }
  }, [complaint, copyText, result, resultCreatedAt]);

  const handleFillExample = useCallback(() => {
    stopListening();
    setError(null);
    if (inputMode === "guided") {
      setSituation(EXAMPLE_GUIDED.situation);
      setThoughts(EXAMPLE_GUIDED.thoughts);
      setReactions(EXAMPLE_GUIDED.reactions);
    } else {
      setFreeText(EXAMPLE_COMPLAINT);
    }
  }, [inputMode, stopListening]);

  const handleClearComplaint = useCallback(() => {
    stopListening();
    setSituation("");
    setThoughts("");
    setReactions("");
    setFreeText("");
    setActiveField(inputMode === "free" ? "free" : "situation");
    setResult(null);
    setResultCreatedAt("");
    setError(null);
    setCopiedAll(false);
    saveDraft({ mode: inputMode, situation: "", thoughts: "", reactions: "", freeText: "" });
  }, [inputMode, stopListening]);

  const handleDeleteEntry = useCallback((id: string) => {
    setHistory((previous) => {
      const next = previous.filter((entry) => entry.id !== id);
      saveHistory(next);
      return next;
    });
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    saveHistory([]);
  }, []);

  /** 打开独立深挖工作台；传入自动思维时预填并开始一次新的工作台会话。 */
  const handleOpenSocratic = useCallback(
    (thought = "") => {
      stopListening();
      const seed = thought.trim();
      if (seed) {
        setSocraticSeed(seed);
        setSocraticSession((current) => current + 1);
      } else {
        setSocraticSeed("");
      }
      setSocraticOpen(true);
    },
    [stopListening],
  );

  const handleCloseSocratic = useCallback(() => {
    setSocraticOpen(false);
    setSocraticSeed("");
  }, []);

  const handleModeChange = useCallback(
    (mode: InputMode) => {
      if (mode === inputMode) return;
      stopListening();
      setInputMode(mode);
      setActiveField(mode === "free" ? "free" : "situation");
      setError(null);
    },
    [inputMode, stopListening],
  );

  const handleSelectEntry = useCallback(
    (entry: HistoryEntry) => {
      stopListening();
      setInputMode("free");
      setFreeText(entry.complaint.slice(0, MAX_LENGTH));
      setSituation("");
      setThoughts("");
      setReactions("");
      setActiveField("free");
      setResult(entry.result);
      setResultCreatedAt(entry.createdAt);
      setError(null);
      setCopiedAll(false);
      setHistoryOpen(false);
      if (window.matchMedia("(max-width: 1023px)").matches) {
        window.requestAnimationFrame(() => {
          resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
    },
    [stopListening],
  );

  if (!hydrated) {
    return (
      <div className="flex min-h-[calc(100dvh-3.5rem)] flex-col items-center justify-center gap-4 bg-slate-50">
        <div className="flex h-14 w-14 animate-pulse items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg shadow-teal-600/25">
          <BrainIcon className="h-7 w-7" />
        </div>
        <p className="text-sm text-slate-400">正在初始化工作区…</p>
      </div>
    );
  }


  return (
    <div className="relative min-h-[calc(100dvh-3.5rem)] overflow-x-hidden bg-slate-50 pb-32 text-slate-900 lg:pb-10">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-teal-100/70 via-sky-50/50 to-transparent"
        aria-hidden
      />

      <div className="relative mx-auto w-full max-w-6xl px-4 sm:px-6">
        <header className="flex items-start justify-between gap-3 pt-6 sm:pt-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg shadow-teal-600/25">
              <BrainIcon className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
                CBT 认知概念化助手
              </h1>
              <p className="mt-0.5 truncate text-xs text-slate-500 sm:text-[13px]">
                督导师视角 · 结构化概念化 · 数据仅存本机
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="relative flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white/80 px-3 text-sm font-medium text-slate-600 shadow-sm backdrop-blur transition hover:border-teal-200 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20"
            >
              <HistoryIcon className="h-4.5 w-4.5" />
              历史
              {history.length > 0 ? (
                <span className="ml-0.5 rounded-full bg-teal-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                  {history.length}
                </span>
              ) : null}
            </button>
            <button
              type="button"
              onClick={openPasswordDialog}
              aria-label="设置访问密码"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white/80 text-slate-600 shadow-sm backdrop-blur transition hover:border-teal-200 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20 sm:w-auto sm:gap-1.5 sm:px-3"
            >
              <KeyIcon className="h-4.5 w-4.5" />
              <span className="hidden text-sm font-medium sm:inline">密码</span>
            </button>
          </div>
        </header>

        <main className="mt-5 grid gap-5 pb-2 lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] lg:items-start lg:gap-6">
          <div className="space-y-4">
            <div className="flex gap-2.5 rounded-2xl border border-amber-200/70 bg-amber-50/80 px-3.5 py-3 text-amber-900 shadow-sm">
              <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="text-[12.5px] leading-5">
                <span className="font-semibold">隐私脱敏提醒：</span>
                请隐去姓名、单位、住址、联系方式等可识别信息。文字内容仅发送至你配置的模型服务，历史记录只保存在本机浏览器；语音识别由浏览器提供，详见输入区说明。
              </p>
            </div>

            <section className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm shadow-slate-200/50 backdrop-blur sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-900">脱敏临床材料</h2>
                  <p className="mt-0.5 truncate text-[11px] leading-4 text-slate-400">
                    结构化填写，或直接粘贴杂乱的录音转写
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={handleFillExample}
                    className="flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-teal-700 transition hover:bg-teal-50"
                  >
                    <SparklesIcon className="h-3.5 w-3.5" />
                    填入示例
                  </button>
                  <button
                    type="button"
                    onClick={handleClearComplaint}
                    disabled={contentChars === 0}
                    className="flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <TrashIcon className="h-3.5 w-3.5" />
                    清空
                  </button>
                </div>
              </div>

              <div
                role="tablist"
                aria-label="输入模式"
                onKeyDown={(event) => {
                  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                  event.preventDefault();
                  handleModeChange(inputMode === "guided" ? "free" : "guided");
                }}
                className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  id="guided-input-tab"
                  aria-selected={inputMode === "guided"}
                  aria-controls="guided-input-panel"
                  onClick={() => handleModeChange("guided")}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold transition ${
                    inputMode === "guided"
                      ? "bg-white text-teal-700 shadow-sm"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <ListIcon className="h-4 w-4" />
                  结构化引导
                </button>
                <button
                  type="button"
                  role="tab"
                  id="free-input-tab"
                  aria-selected={inputMode === "free"}
                  aria-controls="free-input-panel"
                  onClick={() => handleModeChange("free")}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold transition ${
                    inputMode === "free"
                      ? "bg-white text-teal-700 shadow-sm"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <ChatIcon className="h-4 w-4" />
                  自由口述 / 长文
                </button>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleToggleSpeech}
                  aria-pressed={listening}
                  className={`flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20 ${
                    listening
                      ? "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                      : "border-teal-200 bg-teal-50/70 text-teal-700 hover:bg-teal-50"
                  }`}
                >
                  {listening ? <StopIcon className="h-4 w-4" /> : <MicIcon className="h-4 w-4" />}
                  {listening ? "停止语音输入" : "语音输入"}
                </button>
                <span className="flex items-center gap-1.5 text-[11px] leading-4 text-slate-400">
                  {listening ? (
                    <>
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-500" />
                      正在聆听，结果追加到「{activeFieldLabel}」
                    </>
                  ) : (
                    <>识别结果将追加到「{activeFieldLabel}」</>
                  )}
                </span>
              </div>

              {listening ? (
                <p
                  aria-live="polite"
                  className="mt-1.5 line-clamp-2 rounded-lg bg-teal-50/70 px-2.5 py-1.5 text-[12px] leading-5 text-teal-800"
                >
                  {interim ? `识别中：${interim}` : "请开始说话，停顿后会自动续听…"}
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
                <p className="mt-1 text-[10.5px] leading-4 text-slate-400">
                  语音识别由浏览器提供，音频可能上传至浏览器厂商服务器；敏感内容建议手动输入。
                </p>
              )}

              <div className="mt-3 space-y-2.5">
                {inputMode === "guided" ? (
                  <div
                    id="guided-input-panel"
                    role="tabpanel"
                    aria-labelledby="guided-input-tab"
                    className="space-y-2.5"
                  >
                    <GuidedField
                      id="guided-situation"
                      index="1"
                      label="触发情景"
                      hint="发生了什么"
                      placeholder="如：上周四上午部门周会，我汇报到一半，看到领导皱眉、同事低头看手机。"
                      value={situation}
                      onChange={setSituation}
                      onFocus={() => setActiveField("situation")}
                      rows={3}
                    />
                    <GuidedField
                      id="guided-thoughts"
                      index="2"
                      label="脑海里的想法"
                      hint="自动思维，第一人称"
                      placeholder="如：我又搞砸了／他们一定觉得我很水／下次肯定被优化。"
                      value={thoughts}
                      onChange={setThoughts}
                      onFocus={() => setActiveField("thoughts")}
                      rows={3}
                    />
                    <GuidedField
                      id="guided-reactions"
                      index="3"
                      label="情绪与身心反应"
                      hint="评分 / 身体 / 行为"
                      placeholder="如：焦虑 85 分、羞耻 70 分；手心出汗、心跳加快、失眠；会后回避发言。"
                      value={reactions}
                      onChange={setReactions}
                      onFocus={() => setActiveField("reactions")}
                      rows={3}
                    />
                  </div>
                ) : (
                  <div
                    id="free-input-panel"
                    role="tabpanel"
                    aria-labelledby="free-input-tab"
                  >
                    <textarea
                      id="free-complaint"
                      value={freeText}
                      onChange={(event) => setFreeText(event.target.value)}
                      onFocus={() => setActiveField("free")}
                      rows={9}
                      maxLength={MAX_LENGTH}
                      placeholder="直接粘贴杂乱的对话记录、语音转写或口语流水账即可，无需整理。例如：唉我也不知道从哪说起，就是上周开会的时候……（模型会先剥离噪音，再提炼情境、自动思维与信念）"
                      className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-base leading-7 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-400 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
                    />
                  </div>
                )}
              </div>

              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="truncate">
                  {inputMode === "guided"
                    ? "不确定的项可留空，模型会标注「待澄清」"
                    : "无需整理，越具体越好：人物、原话、情绪强度、行为"}
                </span>
                <span className={contentChars > MAX_LENGTH - 200 ? "text-rose-500" : undefined}>
                  {contentChars}/{MAX_LENGTH}
                </span>
              </div>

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
                disabled={loading || contentChars < MIN_LENGTH}
                className="mt-4 hidden h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-600 text-[15px] font-semibold text-white shadow-lg shadow-teal-600/25 transition hover:bg-teal-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/30 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none lg:flex"
              >
                {loading ? (
                  <>
                    <LoadingSpinner />
                    正在生成认知概念化…
                  </>
                ) : (
                  <>
                    <SparklesIcon className="h-5 w-5" />
                    开始 CBT 结构化分析
                  </>
                )}
              </button>

              <p className="mt-3 hidden text-center text-[11px] leading-4 text-slate-400 lg:block">
                结果由大模型生成，仅作教学与督导辅助，不替代临床诊断。
              </p>
            </section>
          </div>

          <section ref={resultRef} className="min-w-0 scroll-mt-20 lg:scroll-mt-24">
            {loading ? (
              <LoadingPanel />
            ) : result ? (
              <ResultView
                result={result}
                createdAt={resultCreatedAt}
                copiedAll={copiedAll}
                onCopyAll={handleCopyAll}
                onCopy={copyText}
                onDeepDive={handleOpenSocratic}
              />
            ) : (
              <EmptyPanel />
            )}
          </section>
        </main>
      </div>

      <button
        type="button"
        onClick={() => handleOpenSocratic()}
        aria-label="打开箭头向下与苏格拉底深挖工作台"
        className="fixed bottom-[calc(env(safe-area-inset-bottom)_+_6.5rem)] right-3 z-[45] flex h-14 items-center gap-2 rounded-2xl bg-gradient-to-br from-teal-600 via-teal-700 to-cyan-800 px-3.5 text-left text-white shadow-xl shadow-teal-900/25 ring-1 ring-white/20 transition hover:-translate-y-0.5 hover:shadow-2xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/30 active:translate-y-0 lg:bottom-8 lg:right-8 lg:h-12 lg:px-4"
      >
        <span className="text-xl leading-none" aria-hidden>
          🎯
        </span>
        <span className="text-[12px] font-bold leading-tight">
          箭头向下 / 苏格拉底深挖
          <span className="mt-0.5 block text-[10px] font-normal text-teal-50/80">
            随时深挖一句自动思维
          </span>
        </span>
      </button>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/90 px-4 pb-[calc(env(safe-area-inset-bottom)_+_0.75rem)] pt-3 shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.18)] backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={handleAnalyze}
          disabled={loading || contentChars < MIN_LENGTH}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-teal-600 text-base font-semibold text-white shadow-lg shadow-teal-600/25 transition active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
        >
          {loading ? (
            <>
              <LoadingSpinner />
              正在生成认知概念化…
            </>
          ) : (
            <>
              <SparklesIcon className="h-5 w-5" />
              开始 CBT 结构化分析
            </>
          )}
        </button>
        <p className="mt-2 text-center text-[10.5px] leading-4 text-slate-400">
          结果由大模型生成，仅作教学与督导辅助，不替代临床诊断
        </p>
      </div>

      <SocraticWorkbench
        key={`socratic-${socraticSession}`}
        open={socraticOpen}
        initialThought={socraticSeed}
        password={password}
        keyboardDisabled={passwordDialogOpen}
        onClose={handleCloseSocratic}
        onRequestPassword={openPasswordDialog}
        onInvalidPassword={invalidatePassword}
        onCopy={copyText}
      />

      <PasswordDialog
        key={`password-dialog-${passwordDialogOpen ? "open" : "closed"}`}
        open={passwordDialogOpen}
        dismissible={Boolean(password)}
        initialPassword={password}
        error={passwordError}
        onCancel={closePasswordDialog}
        onSubmit={handlePasswordSubmit}
      />

      <HistoryPanel
        key={`history-${historyOpen ? "open" : "closed"}`}
        open={historyOpen}
        entries={history}
        onClose={() => setHistoryOpen(false)}
        onSelect={handleSelectEntry}
        onDelete={handleDeleteEntry}
        onClear={handleClearHistory}
      />

      {toast ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-28 z-[80] flex justify-center px-4 lg:bottom-8">
          <div className="flex items-center gap-2 rounded-full bg-slate-900/90 px-4 py-2 text-[13px] font-medium text-white shadow-xl">
            <CheckIcon className="h-4 w-4 text-teal-300" />
            {toast.message}
          </div>
        </div>
      ) : null}
    </div>
  );
}

type GuidedFieldProps = {
  id: string;
  index: string;
  label: string;
  hint: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onFocus: () => void;
  rows: number;
};

function GuidedField({
  id,
  index,
  label,
  hint,
  placeholder,
  value,
  onChange,
  onFocus,
  rows,
}: GuidedFieldProps) {
  const count = value.trim().length;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 transition focus-within:border-teal-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-teal-500/10">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="flex min-w-0 items-center gap-1.5 text-[12.5px] font-semibold text-slate-700"
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-100 text-[10px] font-bold text-teal-700">
            {index}
          </span>
          <span className="truncate">{label}</span>
          <span className="hidden truncate text-[10.5px] font-normal text-slate-400 sm:inline">
            {hint}
          </span>
        </label>
        <span
          className={`shrink-0 text-[10.5px] ${
            count > GUIDED_FIELD_MAX_LENGTH - 120 ? "text-rose-500" : "text-slate-400"
          }`}
        >
          {count}/{GUIDED_FIELD_MAX_LENGTH}
        </span>
      </div>
      <textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={onFocus}
        rows={rows}
        maxLength={GUIDED_FIELD_MAX_LENGTH}
        placeholder={placeholder}
        className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[14px] leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-400"
      />
    </div>
  );
}

function LoadingSpinner({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
    />
  );
}

function LoadingPanel() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="flex items-center gap-3 rounded-2xl border border-teal-200/70 bg-teal-50/70 px-4 py-3.5 text-teal-800">
        <LoadingSpinner />
        <div className="min-w-0">
          <p className="text-sm font-semibold">正在进行认知概念化…</p>
          <p className="mt-0.5 text-xs text-teal-700/70">通常需要 10–30 秒，请保持页面开启</p>
        </div>
      </div>

      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5"
        >
          <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
          <div className="mt-3 space-y-2">
            <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
            <div className="h-3 w-[88%] animate-pulse rounded bg-slate-100" />
            <div className="h-3 w-[64%] animate-pulse rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyPanel() {
  const sections = ["触发事件", "自动思维", "认知扭曲", "中间信念", "核心信念", "治疗策略"];

  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/90 bg-white/70 px-6 py-12 text-center shadow-sm lg:min-h-[560px]">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <BrainIcon className="h-7 w-7" />
      </div>
      <h2 className="mt-4 text-[15px] font-semibold text-slate-700">等待生成概念化</h2>
      <p className="mt-1.5 max-w-xs text-[13px] leading-6 text-slate-400">
        按引导填写三段信息，或直接粘贴杂乱的语音转写，再点击「开始 CBT 结构化分析」。模型会先清理口语噪音，再输出以下内容。
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-1.5">
        {sections.map((label) => (
          <span
            key={label}
            className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500"
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

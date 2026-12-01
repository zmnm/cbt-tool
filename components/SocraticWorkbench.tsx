"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertIcon,
  ArrowDownIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  SparklesIcon,
  StopIcon,
  VolumeIcon,
} from "./icons";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import type { SocraticArchivePayload } from "@/lib/cases";
import { formatDateTime } from "@/lib/types";
import { useLanguage } from "@/lib/i18n";
import {
  MAX_CONTEXT_LENGTH,
  MAX_THOUGHT_LENGTH,
  MIN_THOUGHT_LENGTH,
  buildSocraticSpeech,
  buildSocraticText,
  isSocraticEmpty,
  normalizeSocratic,
  type SocraticResult,
} from "@/lib/socratic";

type SocraticWorkbenchProps = {
  open: boolean;
  initialThought: string;
  password: string;
  /** 密码弹窗打开时，避免 Esc 同时关闭两层弹窗 */
  keyboardDisabled?: boolean;
  onClose: () => void;
  onRequestPassword: () => void;
  onInvalidPassword: (message?: string | null) => void;
  onCopy: (text: string, message?: string) => Promise<boolean>;
  onArchiveResult?: (payload: SocraticArchivePayload) => void;
};

type SocraticPayload = { result?: unknown; error?: string };

export default function SocraticWorkbench({
  open,
  initialThought,
  password,
  keyboardDisabled = false,
  onClose,
  onRequestPassword,
  onInvalidPassword,
  onCopy,
  onArchiveResult,
}: SocraticWorkbenchProps) {
  const { language, t, speechLang } = useLanguage();
  const [thought, setThought] = useState(initialThought);
  const [context, setContext] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SocraticResult | null>(null);
  const [resultCreatedAt, setResultCreatedAt] = useState("");
  const [resultThought, setResultThought] = useState("");
  const [resultContext, setResultContext] = useState("");
  const [copied, setCopied] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const { speaking, speak, stop } = useSpeechSynthesis({
    lang: speechLang,
    rate: 0.92,
    pitch: 1.01,
    messages: {
      unsupported: t("speechSynthesis.unsupported"),
      empty: t("speechSynthesis.empty"),
      interrupted: t("speechSynthesis.interrupted"),
      startFailed: t("speechSynthesis.startFailed"),
    },
    onError: setTtsError,
  });

  const handleClose = useCallback(() => {
    stop();
    onClose();
  }, [onClose, stop]);

  useEffect(() => {
    if (!open || keyboardDisabled) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleClose, keyboardDisabled, open]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2200);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleSubmit = useCallback(async () => {
    const trimmed = thought.trim();
    if (trimmed.length < MIN_THOUGHT_LENGTH) {
      setError(
        t("cbt.socratic.errors.minThought", { min: MIN_THOUGHT_LENGTH }),
      );
      return;
    }
    if (trimmed.length > MAX_THOUGHT_LENGTH) {
      setError(
        t("cbt.socratic.errors.thoughtTooLong", { max: MAX_THOUGHT_LENGTH }),
      );
      return;
    }
    if (context.trim().length > MAX_CONTEXT_LENGTH) {
      setError(
        t("cbt.socratic.errors.contextTooLong", { max: MAX_CONTEXT_LENGTH }),
      );
      return;
    }
    if (!password) {
      onRequestPassword();
      return;
    }

    stop();
    setLoading(true);
    setError(null);
    setTtsError(null);
    setCopied(false);
    setResult(null);
    setResultCreatedAt("");
    setResultThought("");
    setResultContext("");

    try {
      const response = await fetch("/api/socratic", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-access-password": password,
          "x-response-lang": language,
        },
        body: JSON.stringify({
          thought: trimmed,
          context: context.trim(),
          lang: language,
        }),
      });

      let payload: SocraticPayload = {};
      try {
        payload = (await response.json()) as SocraticPayload;
      } catch {
        payload = {};
      }

      if (response.status === 401) {
        onInvalidPassword(payload.error ?? t("cbt.socratic.errors.password"));
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? t("cbt.socratic.errors.failed"));
        return;
      }

      const normalized = normalizeSocratic(payload.result);
      if (isSocraticEmpty(normalized)) {
        setError(t("cbt.socratic.errors.emptyResult"));
        return;
      }

      const createdAt = new Date().toISOString();
      setResult(normalized);
      setResultCreatedAt(createdAt);
      setResultThought(trimmed);
      setResultContext(context.trim());
      onArchiveResult?.({
        createdAt,
        thought: trimmed,
        context: context.trim(),
        result: normalized,
      });
      window.requestAnimationFrame(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } catch {
      setError(t("cbt.socratic.errors.network"));
    } finally {
      setLoading(false);
    }
  }, [
    context,
    language,
    onArchiveResult,
    onInvalidPassword,
    onRequestPassword,
    password,
    stop,
    t,
    thought,
  ]);

  const handleCopy = useCallback(async () => {
    if (!result) return;
    const ok = await onCopy(
      buildSocraticText(
        resultThought,
        resultContext,
        result,
        resultCreatedAt || undefined,
      ),
      t("cbt.socratic.copyToast"),
    );
    if (ok) setCopied(true);
  }, [onCopy, result, resultContext, resultCreatedAt, resultThought, t]);

  const handleToggleRead = useCallback(() => {
    if (!result) return;
    if (speaking) {
      stop();
      return;
    }
    setTtsError(null);
    speak(buildSocraticSpeech(resultThought, result));
  }, [result, resultThought, speak, speaking, stop]);

  const inputChanged =
    Boolean(result) &&
    (thought.trim() !== resultThought || context.trim() !== resultContext);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[66]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="socratic-title"
    >
      <button
        type="button"
        aria-label={t("cbt.socratic.closeAria")}
        onClick={handleClose}
        className="animate-fade-in absolute inset-0 h-full w-full cursor-default bg-slate-950/45 backdrop-blur-[2px]"
      />

      <div className="animate-sheet-up absolute inset-x-0 bottom-0 flex max-h-[94dvh] flex-col rounded-t-3xl border border-slate-200/80 bg-slate-50 shadow-2xl shadow-slate-950/30 sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[540px] sm:rounded-none sm:border-y-0 sm:border-r-0">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 bg-white px-4 pb-3.5 pt-4 sm:px-5 sm:pt-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-cyan-700 text-lg shadow-lg shadow-teal-600/20">
              🎯
            </span>
            <div className="min-w-0">
              <h2
                id="socratic-title"
                className="truncate text-[15px] font-semibold text-slate-900"
              >
                {t("cbt.socratic.title")}
              </h2>
              <p className="mt-0.5 truncate text-[11px] leading-4 text-slate-400">
                {t("cbt.socratic.subtitle")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={t("cbt.socratic.close")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <CloseIcon className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(env(safe-area-inset-bottom)_+_1rem)] pt-4 sm:px-5 sm:pb-5">
          <section className="rounded-2xl border border-teal-200/70 bg-gradient-to-br from-white via-white to-teal-50/60 p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-teal-600">
                  {t("cbt.socratic.stepLabel")}
                </p>
                <h3 className="mt-0.5 text-sm font-semibold text-slate-900">
                  {t("cbt.socratic.thoughtTitle")}
                </h3>
              </div>
              <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-medium text-teal-700 ring-1 ring-teal-100">
                {t("cbt.socratic.standalone")}
              </span>
            </div>

            <label
              htmlFor="socratic-thought"
              className="mt-3.5 block text-[12px] font-semibold text-slate-700"
            >
              {t("cbt.socratic.thoughtLabel")}
            </label>
            <textarea
              id="socratic-thought"
              value={thought}
              onChange={(event) => setThought(event.target.value)}
              disabled={loading}
              rows={3}
              maxLength={MAX_THOUGHT_LENGTH}
              placeholder={t("cbt.socratic.thoughtPlaceholder")}
              className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[14px] leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-400 focus:ring-4 focus:ring-teal-500/10 disabled:bg-slate-50"
            />
            <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px] text-slate-400">
              <span>{t("cbt.socratic.thoughtHint")}</span>
              <span
                className={
                  thought.length > MAX_THOUGHT_LENGTH - 60 ? "text-rose-500" : undefined
                }
              >
                {thought.length}/{MAX_THOUGHT_LENGTH}
              </span>
            </div>


            <label
              htmlFor="socratic-context"
              className="mt-3 block text-[12px] font-semibold text-slate-700"
            >
              {t("cbt.socratic.contextLabel")}
            </label>
            <textarea
              id="socratic-context"
              value={context}
              onChange={(event) => setContext(event.target.value)}
              disabled={loading}
              rows={2}
              maxLength={MAX_CONTEXT_LENGTH}
              placeholder={t("cbt.socratic.contextPlaceholder")}
              className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[13.5px] leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-400 focus:ring-4 focus:ring-teal-500/10 disabled:bg-slate-50"
            />
            <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px] text-slate-400">
              <span>{t("cbt.socratic.contextHint")}</span>
              <span>
                {context.length}/{MAX_CONTEXT_LENGTH}
              </span>
            </div>

            {error ? (
              <div
                role="alert"
                className="mt-3 flex gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-[12.5px] leading-5 text-rose-700"
              >
                <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="min-w-0 break-words">{error}</span>
              </div>
            ) : null}

            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading || thought.trim().length < MIN_THOUGHT_LENGTH}
              className="mt-3.5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-600 text-[14.5px] font-semibold text-white shadow-lg shadow-teal-600/20 transition hover:bg-teal-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/25 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
            >
              {loading ? (
                <>
                  <LoadingSpinner />
                  {t("cbt.socratic.submitting")}
                </>
              ) : (
                <>
                  <SparklesIcon className="h-4.5 w-4.5" />
                  {t("cbt.socratic.submit")}
                </>
              )}
            </button>
            <p className="mt-2 text-center text-[10.5px] leading-4 text-slate-400">
              {t("cbt.socratic.privacy")}
            </p>

            {inputChanged ? (
              <p
                role="status"
                className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] leading-5 text-amber-900"
              >
                {t("cbt.socratic.inputChanged")}
              </p>
            ) : null}
          </section>

          <div ref={resultRef} className="mt-4 scroll-mt-2">
            {loading ? (
              <SocraticLoading />
            ) : result ? (
              <SocraticResultView
                thought={resultThought}
                context={resultContext}
                createdAt={resultCreatedAt}
                result={result}
                speaking={speaking}
                copied={copied}
                ttsError={ttsError}
                onToggleRead={handleToggleRead}
                onCopy={handleCopy}
              />
            ) : (
              <SocraticIntro />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function LoadingSpinner() {
  return (
    <span
      aria-hidden
      className="inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
    />
  );
}


function SocraticIntro() {
  const { t, tList } = useLanguage();
  const dimensions = tList("cbt.socratic.dimensions");
  const cards = [
    {
      label: t("cbt.socratic.introCard1Label"),
      text: t("cbt.socratic.introCard1Text"),
      color: "text-teal-600",
    },
    {
      label: t("cbt.socratic.introCard2Label"),
      text: t("cbt.socratic.introCard2Text"),
      color: "text-sky-600",
    },
    {
      label: t("cbt.socratic.introCard3Label"),
      text: t("cbt.socratic.introCard3Text"),
      color: "text-amber-600",
    },
    {
      label: t("cbt.socratic.introCard4Label"),
      text: t("cbt.socratic.introCard4Text"),
      color: "text-emerald-600",
    },
  ];

  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white/75 px-4 py-6 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
        <ArrowDownIcon className="h-6 w-6" />
      </div>
      <h3 className="mt-3 text-[15px] font-semibold text-slate-800">
        {t("cbt.socratic.introTitle")}
      </h3>
      <p className="mx-auto mt-1.5 max-w-sm text-[12.5px] leading-6 text-slate-500">
        {t("cbt.socratic.introBody")}
      </p>

      <div className="mt-4 grid gap-2 text-left sm:grid-cols-2">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200/80 bg-white p-3"
          >
            <p
              className={`text-[10px] font-semibold tracking-[0.16em] ${card.color}`}
            >
              {card.label}
            </p>
            <p className="mt-1 text-[12.5px] leading-5 text-slate-600">
              {card.text}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap justify-center gap-1.5">
        {dimensions.map((dimension) => (
          <span
            key={dimension}
            className="rounded-full bg-slate-100 px-2.5 py-1 text-[10.5px] font-medium text-slate-500"
          >
            {dimension}
          </span>
        ))}
      </div>
    </div>
  );
}

function SocraticLoading() {
  const { t } = useLanguage();

  return (
    <div className="rounded-2xl border border-teal-200/70 bg-teal-50/60 px-4 py-6" aria-live="polite">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-teal-700 shadow-sm ring-1 ring-teal-100">
          <LoadingSpinner />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-teal-900">
            {t("cbt.socratic.loadingTitle")}
          </p>
          <p className="mt-0.5 text-[11.5px] leading-5 text-teal-700/70">
            {t("cbt.socratic.loadingHint")}
          </p>
        </div>
      </div>
      <div className="mt-4 space-y-2.5">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="rounded-xl border border-white/80 bg-white/70 p-3"
          >
            <div className="h-3 w-24 animate-pulse rounded bg-teal-100" />
            <div className="mt-2 h-3 w-full animate-pulse rounded bg-slate-100" />
            <div className="mt-1.5 h-3 w-[70%] animate-pulse rounded bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  );
}


type SocraticResultViewProps = {
  thought: string;
  context: string;
  createdAt: string;
  result: SocraticResult;
  speaking: boolean;
  copied: boolean;
  ttsError: string | null;
  onToggleRead?: () => void;
  onCopy: () => void;
};

export function SocraticResultView({
  thought,
  context,
  createdAt,
  result,
  speaking,
  copied,
  ttsError,
  onToggleRead,
  onCopy,
}: SocraticResultViewProps) {
  const { t } = useLanguage();
  const chain =
    result.downward_arrow_chain.length > 0
      ? result.downward_arrow_chain
      : thought.trim()
        ? [
            {
              layer: t("cbt.socratic.fallbackLayer"),
              content: thought.trim(),
              question: "",
            },
          ]
        : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-teal-600">
            {t("cbt.socratic.resultKicker")}
          </p>
          <h3 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">
            {t("cbt.socratic.resultTitle")}
          </h3>
          <p className="mt-1 line-clamp-3 text-[12.5px] leading-5 text-slate-500">
            “{thought}”
          </p>
          {context.trim() ? (
            <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-slate-400">
              {t("cbt.socratic.resultBackground", { context: context.trim() })}
            </p>
          ) : null}
          {createdAt ? (
            <p className="mt-1 text-[10.5px] text-slate-400">
              {t("cbt.socratic.resultGeneratedAt", {
                time: formatDateTime(createdAt),
              })}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onToggleRead ? (
            <button
              type="button"
              onClick={onToggleRead}
              aria-pressed={speaking}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 text-xs font-semibold text-teal-700 shadow-sm transition hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20"
            >
              {speaking ? (
                <StopIcon className="h-4 w-4" />
              ) : (
                <VolumeIcon className="h-4 w-4" />
              )}
              {speaking ? t("cbt.socratic.stopRead") : t("cbt.socratic.read")}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onCopy}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 shadow-sm transition hover:border-teal-200 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20"
          >
            {copied ? (
              <CheckIcon className="h-4 w-4 text-teal-600" />
            ) : (
              <CopyIcon className="h-4 w-4" />
            )}
            {copied ? t("cbt.socratic.copied") : t("cbt.socratic.copy")}
          </button>
        </div>
      </div>

      {ttsError ? (
        <div
          role="alert"
          className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] leading-5 text-amber-900"
        >
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="min-w-0 break-words">{ttsError}</span>
        </div>
      ) : null}

      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-teal-600/10 text-teal-700">
            <ArrowDownIcon className="h-4 w-4" />
          </span>
          <h4 className="text-sm font-semibold text-slate-900">
            {t("cbt.socratic.timelineTitle")}
          </h4>
          <span className="ml-auto rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-medium text-teal-700">
            {t("cbt.socratic.timelineBadge")}
          </span>
        </div>

        <div className="mt-3">
          {chain.map((step, index) => {
            const isLast = index === chain.length - 1;
            return (
              <div key={`${index}-${step.layer}-${step.content.slice(0, 8)}`}>
                <div
                  className={`relative rounded-xl border p-3 ${
                    isLast
                      ? "border-teal-300 bg-teal-50/70 shadow-sm"
                      : "border-slate-200 bg-slate-50/70"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                        isLast
                          ? "bg-teal-600 text-white"
                          : "bg-white text-slate-500 ring-1 ring-slate-200"
                      }`}
                    >
                      {index + 1}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                        isLast
                          ? "bg-teal-600 text-white"
                          : "bg-white text-slate-600 ring-1 ring-slate-200"
                      }`}
                    >
                      {step.layer}
                    </span>
                    {isLast ? (
                      <span className="text-[10px] font-medium text-teal-700">
                        {t("cbt.socratic.coreLayer")}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-[13px] leading-6 text-slate-700">
                    {step.content}
                  </p>
                  {step.question ? (
                    <p className="mt-2 rounded-lg bg-white/80 px-2.5 py-1.5 text-[11.5px] leading-5 text-slate-500 ring-1 ring-slate-100">
                      {t("cbt.socratic.followUp", { question: step.question })}
                    </p>
                  ) : null}
                </div>

                {!isLast ? (
                  <div className="flex justify-center py-1 text-teal-500" aria-hidden>
                    <ArrowDownIcon className="h-4 w-4" />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>


      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-600/10 text-[11px] font-bold text-sky-700">
            ?
          </span>
          <h4 className="text-sm font-semibold text-slate-900">
            {t("cbt.socratic.questionsTitle")}
          </h4>
          <span className="ml-auto rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-medium text-sky-700">
            {t("cbt.socratic.questionCount", {
              count: result.socratic_questions_and_feedback.length,
            })}
          </span>
        </div>

        {result.socratic_questions_and_feedback.length > 0 ? (
          <div className="mt-3 space-y-2.5">
            {result.socratic_questions_and_feedback.map((round, index) => (
              <article
                key={`${index}-${round.dimension}-${round.question.slice(0, 8)}`}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-bold text-slate-500 ring-1 ring-slate-200">
                    {index + 1}
                  </span>
                  <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10.5px] font-semibold text-sky-700 ring-1 ring-sky-100">
                    {round.dimension}
                  </span>
                </div>

                {round.question ? (
                  <p className="mt-2 text-[13px] font-medium leading-6 text-slate-800">
                    「{round.question}」
                  </p>
                ) : null}

                {round.guided_feedback ? (
                  <div className="mt-2 rounded-lg bg-emerald-50/80 px-3 py-2 ring-1 ring-emerald-100">
                    <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-emerald-700">
                      {t("cbt.socratic.expectedFeedback")}
                    </p>
                    <p className="mt-0.5 text-[12px] leading-5 text-emerald-950/80">
                      {round.guided_feedback}
                    </p>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-xl border border-dashed border-slate-200 px-3 py-2.5 text-xs leading-5 text-slate-400">
            {t("cbt.socratic.questionsEmpty")}
          </p>
        )}
      </section>

      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-teal-700 via-teal-700 to-cyan-800 p-5 text-white shadow-lg shadow-teal-900/25 ring-1 ring-teal-500/30">
        <div
          className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-white/10 blur-2xl"
          aria-hidden
        />
        <div className="relative">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/15 text-[11px] font-bold text-teal-50">
              →
            </span>
            <h4 className="text-sm font-semibold text-white">
              {t("cbt.socratic.balancedTitle")}
            </h4>
            <span className="ml-auto rounded-full bg-amber-300/90 px-2 py-0.5 text-[10px] font-bold tracking-wide text-teal-950">
              {t("cbt.socratic.balancedBadge")}
            </span>
          </div>
          <p className="mt-3 text-[15px] leading-7 text-teal-50">
            {result.balanced_thought || t("cbt.socratic.balancedEmpty")}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-[11px] font-bold text-amber-700">
            ✓
          </span>
          <h4 className="text-sm font-semibold text-slate-900">
            {t("cbt.socratic.copingTitle")}
          </h4>
          <span className="ml-auto rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-medium text-amber-700 ring-1 ring-amber-100">
            {t("cbt.socratic.copingBadge")}
          </span>
        </div>

        {result.recommended_coping.length > 0 ? (
          <ol className="mt-3 space-y-2">
            {result.recommended_coping.map((item, index) => (
              <li
                key={`${index}-${item.slice(0, 12)}`}
                className="flex gap-2.5 rounded-xl border border-amber-100 bg-white p-3 text-[12.5px] leading-6 text-slate-700"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
                  <CheckIcon className="h-3 w-3" />
                </span>
                <span className="min-w-0">{item}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 rounded-xl border border-dashed border-amber-200 px-3 py-2.5 text-xs leading-5 text-amber-800/70">
            {t("cbt.socratic.copingEmpty")}
          </p>
        )}
      </section>

      <p className="px-1 text-center text-[10.5px] leading-5 text-slate-400">
        {t("cbt.socratic.footnote")}
      </p>
    </div>
  );
}


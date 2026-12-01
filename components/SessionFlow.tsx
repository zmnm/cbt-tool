"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckIcon, CloseIcon, CopyIcon } from "@/components/icons";
import { copyToClipboard } from "@/lib/clipboard";
import { useLanguage } from "@/lib/i18n";

const STAGE_IDS = [
  "checkIn",
  "agenda",
  "formulation",
  "intervention",
  "homework",
] as const;

/** 收起时保留卡片内容，等高度过渡结束后再卸载，避免折叠过程闪烁。 */
const CLOSE_ANIMATION_MS = 320;
const COPY_FEEDBACK_MS = 2000;
const PANEL_ID = "cbt-session-flow-panel";

type CopyFeedback = { index: number; ok: boolean } | null;

export default function SessionFlow() {
  const { t, tList } = useLanguage();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [renderedIndex, setRenderedIndex] = useState<number | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<CopyFeedback>(null);
  const closeTimerRef = useRef<number | null>(null);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current === null) return;
    window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = null;
  }, []);

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer]);

  useEffect(() => {
    if (!copyFeedback) return;
    const timer = window.setTimeout(() => setCopyFeedback(null), COPY_FEEDBACK_MS);
    return () => window.clearTimeout(timer);
  }, [copyFeedback]);

  const closePanel = useCallback(() => {
    setOpenIndex(null);
    setCopyFeedback(null);
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setRenderedIndex(null);
      closeTimerRef.current = null;
    }, CLOSE_ANIMATION_MS);
  }, [clearCloseTimer]);

  const handleToggle = useCallback(
    (index: number) => {
      setCopyFeedback(null);
      if (openIndex === index) {
        closePanel();
        return;
      }
      clearCloseTimer();
      setRenderedIndex(index);
      setOpenIndex(index);
    },
    [clearCloseTimer, closePanel, openIndex],
  );

  const isOpen = openIndex !== null;
  const renderedStage = renderedIndex === null ? null : STAGE_IDS[renderedIndex];
  const stageName = renderedStage
    ? t(`cbt.sessionFlow.stages.${renderedStage}.name`)
    : "";
  const stageFocus = renderedStage
    ? t(`cbt.sessionFlow.stages.${renderedStage}.focus`)
    : "";
  const stageGoal = renderedStage
    ? t(`cbt.sessionFlow.stages.${renderedStage}.goal`)
    : "";
  const stagePrompts = renderedStage
    ? tList(`cbt.sessionFlow.stages.${renderedStage}.prompts`)
    : [];

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePanel();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closePanel, isOpen]);

  const handleCopy = useCallback(async (text: string, index: number) => {
    const ok = await copyToClipboard(text);
    setCopyFeedback({ index, ok });
  }, []);

  return (
    <section
      aria-label={t("cbt.sessionFlow.aria")}
      className="mt-4 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/80 shadow-sm shadow-slate-200/40 backdrop-blur"
    >
      <div className="flex items-center gap-2 px-2.5 py-1.5 sm:px-3">
        <span className="hidden shrink-0 items-center gap-1.5 pr-1 text-[11px] font-semibold tracking-wide text-slate-500 xl:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-teal-500" aria-hidden />
          {t("cbt.sessionFlow.title")}
        </span>

        <div
          role="group"
          className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overscroll-x-contain py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-label={t("cbt.sessionFlow.stagesAria")}
        >
          {STAGE_IDS.map((stageId, index) => {
            const active = openIndex === index;
            return (
              <button
                key={stageId}
                type="button"
                aria-expanded={active}
                aria-current={active ? "step" : undefined}
                aria-controls={PANEL_ID}
                aria-label={t(`cbt.sessionFlow.stages.${stageId}.name`)}
                onClick={() => handleToggle(index)}
                className={`group flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-1.5 text-[11.5px] font-medium transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20 sm:px-2 ${
                  active
                    ? "border-teal-600 bg-teal-600 text-white shadow-sm shadow-teal-600/20"
                    : "border-slate-200 bg-white/70 text-slate-600 hover:border-teal-200 hover:bg-teal-50/70 hover:text-teal-800"
                }`}
              >
                <span
                  className={`hidden h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9.5px] font-bold sm:flex ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-500 group-hover:bg-teal-100 group-hover:text-teal-700"
                  }`}
                >
                  {index + 1}
                </span>
                <span className="whitespace-nowrap lg:hidden">
                  {t(`cbt.sessionFlow.stages.${stageId}.short`)}
                </span>
                <span className="hidden whitespace-nowrap lg:inline">
                  {t(`cbt.sessionFlow.stages.${stageId}.name`)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        id={PANEL_ID}
        role="region"
        aria-label={stageName || t("cbt.sessionFlow.aria")}
        aria-hidden={!isOpen}
        inert={!isOpen}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
          isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          {renderedStage ? (
            <div
              key={renderedStage}
              className="animate-fade-in border-t border-slate-200/70 px-3 pb-3 pt-2.5 sm:px-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-teal-600">
                    {t("cbt.sessionFlow.stageLabel")}{" "}
                    {String((renderedIndex ?? 0) + 1).padStart(2, "0")} /{" "}
                    {STAGE_IDS.length}
                  </p>
                  <h2 className="mt-0.5 text-[15px] font-semibold text-slate-900">
                    {stageName}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-slate-400">{stageFocus}</p>
                </div>
                <button
                  type="button"
                  onClick={closePanel}
                  aria-label={t("cbt.sessionFlow.close")}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20"
                >
                  <CloseIcon className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-2 grid gap-2 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
                <div className="rounded-xl bg-slate-50/90 px-3 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    {t("cbt.sessionFlow.objective")}
                  </p>
                  <p className="mt-1 text-[12.5px] leading-5 text-slate-700">
                    {stageGoal}
                  </p>
                </div>

                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      {t("cbt.sessionFlow.scripts")}
                    </p>
                    <span
                      role="status"
                      aria-live="polite"
                      className={`text-[10.5px] font-medium ${
                        copyFeedback?.ok ? "text-teal-600" : "text-rose-600"
                      }`}
                    >
                      {copyFeedback
                        ? t(
                            copyFeedback.ok
                              ? "cbt.sessionFlow.copied"
                              : "cbt.sessionFlow.copyFailed",
                          )
                        : ""}
                    </span>
                  </div>

                  <div className="mt-1 space-y-1.5">
                    {stagePrompts.slice(0, 2).map((prompt, index) => {
                      const feedback =
                        copyFeedback?.index === index ? copyFeedback : null;
                      return (
                        <button
                          key={index}
                          type="button"
                          onClick={() => handleCopy(prompt, index)}
                          title={t("cbt.sessionFlow.copy")}
                          aria-label={`${t("cbt.sessionFlow.copy")}: ${prompt}`}
                          className={`flex w-full items-start gap-2 rounded-xl border px-2.5 py-2 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20 ${
                            feedback
                              ? feedback.ok
                                ? "border-teal-300 bg-teal-50/70"
                                : "border-rose-200 bg-rose-50/60"
                              : "border-slate-200/80 bg-white hover:border-teal-200 hover:bg-teal-50/50"
                          }`}
                        >
                          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[9.5px] font-bold text-slate-500">
                            {index + 1}
                          </span>
                          <span className="min-w-0 flex-1 text-[12.5px] leading-5 text-slate-700">
                            {prompt}
                          </span>
                          <span className="mt-0.5 shrink-0 text-slate-400">
                            {feedback?.ok ? (
                              <CheckIcon className="h-3.5 w-3.5 text-teal-600" />
                            ) : (
                              <CopyIcon className="h-3.5 w-3.5" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}


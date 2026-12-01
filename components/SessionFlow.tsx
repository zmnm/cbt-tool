"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckIcon, CloseIcon, CopyIcon } from "@/components/icons";
import {
  summarizeCaseHistory,
  type CaseFile,
  type CaseSessionSummary,
} from "@/lib/cases";
import { copyToClipboard } from "@/lib/clipboard";
import { useLanguage, type Translate } from "@/lib/i18n";

type SessionMode = "intake" | "followup";

const INTAKE_STAGE_IDS = [
  "icebreaker",
  "history",
  "psychoeducation",
  "formulation",
  "firstAction",
] as const;

const FOLLOWUP_STAGE_IDS = [
  "bridge",
  "homeworkReview",
  "agenda",
  "coreBelief",
  "newAction",
] as const;

const MODE_STAGE_IDS: Record<SessionMode, readonly string[]> = {
  intake: INTAKE_STAGE_IDS,
  followup: FOLLOWUP_STAGE_IDS,
};

/** 收起时保留卡片内容，等高度过渡结束后再卸载，避免折叠过程闪烁。 */
const CLOSE_ANIMATION_MS = 320;
const COPY_FEEDBACK_MS = 2000;
const PANEL_ID = "cbt-session-flow-panel";

type CopyFeedback = { index: number; ok: boolean } | null;

type HistoryClue = {
  label: string;
  value: string;
  tone: "sky" | "amber";
};

type SessionFlowProps = {
  caseFile: CaseFile | null;
};

/** 复诊阶段对应的历史线索；首次访谈不展示。 */
function buildHistoryClue(
  stageId: string,
  summary: CaseSessionSummary,
  t: Translate,
): HistoryClue | null {
  if (stageId === "bridge") {
    return {
      label: t("cbt.sessionFlow.clues.score"),
      value:
        summary.lastIntensity !== null
          ? t("cbt.sessionFlow.clues.scoreValue", {
              value: summary.lastIntensity,
            })
          : t("cbt.sessionFlow.clues.scoreMissing"),
      tone: "sky",
    };
  }

  if (stageId === "homeworkReview") {
    return {
      label: t("cbt.sessionFlow.clues.action"),
      value: summary.lastAction || t("cbt.sessionFlow.clues.actionMissing"),
      tone: "sky",
    };
  }

  if (stageId === "agenda") {
    return {
      label: t("cbt.sessionFlow.clues.focus"),
      value: summary.lastFocus || t("cbt.sessionFlow.clues.focusMissing"),
      tone: "sky",
    };
  }

  if (stageId === "coreBelief") {
    return {
      label: t("cbt.sessionFlow.clues.core"),
      value: summary.lastCoreBelief
        ? t("cbt.sessionFlow.clues.quote", { value: summary.lastCoreBelief })
        : t("cbt.sessionFlow.clues.coreMissing"),
      tone: "amber",
    };
  }

  return null;
}

export default function SessionFlow({ caseFile }: SessionFlowProps) {
  const { t, tList } = useLanguage();
  const [modeOverride, setModeOverride] = useState<SessionMode | null>(null);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [renderedIndex, setRenderedIndex] = useState<number | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<CopyFeedback>(null);
  const closeTimerRef = useRef<number | null>(null);

  const history = useMemo(() => summarizeCaseHistory(caseFile), [caseFile]);
  const autoMode: SessionMode = history.hasHistory ? "followup" : "intake";
  const mode = modeOverride ?? autoMode;
  const stageIds = MODE_STAGE_IDS[mode];
  const isManual = modeOverride !== null;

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

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect --
       首次访谈 / 后续复诊切换后收起旧卡片，避免两套阶段内容混在同一面板里。 */
    clearCloseTimer();
    setOpenIndex(null);
    setRenderedIndex(null);
    setCopyFeedback(null);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [clearCloseTimer, mode]);

  const closePanel = useCallback(() => {
    setOpenIndex(null);
    setCopyFeedback(null);
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setRenderedIndex(null);
      closeTimerRef.current = null;
    }, CLOSE_ANIMATION_MS);
  }, [clearCloseTimer]);

  const handleModeChange = useCallback(
    (next: SessionMode) => {
      if (next === mode) return;
      clearCloseTimer();
      setOpenIndex(null);
      setRenderedIndex(null);
      setCopyFeedback(null);
      setModeOverride(next);
    },
    [clearCloseTimer, mode],
  );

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
  const renderedStageId =
    renderedIndex === null ? null : (stageIds[renderedIndex] ?? null);
  const stageBase = renderedStageId
    ? `cbt.sessionFlow.stages.${mode}.${renderedStageId}`
    : null;
  const stageName = stageBase ? t(`${stageBase}.name`) : "";
  const stageFocus = stageBase ? t(`${stageBase}.focus`) : "";
  const stageGoal = stageBase ? t(`${stageBase}.goal`) : "";
  const stagePrompts = stageBase ? tList(`${stageBase}.prompts`) : [];
  const stageChecklist =
    mode === "intake" && stageBase ? tList(`${stageBase}.checklist`) : [];
  const stageClue =
    mode === "followup" && renderedStageId
      ? buildHistoryClue(renderedStageId, history, t)
      : null;

  const theme =
    mode === "intake"
      ? {
          activeChip:
            "border-teal-600 bg-teal-600 text-white shadow-sm shadow-teal-600/20",
          activeNumber: "bg-white/20 text-white",
          idleNumber:
            "bg-slate-100 text-slate-500 group-hover:bg-teal-100 group-hover:text-teal-700",
          eyebrow: "text-teal-600",
          modeActive: "bg-teal-600 text-white shadow-sm shadow-teal-600/20",
          stageHover:
            "hover:border-teal-200 hover:bg-teal-50/70 hover:text-teal-800",
          copyHover: "hover:border-teal-200 hover:bg-teal-50/50",
          checklistDot: "bg-teal-400",
        }
      : {
          activeChip:
            "border-sky-600 bg-sky-600 text-white shadow-sm shadow-sky-600/20",
          activeNumber: "bg-white/20 text-white",
          idleNumber:
            "bg-slate-100 text-slate-500 group-hover:bg-sky-100 group-hover:text-sky-700",
          eyebrow: "text-sky-600",
          modeActive: "bg-sky-600 text-white shadow-sm shadow-sky-600/20",
          stageHover:
            "hover:border-sky-200 hover:bg-sky-50/70 hover:text-sky-800",
          copyHover: "hover:border-sky-200 hover:bg-sky-50/50",
          checklistDot: "bg-sky-400",
        };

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
      <div className="flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3">
        <span className="hidden shrink-0 items-center gap-1.5 pr-0.5 text-[11px] font-semibold tracking-wide text-slate-500 xl:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-teal-500" aria-hidden />
          {t("cbt.sessionFlow.title")}
        </span>

        <div
          role="group"
          aria-label={t("cbt.sessionFlow.modeAria")}
          title={t(`cbt.sessionFlow.${mode}.hint`)}
          className="flex h-8 shrink-0 items-center rounded-full border border-slate-200 bg-slate-100/80 p-0.5"
        >
          {(["intake", "followup"] as const).map((item) => {
            const active = mode === item;
            return (
              <button
                key={item}
                type="button"
                aria-pressed={active}
                aria-label={t(`cbt.sessionFlow.${item}.label`)}
                title={t(`cbt.sessionFlow.${item}.hint`)}
                onClick={() => handleModeChange(item)}
                className={`flex h-7 items-center gap-1 rounded-full px-1.5 text-[10.5px] font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20 ${
                  active
                    ? theme.modeActive
                    : "text-slate-500 hover:bg-white hover:text-slate-800"
                }`}
              >
                <span aria-hidden className="text-[11px] leading-none">
                  {t(`cbt.sessionFlow.${item}.icon`)}
                </span>
                <span
                  className={`whitespace-nowrap ${
                    active ? "inline" : "hidden sm:inline"
                  }`}
                >
                  {t(`cbt.sessionFlow.${item}.short`)}
                </span>
              </button>
            );
          })}
        </div>

        <span className="hidden shrink-0 text-[9.5px] font-medium text-slate-400 xl:inline">
          {isManual
            ? t("cbt.sessionFlow.modeManual")
            : t("cbt.sessionFlow.modeAuto")}
        </span>

        <div
          role="group"
          className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overscroll-x-contain py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-label={t("cbt.sessionFlow.stagesAria")}
        >
          {stageIds.map((stageId, index) => {
            const active = openIndex === index;
            return (
              <button
                key={stageId}
                type="button"
                aria-expanded={active}
                aria-current={active ? "step" : undefined}
                aria-controls={PANEL_ID}
                aria-label={t(
                  `cbt.sessionFlow.stages.${mode}.${stageId}.name`,
                )}
                onClick={() => handleToggle(index)}
                className={`group flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-1.5 text-[11.5px] font-medium transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20 sm:px-2 ${
                  active
                    ? theme.activeChip
                    : `border-slate-200 bg-white/70 text-slate-600 ${theme.stageHover}`
                }`}
              >
                <span
                  className={`hidden h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9.5px] font-bold sm:flex ${
                    active ? theme.activeNumber : theme.idleNumber
                  }`}
                >
                  {index + 1}
                </span>
                <span className="whitespace-nowrap lg:hidden">
                  {t(`cbt.sessionFlow.stages.${mode}.${stageId}.short`)}
                </span>
                <span className="hidden whitespace-nowrap lg:inline">
                  {t(`cbt.sessionFlow.stages.${mode}.${stageId}.name`)}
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
          {renderedStageId ? (
            <div
              key={`${mode}-${renderedStageId}`}
              className="animate-fade-in border-t border-slate-200/70 px-3 pb-3 pt-2.5 sm:px-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p
                    className={`text-[10px] font-bold uppercase tracking-[0.16em] ${theme.eyebrow}`}
                  >
                    {t("cbt.sessionFlow.stageLabel")}{" "}
                    {String((renderedIndex ?? 0) + 1).padStart(2, "0")} /{" "}
                    {stageIds.length}
                    <span className="ml-1.5 font-medium tracking-normal text-slate-400">
                      · {t(`cbt.sessionFlow.${mode}.label`)}
                    </span>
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

              {stageClue ? (
                <div
                  className={`mt-2 rounded-xl border px-3 py-2 ${
                    stageClue.tone === "amber"
                      ? "border-amber-200/80 bg-amber-50/80"
                      : "border-sky-200/80 bg-sky-50/80"
                  }`}
                >
                  <p
                    className={`text-[10px] font-semibold uppercase tracking-wide ${
                      stageClue.tone === "amber"
                        ? "text-amber-700"
                        : "text-sky-700"
                    }`}
                  >
                    {t("cbt.sessionFlow.clues.label")}
                  </p>
                  <p className="mt-0.5 text-[12.5px] leading-5 text-slate-700">
                    <span className="font-semibold text-slate-800">
                      {stageClue.label}
                    </span>
                    {t("cbt.sessionFlow.clues.separator")}
                    {stageClue.value}
                  </p>
                </div>
              ) : null}

              <div className="mt-2 grid gap-2 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
                <div className="space-y-2">
                  <div className="rounded-xl bg-slate-50/90 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      {t("cbt.sessionFlow.objective")}
                    </p>
                    <p className="mt-1 text-[12.5px] leading-5 text-slate-700">
                      {stageGoal}
                    </p>
                  </div>

                  {stageChecklist.length > 0 ? (
                    <div className="rounded-xl border border-slate-200/70 bg-white/70 px-3 py-2">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        {t("cbt.sessionFlow.checklist")}
                      </p>
                      <ul className="mt-1 space-y-1">
                        {stageChecklist.map((item) => (
                          <li
                            key={item}
                            className="flex items-start gap-1.5 text-[12px] leading-5 text-slate-600"
                          >
                            <span
                              aria-hidden
                              className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${theme.checklistDot}`}
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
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
                        copyFeedback?.ok ? theme.eyebrow : "text-rose-600"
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
                              : `border-slate-200/80 bg-white ${theme.copyHover}`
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
                              <CheckIcon
                                className={`h-3.5 w-3.5 ${theme.eyebrow}`}
                              />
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


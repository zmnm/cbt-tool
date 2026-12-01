"use client";

import { useEffect, useState } from "react";
import {
  ArrowRightIcon,
  CloseIcon,
  FolderIcon,
  HistoryIcon,
  TrashIcon,
} from "./icons";
import { CASE_LIMITS, type CaseEntry, type CaseFile } from "@/lib/cases";
import { formatDateTime } from "@/lib/types";
import { useLanguage } from "@/lib/i18n";

type CaseDrawerProps = {
  open: boolean;
  cases: CaseFile[];
  currentCaseId: string | null;
  onClose: () => void;
  onSelectCase: (caseId: string) => void;
  onCreateCase: (code: string, note: string) => void;
  onSelectEntry: (entry: CaseEntry) => void;
  onDeleteEntry: (caseId: string, entryId: string) => void;
  onClearCase: (caseId: string) => void;
  onExport: (caseFile: CaseFile) => void;
};

export default function CaseDrawer({
  open,
  cases,
  currentCaseId,
  onClose,
  onSelectCase,
  onCreateCase,
  onSelectEntry,
  onDeleteEntry,
  onClearCase,
  onExport,
}: CaseDrawerProps) {
  const { t } = useLanguage();
  const [newCaseOpen, setNewCaseOpen] = useState(false);
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

  const currentCase =
    cases.find((item) => item.id === currentCaseId) ?? cases[0] ?? null;

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const submitCase = () => {
    if (!code.trim()) return;
    onCreateCase(code, note);
    setCode("");
    setNote("");
    setNewCaseOpen(false);
    setConfirmClear(false);
  };

  return (
    <div
      className="fixed inset-0 z-[65]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="case-drawer-title"
    >
      <button
        type="button"
        aria-label={t("cbt.cases.closeAria")}
        onClick={onClose}
        className="animate-fade-in absolute inset-0 h-full w-full cursor-default bg-slate-900/40 backdrop-blur-[2px]"
      />

      <div className="animate-sheet-up absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-3xl border border-slate-200/80 bg-slate-50 shadow-2xl shadow-slate-900/20 sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[460px] sm:rounded-none sm:border-y-0 sm:border-r-0">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 bg-white px-5 pb-3.5 pt-4 sm:pt-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
              <FolderIcon className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <h2
                id="case-drawer-title"
                className="truncate text-[15px] font-semibold text-slate-900"
              >
                {t("cbt.cases.title")}
              </h2>
              <p className="text-[11px] leading-4 text-slate-400">
                {t("cbt.cases.subtitle")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("cbt.cases.closeAria")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <CloseIcon className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              {t("cbt.cases.newCase")}
            </p>
            <button
              type="button"
              onClick={() => setNewCaseOpen((value) => !value)}
              className="rounded-lg px-2 py-1 text-[11px] font-semibold text-teal-700 transition hover:bg-teal-50"
            >
              {newCaseOpen ? t("cbt.cases.cancel") : `+ ${t("cbt.cases.newCase")}`}
            </button>
          </div>


          {newCaseOpen || cases.length === 0 ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                submitCase();
              }}
              className="mt-2 rounded-2xl border border-teal-200/70 bg-white p-3.5 shadow-sm"
            >
              <p className="text-[11px] leading-5 text-slate-400">
                {t("cbt.cases.newCaseHint")}
              </p>
              <label
                htmlFor="case-code"
                className="mt-2 block text-[12px] font-semibold text-slate-700"
              >
                {t("cbt.cases.codeLabel")}
              </label>
              <input
                id="case-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                maxLength={CASE_LIMITS.code}
                placeholder={t("cbt.cases.codePlaceholder")}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-[13px] text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-400 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
              />
              <label
                htmlFor="case-note"
                className="mt-2 block text-[12px] font-semibold text-slate-700"
              >
                {t("cbt.cases.noteLabel")}
              </label>
              <input
                id="case-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={CASE_LIMITS.note}
                placeholder={t("cbt.cases.notePlaceholder")}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-[13px] text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-400 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
              />
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-[10px] text-slate-400">
                  {code.trim().length}/{CASE_LIMITS.code}
                </span>
                <button
                  type="submit"
                  disabled={!code.trim()}
                  className="flex h-9 items-center justify-center rounded-xl bg-teal-600 px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {t("cbt.cases.create")}
                </button>
              </div>
            </form>
          ) : null}

          {cases.length > 0 ? (
            <div className="mt-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                {t("cbt.cases.manage")}
              </p>
              <div className="mt-2 max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
                {cases.map((item) => {
                  const active = item.id === currentCase?.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setConfirmClear(false);
                        onSelectCase(item.id);
                      }}
                      className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left transition ${
                        active
                          ? "border-teal-300 bg-teal-50/80 shadow-sm"
                          : "border-slate-200 bg-white hover:border-teal-200"
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-slate-800">
                          {item.code}
                        </span>
                        <span className="mt-0.5 block truncate text-[10.5px] text-slate-400">
                          {item.note || t("cbt.cases.noNote")}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-[10px] text-slate-400">
                          {t("cbt.cases.recordCount", { count: item.entries.length })}
                        </span>
                        {active ? (
                          <span className="mt-0.5 inline-block rounded-full bg-teal-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                            {t("cbt.cases.current")}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {currentCase ? (
            <section className="mt-4 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-teal-600">
                    {t("cbt.cases.current")}
                  </p>
                  <h3 className="mt-0.5 truncate text-[14px] font-semibold text-slate-900">
                    {currentCase.code}
                  </h3>
                  {currentCase.note ? (
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-4 text-slate-400">
                      {currentCase.note}
                    </p>
                  ) : null}
                </div>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                  {t("cbt.cases.recordCount", { count: currentCase.entries.length })}
                </span>
              </div>

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => onExport(currentCase)}
                  disabled={currentCase.entries.length === 0}
                  className="flex h-9 flex-1 items-center justify-center rounded-xl border border-teal-200 bg-teal-50 px-2.5 text-[11.5px] font-semibold text-teal-700 transition hover:bg-teal-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-300"
                >
                  {t("cbt.cases.export")}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  disabled={currentCase.entries.length === 0}
                  className="flex h-9 items-center justify-center rounded-xl border border-slate-200 px-2.5 text-[11.5px] font-medium text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {t("cbt.cases.clearCase")}
                </button>
              </div>

              {confirmClear ? (
                <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5">
                  <p className="text-[11.5px] leading-5 text-rose-800">
                    {t("cbt.cases.confirmClear", {
                      code: currentCase.code,
                      count: currentCase.entries.length,
                    })}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClearCase(currentCase.id);
                        setConfirmClear(false);
                      }}
                      className="h-8 flex-1 rounded-lg bg-rose-600 text-[11px] font-semibold text-white transition hover:bg-rose-700"
                    >
                      {t("cbt.cases.clearConfirm")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="h-8 flex-1 rounded-lg border border-rose-200 bg-white text-[11px] font-medium text-rose-600 transition hover:bg-rose-50"
                    >
                      {t("cbt.cases.cancel")}
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                <HistoryIcon className="h-4 w-4 text-teal-600" />
                <h4 className="text-[12px] font-semibold text-slate-800">
                  {t("cbt.cases.timelineTitle")}
                </h4>
                <span className="ml-auto text-[10px] text-slate-400">
                  {t("cbt.cases.timelineHint")}
                </span>
              </div>


              {currentCase.entries.length === 0 ? (
                <div className="mt-2 flex flex-col items-center gap-1 rounded-xl border border-dashed border-slate-200 px-3 py-7 text-center">
                  <FolderIcon className="h-6 w-6 text-slate-300" />
                  <p className="text-[12px] text-slate-500">
                    {t("cbt.cases.caseEmpty")}
                  </p>
                  <p className="text-[10.5px] leading-4 text-slate-400">
                    {t("cbt.cases.caseEmptyHint")}
                  </p>
                </div>
              ) : (
                <ul className="mt-2 space-y-2">
                  {currentCase.entries.map((entry) => (
                    <li
                      key={entry.id}
                      className="group relative rounded-xl border border-slate-200 bg-slate-50/60 p-3 transition hover:border-teal-200 hover:bg-white hover:shadow-sm"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectEntry(entry)}
                        className="block w-full pr-7 text-left"
                      >
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200">
                            {formatDateTime(entry.createdAt)}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${
                              entry.kind === "analysis"
                                ? "bg-teal-50 text-teal-700 ring-1 ring-teal-100"
                                : "bg-sky-50 text-sky-700 ring-1 ring-sky-100"
                            }`}
                          >
                            {entry.kind === "analysis"
                              ? t("cbt.cases.typeAnalysis")
                              : t("cbt.cases.typeSocratic")}
                          </span>
                          {entry.intensity !== null ? (
                            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[9.5px] font-semibold text-amber-700 ring-1 ring-amber-100">
                              {t("cbt.cases.intensityShort", {
                                value: entry.intensity,
                              })}
                            </span>
                          ) : null}
                        </span>
                        <p className="mt-1.5 line-clamp-2 text-[12px] leading-5 text-slate-600">
                          {entry.complaint}
                        </p>
                        <span className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-medium text-teal-700">
                          {t("cbt.cases.loadEntry")}
                          <ArrowRightIcon className="h-3 w-3" />
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteEntry(currentCase.id, entry.id)}
                        aria-label={t("cbt.cases.deleteEntryAria")}
                        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : (
            <div className="mt-4 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center">
              <FolderIcon className="h-8 w-8 text-slate-300" />
              <p className="text-[13px] font-medium text-slate-600">
                {t("cbt.cases.emptyCases")}
              </p>
              <p className="text-[11px] leading-5 text-slate-400">
                {t("cbt.cases.emptyCasesHint")}
              </p>
            </div>
          )}

          <p className="mt-4 rounded-xl bg-slate-100/80 px-3 py-2 text-[10px] leading-4 text-slate-400">
            {t("cbt.cases.privacy")}
          </p>
        </div>
      </div>
    </div>
  );
}


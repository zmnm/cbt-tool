"use client";

import { useEffect, useState } from "react";
import { ArrowRightIcon, CloseIcon, HistoryIcon, TrashIcon } from "./icons";
import { formatDateTime, type HistoryEntry } from "@/lib/types";
import { useLanguage } from "@/lib/i18n";
import { HISTORY_LIMIT } from "@/lib/storage";

type HistoryPanelProps = {
  open: boolean;
  entries: HistoryEntry[];
  onClose: () => void;
  onSelect: (entry: HistoryEntry) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
};

export default function HistoryPanel({
  open,
  entries,
  onClose,
  onSelect,
  onDelete,
  onClear,
}: HistoryPanelProps) {
  const { t } = useLanguage();
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[65]" role="dialog" aria-modal="true" aria-labelledby="history-title">
      <button
        type="button"
        aria-label={t("cbt.history.backdropAria")}
        onClick={onClose}
        className="animate-fade-in absolute inset-0 h-full w-full cursor-default bg-slate-900/40 backdrop-blur-[2px]"
      />

      <div className="animate-sheet-up absolute inset-x-0 bottom-0 flex max-h-[82dvh] flex-col rounded-t-3xl border border-slate-200/80 bg-slate-50 shadow-2xl shadow-slate-900/20 sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[420px] sm:rounded-none sm:border-y-0 sm:border-r-0">
        <div className="flex items-center justify-between border-b border-slate-200/80 bg-white px-5 pb-3.5 pt-4 sm:pt-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
              <HistoryIcon className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 id="history-title" className="text-[15px] font-semibold text-slate-900">
                {t("cbt.history.title")}
              </h2>
              <p className="text-[11px] leading-4 text-slate-400">
                {t("cbt.history.subtitle", { limit: HISTORY_LIMIT })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("cbt.history.closeAria")}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <CloseIcon className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
          {entries.length === 0 ? (
            <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 text-center">
              <HistoryIcon className="h-8 w-8 text-slate-300" />
              <p className="text-sm text-slate-500">{t("cbt.history.empty")}</p>
              <p className="text-xs text-slate-400">{t("cbt.history.emptyHint")}</p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {entries.map((entry) => (
                <li
                  key={entry.id}
                  className="group relative rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm transition hover:border-teal-200 hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => onSelect(entry)}
                    className="block w-full pr-9 text-left"
                  >
                    <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                      {formatDateTime(entry.createdAt)}
                    </span>
                    <p className="mt-2 line-clamp-2 text-[13px] leading-5 text-slate-700">
                      {entry.complaint}
                    </p>
                    <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-teal-700">
                      {t("cbt.history.view")}
                      <ArrowRightIcon className="h-3.5 w-3.5" />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(entry.id)}
                    aria-label={t("cbt.history.deleteAria")}
                    className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {entries.length > 0 ? (
          <div className="border-t border-slate-200/80 bg-white px-5 pb-[calc(env(safe-area-inset-bottom)_+_0.9rem)] pt-3">
            {confirmClear ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClear();
                    setConfirmClear(false);
                  }}
                  className="h-10 flex-1 rounded-xl bg-rose-600 text-sm font-semibold text-white transition hover:bg-rose-700"
                >
                  {t("cbt.history.confirmClear")}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="h-10 flex-1 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  {t("cbt.history.cancel")}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="h-10 w-full rounded-xl text-sm font-medium text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
              >
                {t("cbt.history.clearAll")}
              </button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

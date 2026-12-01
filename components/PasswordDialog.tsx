"use client";

import { useEffect, useRef, useState } from "react";
import { EyeIcon, EyeOffIcon, KeyIcon, ShieldLockIcon } from "./icons";
import { useLanguage } from "@/lib/i18n";

type PasswordDialogProps = {
  open: boolean;
  dismissible: boolean;
  initialPassword: string;
  error?: string | null;
  onCancel: () => void;
  onSubmit: (password: string) => void;
};

export default function PasswordDialog({
  open,
  dismissible,
  initialPassword,
  error,
  onCancel,
  onSubmit,
}: PasswordDialogProps) {
  const { t } = useLanguage();
  const [value, setValue] = useState(initialPassword);
  const [visible, setVisible] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 150);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && dismissible) onCancel();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, dismissible, onCancel]);

  if (!open) return null;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-[70] flex items-end justify-center bg-slate-900/50 px-4 pb-6 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="password-dialog-title"
    >
      <div className="animate-sheet-up w-full max-w-sm rounded-3xl border border-white/70 bg-white p-6 shadow-2xl shadow-slate-900/25">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
          <ShieldLockIcon className="h-6 w-6" />
        </div>

        <h2
          id="password-dialog-title"
          className="mt-4 text-center text-lg font-semibold text-slate-900"
        >
          {t("password.title")}
        </h2>
        <p className="mt-1.5 text-center text-[13px] leading-5 text-slate-500">
          {t("password.description")}
        </p>

        <form onSubmit={handleSubmit} className="mt-5">
          <label htmlFor="access-password" className="sr-only">
            {t("password.label")}
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
              <KeyIcon className="h-4.5 w-4.5" />
            </span>
            <input
              ref={inputRef}
              id="access-password"
              type={visible ? "text" : "password"}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              autoComplete="current-password"
              placeholder={t("password.placeholder")}
              className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-11 text-base text-slate-900 outline-none transition focus:border-teal-400 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
            />
            <button
              type="button"
              onClick={() => setVisible((current) => !current)}
              aria-label={visible ? t("password.hide") : t("password.show")}
              className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            >
              {visible ? <EyeOffIcon className="h-4.5 w-4.5" /> : <EyeIcon className="h-4.5 w-4.5" />}
            </button>
          </div>

          {error ? (
            <p role="alert" className="mt-2.5 text-[13px] leading-5 text-rose-600">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={!value.trim()}
            className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-teal-600 text-[15px] font-semibold text-white shadow-lg shadow-teal-600/25 transition hover:bg-teal-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/30 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
          >
            {t("password.submit")}
          </button>

          {dismissible ? (
            <button
              type="button"
              onClick={onCancel}
              className="mt-2.5 h-10 w-full rounded-xl text-sm font-medium text-slate-500 transition hover:bg-slate-50 hover:text-slate-700"
            >
              {t("password.cancel")}
            </button>
          ) : null}
        </form>

        <p className="mt-4 border-t border-slate-100 pt-3 text-center text-[11px] leading-4 text-slate-400">
          {t("password.footnote")}
        </p>
      </div>
    </div>
  );
}

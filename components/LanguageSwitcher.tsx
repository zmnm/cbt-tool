"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CheckIcon, ChevronDownIcon, GlobeIcon } from "./icons";
import {
  LANGUAGE_OPTIONS,
  localizedPath,
  useLanguage,
  type Language,
} from "@/lib/i18n";

/**
 * 顶部导航右侧的语言胶囊：中 / 日 / EN。
 * 切换语言时同步跳转到对应语言路径（/、/jp、/en），保证 URL 与界面一致。
 */
export default function LanguageSwitcher() {
  const { language, setLanguage, t } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const current =
    LANGUAGE_OPTIONS.find((option) => option.value === language) ??
    LANGUAGE_OPTIONS[0];

  const handleSelect = (next: Language) => {
    setOpen(false);
    setLanguage(next);
    const target = localizedPath(next, pathname);
    if (target !== pathname) router.push(target);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("nav.languageAria")}
        title={t("nav.languageAria")}
        className="flex h-9 items-center gap-1 rounded-full border border-stone-200/80 bg-white/80 px-2.5 text-[12px] font-semibold text-stone-600 shadow-sm shadow-stone-200/40 transition hover:border-teal-200 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20 sm:h-10 sm:px-3"
      >
        <GlobeIcon className="h-4 w-4 shrink-0" />
        <span className="leading-none">{current.short}</span>
        <ChevronDownIcon
          className={`h-3 w-3 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label={t("nav.languageMenu")}
          className="animate-fade-in absolute right-0 z-[60] mt-2 w-36 overflow-hidden rounded-2xl border border-stone-200/90 bg-white p-1 shadow-xl shadow-stone-900/10"
        >
          {LANGUAGE_OPTIONS.map((option) => {
            const active = option.value === language;
            return (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => handleSelect(option.value)}
                className={`flex h-9 w-full items-center justify-between gap-2 rounded-xl px-2.5 text-[13px] transition ${
                  active
                    ? "bg-teal-50 font-semibold text-teal-700"
                    : "font-medium text-stone-600 hover:bg-stone-50 hover:text-stone-900"
                }`}
              >
                <span>{option.label}</span>
                {active ? (
                  <CheckIcon className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                ) : (
                  <span className="text-[10px] font-normal text-stone-400">
                    {option.short}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

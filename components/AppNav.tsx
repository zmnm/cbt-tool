"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrainIcon, HeartIcon, ShieldLockIcon, SparklesIcon } from "./icons";
import LanguageSwitcher from "./LanguageSwitcher";
import { useLanguage } from "@/lib/i18n";

export default function AppNav() {
  const pathname = usePathname();
  const { language, t } = useLanguage();

  const prefix = language === "ja" ? "/jp" : language === "en" ? "/en" : "";
  const homeHref = prefix ? prefix : "/";
  const reparentingHref = `${prefix}/reparenting`;
  const activeMode =
    pathname.startsWith("/reparenting") ||
    pathname.startsWith("/jp/reparenting") ||
    pathname.startsWith("/en/reparenting")
      ? "reparenting"
      : "cbt";

  const tabs = [
    {
      href: homeHref,
      label: t("nav.cbt"),
      icon: BrainIcon,
      mode: "cbt" as const,
      activeClass: "bg-teal-600 text-white shadow-sm shadow-teal-600/25",
    },
    {
      href: reparentingHref,
      label: t("nav.reparenting"),
      icon: HeartIcon,
      mode: "reparenting" as const,
      activeClass: "bg-[#bd6f52] text-white shadow-sm shadow-[#bd6f52]/25",
    },
  ];

  return (
    <nav
      aria-label={t("nav.aria")}
      className="sticky top-0 z-50 border-b border-stone-200/70 bg-[#fffdf9]/90 backdrop-blur-xl"
    >
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-3 sm:px-6">
        <Link
          href={homeHref}
          className="hidden items-center gap-2 text-sm font-semibold text-stone-700 transition hover:text-stone-900 sm:flex sm:flex-1"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-[#bd6f52] text-white shadow-sm">
            <SparklesIcon className="h-4 w-4" />
          </span>
          <span className="hidden md:inline">{t("nav.brand")}</span>
        </Link>

        <div className="flex flex-1 items-center justify-center sm:justify-start">
          <div className="flex items-center gap-1 rounded-full border border-stone-200/80 bg-white/80 p-1 shadow-sm shadow-stone-200/40">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeMode === tab.mode;

              return (
                <Link
                  key={tab.mode}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20 sm:h-10 sm:px-5 sm:text-[15px] ${
                    active
                      ? tab.activeClass
                      : "text-stone-500 hover:bg-stone-50 hover:text-stone-800"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap">{tab.label}</span>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="flex flex-1 items-center justify-end gap-2">
          <span className="hidden items-center gap-1.5 text-[11px] text-stone-400 lg:flex">
            <ShieldLockIcon className="h-3.5 w-3.5" />
            {t("nav.dataLocal")}
          </span>
          <LanguageSwitcher />
        </div>
      </div>
    </nav>
  );
}

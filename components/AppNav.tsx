"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrainIcon, HeartIcon, ShieldLockIcon, SparklesIcon } from "./icons";

const TABS = [
  {
    href: "/",
    label: "专业 CBT 分析",
    icon: BrainIcon,
    activeClass: "bg-teal-600 text-white shadow-sm shadow-teal-600/25",
  },
  {
    href: "/reparenting",
    label: "温柔再抚育模式",
    icon: HeartIcon,
    activeClass: "bg-[#bd6f52] text-white shadow-sm shadow-[#bd6f52]/25",
  },
] as const;

export default function AppNav() {
  const pathname = usePathname();
  const activeMode = pathname.startsWith("/reparenting") ? "reparenting" : "cbt";

  return (
    <nav
      aria-label="功能模式切换"
      className="sticky top-0 z-50 border-b border-stone-200/70 bg-[#fffdf9]/90 backdrop-blur-xl"
    >
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-center gap-3 px-3 sm:justify-between sm:px-6">
        <Link
          href="/"
          className="hidden items-center gap-2 text-sm font-semibold text-stone-700 transition hover:text-stone-900 sm:flex"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-[#bd6f52] text-white shadow-sm">
            <SparklesIcon className="h-4 w-4" />
          </span>
          <span className="hidden md:inline">内在工作空间</span>
        </Link>

        <div className="flex items-center gap-1 rounded-full border border-stone-200/80 bg-white/80 p-1 shadow-sm shadow-stone-200/40">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeMode === (tab.href === "/reparenting" ? "reparenting" : "cbt");

            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-9 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20 sm:px-4 sm:text-[13px] ${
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

        <span className="hidden items-center gap-1.5 text-[11px] text-stone-400 lg:flex">
          <ShieldLockIcon className="h-3.5 w-3.5" />
          数据仅存本机
        </span>
      </div>
    </nav>
  );
}

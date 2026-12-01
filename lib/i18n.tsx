"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { DEFAULT_RESPONSE_LANG, type ResponseLang } from "./language";
import { DICTIONARIES, type Dictionary } from "./i18n-dictionary";

/** 界面语言与接口语言共用同一套取值：zh | ja | en。 */
export type Language = ResponseLang;

export const LANGUAGES = ["zh", "ja", "en"] as const;
export const DEFAULT_LANGUAGE: Language = DEFAULT_RESPONSE_LANG;
export const LANGUAGE_STORAGE_KEY = "cbt-tool:language";

export type LanguageOption = {
  value: Language;
  /** 胶囊按钮里的极简标识：中 / 日 / EN */
  short: string;
  /** 下拉菜单里的完整名称（始终用该语言自己的写法） */
  label: string;
};

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { value: "zh", short: "中", label: "中文" },
  { value: "ja", short: "日", label: "日本語" },
  { value: "en", short: "EN", label: "English" },
];

export function isLanguage(value: unknown): value is Language {
  return value === "zh" || value === "ja" || value === "en";
}

/** `/jp` 与 `/en` 是语言入口；其余路径返回 null，交给 LocalStorage 偏好决定。 */
export function languageFromPathname(
  pathname: string | null | undefined,
): Language | null {
  if (!pathname) return null;
  const first = pathname.split("/").filter(Boolean)[0];
  if (first === "jp") return "ja";
  if (first === "en") return "en";
  return null;
}

export function languagePrefix(language: Language): "" | "/jp" | "/en" {
  if (language === "ja") return "/jp";
  if (language === "en") return "/en";
  return "";
}

/** 去掉 `/jp`、`/en` 前缀，返回以 `/` 开头的站内路径。 */
export function stripLanguagePrefix(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] === "jp" || segments[0] === "en") segments.shift();
  return segments.length > 0 ? `/${segments.join("/")}` : "/";
}

/** 把站内路径转换成目标语言下的路径，例如 (/reparenting, ja) → /jp/reparenting。 */
export function localizedPath(language: Language, pathname: string): string {
  const rest = stripLanguagePrefix(pathname);
  const prefix = languagePrefix(language);
  if (!prefix) return rest;
  return rest === "/" ? prefix : `${prefix}${rest}`;
}

/** 浏览器语音识别 / 朗读使用的 BCP 47 语言代码。 */
export function speechLangFor(language: Language): string {
  if (language === "ja") return "ja-JP";
  if (language === "en") return "en-US";
  return "zh-CN";
}

export function htmlLangFor(language: Language): string {
  return speechLangFor(language);
}

export function readStoredLanguage(): Language | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isLanguage(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function storeLanguage(language: Language): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    /* LocalStorage 不可用时（隐私模式等）只影响持久化，不影响本次切换。 */
  }
}

function resolveKey(dictionary: Dictionary, key: string): unknown {
  return key.split(".").reduce<unknown>((value, part) => {
    if (typeof value !== "object" || value === null) return undefined;
    return (value as Record<string, unknown>)[part];
  }, dictionary);
}

function interpolate(
  template: string,
  vars?: Record<string, string | number>,
): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = vars[name];
    return value === undefined ? match : String(value);
  });
}

export type Translate = (
  key: string,
  vars?: Record<string, string | number>,
) => string;

type LanguageContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  t: Translate;
  tList: (key: string) => string[];
  speechLang: string;
  htmlLang: string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const routeLanguage = languageFromPathname(pathname);
  const [language, setLanguageState] = useState<Language>(
    routeLanguage ?? DEFAULT_LANGUAGE,
  );
  const hydratedRef = useRef(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect --
       URL 是语言的第一来源：/jp、/en 直接决定界面语言；
       根路径首次进入时再读取 LocalStorage 中保存的偏好。
       这属于与外部系统（URL / LocalStorage）同步的一次性初始化。 */
    if (routeLanguage) {
      setLanguageState((current) =>
        current === routeLanguage ? current : routeLanguage,
      );
      storeLanguage(routeLanguage);
      return;
    }
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    const stored = readStoredLanguage();
    if (stored) {
      setLanguageState((current) => (current === stored ? current : stored));
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [routeLanguage]);

  useEffect(() => {
    document.documentElement.lang = htmlLangFor(language);
  }, [language]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    storeLanguage(next);
  }, []);

  const t = useCallback<Translate>(
    (key, vars) => {
      const value = resolveKey(DICTIONARIES[language], key);
      if (typeof value === "string") return interpolate(value, vars);
      const fallback = resolveKey(DICTIONARIES[DEFAULT_LANGUAGE], key);
      return typeof fallback === "string" ? interpolate(fallback, vars) : key;
    },
    [language],
  );

  const tList = useCallback(
    (key: string): string[] => {
      const value = resolveKey(DICTIONARIES[language], key);
      if (Array.isArray(value)) {
        return value.filter((item): item is string => typeof item === "string");
      }
      const fallback = resolveKey(DICTIONARIES[DEFAULT_LANGUAGE], key);
      return Array.isArray(fallback)
        ? fallback.filter((item): item is string => typeof item === "string")
        : [];
    },
    [language],
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      t,
      tList,
      speechLang: speechLangFor(language),
      htmlLang: htmlLangFor(language),
    }),
    [language, setLanguage, t, tList],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within <LanguageProvider>");
  }
  return context;
}

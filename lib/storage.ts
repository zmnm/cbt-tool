import {
  REPARENTING_CHAT_LIMITS,
  type ReparentingChatMessage,
} from "./reparentingChat";
import { type HistoryEntry, normalizeAnalysis } from "./types";

export type InputMode = "guided" | "free";

export type DraftInput = {
  mode: InputMode;
  situation: string;
  thoughts: string;
  reactions: string;
  freeText: string;
};

export const EMPTY_DRAFT: DraftInput = {
  mode: "guided",
  situation: "",
  thoughts: "",
  reactions: "",
  freeText: "",
};

export const STORAGE_KEYS = {
  password: "cbt.access.password",
  history: "cbt.history.v1",
  draft: "cbt.draft.v2",
  reparentingChat: "cbt.reparenting.chat.v1",
} as const;

/** v1 草稿是单个字符串，读取时迁移到自由口述模式。 */
const LEGACY_DRAFT_KEY = "cbt.draft.v1";

/** 旧版再抚育单次倾诉草稿；升级为多轮聊天后顺手清理，避免留下旧内容。 */
const LEGACY_REPARENTING_DRAFT_KEY = "cbt.reparenting.draft.v1";

const DRAFT_FIELD_MAX = 4000;

export const HISTORY_LIMIT = 20;

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function read(key: string): string {
  try {
    return getStorage()?.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function write(key: string, value: string): void {
  try {
    getStorage()?.setItem(key, value);
  } catch {
    /* 隐私模式或配额不足时静默失败，不阻塞主流程 */
  }
}

function remove(key: string): void {
  try {
    getStorage()?.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function readPassword(): string {
  return read(STORAGE_KEYS.password);
}

export function savePassword(password: string): void {
  const trimmed = password.trim();
  if (trimmed) write(STORAGE_KEYS.password, trimmed);
  else remove(STORAGE_KEYS.password);
}

function asDraftText(value: unknown): string {
  return typeof value === "string" ? value.slice(0, DRAFT_FIELD_MAX) : "";
}

export function readDraft(): DraftInput {
  const raw = read(STORAGE_KEYS.draft);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      return {
        mode: parsed.mode === "free" ? "free" : "guided",
        situation: asDraftText(parsed.situation),
        thoughts: asDraftText(parsed.thoughts),
        reactions: asDraftText(parsed.reactions),
        freeText: asDraftText(parsed.freeText),
      };
    } catch {
      /* 解析失败时继续尝试旧版草稿 */
    }
  }

  const legacy = read(LEGACY_DRAFT_KEY);
  if (legacy.trim()) {
    return { ...EMPTY_DRAFT, mode: "free", freeText: legacy.slice(0, DRAFT_FIELD_MAX) };
  }

  return EMPTY_DRAFT;
}

export function saveDraft(draft: DraftInput): void {
  const hasContent = Boolean(
    draft.situation.trim() ||
      draft.thoughts.trim() ||
      draft.reactions.trim() ||
      draft.freeText.trim(),
  );

  if (!hasContent) {
    remove(STORAGE_KEYS.draft);
    remove(LEGACY_DRAFT_KEY);
    return;
  }

  write(STORAGE_KEYS.draft, JSON.stringify(draft));
  remove(LEGACY_DRAFT_KEY);
}

function parseReparentingChatMessage(value: unknown): ReparentingChatMessage | null {
  if (!value || typeof value !== "object") return null;

  const record = value as Record<string, unknown>;
  const role = record.role;
  if (role !== "user" && role !== "assistant") return null;

  const content =
    typeof record.content === "string"
      ? record.content.trim().slice(0, REPARENTING_CHAT_LIMITS.maxMessageLength)
      : "";
  if (!content) return null;

  const createdAt =
    typeof record.createdAt === "string" &&
    !Number.isNaN(new Date(record.createdAt).getTime())
      ? record.createdAt
      : new Date().toISOString();

  return {
    id: typeof record.id === "string" && record.id ? record.id : createId(),
    role,
    content,
    createdAt,
  };
}

/** 读取本机保存的多轮再抚育聊天记录。 */
export function readReparentingChat(): ReparentingChatMessage[] {
  remove(LEGACY_REPARENTING_DRAFT_KEY);

  const raw = read(STORAGE_KEYS.reparentingChat);
  if (!raw) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map((item) => parseReparentingChatMessage(item))
      .filter((item): item is ReparentingChatMessage => item !== null)
      .slice(-REPARENTING_CHAT_LIMITS.maxMessages);
  } catch {
    return [];
  }
}

export function saveReparentingChat(messages: ReparentingChatMessage[]): void {
  if (messages.length === 0) {
    remove(STORAGE_KEYS.reparentingChat);
    return;
  }

  write(
    STORAGE_KEYS.reparentingChat,
    JSON.stringify(messages.slice(-REPARENTING_CHAT_LIMITS.maxMessages)),
  );
}

export function clearReparentingChat(): void {
  remove(STORAGE_KEYS.reparentingChat);
  remove(LEGACY_REPARENTING_DRAFT_KEY);
}

function parseHistoryEntry(value: unknown): HistoryEntry | null {
  if (!value || typeof value !== "object") return null;

  const record = value as Record<string, unknown>;
  const complaint = typeof record.complaint === "string" ? record.complaint.trim() : "";
  if (!complaint) return null;

  const createdAt =
    typeof record.createdAt === "string" && record.createdAt
      ? record.createdAt
      : new Date().toISOString();

  return {
    id: typeof record.id === "string" && record.id ? record.id : createId(),
    createdAt,
    complaint,
    result: normalizeAnalysis(record.result),
  };
}

export function readHistory(): HistoryEntry[] {
  const raw = read(STORAGE_KEYS.history);
  if (!raw) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => parseHistoryEntry(item))
      .filter((item): item is HistoryEntry => item !== null)
      .slice(0, HISTORY_LIMIT);
  } catch {
    return [];
  }
}

export function saveHistory(entries: HistoryEntry[]): void {
  try {
    write(STORAGE_KEYS.history, JSON.stringify(entries.slice(0, HISTORY_LIMIT)));
  } catch {
    /* ignore */
  }
}

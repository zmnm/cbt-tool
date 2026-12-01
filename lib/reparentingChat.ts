/**
 * 温柔再抚育 · 多轮聊天共用的类型与回复约束。
 * 客户端用于存储与渲染，服务端再用 sanitizeAssistantReply() 做最后兜底。
 */

import type { ResponseLang } from "./language";

export type ReparentingChatRole = "user" | "assistant";

export type ReparentingChatMessage = {
  id: string;
  role: ReparentingChatRole;
  content: string;
  createdAt: string;
};

/** 发送给模型时只保留角色与内容，避免把本地 id、时间戳带进上下文。 */
export type ReparentingChatTurn = {
  role: ReparentingChatRole;
  content: string;
};

export const REPARENTING_CHAT_LIMITS = {
  /** 单条消息（含用户输入与模型回复）的上限 */
  maxMessageLength: 1000,
  /** 本机最多保留、单次最多发送的轮数（user + assistant 分别计数） */
  maxMessages: 60,
  /** 单次请求所有消息的总字数上限 */
  maxTotalChars: 12_000,
  /** 模型每次回复的硬上限 */
  maxReplyLength: 60,
  /** 模型每次最多说几句 */
  maxReplySentences: 3,
} as const;

/** 模型偶尔会漏出专业术语；在不改变语义的前提下换成日常口语（仅中文回复适用）。 */
const TERM_REPLACEMENTS: Array<[RegExp, string]> = [
  [/自动化思维|自动思维/g, "心里那句话"],
  [/核心信念/g, "心里最深的那个想法"],
  [/中间信念/g, "心里那条规矩"],
  [/认知扭曲|负性信念/g, "想偏的地方"],
  [/认知行为疗法|认知行为治疗|CBT/gi, "聊天"],
  [/苏格拉底式?/g, ""],
  [/共情/g, "懂你"],
  [/干预策略/g, "能试试的小事"],
  [/心理教育/g, "陪着聊聊"],
];

function compactText(value: string): string {
  return value
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/^\s*(?:[-*•·]|\d+\s*[.、)）])\s*/gm, "")
    .replace(/[*_#>`~]/g, "")
    .replace(/[ \t\u3000]+/g, " ")
    .replace(/\s*\n+\s*/g, " ")
    .trim();
}

function trimToLimit(text: string, max: number): string {
  if (text.length <= max) return text;

  const slice = text.slice(0, max);
  const boundary = Math.max(
    slice.lastIndexOf("。"),
    slice.lastIndexOf("！"),
    slice.lastIndexOf("？"),
    slice.lastIndexOf("."),
    slice.lastIndexOf("!"),
    slice.lastIndexOf("?"),
    slice.lastIndexOf("…"),
  );

  if (boundary >= Math.floor(max * 0.55)) {
    return slice.slice(0, boundary + 1).trim();
  }

  const head = slice
    .slice(0, max - 1)
    .replace(/[，、；：,;:\s]+$/, "")
    .trim();
  return head ? `${head}…` : "";
}

/**
 * 把模型回复清洗成 1-3 句、最多 60 字的微信短消息。
 * 正常情况下模型会遵守提示词，这里只处理偶发的列表化、术语或超长输出。
 * 术语替换只对简体中文生效，避免日文 / 英文回复里被塞进中文词。
 */
export function sanitizeAssistantReply(raw: string, lang: ResponseLang = "zh"): string {
  let text = compactText(raw);
  if (!text) return "";

  if (lang === "zh") {
    for (const [pattern, replacement] of TERM_REPLACEMENTS) {
      text = text.replace(pattern, replacement);
    }
  }

  text = text.replace(/^["“”'‘’「」]+|["“”'‘’「」]+$/g, "").trim();
  if (!text) return "";

  const sentences = text.match(/[^.。！？!?…]+[.。！？!?…]?/g) ?? [text];
  const picked: string[] = [];
  let length = 0;

  for (const item of sentences) {
    const sentence = item.trim();
    if (!sentence) continue;
    if (picked.length >= REPARENTING_CHAT_LIMITS.maxReplySentences) break;
    if (
      picked.length > 0 &&
      length + sentence.length > REPARENTING_CHAT_LIMITS.maxReplyLength
    ) {
      break;
    }
    picked.push(sentence);
    length += sentence.length;
  }

  // 英文句子之间需要保留空格，中日文直接相连即可。
  const joiner = lang === "en" ? " " : "";

  return trimToLimit(
    picked.join(joiner) || text,
    REPARENTING_CHAT_LIMITS.maxReplyLength,
  );
}

export function isReparentingChatRole(value: unknown): value is ReparentingChatRole {
  return value === "user" || value === "assistant";
}

export function toChatTurns(messages: ReparentingChatMessage[]): ReparentingChatTurn[] {
  return messages.map(({ role, content }) => ({ role, content }));
}

/** 聊天气泡上的时间：今天只显示时分，跨天补上日期。 */
export function formatChatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const time = new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);

  const now = new Date();
  if (date.toDateString() === now.toDateString()) return time;
  return `${date.getMonth() + 1}/${date.getDate()} ${time}`;
}

import { formatDateTime } from "./types";

/** 接口支持的两套分析模式。 */
export type AnalyzeMode = "cbt" | "reparenting";

/**
 * 「温柔再抚育模式」的四层回信结构。
 * 字段名保持 snake_case，与模型输出约定完全一致，避免提示词与前端漂移。
 */
export type ReparentingResult = {
  /** 1-2 句温柔问话，35 字以内，第一句先接住情绪 */
  warm_greeting: string;
  /** 理想父母口吻的无条件安抚，60-80 字，2-3 句 */
  unconditional_soothing: string;
  /** 2 个温和、不评判的苏格拉底式提问，每个 30 字以内 */
  gentle_socratic_questions: string[];
  /** 给内在小孩的 1 个具体小动作，30 字以内 */
  tiny_self_care: string;
};

export const EMPTY_REPARENTING_RESULT: ReparentingResult = {
  warm_greeting: "",
  unconditional_soothing: "",
  gentle_socratic_questions: [],
  tiny_self_care: "",
};

/** 再抚育回信的字段上限，提示词与服务端兜底共用同一套标准。 */
export const REPARENTING_LIMITS = {
  warmGreeting: 35,
  soothing: 80,
  question: 30,
  selfCare: 30,
  questionCount: 2,
} as const;

function asText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

/** 合并空白，避免模型用换行把短句撑成多段。 */
function compactText(value: string): string {
  return value.replace(/[ \t\u3000]+/g, " ").replace(/\s*\n+\s*/g, " ").trim();
}

type FitOptions = {
  /** 硬截断时补上的结尾标点 */
  ending?: string;
  /** 允许作为截断点的标点 */
  boundaries?: string[];
  /** 截断点至少落在上限的哪个比例之后，避免只剩半句 */
  minBoundaryRatio?: number;
};

/**
 * 按字数上限裁剪，优先在完整句末截断；没有合适句末时硬截并补句号/问号。
 * 仅在模型未遵守提示词时兜底，正常输出不会触发裁剪。
 */
function fitText(
  value: string,
  max: number,
  {
    ending = "。",
    boundaries = ["。", "！", "？", "；", "，"],
    minBoundaryRatio = 0.6,
  }: FitOptions = {},
): string {
  const text = compactText(value);
  if (text.length <= max) return text;

  const slice = text.slice(0, max);
  const boundary = boundaries.reduce(
    (lastIndex, char) => Math.max(lastIndex, slice.lastIndexOf(char)),
    -1,
  );

  if (boundary >= Math.floor(max * minBoundaryRatio)) {
    return slice.slice(0, boundary + 1).trim();
  }

  const head = slice
    .slice(0, Math.max(0, max - 1))
    .replace(/[，、；：,;:\s]+$/, "")
    .trim();
  return head ? `${head}${ending}` : "";
}

function pickText(source: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = asText(source[key]);
    if (value) return value;
  }
  return "";
}

/** 去掉模型偶尔带上的序号、项目符号，保留问题本体。 */
function stripQuestionPrefix(value: string): string {
  return value.replace(/^\s*(?:\d+\s*[.、)）]|[-*•])\s*/, "").trim();
}

function asQuestionList(value: unknown): string[] {
  const rawItems = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/\r?\n/)
      : value == null
        ? []
        : [value];

  const questions: string[] = [];

  for (const item of rawItems) {
    if (typeof item === "string") {
      const cleaned = stripQuestionPrefix(item);
      if (cleaned) questions.push(cleaned);
      continue;
    }

    if (!item || typeof item !== "object") continue;

    const record = item as Record<string, unknown>;
    const text = stripQuestionPrefix(
      pickText(record, ["question", "text", "content", "prompt", "value"]),
    );
    if (text) questions.push(text);
  }

  // 提示词约定只问 2 个问题，防止模型多给时把卡片撑得过长。
  return questions.slice(0, REPARENTING_LIMITS.questionCount);
}

/** 将模型返回的任意 JSON 归一化为再抚育页面可安全渲染的结构。 */
export function normalizeReparenting(raw: unknown): ReparentingResult {
  const data =
    raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};

  const questions = asQuestionList(
    data.gentle_socratic_questions ??
      data.gentleSocraticQuestions ??
      data.socratic_questions ??
      data.socraticQuestions ??
      data.questions,
  );

  return {
    warm_greeting: fitText(
      pickText(data, ["warm_greeting", "warmGreeting", "greeting", "opening"]),
      REPARENTING_LIMITS.warmGreeting,
      { boundaries: ["。", "！", "？", "；"], minBoundaryRatio: 0.7 },
    ),
    unconditional_soothing: fitText(
      pickText(data, [
        "unconditional_soothing",
        "unconditionalSoothing",
        "soothing",
        "validation",
        "comfort",
      ]),
      REPARENTING_LIMITS.soothing,
      // 80 字上限下，0.75 保证截断点不早于 60 字，尽量落在 60-80 字区间。
      { minBoundaryRatio: 0.75 },
    ),
    gentle_socratic_questions: questions.map((question) =>
      fitText(question, REPARENTING_LIMITS.question, {
        ending: "？",
        boundaries: ["？"],
      }),
    ),
    tiny_self_care: fitText(
      pickText(data, [
        "tiny_self_care",
        "tinySelfCare",
        "self_care",
        "selfCare",
        "suggestion",
        "action",
      ]),
      REPARENTING_LIMITS.selfCare,
    ),
  };
}

/** 判断再抚育结果是否含有可展示的内容。 */
export function isReparentingEmpty(result: ReparentingResult): boolean {
  return (
    !result.warm_greeting &&
    !result.unconditional_soothing &&
    result.gentle_socratic_questions.length === 0 &&
    !result.tiny_self_care
  );
}

/** 生成复制按钮使用的纯文本回信。 */
export function buildReparentingText(
  result: ReparentingResult,
  createdAt?: string,
): string {
  const lines: string[] = ["温柔再抚育回信"];

  if (createdAt) lines.push(`生成时间：${formatDateTime(createdAt)}`);

  lines.push("", "【先接住你的情绪】", result.warm_greeting || "（未生成）");
  lines.push("", "【你值得被无条件爱着】", result.unconditional_soothing || "（未生成）");

  lines.push("", "【如果你愿意，我们一起看看】");
  if (result.gentle_socratic_questions.length > 0) {
    result.gentle_socratic_questions.forEach((question, index) => {
      lines.push(`${index + 1}. ${question}`);
    });
  } else {
    lines.push("（未生成）");
  }

  lines.push("", "【给此刻的自己一个小拥抱】", result.tiny_self_care || "（未生成）");
  lines.push(
    "",
    "———",
    "这封回信由 AI 生成，愿你在此刻被温柔接住；它不能替代专业心理帮助。",
  );

  return lines.join("\n");
}

/** 按四个层次拆成朗读片段，让浏览器语音更自然地在段落间停顿。 */
export function buildReparentingSpeech(result: ReparentingResult): string[] {
  return [
    result.warm_greeting,
    result.unconditional_soothing,
    ...result.gentle_socratic_questions,
    result.tiny_self_care,
  ]
    .map((item) => item.trim())
    .filter(Boolean);
}

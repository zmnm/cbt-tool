/**
 * 箭头向下（Downward Arrow）与苏格拉底式深挖的数据结构、
 * 容错归一化以及复制 / 朗读文本构建。服务端与客户端共用。
 */

import { formatDateTime } from "./types";

export const MIN_THOUGHT_LENGTH = 2;
export const MAX_THOUGHT_LENGTH = 500;
export const MAX_CONTEXT_LENGTH = 1200;

/** 工作台空状态展示的五个苏格拉底提问维度。 */
export const SOCRATIC_DIMENSIONS = [
  "寻找证据",
  "替代性解释",
  "去灾难化",
  "双重标准法",
  "实用性评估",
] as const;

export type DownwardArrowStep = {
  /** 层级名称，如「表层自动思维」「中间规则」「核心信念」 */
  layer: string;
  /** 这一层浮现的第一人称想法或信念 */
  content: string;
  /** 继续向下追问的话术 */
  question: string;
};

export type SocraticQuestion = {
  /** 提问维度，如「寻找证据」「去灾难化」 */
  dimension: string;
  /** 咨询师可以直接说出口的提问 */
  question: string;
  /** 预期的认知松动与理性视角 */
  guided_feedback: string;
};

export type SocraticResult = {
  /** 3-4 步向下箭头链，最后一步通常为核心信念 */
  downward_arrow_chain: DownwardArrowStep[];
  /** 4-5 组苏格拉底提问与预期反馈 */
  socratic_questions_and_feedback: SocraticQuestion[];
  /** 一句客观、有力量的理性替代思维 */
  balanced_thought: string;
  /** 2-3 条认知与行为层面的具体应对策略 */
  recommended_coping: string[];
};

export const EMPTY_SOCRATIC_RESULT: SocraticResult = {
  downward_arrow_chain: [],
  socratic_questions_and_feedback: [],
  balanced_thought: "",
  recommended_coping: [],
};

function asText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value == null) return [];
  if (typeof value === "string") {
    return value
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (typeof value === "object") return Object.values(value as Record<string, unknown>);
  return [value];
}

function pickText(source: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = asText(source[key]);
    if (value) return value;
  }
  return "";
}

function normalizeStep(value: unknown, index: number): DownwardArrowStep | null {
  if (typeof value === "string") {
    const content = value.trim();
    if (!content) return null;
    return {
      layer: index === 0 ? "表层自动思维" : `第 ${index + 1} 层`,
      content,
      question: "",
    };
  }

  const record = asRecord(value);
  const content = pickText(record, [
    "content",
    "thought",
    "belief",
    "statement",
    "meaning",
    "answer",
    "text",
  ]);
  if (!content) return null;

  const layer =
    pickText(record, ["layer", "level", "stage", "label", "name", "type"]) ||
    (index === 0 ? "表层自动思维" : `第 ${index + 1} 层`);

  return {
    layer,
    content,
    question: pickText(record, [
      "question",
      "downward_question",
      "downwardQuestion",
      "prompt",
      "inquiry",
    ]),
  };
}

function normalizeRound(value: unknown): SocraticQuestion | null {
  const record = asRecord(value);
  const question = pickText(record, ["question", "ask", "inquiry", "prompt", "text"]);
  const guidedFeedback = pickText(record, [
    "guided_feedback",
    "guidedFeedback",
    "feedback",
    "expected_feedback",
    "expectedFeedback",
    "rationale",
    "insight",
  ]);

  if (!question && !guidedFeedback) return null;

  return {
    dimension:
      pickText(record, ["dimension", "category", "type", "name", "label"]) || "苏格拉底提问",
    question,
    guided_feedback: guidedFeedback,
  };
}

function normalizeCoping(value: unknown): string[] {
  const list: string[] = [];

  for (const item of asList(value)) {
    if (typeof item === "string") {
      const text = item.trim();
      if (text) list.push(text);
      continue;
    }

    const record = asRecord(item);
    const text = pickText(record, [
      "strategy",
      "content",
      "action",
      "text",
      "suggestion",
      "description",
    ]);
    if (text) list.push(text);
  }

  return list.slice(0, 3);
}

/**
 * 将模型返回的任意结构归一化，避免字段漂移导致抽屉崩溃。
 * 兼容 snake_case / camelCase、字符串数组以及被包在 result 里的对象。
 */
export function normalizeSocratic(payload: unknown): SocraticResult {
  const root = asRecord(payload);
  const source =
    !root.downward_arrow_chain &&
    !root.downwardArrowChain &&
    !root.socratic_questions_and_feedback &&
    root.result
      ? asRecord(root.result)
      : root;

  const chain = asList(
    source.downward_arrow_chain ??
      source.downwardArrowChain ??
      source.arrow_chain ??
      source.arrowChain ??
      source.chain,
  )
    .map((item, index) => normalizeStep(item, index))
    .filter((item): item is DownwardArrowStep => item !== null)
    .slice(0, 4);

  const rounds = asList(
    source.socratic_questions_and_feedback ??
      source.socraticQuestionsAndFeedback ??
      source.socratic_questions ??
      source.socraticQuestions ??
      source.questions,
  )
    .map((item) => normalizeRound(item))
    .filter((item): item is SocraticQuestion => item !== null)
    .slice(0, 5);

  const balancedThought = pickText(source, [
    "balanced_thought",
    "balancedThought",
    "balanced",
    "alternative_thought",
    "alternativeThought",
    "rational_response",
    "rationalResponse",
  ]);

  const recommendedCoping = normalizeCoping(
    source.recommended_coping ??
      source.recommendedCoping ??
      source.coping ??
      source.coping_strategies ??
      source.copingStrategies,
  );

  return {
    downward_arrow_chain: chain,
    socratic_questions_and_feedback: rounds,
    balanced_thought: balancedThought,
    recommended_coping: recommendedCoping,
  };
}

/** 判断深挖结果是否含有可展示的内容。 */
export function isSocraticEmpty(result: SocraticResult): boolean {
  return (
    result.downward_arrow_chain.length === 0 &&
    result.socratic_questions_and_feedback.length === 0 &&
    !result.balanced_thought &&
    result.recommended_coping.length === 0
  );
}

/** 生成「一键复制本次深挖记录」使用的纯文本。 */
export function buildSocraticText(
  thought: string,
  context: string,
  result: SocraticResult,
  createdAt?: string,
): string {
  const lines: string[] = ["箭头向下 / 苏格拉底式深挖记录"];

  if (createdAt) lines.push(`生成时间：${formatDateTime(createdAt)}`);

  lines.push("", "【自动思维 NAT】", thought || "（未填写）");

  if (context.trim()) {
    lines.push("", "【背景情境】", context.trim());
  }

  lines.push("", "【箭头向下链】");
  if (result.downward_arrow_chain.length > 0) {
    result.downward_arrow_chain.forEach((step, index) => {
      lines.push(`${index + 1}. ${step.layer}：${step.content}`);
      if (step.question) lines.push(`   ↓ 追问：${step.question}`);
    });
  } else {
    lines.push("（未生成）");
  }

  lines.push("", "【苏格拉底式提问与预期反馈】");
  if (result.socratic_questions_and_feedback.length > 0) {
    result.socratic_questions_and_feedback.forEach((round, index) => {
      lines.push(`${index + 1}. ${round.dimension}`);
      if (round.question) lines.push(`   问：${round.question}`);
      if (round.guided_feedback) lines.push(`   反馈：${round.guided_feedback}`);
    });
  } else {
    lines.push("（未生成）");
  }

  lines.push("", "【理性替代思维】", result.balanced_thought || "（未生成）");

  lines.push("", "【推荐应对方式】");
  if (result.recommended_coping.length > 0) {
    result.recommended_coping.forEach((item, index) => {
      lines.push(`${index + 1}. ${item}`);
    });
  } else {
    lines.push("（未生成）");
  }

  lines.push(
    "",
    "———",
    "本记录由 AI 生成，仅作教学与督导辅助，需在会谈中与来访者共同验证。",
  );

  return lines.join("\n");
}

/** 按「自动思维 → 向下箭头 → 苏格拉底提问 → 理性替代 → 应对方式」拆分朗读片段。 */
export function buildSocraticSpeech(
  thought: string,
  result: SocraticResult,
): string[] {
  const segments: string[] = [];

  if (thought.trim()) segments.push(`自动思维：${thought.trim()}`);

  result.downward_arrow_chain.forEach((step, index) => {
    const question = step.question ? `。继续追问：${step.question}` : "";
    segments.push(`第 ${index + 1} 层，${step.layer}：${step.content}${question}`);
  });

  result.socratic_questions_and_feedback.forEach((round) => {
    const parts = [round.dimension];
    if (round.question) parts.push(`咨询师可以问：${round.question}`);
    if (round.guided_feedback) parts.push(`可能的松动：${round.guided_feedback}`);
    segments.push(parts.join("。"));
  });

  if (result.balanced_thought) {
    segments.push(`理性替代思维：${result.balanced_thought}`);
  }

  if (result.recommended_coping.length > 0) {
    segments.push(`推荐应对方式：${result.recommended_coping.join("；")}`);
  }

  return segments.map((item) => item.trim()).filter(Boolean);
}


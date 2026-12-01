/**
 * CBT 认知概念化的数据结构与容错归一化工具。
 * 服务端（/api/analyze）与客户端（LocalStorage 历史记录）共用，
 * 避免大模型返回的结构漂移导致页面崩溃。
 */

export type Intervention = {
  /** 干预技术名称，如「向下箭头技术」 */
  name: string;
  /** 本次干预目标 */
  goal: string;
  /** 具体操作步骤 */
  steps: string[];
  /** 可直接使用的提问示例 */
  questions: string[];
};

export type AnalysisResult = {
  /** 触发事件：何时、何地、与谁、发生了什么 */
  triggerEvent: string;
  /** 自动思维（第一人称原话） */
  automaticThoughts: string[];
  /** 认知扭曲，格式为「名称：证据」 */
  cognitiveDistortions: string[];
  /** 中间信念：规则、态度与条件假设 */
  intermediateBeliefs: string;
  /** 核心信念：关于自我 / 他人 / 世界 */
  coreBeliefs: string[];
  /** 历史溯源：过去经历 / 童年印记与当下核心信念的联结；未填写则为空 */
  historicalLink: string;
  /** 认知模型路径总结 */
  modelSummary: string;
  /** 维持痛苦的行为恶性循环（短期缓解 → 长期代价） */
  behaviorCycle: string;
  /** 与行为循环一一对应的行为改变建议 */
  behaviorChangeSuggestions: string[];
  /** CBT 干预策略与提问示例 */
  interventions: Intervention[];
};

export type HistoryEntry = {
  id: string;
  createdAt: string;
  complaint: string;
  result: AnalysisResult;
};

export const EMPTY_RESULT: AnalysisResult = {
  triggerEvent: "",
  automaticThoughts: [],
  cognitiveDistortions: [],
  intermediateBeliefs: "",
  coreBeliefs: [],
  historicalLink: "",
  modelSummary: "",
  behaviorCycle: "",
  behaviorChangeSuggestions: [],
  interventions: [],
};

function asText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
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
  return [value];
}

function pickText(source: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = asText(source[key]);
    if (value) return value;
  }
  return "";
}

const THOUGHT_KEYS = ["text", "thought", "content", "statement", "name", "value"];
const BELIEF_KEYS = ["belief", "text", "content", "statement", "name", "value"];
const DISTORTION_KEYS = ["name", "type", "distortion", "label", "title", "text"];
const EVIDENCE_KEYS = ["evidence", "quote", "example", "thought", "description", "reflection"];

function toTextList(value: unknown, mainKeys: string[], evidenceKeys: string[] = []): string[] {
  const items: string[] = [];

  for (const item of asList(value)) {
    if (typeof item === "string" || typeof item === "number" || typeof item === "boolean") {
      const text = asText(item);
      if (text) items.push(text);
      continue;
    }

    if (!item || typeof item !== "object") continue;

    const record = item as Record<string, unknown>;
    const main = pickText(record, mainKeys);
    const evidence = evidenceKeys.length > 0 ? pickText(record, evidenceKeys) : "";

    if (main && evidence && !main.includes(evidence)) {
      items.push(`${main}：${evidence}`);
    } else if (main) {
      items.push(main);
    } else {
      const fallback = Object.values(record)
        .map((entry) => asText(entry))
        .filter(Boolean)
        .join("：");
      if (fallback) items.push(fallback);
    }
  }

  return items;
}

function toIntermediateBeliefs(value: unknown): string {
  const direct = asText(value);
  if (direct) return direct;

  if (Array.isArray(value)) {
    return toTextList(value, THOUGHT_KEYS).join("\n");
  }

  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const labelled: Array<[string, string]> = [
      ["rules", "规则"],
      ["attitudes", "态度"],
      ["assumptions", "假设"],
      ["conditionalAssumptions", "条件假设"],
    ];
    const parts: string[] = [];

    for (const [key, label] of labelled) {
      const list = toTextList(record[key], THOUGHT_KEYS);
      if (list.length > 0) parts.push(`${label}：${list.join("；")}`);
    }

    if (parts.length > 0) return parts.join("\n");

    return Object.values(record)
      .map((entry) => asText(entry))
      .filter(Boolean)
      .join("\n");
  }

  return "";
}

function toIntervention(value: unknown): Intervention {
  if (typeof value === "string") {
    return { name: value.trim(), goal: "", steps: [], questions: [] };
  }

  const record =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};

  const name =
    pickText(record, ["name", "title", "technique", "strategy", "intervention"]) || "CBT 干预技术";
  const goal = pickText(record, ["goal", "objective", "purpose", "rationale", "description"]);

  const steps = toTextList(record.steps ?? record.procedure ?? record.actions ?? record.howTo, [
    "text",
    "step",
    "content",
    "description",
    "name",
  ]);

  const questions = toTextList(
    record.questions ??
      record.sampleQuestions ??
      record.exampleQuestions ??
      record.prompts ??
      record.inquiries ??
      record.question,
    ["text", "question", "content", "prompt", "name"],
  );

  return { name, goal, steps, questions };
}

/** 将模型返回的任意 JSON 归一化为前端可安全渲染的结构。 */
export function normalizeAnalysis(raw: unknown): AnalysisResult {
  const data =
    raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};

  const interventions = asList(data.interventions ?? data.strategies ?? data.cbtInterventions)
    .map((item) => toIntervention(item))
    .filter(
      (item) =>
        Boolean(item.name) ||
        Boolean(item.goal) ||
        item.steps.length > 0 ||
        item.questions.length > 0,
    );

  return {
    triggerEvent: asText(data.triggerEvent ?? data.trigger ?? data.event),
    automaticThoughts: toTextList(data.automaticThoughts ?? data.thoughts, THOUGHT_KEYS),
    cognitiveDistortions: toTextList(
      data.cognitiveDistortions ?? data.distortions,
      DISTORTION_KEYS,
      EVIDENCE_KEYS,
    ),
    intermediateBeliefs: toIntermediateBeliefs(
      data.intermediateBeliefs ?? data.intermediateBelief ?? data.beliefs,
    ),
    coreBeliefs: toTextList(data.coreBeliefs ?? data.coreBelief, BELIEF_KEYS),
    historicalLink: asText(
      data.historicalLink ??
        data.historicalContext ??
        data.pastContextLink ??
        data.childhoodLink,
    ),
    modelSummary: asText(data.modelSummary ?? data.summary ?? data.path),
    behaviorCycle: asText(
      data.behaviorCycle ??
        data.behavioralCycle ??
        data.behavior_cycle ??
        data.viciousCycle ??
        data.behaviorLoop,
    ),
    behaviorChangeSuggestions: toTextList(
      data.behaviorChangeSuggestions ??
        data.behavior_change_suggestions ??
        data.behaviorSuggestions ??
        data.behavioralRecommendations,
      THOUGHT_KEYS,
    ),
    interventions,
  };
}

/** 判断结果是否含有可展示的内容。 */
export function isResultEmpty(result: AnalysisResult): boolean {
  return (
    !result.triggerEvent &&
    result.automaticThoughts.length === 0 &&
    result.cognitiveDistortions.length === 0 &&
    !result.intermediateBeliefs &&
    result.coreBeliefs.length === 0 &&
    !result.historicalLink &&
    !result.modelSummary &&
    !result.behaviorCycle &&
    result.behaviorChangeSuggestions.length === 0 &&
    result.interventions.length === 0
  );
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

/** 生成「一键复制全部笔记」使用的纯文本。 */
export function buildAnalysisText(
  complaint: string,
  result: AnalysisResult,
  createdAt?: string,
): string {
  const lines: string[] = ["CBT 认知概念化笔记"];

  if (createdAt) lines.push(`生成时间：${formatDateTime(createdAt)}`);

  lines.push("", "【脱敏主诉】", complaint.trim() || "（无）");

  lines.push("", "【触发事件】", result.triggerEvent || "（未识别）");

  lines.push("", "【自动思维】");
  if (result.automaticThoughts.length > 0) {
    result.automaticThoughts.forEach((item, index) => lines.push(`${index + 1}. ${item}`));
  } else {
    lines.push("（未识别）");
  }

  lines.push("", "【认知扭曲】");
  if (result.cognitiveDistortions.length > 0) {
    result.cognitiveDistortions.forEach((item) => lines.push(`- ${item}`));
  } else {
    lines.push("（未识别）");
  }

  lines.push("", "【中间信念】", result.intermediateBeliefs || "（未识别）");

  lines.push("", "【核心信念】");
  if (result.coreBeliefs.length > 0) {
    result.coreBeliefs.forEach((item) => lines.push(`- ${item}`));
  } else {
    lines.push("（未识别）");
  }

  if (result.historicalLink) {
    lines.push("", "【历史溯源（童年印记）】", result.historicalLink);
  }

  lines.push("", "【认知模型路径】", result.modelSummary || "（未识别）");

  lines.push("", "【行为恶性循环】", result.behaviorCycle || "（未识别）");

  lines.push("", "【行为改变建议】");
  if (result.behaviorChangeSuggestions.length > 0) {
    result.behaviorChangeSuggestions.forEach((item, index) =>
      lines.push(`${index + 1}. ${item}`),
    );
  } else {
    lines.push("（未生成）");
  }

  lines.push("", "【CBT 干预策略与提问示例】");
  if (result.interventions.length > 0) {
    result.interventions.forEach((item, index) => {
      lines.push(`${index + 1}. ${item.name}`);
      if (item.goal) lines.push(`   目标：${item.goal}`);
      if (item.steps.length > 0) {
        lines.push("   步骤：");
        item.steps.forEach((step, stepIndex) => lines.push(`     ${stepIndex + 1}) ${step}`));
      }
      if (item.questions.length > 0) {
        lines.push("   提问示例：");
        item.questions.forEach((question) => lines.push(`     · ${question}`));
      }
    });
  } else {
    lines.push("（未生成）");
  }

  lines.push(
    "",
    "———",
    "本笔记由 CBT 认知概念化辅助工具生成，仅供心理教育与督导辅助，不替代专业诊断与治疗。",
  );

  return lines.join("\n");
}



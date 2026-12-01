/**
 * 独立个案档案：数据结构、LocalStorage 容错读写、旧版历史迁移与 Markdown 报告。
 * 所有数据只保存在当前浏览器；本模块不发起任何网络请求。
 */

import { clampEmotionIntensity } from "./emotions";
import {
  isSocraticEmpty,
  normalizeSocratic,
  type SocraticResult,
} from "./socratic";
import {
  EMPTY_DRAFT,
  createId,
  normalizeDraftInput,
  readHistory,
  type DraftInput,
} from "./storage";
import {
  formatDateTime,
  isResultEmpty,
  normalizeAnalysis,
  type AnalysisResult,
} from "./types";

export const CASE_STORAGE_KEYS = {
  cases: "cbt.cases.v1",
  currentCase: "cbt.cases.current.v1",
} as const;

export const CASE_LIMITS = {
  cases: 50,
  entriesPerCase: 200,
  code: 60,
  note: 300,
} as const;

type CaseEntryBase = {
  id: string;
  createdAt: string;
  /** 时间轴上用于摘要展示的输入文本。 */
  complaint: string;
  /** CBT 分析记录的情绪强度；深挖记录没有评分，固定为 null。 */
  intensity: number | null;
};

export type AnalysisCaseEntry = CaseEntryBase & {
  kind: "analysis";
  draft: DraftInput;
  result: AnalysisResult;
};

export type SocraticCaseEntry = CaseEntryBase & {
  kind: "socratic";
  thought: string;
  context: string;
  result: SocraticResult;
};

export type CaseEntry = AnalysisCaseEntry | SocraticCaseEntry;

export type CaseFile = {
  id: string;
  code: string;
  note: string;
  createdAt: string;
  updatedAt: string;
  entries: CaseEntry[];
};

export type CaseArchive = {
  cases: CaseFile[];
  currentCaseId: string | null;
};

export type SocraticArchivePayload = {
  createdAt: string;
  thought: string;
  context: string;
  result: SocraticResult;
};

type ReportTranslate = (
  key: string,
  vars?: Record<string, string | number>,
) => string;

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readRaw(key: string): string | null {
  try {
    return getStorage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string): boolean {
  try {
    const storage = getStorage();
    if (!storage) return false;
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function removeRaw(key: string): void {
  try {
    getStorage()?.removeItem(key);
  } catch {
    /* ignore */
  }
}

function asText(value: unknown, maxLength?: number): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return typeof maxLength === "number" ? trimmed.slice(0, maxLength) : trimmed;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asIsoDate(value: unknown): string {
  return typeof value === "string" && !Number.isNaN(new Date(value).getTime())
    ? value
    : new Date().toISOString();
}

function asIntensity(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value)
    ? clampEmotionIntensity(value)
    : null;
}

function hasDraftContent(draft: DraftInput): boolean {
  return Boolean(
    draft.situation.trim() ||
      draft.thoughts.trim() ||
      draft.emotionTags.length > 0 ||
      draft.bodyReactions.trim() ||
      draft.behaviors.trim() ||
      draft.pastContext.trim() ||
      draft.freeText.trim(),
  );
}

function parseCaseEntry(value: unknown): CaseEntry | null {
  const record = asRecord(value);
  const createdAt = asIsoDate(record.createdAt);
  const id = asText(record.id) || createId();
  const kind =
    record.kind === "socratic" || record.socratic ? "socratic" : "analysis";

  if (kind === "socratic") {
    const source = asRecord(record.socratic);
    const result = normalizeSocratic(source.result ?? record.result);
    if (isSocraticEmpty(result)) return null;

    const thought =
      asText(source.thought) ||
      asText(record.thought) ||
      asText(record.complaint);
    if (!thought) return null;

    return {
      id,
      kind: "socratic",
      createdAt,
      complaint: thought.slice(0, 500),
      intensity: null,
      thought: thought.slice(0, 500),
      context: asText(source.context) || asText(record.context),
      result,
    };
  }

  const result = normalizeAnalysis(record.result ?? record.analysis);
  if (isResultEmpty(result)) return null;

  const complaint =
    asText(record.complaint) ||
    asText(asRecord(record.draft).freeText) ||
    result.triggerEvent;
  const parsedDraft = normalizeDraftInput(record.draft);
  const draft = hasDraftContent(parsedDraft)
    ? parsedDraft
    : {
        ...EMPTY_DRAFT,
        mode: "free" as const,
        freeText: complaint.slice(0, 4000),
      };

  return {
    id,
    kind: "analysis",
    createdAt,
    complaint: complaint.slice(0, 4000),
    intensity: asIntensity(record.intensity),
    draft,
    result,
  };
}

function parseCaseFile(value: unknown): CaseFile | null {
  const record = asRecord(value);
  const code = asText(record.code) || asText(record.name);
  if (!code) return null;

  const entries = Array.isArray(record.entries)
    ? record.entries
        .map((entry) => parseCaseEntry(entry))
        .filter((entry): entry is CaseEntry => entry !== null)
        .slice(0, CASE_LIMITS.entriesPerCase)
    : [];

  const createdAt = asIsoDate(record.createdAt);
  return {
    id: asText(record.id) || createId(),
    code: code.slice(0, CASE_LIMITS.code),
    note: asText(record.note, CASE_LIMITS.note),
    createdAt,
    updatedAt: asIsoDate(record.updatedAt ?? createdAt),
    entries,
  };
}

export function createCaseFile(
  code: string,
  note: string,
  createdAt = new Date().toISOString(),
): CaseFile {
  return {
    id: createId(),
    code: code.trim().slice(0, CASE_LIMITS.code),
    note: note.trim().slice(0, CASE_LIMITS.note),
    createdAt,
    updatedAt: createdAt,
    entries: [],
  };
}

export function createAnalysisCaseEntry(input: {
  createdAt: string;
  complaint: string;
  intensity: number | null;
  draft: DraftInput;
  result: AnalysisResult;
}): AnalysisCaseEntry {
  return {
    id: createId(),
    kind: "analysis",
    createdAt: input.createdAt,
    complaint: input.complaint.trim().slice(0, 4000),
    intensity: input.intensity,
    draft: input.draft,
    result: input.result,
  };
}

export function createSocraticCaseEntry(
  payload: SocraticArchivePayload,
): SocraticCaseEntry {
  return {
    id: createId(),
    kind: "socratic",
    createdAt: payload.createdAt,
    complaint: payload.thought.trim().slice(0, 500),
    intensity: null,
    thought: payload.thought.trim().slice(0, 500),
    context: payload.context.trim(),
    result: payload.result,
  };
}

export function saveCases(cases: CaseFile[]): boolean {
  return writeRaw(
    CASE_STORAGE_KEYS.cases,
    JSON.stringify(cases.slice(0, CASE_LIMITS.cases)),
  );
}

export function saveCurrentCaseId(caseId: string | null): void {
  if (caseId) writeRaw(CASE_STORAGE_KEYS.currentCase, caseId);
  else removeRaw(CASE_STORAGE_KEYS.currentCase);
}

/**
 * 首次读取时把旧版扁平历史迁移到一个默认个案。
 * 只有新档案成功写入后才删除旧键，避免配额不足时丢失原始记录。
 */
export function readCaseArchive(
  defaultCaseName: string,
  migratedNote: string,
): CaseArchive {
  const raw = readRaw(CASE_STORAGE_KEYS.cases);

  if (raw !== null) {
    try {
      const parsed: unknown = JSON.parse(raw);
      const cases = Array.isArray(parsed)
        ? parsed
            .map((item) => parseCaseFile(item))
            .filter((item): item is CaseFile => item !== null)
            .slice(0, CASE_LIMITS.cases)
        : [];
      const storedCurrentId = readRaw(CASE_STORAGE_KEYS.currentCase);
      const currentCaseId = cases.some((item) => item.id === storedCurrentId)
        ? storedCurrentId
        : (cases[0]?.id ?? null);
      return { cases, currentCaseId };
    } catch {
      return { cases: [], currentCaseId: null };
    }
  }

  const legacyEntries = readHistory();
  if (legacyEntries.length === 0) return { cases: [], currentCaseId: null };

  const now = new Date().toISOString();
  const migratedCase: CaseFile = {
    id: createId(),
    code: defaultCaseName.slice(0, CASE_LIMITS.code),
    note: migratedNote.slice(0, CASE_LIMITS.note),
    createdAt: legacyEntries[legacyEntries.length - 1]?.createdAt ?? now,
    updatedAt: legacyEntries[0]?.createdAt ?? now,
    entries: legacyEntries
      .map((entry): AnalysisCaseEntry => ({
        id: entry.id,
        kind: "analysis",
        createdAt: entry.createdAt,
        complaint: entry.complaint,
        intensity: null,
        draft: {
          ...EMPTY_DRAFT,
          mode: "free",
          freeText: entry.complaint.slice(0, 4000),
        },
        result: entry.result,
      }))
      .slice(0, CASE_LIMITS.entriesPerCase),
  };

  const cases = [migratedCase];
  if (saveCases(cases)) removeRaw("cbt.history.v1");
  saveCurrentCaseId(migratedCase.id);
  return { cases, currentCaseId: migratedCase.id };
}

export function addCaseEntry(
  cases: CaseFile[],
  caseId: string,
  entry: CaseEntry,
): CaseFile[] {
  const now = new Date().toISOString();
  return cases.map((item) =>
    item.id === caseId
      ? {
          ...item,
          updatedAt: now,
          entries: [entry, ...item.entries].slice(0, CASE_LIMITS.entriesPerCase),
        }
      : item,
  );
}

export function deleteCaseEntry(
  cases: CaseFile[],
  caseId: string,
  entryId: string,
): CaseFile[] {
  return cases.map((item) =>
    item.id === caseId
      ? {
          ...item,
          updatedAt: new Date().toISOString(),
          entries: item.entries.filter((entry) => entry.id !== entryId),
        }
      : item,
  );
}

export function clearCaseEntries(cases: CaseFile[], caseId: string): CaseFile[] {
  return cases.map((item) =>
    item.id === caseId
      ? { ...item, updatedAt: new Date().toISOString(), entries: [] }
      : item,
  );
}

export function caseReportFilename(caseFile: CaseFile): string {
  const safeCode =
    caseFile.code
      .replace(/[\\/:*?"<>|\s]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "case";
  const date = new Date().toISOString().slice(0, 10);
  return `CBT-${safeCode}-${date}.md`;
}

/** 浏览器下载 Markdown；不经过服务器，也不上传任何内容。 */
export function downloadTextFile(filename: string, content: string): void {
  if (typeof window === "undefined") return;
  // BOM 让旧版 Windows 记事本与 Word 也能正确识别 UTF-8 中日文。
  const blob = new Blob(["\uFEFF", content], {
    type: "text/markdown;charset=utf-8",
  });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
}
function mdCell(value: string): string {
  return value.replace(/\r?\n/g, "<br>").replace(/\|/g, "\\|").trim();
}

function coreBeliefsOf(entry: CaseEntry): string[] {
  if (entry.kind === "analysis") return entry.result.coreBeliefs;
  const lastLayer = entry.result.downward_arrow_chain.at(-1);
  return lastLayer?.content ? [lastLayer.content] : [];
}

/** 复诊向导需要的「上次记录」摘要，全部从本机个案档案中提取。 */
export type CaseSessionSummary = {
  hasHistory: boolean;
  lastEntryAt: string | null;
  lastIntensity: number | null;
  lastIntensityAt: string | null;
  lastCoreBelief: string;
  lastCoreBeliefAt: string | null;
  lastAction: string;
  lastActionAt: string | null;
  lastFocus: string;
  lastFocusAt: string | null;
};

function shortenClue(value: string, maxLength = 240): string {
  return value.replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function actionOf(entry: CaseEntry): string {
  if (entry.kind === "socratic") {
    return entry.result.recommended_coping.find((item) => item.trim()) ?? "";
  }

  const suggestions = entry.result.behaviorChangeSuggestions.find((item) =>
    item.trim(),
  );
  if (suggestions) return suggestions;

  return (
    entry.result.interventions
      .flatMap((intervention) => intervention.steps)
      .find((item) => item.trim()) ?? ""
  );
}

function focusOf(entry: CaseEntry): string {
  return entry.kind === "analysis"
    ? entry.result.triggerEvent || entry.complaint
    : entry.thought;
}

/**
 * 按时间从新到旧扫描个案记录，分别取最近一次情绪评分、核心信念、
 * 行动实验与聚焦议题。这样即使最近一条是深挖记录，也不会丢掉
 * 上一次 CBT 分析中的评分等线索。
 */
export function summarizeCaseHistory(
  caseFile: CaseFile | null | undefined,
): CaseSessionSummary {
  const entries = [...(caseFile?.entries ?? [])].sort(
    (left, right) =>
      new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
  );
  const lastEntry = entries[0] ?? null;

  const intensityEntry = entries.find(
    (entry): entry is CaseEntry & { intensity: number } =>
      entry.intensity !== null,
  );
  const coreEntry = entries.find((entry) => coreBeliefsOf(entry).length > 0);
  const actionEntry = entries.find((entry) => actionOf(entry).trim());
  const focusEntry = entries.find((entry) => focusOf(entry).trim());

  return {
    hasHistory: entries.length > 0,
    lastEntryAt: lastEntry?.createdAt ?? null,
    lastIntensity: intensityEntry?.intensity ?? null,
    lastIntensityAt: intensityEntry?.createdAt ?? null,
    lastCoreBelief: coreEntry ? shortenClue(coreBeliefsOf(coreEntry)[0] ?? "") : "",
    lastCoreBeliefAt: coreEntry?.createdAt ?? null,
    lastAction: actionEntry ? shortenClue(actionOf(actionEntry)) : "",
    lastActionAt: actionEntry?.createdAt ?? null,
    lastFocus: focusEntry ? shortenClue(focusOf(focusEntry)) : "",
    lastFocusAt: focusEntry?.createdAt ?? null,
  };
}

function reportIntake(entry: CaseEntry, t: ReportTranslate): string[] {
  if (entry.kind === "socratic") {
    const lines = ["", `**${t("cbt.cases.report.input")}**`, "", entry.thought];
    if (entry.context.trim()) {
      lines.push("", `**${t("cbt.socratic.contextLabel")}**`, "", entry.context);
    }
    return lines;
  }

  return ["", `**${t("cbt.cases.report.input")}**`, "", entry.complaint];
}

function reportAnalysisSections(
  entry: AnalysisCaseEntry,
  t: ReportTranslate,
): string[] {
  const result = entry.result;
  const lines: string[] = [
    "",
    `### ${t("cbt.result.trigger")}`,
    "",
    result.triggerEvent || t("cbt.cases.report.none"),
    "",
    `### ${t("cbt.result.thoughts")}`,
    "",
  ];

  if (result.automaticThoughts.length > 0) {
    result.automaticThoughts.forEach((item, index) => lines.push(`${index + 1}. ${item}`));
  } else {
    lines.push(t("cbt.cases.report.none"));
  }

  lines.push("", `### ${t("cbt.result.distortions")}`, "");
  if (result.cognitiveDistortions.length > 0) {
    result.cognitiveDistortions.forEach((item) => lines.push(`- ${item}`));
  } else {
    lines.push(t("cbt.cases.report.none"));
  }

  lines.push(
    "",
    `### ${t("cbt.result.intermediate")}`,
    "",
    result.intermediateBeliefs || t("cbt.cases.report.none"),
    "",
    `### ${t("cbt.result.core")}`,
    "",
  );
  if (result.coreBeliefs.length > 0) {
    result.coreBeliefs.forEach((item) => lines.push(`- ${item}`));
  } else {
    lines.push(t("cbt.cases.report.none"));
  }

  if (result.historicalLink) {
    lines.push("", `### ${t("cbt.result.historicalLink")}`, "", result.historicalLink);
  }

  lines.push(
    "",
    `### ${t("cbt.result.modelPath")}`,
    "",
    result.modelSummary || t("cbt.cases.report.none"),
    "",
    `### ${t("cbt.result.behaviorCycle")}`,
    "",
    result.behaviorCycle || t("cbt.cases.report.none"),
    "",
    `### ${t("cbt.result.behaviorSuggestions")}`,
    "",
  );
  if (result.behaviorChangeSuggestions.length > 0) {
    result.behaviorChangeSuggestions.forEach((item, index) =>
      lines.push(`${index + 1}. ${item}`),
    );
  } else {
    lines.push(t("cbt.cases.report.none"));
  }

  lines.push("", `### ${t("cbt.result.strategies")}`, "");
  if (result.interventions.length > 0) {
    result.interventions.forEach((item, index) => {
      lines.push(`${index + 1}. **${item.name}**${item.goal ? ` — ${item.goal}` : ""}`);
      item.steps.forEach((step, stepIndex) => lines.push(`   - ${stepIndex + 1}) ${step}`));
      item.questions.forEach((question) => lines.push(`   - 「${question}」`));
    });
  } else {
    lines.push(t("cbt.cases.report.none"));
  }

  return lines;
}


function reportSocraticSections(
  entry: SocraticCaseEntry,
  t: ReportTranslate,
): string[] {
  const result = entry.result;
  const lines: string[] = ["", `### ${t("cbt.socratic.timelineTitle")}`, ""];
  if (result.downward_arrow_chain.length > 0) {
    result.downward_arrow_chain.forEach((step, index) => {
      lines.push(`${index + 1}. ${step.layer}：${step.content}`);
      if (step.question) lines.push(`   - ${step.question}`);
    });
  } else {
    lines.push(t("cbt.cases.report.none"));
  }

  lines.push("", `### ${t("cbt.socratic.questionsTitle")}`, "");
  if (result.socratic_questions_and_feedback.length > 0) {
    result.socratic_questions_and_feedback.forEach((round, index) => {
      lines.push(`${index + 1}. **${round.dimension}**`);
      if (round.question) lines.push(`   - 「${round.question}」`);
      if (round.guided_feedback) lines.push(`   - ${round.guided_feedback}`);
    });
  } else {
    lines.push(t("cbt.cases.report.none"));
  }

  lines.push(
    "",
    `### ${t("cbt.socratic.balancedTitle")}`,
    "",
    result.balanced_thought || t("cbt.cases.report.none"),
    "",
    `### ${t("cbt.socratic.copingTitle")}`,
    "",
  );
  if (result.recommended_coping.length > 0) {
    result.recommended_coping.forEach((item, index) =>
      lines.push(`${index + 1}. ${item}`),
    );
  } else {
    lines.push(t("cbt.cases.report.none"));
  }

  return lines;
}

function buildInterventionSummary(
  entries: CaseEntry[],
  t: ReportTranslate,
): string[] {
  const lines: string[] = [];
  entries.forEach((entry, index) => {
    const label = `${index + 1}. ${formatDateTime(entry.createdAt)}`;
    if (entry.kind === "analysis") {
      const { interventions, behaviorChangeSuggestions } = entry.result;
      if (interventions.length === 0 && behaviorChangeSuggestions.length === 0) return;
      lines.push(`- **${label}**`);
      interventions.forEach((item) => {
        lines.push(`  - ${item.name}${item.goal ? ` — ${item.goal}` : ""}`);
      });
      behaviorChangeSuggestions.forEach((item) => lines.push(`  - ${item}`));
      return;
    }

    const { balanced_thought, recommended_coping } = entry.result;
    if (!balanced_thought && recommended_coping.length === 0) return;
    lines.push(`- **${label}**`);
    if (balanced_thought) {
      lines.push(`  - ${t("cbt.socratic.balancedTitle")}：${balanced_thought}`);
    }
    recommended_coping.forEach((item) => lines.push(`  - ${item}`));
  });
  return lines;
}

/** 生成可被 Word / 记事本直接打开的纯 Markdown 个案报告。 */
export function buildCaseReport(
  caseFile: CaseFile,
  t: ReportTranslate,
): string {
  const entries = [...caseFile.entries].sort(
    (left, right) =>
      new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime(),
  );
  const now = new Date().toISOString();
  const lines: string[] = [
    `# ${t("cbt.cases.report.title", { code: caseFile.code })}`,
    "",
    `${t("cbt.cases.report.generatedAt", { time: formatDateTime(now) })}`,
    "",
    `## ${t("cbt.cases.report.profile")}`,
    "",
    `| ${t("cbt.cases.report.code")} | ${t("cbt.cases.report.note")} | ${t("cbt.cases.report.createdAt")} | ${t("cbt.cases.report.total")} |`,
    "| --- | --- | --- | --- |",
    `| ${mdCell(caseFile.code)} | ${mdCell(caseFile.note) || "—"} | ${formatDateTime(caseFile.createdAt)} | ${entries.length} |`,
    "",
    `## ${t("cbt.cases.report.summary")}`,
    "",
    `| ${t("cbt.cases.report.time")} | ${t("cbt.cases.report.type")} | ${t("cbt.cases.report.intensity")} | ${t("cbt.cases.report.core")} |`,
    "| --- | --- | --- | --- |",
  ];

  entries.forEach((entry) => {
    const type =
      entry.kind === "analysis"
        ? t("cbt.cases.typeAnalysis")
        : t("cbt.cases.typeSocratic");
    const intensity =
      entry.intensity !== null
        ? t("cbt.cases.intensityShort", { value: entry.intensity })
        : t("cbt.cases.noIntensity");
    const core = coreBeliefsOf(entry).join("；") || t("cbt.cases.report.noCore");
    lines.push(
      `| ${formatDateTime(entry.createdAt)} | ${type} | ${intensity} | ${mdCell(core)} |`,
    );
  });

  lines.push("", `## ${t("cbt.cases.report.intensityTrend")}`, "");
  const scoredEntries = entries.filter(
    (entry): entry is CaseEntry & { intensity: number } => entry.intensity !== null,
  );
  if (scoredEntries.length === 0) {
    lines.push(t("cbt.cases.report.noIntensity"));
  } else {
    let previous: number | null = null;
    scoredEntries.forEach((entry) => {
      const trend =
        previous === null
          ? ""
          : entry.intensity === previous
            ? " →"
            : entry.intensity > previous
              ? " ↑"
              : " ↓";
      lines.push(
        `- ${formatDateTime(entry.createdAt)}：${entry.intensity}/100${trend}`,
      );
      previous = entry.intensity;
    });
  }

  lines.push("", `## ${t("cbt.cases.report.evolution")}`, "");
  if (entries.length === 0) {
    lines.push(t("cbt.cases.report.none"));
  } else {
    entries.forEach((entry) => {
      const core = coreBeliefsOf(entry);
      lines.push(
        `- ${formatDateTime(entry.createdAt)}：${core.length > 0 ? core.join("；") : t("cbt.cases.report.noCore")}`,
      );
    });
  }

  lines.push("", `## ${t("cbt.cases.report.interventions")}`, "");
  const interventionSummary = buildInterventionSummary(entries, t);
  lines.push(
    ...(interventionSummary.length > 0
      ? interventionSummary
      : [t("cbt.cases.report.none")]),
  );

  lines.push("", `## ${t("cbt.cases.report.sessions")}`, "");
  if (entries.length === 0) {
    lines.push(t("cbt.cases.report.none"));
  } else {
    entries.forEach((entry, index) => {
      const type =
        entry.kind === "analysis"
          ? t("cbt.cases.typeAnalysis")
          : t("cbt.cases.typeSocratic");
      lines.push(
        "",
        `### ${index + 1}. ${formatDateTime(entry.createdAt)} · ${type}`,
        ...reportIntake(entry, t),
        ...(entry.kind === "analysis"
          ? reportAnalysisSections(entry, t)
          : reportSocraticSections(entry, t)),
      );
    });
  }

  lines.push(
    "",
    "---",
    "",
    t("cbt.cases.report.privacy"),
    "",
    t("cbt.disclaimer"),
  );
  return lines.join("\n");
}


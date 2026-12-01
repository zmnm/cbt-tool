/**
 * 情绪快捷标签的稳定 ID。
 * 界面按当前语言翻译显示，草稿与请求里只保存 ID，
 * 这样切换语言时已选中的情绪不会变成另一种语言的文字。
 */
export const EMOTION_TAG_IDS = [
  "anxiety",
  "wronged",
  "anger",
  "helplessness",
  "shame",
] as const;

export type EmotionTagId = (typeof EMOTION_TAG_IDS)[number];

export const EMOTION_INTENSITY_MIN = 0;
export const EMOTION_INTENSITY_MAX = 100;
export const EMOTION_INTENSITY_STEP = 5;
export const DEFAULT_EMOTION_INTENSITY = 50;

export function isEmotionTagId(value: unknown): value is EmotionTagId {
  return (
    typeof value === "string" &&
    (EMOTION_TAG_IDS as readonly string[]).includes(value)
  );
}

/** 去重并剔除未知标签，避免旧版草稿或手写 LocalStorage 让界面崩溃。 */
export function normalizeEmotionTags(value: unknown): EmotionTagId[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<EmotionTagId>();
  for (const item of value) {
    if (isEmotionTagId(item)) seen.add(item);
  }
  return [...seen];
}

/** 强度统一成 0-100 的整数；非法值回落到中性 50。 */
export function clampEmotionIntensity(value: unknown): number {
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : Number.NaN;

  if (!Number.isFinite(numeric)) return DEFAULT_EMOTION_INTENSITY;
  return Math.min(
    EMOTION_INTENSITY_MAX,
    Math.max(EMOTION_INTENSITY_MIN, Math.round(numeric)),
  );
}

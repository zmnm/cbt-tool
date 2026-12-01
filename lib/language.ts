/**
 * 后端模型接口的多语言输出支持。
 *
 * 前端在 JSON Body 中传 `lang`（"zh" | "ja" | "en"，默认 "zh"），
 * 服务端据此在 System Prompt 最顶部拼接强语言约束：
 * 保留 JSON 的英文 key，只把全部 value 换成目标语言生成。
 * 供 /api/analyze、/api/socratic、/api/reparenting-chat 共用。
 */

export type ResponseLang = "zh" | "ja" | "en";

export const DEFAULT_RESPONSE_LANG: ResponseLang = "zh";

/** 模型输出形态：结构化 JSON，或一段纯文本（温柔再抚育聊天）。 */
export type LanguageOutput = "json" | "text";

/**
 * 读取并归一化请求体里的 lang 字段。
 * 大小写与地区后缀（zh-CN / ja-JP / en-US …）不敏感；未知值一律回落到简体中文。
 */
export function readResponseLang(value: unknown): ResponseLang {
  if (typeof value !== "string") return DEFAULT_RESPONSE_LANG;

  const key = value.trim().toLowerCase();
  if (!key) return DEFAULT_RESPONSE_LANG;

  // 常见的 "jp" 写法也视为日语。
  if (key === "jp") return "ja";
  if (key.startsWith("ja")) return "ja";
  if (key.startsWith("en")) return "en";
  if (key.startsWith("zh")) return "zh";
  return DEFAULT_RESPONSE_LANG;
}

const JSON_DIRECTIVES: Record<ResponseLang, string> = {
  zh: `【语言硬性约束｜最高优先级，必须遵守】
1. 所有 JSON 字段的 value 一律使用简体中文（中国大陆用语）书写，不得混入其他语言的整句。
2. JSON 的英文 key 保持原样：不得翻译、改名、新增或删除字段，只生成 value。
3. 保持专业、共情、具体、可操作的督导语气。
4. 只输出一个 JSON 对象，不要 Markdown 代码块、标题、解释或 JSON 之外的任何文字。`,
  ja: `【言語の絶対制約｜最優先・厳守 / LANGUAGE ENFORCEMENT】
1. JSON のすべての value は、自然でこなれた、やさしく温かい日本語だけで書くこと。中国語（簡体字・繁体字を含む）や英語などの文を value の中に混ぜてはならない。
2. 日本語は日本の心理カウンセリングと共感表現の慣習に合った敬語・丁寧語（です・ます調）を基本とし、やわらかく丁寧で、押しつけがましくない言い回しにする。
3. JSON の key は英語のまま一切変更しない（key を翻訳・改名・追加・削除しない）。翻訳・生成の対象は value のみ。
4. 入力が中国語など日本語以外の場合は、内容を正確に理解したうえで日本語で表現する。人名・機関名などの固有名詞は原語のまま残してよい。
5. 専門用語は日本の臨床心理で通用する自然な訳語を用い、中国語の定型句「（待澄清）」などは日本語（例：「（要確認）」）に置き換える。
6. 出力は JSON オブジェクトのみ。Markdown のコードブロック、見出し、説明など JSON 以外の文字は一切出力しない。`,
  en: `【LANGUAGE ENFORCEMENT — HIGHEST PRIORITY, NON-NEGOTIABLE】
1. Every JSON value must be written entirely in natural, idiomatic, warm and professional English. Never mix Chinese, Japanese, or any other language into a value.
2. Keep all JSON keys exactly as specified in English. Do not translate, rename, add, or remove keys; only the values are localized.
3. Use clear, compassionate, non-judgmental clinical wording that a trained CBT therapist would use in supervision, and prefer concrete, actionable phrasing.
4. If the input material is in Chinese, Japanese, or another language, understand it fully and express the meaning in English. Proper nouns (people, places, organizations) may stay in their original form.
5. Replace Chinese placeholders such as 「（待澄清）」 with their English equivalent, e.g. "(to be clarified)".
6. Output exactly one JSON object. No Markdown fences, headings, explanations, or any text outside the JSON.`,
};

const TEXT_DIRECTIVES: Record<ResponseLang, string> = {
  zh: `【语言硬性约束｜最高优先级，必须遵守】
回复的每一个字都必须使用简体中文（中国大陆用语），不得夹杂其他语言的整句；保持温柔、口语化的陪伴语气。`,
  ja: `【言語の絶対制約｜最優先・厳守 / LANGUAGE ENFORCEMENT】
返信はすべて、自然でやさしい日本語（です・ます調の丁寧語）で書くこと。中国語や英語などの文を混ぜてはならない。日本の相談・共感の慣習に沿った、あたたかく穏やかな言い回しにする。`,
  en: `【LANGUAGE ENFORCEMENT — HIGHEST PRIORITY, NON-NEGOTIABLE】
Write every word of your reply in natural, idiomatic, warm and professional English only. Never mix Chinese, Japanese, or any other language into the reply.`,
};

const REMINDERS: Record<LanguageOutput, Record<ResponseLang, string>> = {
  json: {
    zh: "",
    ja: "（出力はすべて日本語でお願いします。JSON の key は英語のまま、value はすべて日本語にしてください。）",
    en: "(Write every JSON value in English, and keep the JSON keys in English.)",
  },
  text: {
    zh: "",
    ja: "（必ず日本語だけで返信してください。）",
    en: "(Reply in English only.)",
  },
};

/** 放在 System Prompt 最顶部的 JSON 输出语言强约束。 */
export function buildJsonLanguageDirective(lang: ResponseLang): string {
  return JSON_DIRECTIVES[lang];
}

/** 放在 System Prompt 最顶部的纯文本输出语言强约束。 */
export function buildTextLanguageDirective(lang: ResponseLang): string {
  return TEXT_DIRECTIVES[lang];
}

/**
 * 附在 user prompt 末尾（或 System Prompt 末尾）的一行语言提醒，
 * 进一步降低模型在长指令下跑偏回中文的概率；中文无需提醒时返回空串。
 */
export function buildLanguageReminder(
  lang: ResponseLang,
  output: LanguageOutput = "json",
): string {
  return REMINDERS[output][lang];
}

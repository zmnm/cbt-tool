import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import OpenAI from "openai";
import {
  buildJsonLanguageDirective,
  buildLanguageReminder,
  readResponseLang,
} from "@/lib/language";
import { apiErrorMessage, readRequestLanguage } from "@/lib/apiErrors";
import {
  MAX_CONTEXT_LENGTH,
  MAX_THOUGHT_LENGTH,
  MIN_THOUGHT_LENGTH,
  isSocraticEmpty,
  normalizeSocratic,
} from "@/lib/socratic";

export const maxDuration = 90;

const SOCRATIC_SYSTEM_PROMPT = `你是一位拥有 20 年临床经验、接受 Beck 认知行为疗法系统训练的 CBT 督导师，专长是向下箭头技术（Downward Arrow）与苏格拉底式提问。

你的任务：针对用户提供的一句具体自动思维（NAT）和可选的背景情境，完成一次独立的临床推演，帮助治疗师看见从表层担忧到核心信念的路径，并准备可以直接说出口的提问话术。

【工作原则】
1. 只围绕这一句自动思维工作，不重新分析整份材料，不诊断、不贴标签。
2. 不虚构材料中没有的童年、家庭、关系或事件；信息不足时，用“可能”“待澄清”保持假设性。
3. 区分事实与解释：自动思维是假设，不是事实。
4. 语言专业、简洁、可操作；提问一次只问一个问题。
5. 若背景出现自伤、自杀、他伤、暴力或严重精神症状，在 recommended_coping 的第一条加入“立即联系可信任的人 / 当地急救或危机干预资源”的建议，不要展开风险分析。

【箭头向下 Downward Arrow】
- 输出 3-4 步，必须从表层自动思维一路推演到核心信念。
- 第 1 步 layer 写“表层自动思维”，content 使用用户原话。
- 中间层 layer 写“表层担忧 / 中间规则 / 条件假设”等，content 用第一人称写出“如果……就……”“……意味着……”的推论。
- 最后一步 layer 写“核心信念”，content 用“我…… / 他人…… / 世界……”的绝对化陈述。
- 每一步的 question 都是继续向下追问的那句话，例如“如果这是真的，对你意味着什么？”或“最坏会怎样？”
- 层层递进，不重复同一层意思，不跳到童年经历。

【苏格拉底式提问与预期反馈】
- 输出 5 组，dimension 依次使用：寻找证据、替代性解释、去灾难化、双重标准法、实用性评估。
- question 要具体到这句自动思维，口语自然，咨询师可以直接照读。
- guided_feedback 写“来访者可能出现怎样的认知松动 / 理性视角”，帮助其区分事实与想法；不是辩论，不强行说服。

【理性替代思维】
- 一句客观、有力量、不盲目乐观的新认知；保留现实风险，不使用“只要相信就能”等空话。

【推荐应对方式】
- 输出 2-3 条，兼顾认知层面与行为层面，具体到“今天 / 本周可以做什么”。

严格只输出以下 JSON，不要 Markdown、解释或额外文字：
{
  "downward_arrow_chain": [
    {
      "layer": "字符串：层级名称",
      "content": "字符串：该层浮现的第一人称想法或信念",
      "question": "字符串：继续向下追问的话术"
    }
  ],
  "socratic_questions_and_feedback": [
    {
      "dimension": "字符串：提问维度",
      "question": "字符串：可直接说出口的提问",
      "guided_feedback": "字符串：预期认知松动与理性视角"
    }
  ],
  "balanced_thought": "字符串：一句理性替代思维",
  "recommended_coping": ["字符串：具体应对策略，2-3 条"]
}`;

function safeEqual(input: string, expected: string): boolean {
  const left = Buffer.from(input, "utf8");
  const right = Buffer.from(expected, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function extractJson(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const candidate = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
  return JSON.parse(candidate);
}

function readString(
  record: Record<string, unknown>,
  keys: string[],
): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

export async function POST(request: Request) {
  const headerLang = readRequestLanguage(request);
  const expectedPassword = process.env.ACCESS_PASSWORD;
  if (!expectedPassword) {
    return NextResponse.json(
      { error: apiErrorMessage(headerLang, "missingAccessPassword") },
      { status: 500 },
    );
  }

  const providedPassword = request.headers.get("x-access-password") ?? "";
  if (!providedPassword || !safeEqual(providedPassword, expectedPassword)) {
    return NextResponse.json(
      { error: apiErrorMessage(headerLang, "invalidPassword") },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: apiErrorMessage(headerLang, "invalidJson") },
      { status: 400 },
    );
  }

  const record =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};

  // 输出语言：请求体 lang 优先，其次 x-response-lang；未知值回落到简体中文。
  const lang = readResponseLang(
    record.lang ?? request.headers.get("x-response-lang"),
  );

  const thought = readString(record, [
    "thought",
    "automaticThought",
    "automatic_thought",
    "nat",
  ]);
  const context = readString(record, ["context", "situation", "background"]);

  if (thought.length < MIN_THOUGHT_LENGTH) {
    return NextResponse.json(
      {
        error: apiErrorMessage(lang, "thoughtRequired", {
          min: MIN_THOUGHT_LENGTH,
        }),
      },
      { status: 400 },
    );
  }

  if (thought.length > MAX_THOUGHT_LENGTH) {
    return NextResponse.json(
      {
        error: apiErrorMessage(lang, "thoughtTooLong", {
          max: MAX_THOUGHT_LENGTH,
        }),
      },
      { status: 400 },
    );
  }

  if (context.length > MAX_CONTEXT_LENGTH) {
    return NextResponse.json(
      {
        error: apiErrorMessage(lang, "contextTooLong", {
          max: MAX_CONTEXT_LENGTH,
        }),
      },
      { status: 400 },
    );
  }

  const apiKey = process.env.OPENAI_API_KEY;
  const baseURL = process.env.OPENAI_BASE_URL?.trim() || undefined;
  const model = process.env.MODEL_NAME?.trim();

  if (!apiKey || !model) {
    return NextResponse.json(
      { error: apiErrorMessage(lang, "modelEnvMissing") },
      { status: 500 },
    );
  }

  const client = new OpenAI({ apiKey, baseURL, timeout: 90_000, maxRetries: 1 });

  // 语言强约束必须放在 System Prompt 最顶部，且 JSON key 保持英文、只本地化 value。
  const systemPrompt = `${buildJsonLanguageDirective(lang)}\n\n${SOCRATIC_SYSTEM_PROMPT}`;

  const languageReminder = buildLanguageReminder(lang);

  const userPrompt = `请针对下面这一句自动思维做一次独立的箭头向下 + 苏格拉底式深挖。

自动思维（NAT）：
${thought}

背景情境：
${context || "（未提供，请仅基于这句自动思维做假设性推演，不要补写事实。）"}

只处理这一句，不要重写整体概念化。${languageReminder ? `\n\n${languageReminder}` : ""}`;

  const requestCompletion = (jsonMode: boolean) =>
    client.chat.completions.create({
      model,
      temperature: 0.4,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      ...(jsonMode ? { response_format: { type: "json_object" as const } } : {}),
    });

  try {
    let completion;
    try {
      completion = await requestCompletion(true);
    } catch (error) {
      // 部分 OpenAI 兼容服务不支持 response_format，自动降级重试一次。
      if (
        error instanceof OpenAI.APIError &&
        error.status === 400 &&
        /response_format|json_object/i.test(error.message)
      ) {
        completion = await requestCompletion(false);
      } else {
        throw error;
      }
    }

    const content = completion.choices[0]?.message?.content ?? "";
    if (!content.trim()) {
      return NextResponse.json(
        { error: apiErrorMessage(lang, "emptySocraticResponse") },
        { status: 502 },
      );
    }

    let parsed: unknown;
    try {
      parsed = extractJson(content);
    } catch {
      console.error("[socratic] 模型返回内容无法解析为 JSON:", content.slice(0, 500));
      return NextResponse.json(
        { error: apiErrorMessage(lang, "invalidModelJson") },
        { status: 502 },
      );
    }

    const result = normalizeSocratic(parsed);
    if (isSocraticEmpty(result)) {
      return NextResponse.json(
        { error: apiErrorMessage(lang, "emptySocraticResult") },
        { status: 502 },
      );
    }

    return NextResponse.json({ result });
  } catch (error) {
    console.error("[socratic] 调用模型失败:", error);

    let friendly = apiErrorMessage(lang, "modelUnavailable");
    if (error instanceof OpenAI.APIConnectionTimeoutError) {
      friendly = apiErrorMessage(lang, "socraticTimeout");
    } else if (error instanceof OpenAI.APIConnectionError) {
      friendly = apiErrorMessage(lang, "modelConnection");
    } else if (error instanceof OpenAI.APIError) {
      if (error.status === 401 || error.status === 403) {
        friendly = apiErrorMessage(lang, "modelAuth");
      } else if (error.status === 404) {
        friendly = apiErrorMessage(lang, "modelNotFound", { model: model ?? "" });
      } else if (error.status === 429) {
        friendly = apiErrorMessage(lang, "modelQuota");
      } else if (error.status && error.status >= 500) {
        friendly = apiErrorMessage(lang, "modelServerError");
      }
    }

    return NextResponse.json({ error: friendly }, { status: 502 });
  }
}


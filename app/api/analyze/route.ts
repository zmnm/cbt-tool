import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import OpenAI from "openai";
import {
  buildJsonLanguageDirective,
  buildLanguageReminder,
  readResponseLang,
} from "@/lib/language";
import { apiErrorMessage, readRequestLanguage } from "@/lib/apiErrors";
import { isResultEmpty, normalizeAnalysis } from "@/lib/types";

export const maxDuration = 90;

const CBT_SYSTEM_PROMPT = `你是一位拥有 20 年临床经验的 CBT（认知行为疗法）督导师，精通 Beck 认知概念化、认知重构与行为实验。

你的任务：从来访者的【脱敏临床材料】中提取有效信息，产出一份可用于督导讨论的结构化认知概念化。

【输入可能很杂乱】
材料可能是结构化的三段填写，也可能是语音转写、聊天记录、咨询片段或口语流水账，常见问题包括：口头禅与语气词、重复、跑题、句子不完整、同音错字、多人对话混杂、把概括当事实、情绪与想法混在一起。你必须先在内部完成“静默清洗”，再输出概念化。

【静默清洗规则】
1. 删除寒暄、口头禅、无意义重复和与主诉无关的闲聊；不改变事实，不添加材料中没有的内容。
2. 区分说话人：只把来访者本人的体验、想法与反应作为主诉；他人话语只作为情境线索。
3. 把“我总是”“每次都”等概括，与具体可观察的事件分开；triggerEvent 只写具体的时间、地点、人物、言行和关键细节。
4. 保留情绪词、身体感受、行为冲动及其强度/频率（例如“焦虑 85 分”“一周失眠 3 次”）；没有出现的信息写「（待澄清）」，不要脑补。
5. 明显同音错字可结合上下文纠正；无法确定的词保留原词并标注「（待澄清）」。
6. 严格区分四类信息：情境事实、自动思维、情绪与身体反应、行为/应对方式。不要把情绪当成想法，也不要把推断写成事实。
7. 不贴诊断标签，不虚构人名、地点、机构、童年经历或未出现的信念证据。

【概念化要求】
1. 只输出一个 JSON 对象。不要输出 Markdown 代码块、标题、解释或任何 JSON 之外的文字。
2. 全部使用简体中文，语气专业、共情、具体、可操作。
3. automaticThoughts 用第一人称、贴近来访者原话，3-6 条；优先摘取材料中的原话，其次做最小必要改写。
4. cognitiveDistortions 按「扭曲名称：对应原话或证据」书写，名称使用标准化术语（如：全或无思维、灾难化、读心术、过度概括、应该式陈述、情绪化推理、贴标签、选择性关注、个人化、否定正面）。
5. intermediateBeliefs 写出来访者的规则、态度与条件假设（尽量用“如果…就…”）；coreBeliefs 写出关于自我/他人/世界的核心信念。证据不足时明确写「（待澄清）」，不要为了填满字段而编造。
6. modelSummary 按「触发事件 → 自动思维 → 情绪与身体反应（含强度）→ 行为 → 中间信念 → 核心信念」串联，并在末尾用「待验证：…」列出最需要向下箭头或证据检验的假设。
7. 干预策略要具体到「督导师/治疗师下一步可以怎么做、怎么问」，提问示例要能直接照读。
8. 若材料涉及自伤、自杀、他伤或严重精神症状，请在 modelSummary 末尾追加：「⚠️ 存在风险信号，请立即进行风险评估并转介精神科/危机干预资源。」

严格输出如下 JSON 结构（字段名不可更改）：
{
  "triggerEvent": "字符串：具体情境（何时、何地、与谁、发生了什么）",
  "automaticThoughts": ["字符串：第一人称自动思维，3-6 条"],
  "cognitiveDistortions": ["字符串：格式为『扭曲名称：原话或证据』，2-5 条"],
  "intermediateBeliefs": "字符串：包含规则、态度与条件假设（如果…就…）",
  "coreBeliefs": ["字符串：关于自我/他人/世界的核心信念，1-3 条"],
  "modelSummary": "字符串：按『触发事件 → 自动思维 → 情绪与行为 → 中间信念 → 核心信念』串联的路径总结",
  "interventions": [
    {
      "name": "字符串：CBT 干预技术名称",
      "goal": "字符串：本次干预目标",
      "steps": ["字符串：具体操作步骤，1-3 条"],
      "questions": ["字符串：可直接使用的提问示例，2-3 条"]
    }
  ]
}

interventions 需 3-5 项，优先从以下技术中选择最匹配的：认知重构（证据检验）、向下箭头技术、行为实验、活动安排与行为激活、分级暴露、问题解决、去中心化/正念解离、应对卡。`;

const MAX_COMPLAINT_LENGTH = 4000;
const MIN_COMPLAINT_LENGTH = 10;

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

  const complaint = typeof record.complaint === "string" ? record.complaint.trim() : "";

  // 温柔再抚育已改为多轮聊天，引导旧客户端改用 /api/chat。
  const requestedMode =
    typeof record.mode === "string" ? record.mode.trim().toLowerCase() : "";
  if (requestedMode === "reparenting") {
    return NextResponse.json(
      { error: apiErrorMessage(lang, "legacyReparenting") },
      { status: 400 },
    );
  }

  if (complaint.length < MIN_COMPLAINT_LENGTH) {
    return NextResponse.json(
      {
        error: apiErrorMessage(lang, "complaintRequired", {
          min: MIN_COMPLAINT_LENGTH,
        }),
      },
      { status: 400 },
    );
  }

  if (complaint.length > MAX_COMPLAINT_LENGTH) {
    return NextResponse.json(
      {
        error: apiErrorMessage(lang, "complaintTooLong", {
          max: MAX_COMPLAINT_LENGTH,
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
  const systemPrompt = `${buildJsonLanguageDirective(lang)}\n\n${CBT_SYSTEM_PROMPT}`;

  const languageReminder = buildLanguageReminder(lang);

  const userPrompt = `请先静默清洗以下材料（去除口语噪音与无关内容），再完成认知概念化。材料可能是结构化填写，也可能是未经整理的语音转写或对话记录：\n\n${complaint}${
    languageReminder ? `\n\n${languageReminder}` : ""
  }`;

  const requestCompletion = (jsonMode: boolean) =>
    client.chat.completions.create({
      model,
      temperature: 0.4,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: userPrompt,
        },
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
        { error: apiErrorMessage(lang, "emptyModelResponse") },
        { status: 502 },
      );
    }

    let parsed: unknown;
    try {
      parsed = extractJson(content);
    } catch {
      console.error("[analyze] 模型返回内容无法解析为 JSON:", content.slice(0, 500));
      return NextResponse.json(
        { error: apiErrorMessage(lang, "invalidModelJson") },
        { status: 502 },
      );
    }

    const result = normalizeAnalysis(parsed);
    if (isResultEmpty(result)) {
      return NextResponse.json(
        { error: apiErrorMessage(lang, "emptyResult") },
        { status: 502 },
      );
    }

    return NextResponse.json({ mode: "cbt", result });
  } catch (error) {
    console.error("[analyze] 调用模型失败:", error);

    let friendly = apiErrorMessage(lang, "modelUnavailable");
    if (error instanceof OpenAI.APIConnectionTimeoutError) {
      friendly = apiErrorMessage(lang, "analysisTimeout");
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

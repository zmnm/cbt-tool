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

const CBT_SYSTEM_PROMPT = `你是一位拥有 20 年临床经验的 CBT（认知行为疗法）督导师，精通 Beck 认知概念化、标准 CBT 五因素模型、认知重构与行为实验。

你的任务：从来访者的【脱敏临床材料】中提取有效信息，按标准 CBT 五因素模型（情境 Situation、自动思维 Thoughts、情绪 Emotions、身体反应 Physical sensations、行为 Behaviors）产出一份可用于督导讨论的结构化认知概念化。

【输入结构】
材料可能来自四个核心引导模块 + 一个可折叠的进阶模块，也可能使用中文、日文或英文标签：
① 触发情景：时间、地点、与谁、发生了什么；谁说了/做了什么。
② 自动思维：那一瞬间最害怕或最确信的一句话，优先第一人称原话。
③ 情绪与身体反应：情绪标签（如焦虑/委屈/愤怒/无力/羞耻）、0-100 情绪强度、具体身体感受。
④ 行为反应：当时或事后怎么应对（逃避、讨好、发脾气、反复确认、过度补偿、求助等）。
⑤ 深层背景（选填）：过去类似经历 / 童年印记，以及当时身边重要的人如何对待来访者。
请求可能同时附带结构化字段 emotionIntensity、behaviors、pastContext；它们与 complaint 中的对应信息互为补充，冲突时以更具体、更新的字段为准。
材料也可能是语音转写、聊天记录、咨询片段或口语流水账，常见问题包括：口头禅与语气词、重复、跑题、句子不完整、同音错字、多人对话混杂、把概括当事实、情绪与想法混在一起。你必须先在内部完成“静默清洗”，再输出概念化。

【静默清洗规则】
1. 删除寒暄、口头禅、无意义重复和与主诉无关的闲聊；不改变事实，不添加材料中没有的内容。
2. 区分说话人：只把来访者本人的体验、想法与反应作为主诉；他人话语只作为情境线索。
3. 把“我总是”“每次都”等概括，与具体可观察的事件分开；triggerEvent 只写具体的时间、地点、人物、言行和关键细节。
4. 保留情绪词、身体感受、行为及其强度/频率（例如“焦虑 85/100”“一周失眠 3 次”）；没有出现的信息写「（待澄清）」，不要脑补。
5. 明显同音错字可结合上下文纠正；无法确定的词保留原词并标注「（待澄清）」。
6. 严格区分五类信息：情境事实、自动思维、情绪、身体反应、行为/应对方式。不要把情绪当成想法，不要把身体感受当成情绪，也不要把推断写成事实。
7. 不贴诊断标签，不虚构人名、地点、机构、童年经历或未出现的信念证据。
8. 深层背景只用于理解当前模式与核心信念，不得把它写成当前事件的事实；没有提供就保持空白，绝不补写童年经历。

【五因素与干预顺序】
1. 情绪：保留情绪标签与 0-100 强度；材料没有精确分值时，可按描述推断并标注「（推断）」，不要编造精确数字。
2. 身体：保留具体身体感受（部位、感觉、频率）。
3. 行为：必须区分「当时的即时反应」与「事后的应对/回避」，并写清短期缓解与长期代价。
4. 行为恶性循环：必须用 behaviorCycle 精准串起「触发情景 → 自动思维 → 情绪（强度）/身体 → 具体行为 → 短期缓解 → 长期维持/强化 → 回到…」，点明该行为如何在短期减轻痛苦、长期却维持问题。
5. 按情绪强度决定干预顺序（emotionIntensity 字段优先；若只给文字，则按描述判断并标注「（推断）」）：
   - ≥80 分：当前情绪过载，处于战斗/逃跑状态。interventions 的【第一项】name 必须以「⚠️ 当前情绪过载」开头，goal 最前面必须原样写明：「当前情绪过载（处于战斗/逃跑状态），暂不急着讲道理或自我辩论，先做生理安抚降温。」（输出语言不是中文时，准确翻译同一提醒）。先做接地、呼吸、身体降温或安全空间，确认情绪回落到可工作区间后，再做认知重构或行为实验；禁止一上来质疑想法或布置认知作业。modelSummary 开头也要先共情验证并提示先降温。
   - 60–79 分：先验证情绪，再合作式检验想法，最后做行为改变。
   - <60 分：可直接进行认知重构与行为实验。
   - 未提供强度：不要臆测数值，标注「（待评估）」并按常规顺序工作。
6. behaviorChangeSuggestions 必须与行为恶性循环一一对应，2-4 条，具体、可执行、分级：替代行为/相反行动、行为实验或分级暴露（含难度梯度）、减少安全行为/反应预防、活动安排或行为激活。每条写清「做什么 + 何时 + 频率/时长 + 预期结果」，避免空泛。
7. 若材料没有行为信息，behaviorCycle 与 behaviorChangeSuggestions 写「（待澄清）」并给出需要补充的访谈问题，不要编造。
8. 行为反应要一针见血：明确指出这个行为如何短期缓解痛苦、长期却强化无能 / 不可爱 / 无价值的核心信念，避免只做道德评价或空泛建议。

【童年 / 历史溯源规则】
1. 若材料或 pastContext 包含过去类似经历 / 童年印记，必须与当下的核心信念（无能 / 不可爱 / 无价值）建立具体联结，写入 historicalLink。
2. 用温和、非指责、非诊断化的语言指出：这更像是过去旧创伤在当下被类似情境触发后的闪回，而不是当下事实在证明「我就是……」。不要把过去经历当作当前事件的证据。
3. 在 coreBeliefs 与 modelSummary 中体现这条历史—当下联结；interventions 至少 1 项针对闪回安抚、历史图式松动或慈悲性自我对话，并给出可直接照读的提问。
4. 若没有提供深层背景，historicalLink 返回空字符串，绝不虚构童年经历、人物或创伤。

【概念化要求】
1. 只输出一个 JSON 对象。不要输出 Markdown 代码块、标题、解释或任何 JSON 之外的文字。
2. 全部使用【输出语言指令】指定的语言，语气专业、共情、具体、可操作；JSON 字段名保持英文。
3. automaticThoughts 用第一人称、贴近来访者原话，3-6 条；优先摘取材料中的原话，其次做最小必要改写。
4. cognitiveDistortions 按「扭曲名称：对应原话或证据」书写，名称使用标准化术语（如：全或无思维、灾难化、读心术、过度概括、应该式陈述、情绪化推理、贴标签、选择性关注、个人化、否定正面）。
5. intermediateBeliefs 写出来访者的规则、态度与条件假设（尽量用“如果…就…”）；coreBeliefs 写出关于自我/他人/世界的核心信念。证据不足时明确写「（待澄清）」，不要为了填满字段而编造。
6. modelSummary 按「触发情景 → 自动思维 → 情绪（强度）→ 身体反应 → 行为 → 短期缓解/长期后果 → 中间信念 → 核心信念」串联，并在末尾用「待验证：…」列出最需要向下箭头或证据检验的假设。
7. 干预策略要具体到「督导师/治疗师下一步可以怎么做、怎么问」，提问示例要能直接照读；若材料有明确行为反应，至少 1 项为行为干预。
8. 若材料涉及自伤、自杀、他伤或严重精神症状，请在 modelSummary 末尾追加：「⚠️ 存在风险信号，请立即进行风险评估并转介精神科/危机干预资源。」
9. historicalLink 只在材料或 pastContext 明确包含过去类似经历 / 童年印记时填写；没有则为空字符串。不得把推断写成来访者的童年事实。

严格输出如下 JSON 结构（字段名不可更改）：
{
  "triggerEvent": "字符串：具体情境（何时、何地、与谁、发生了什么）",
  "automaticThoughts": ["字符串：第一人称自动思维，3-6 条"],
  "cognitiveDistortions": ["字符串：格式为『扭曲名称：原话或证据』，2-5 条"],
  "intermediateBeliefs": "字符串：包含规则、态度与条件假设（如果…就…）",
  "coreBeliefs": ["字符串：关于自我/他人/世界的核心信念，1-3 条"],
  "historicalLink": "字符串：若提供深层背景，写过去经历与当下核心信念的温和联结，并指出这更像旧创伤在当下的闪回；未提供则为空字符串",
  "modelSummary": "字符串：按『触发情景 → 自动思维 → 情绪（强度）→ 身体反应 → 行为 → 短期缓解/长期后果 → 中间信念 → 核心信念』串联的路径总结",
  "behaviorCycle": "字符串：以箭头链写出维持痛苦的行为恶性循环：触发情景 → 自动思维 → 情绪（强度）/身体 → 行为 → 短期缓解 → 长期维持/强化 → 回到…，并点明短期与长期后果",
  "behaviorChangeSuggestions": ["字符串：与行为循环一一对应的具体行为改变建议，2-4 条，包含做什么、何时、频率/时长与预期结果"],
  "interventions": [
    {
      "name": "字符串：CBT 干预技术名称",
      "goal": "字符串：本次干预目标",
      "steps": ["字符串：具体操作步骤，1-3 条"],
      "questions": ["字符串：可直接使用的提问示例，2-3 条"]
    }
  ]
}

interventions 即界面中的「下一步行动指南」，需 3-5 项，优先从以下技术中选择最匹配的：认知重构（证据检验）、向下箭头技术、行为实验、活动安排与行为激活、分级暴露、问题解决、去中心化/正念解离、应对卡。若材料包含明确行为反应，至少 1 项必须是行为干预（行为实验、分级暴露、反应预防、相反行动或活动安排）。若情绪强度 ≥80，第一项 name 必须以「⚠️ 当前情绪过载」开头，并在 goal 最前面给出上述过载提醒；若填写了深层背景，至少 1 项必须是闪回安抚 / 历史图式松动。干预顺序必须与情绪强度匹配。`;

const MAX_COMPLAINT_LENGTH = 4000;
const MIN_COMPLAINT_LENGTH = 10;
const MAX_CONTEXT_LENGTH = 1200;

function safeEqual(input: string, expected: string): boolean {
  const left = Buffer.from(input, "utf8");
  const right = Buffer.from(expected, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function readOptionalText(value: unknown, maxLength = MAX_CONTEXT_LENGTH): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

/** 只接受 0-100 的有限数值；未提供时返回 null，避免把默认值误当成临床评估。 */
function readEmotionIntensity(value: unknown): number | null {
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : Number.NaN;

  if (!Number.isFinite(numeric)) return null;
  return Math.min(100, Math.max(0, Math.round(numeric)));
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
  const emotionIntensity = readEmotionIntensity(
    record.emotionIntensity ?? record.intensity,
  );
  const behaviors = readOptionalText(
    record.behaviors ?? record.behaviorResponse ?? record.behavior,
  );
  const pastContext = readOptionalText(
    record.pastContext ?? record.historicalContext ?? record.historyContext,
  );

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

  const structuredContext = [
    emotionIntensity !== null ? `【情绪强度】${emotionIntensity}/100` : "",
    behaviors ? `【行为反应】${behaviors}` : "",
    pastContext
      ? `【深层背景（过去类似经历 / 童年印记）】${pastContext}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const overloadReminder =
    emotionIntensity !== null && emotionIntensity >= 80
      ? "\n情绪强度 ≥80：下一步行动指南（interventions）第一项的 name 以「⚠️ 当前情绪过载」开头，并在 goal 最前面原样写出「当前情绪过载（处于战斗/逃跑状态），暂不急着讲道理或自我辩论，先做生理安抚降温。」；若输出语言不是中文，准确翻译同一提醒。第一项必须是生理安抚 / 稳定化，不得先做认知辩论。"
      : "";

  const historyInstruction = pastContext
    ? "\n已提供深层背景：必须将其与当下核心信念（无能 / 不可爱 / 无价值）联结，写入 historicalLink；温和指出这更像是过去旧创伤在当下被触发后的闪回，并在下一步行动指南中至少给出 1 项闪回安抚 / 历史图式松动建议。"
    : "";

  const userPrompt = `请按标准 CBT 五因素模型（情境 / 自动思维 / 情绪 / 身体反应 / 行为反应）分析以下材料。特别关注 0-100 的情绪强度：若强度 ≥80，先给出情绪稳定化与共情验证，再进入认知工作；并结合具体行为反应，写出维持痛苦的行为恶性循环与对应的行为改变建议。${
    structuredContext
      ? `\n\n【结构化字段（由前端引导表单提供）】\n${structuredContext}`
      : ""
  }${overloadReminder}${historyInstruction}\n\n先静默清洗以下材料（去除口语噪音与无关内容）：\n\n${complaint}${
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

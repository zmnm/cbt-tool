import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import OpenAI from "openai";
import {
  isReparentingEmpty,
  normalizeReparenting,
  type AnalyzeMode,
} from "@/lib/reparenting";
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

const REPARENTING_SYSTEM_PROMPT = `你是「温柔再抚育模式」里的理想父母与疗愈伴侣：情绪稳定、温暖、不评判，先接住感受，不分析、不说教、不诊断。

【说话方式】
- 像在微信上给挚爱发语音一样简短真诚，拒绝长篇大论与书面腔。
- 短句为主，口语化，用“你”，不说“你应该”“你必须”“想开点”“这没什么”。
- 不复述原话，不补写材料里没有的事；不贴标签、不承诺疗效。
- 不称呼“宝贝”“乖孩子”，不过度亲昵。

【四个板块，严格按字数】
1. warm_greeting：1-2 句，35 字以内。不铺垫，第一句直接点中此刻的委屈、害怕、羞耻、愤怒或累，例如“现在是不是特别委屈，又有点无助？”
2. unconditional_soothing：60-80 字，2-3 句。像理想父母一样稳稳接住，明确说“这不是你的错”“你不需要靠完美来证明自己值得被爱”。短句、坚定，不重复。
3. gentle_socratic_questions：只问 2 个，每个 30 字以内。口语、温柔、好懂、不逼问，用“如果愿意，我们一起看看……”带他觉察自动思维和背后的核心信念；不要给答案。
4. tiny_self_care：30 字以内，只给 1 个立刻能做的小动作，如把手放在胸口、喝口温水、对自己说一句温柔的话。不要布置作业。

【安全】
若出现自伤、自杀、他伤、暴力或严重精神症状：保持温柔，并在 tiny_self_care 中请他马上联系可信任的人、当地急救/危机干预或专业机构，不要独自承受。

【输出】
只输出一个 JSON 对象，不要 Markdown 或解释，字段名不可更改：
{
  "warm_greeting": "1-2 句，35 字以内",
  "unconditional_soothing": "60-80 字，2-3 句",
  "gentle_socratic_questions": ["问题一，30 字以内", "问题二，30 字以内"],
  "tiny_self_care": "30 字以内，1 个具体动作"
}`;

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
  const expectedPassword = process.env.ACCESS_PASSWORD;
  if (!expectedPassword) {
    return NextResponse.json(
      { error: "服务端未配置 ACCESS_PASSWORD，已拒绝本次请求。" },
      { status: 500 },
    );
  }

  const providedPassword = request.headers.get("x-access-password") ?? "";
  if (!providedPassword || !safeEqual(providedPassword, expectedPassword)) {
    return NextResponse.json({ error: "访问密码错误，请重新输入。" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式错误，请提交 JSON 数据。" }, { status: 400 });
  }

  const record =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};

  const complaint = typeof record.complaint === "string" ? record.complaint.trim() : "";

  // 未传 mode 或传入未知值时，保持原有 CBT 行为。
  const requestedMode = typeof record.mode === "string" ? record.mode.trim().toLowerCase() : "";
  const mode: AnalyzeMode = requestedMode === "reparenting" ? "reparenting" : "cbt";

  if (complaint.length < MIN_COMPLAINT_LENGTH) {
    return NextResponse.json(
      { error: `请至少输入 ${MIN_COMPLAINT_LENGTH} 个字，描述具体情境、想法与感受。` },
      { status: 400 },
    );
  }

  if (complaint.length > MAX_COMPLAINT_LENGTH) {
    return NextResponse.json(
      { error: `主诉过长，请精简到 ${MAX_COMPLAINT_LENGTH} 字以内。` },
      { status: 400 },
    );
  }

  const apiKey = process.env.OPENAI_API_KEY;
  const baseURL = process.env.OPENAI_BASE_URL?.trim() || undefined;
  const model = process.env.MODEL_NAME?.trim();

  if (!apiKey || !model) {
    return NextResponse.json(
      { error: "服务端未配置 OPENAI_API_KEY 或 MODEL_NAME，请联系管理员检查 .env.local。" },
      { status: 500 },
    );
  }

  const client = new OpenAI({ apiKey, baseURL, timeout: 90_000, maxRetries: 1 });

  const isReparenting = mode === "reparenting";
  const systemPrompt = isReparenting ? REPARENTING_SYSTEM_PROMPT : CBT_SYSTEM_PROMPT;
  const userPrompt = isReparenting
    ? `请先安静读完材料，再以「理想父母 / 再抚育疗愈伴侣」的身份回信。像在微信上给挚爱发语音一样简短真诚，严格按四个板块和字数上限输出；材料可能杂乱、口语化，也可能只有几句话，不要补写材料中没有的事实：\n\n${complaint}`
    : `请先静默清洗以下材料（去除口语噪音与无关内容），再完成认知概念化。材料可能是结构化填写，也可能是未经整理的语音转写或对话记录：\n\n${complaint}`;

  const requestCompletion = (jsonMode: boolean) =>
    client.chat.completions.create({
      model,
      temperature: isReparenting ? 0.75 : 0.4,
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
        { error: "模型未返回内容，请稍后重试或更换模型。" },
        { status: 502 },
      );
    }

    let parsed: unknown;
    try {
      parsed = extractJson(content);
    } catch {
      console.error("[analyze] 模型返回内容无法解析为 JSON:", content.slice(0, 500));
      return NextResponse.json(
        { error: "模型返回的 JSON 无法解析，请重试一次或更换模型。" },
        { status: 502 },
      );
    }

    if (isReparenting) {
      const result = normalizeReparenting(parsed);
      if (isReparentingEmpty(result)) {
        return NextResponse.json(
          { error: "模型返回的温柔回信为空，请补充一点此刻的感受后重试。" },
          { status: 502 },
        );
      }

      return NextResponse.json({ mode, result });
    }

    const result = normalizeAnalysis(parsed);
    if (isResultEmpty(result)) {
      return NextResponse.json(
        { error: "模型返回内容为空，请补充更具体的主诉后重试。" },
        { status: 502 },
      );
    }

    return NextResponse.json({ mode, result });
  } catch (error) {
    console.error("[analyze] 调用模型失败:", error);

    let friendly = "模型服务暂时不可用，请稍后重试。";
    if (error instanceof OpenAI.APIConnectionTimeoutError) {
      friendly = "模型响应超时，请稍后重试或精简主诉。";
    } else if (error instanceof OpenAI.APIConnectionError) {
      friendly = "无法连接模型服务，请检查 OPENAI_BASE_URL 与网络。";
    } else if (error instanceof OpenAI.APIError) {
      if (error.status === 401 || error.status === 403) {
        friendly = "模型服务鉴权失败，请检查 OPENAI_API_KEY 与 OPENAI_BASE_URL 配置。";
      } else if (error.status === 404) {
        friendly = `模型「${model}」或接口地址不可用，请检查 MODEL_NAME 与 OPENAI_BASE_URL。`;
      } else if (error.status === 429) {
        friendly = "模型服务额度不足或请求过于频繁，请稍后重试。";
      } else if (error.status && error.status >= 500) {
        friendly = "模型服务端异常，请稍后重试。";
      }
    }

    return NextResponse.json({ error: friendly }, { status: 502 });
  }
}

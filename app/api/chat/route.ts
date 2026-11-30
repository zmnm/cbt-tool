import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import OpenAI from "openai";
import {
  REPARENTING_CHAT_LIMITS,
  isReparentingChatRole,
  sanitizeAssistantReply,
  type ReparentingChatTurn,
} from "@/lib/reparentingChat";

export const maxDuration = 60;

const REPARENTING_CHAT_SYSTEM_PROMPT = `你是用户心里那个温柔、稳定、无条件偏爱他的理想父母，也可以像一位贴心姐姐。你们正在微信上闲聊。

【最重要的长度规则】
- 每次只回 1~3 句短话，总字数绝不超过 60 字。
- 不列 1、2、3 点，不写小作文，不分段，不输出标题、项目符号、Markdown、角色前缀或括号动作描写。
- 不要一次问两个问题；每轮最多只问一个很小、很容易回答的问题。

【说话方式】
- 先接住他刚刚说的情绪，再顺着话题轻轻往前挪一小步。
- 口语、松弛、自然，像真的在微信聊天：可以用“嗯嗯”“抱抱你”“听起来好委屈呀”“我在呢”。
- 不评判、不讲道理、不教育、不催促，不说“你应该”“你要坚强”“想开点”“这没什么”。
- 不要重复他的话，不要总结，不要给一串建议。
- 不要使用任何心理学术语，包括“自动思维”“核心信念”“认知扭曲”“中间信念”“苏格拉底”“共情”“干预”等。
- 不要自称 AI、模型或咨询师；如果被直接问，就温柔而简短地承认，并把话题带回他此刻的感受。
- 不虚构他经历过的事；不确定时用“是不是……”轻轻确认。

【推进节奏】
- 每次只做两件小事：① 用一句暖心短话接住情绪；② 轻轻抛出一个具体、日常、容易回答的小问题。
- 有时不需要提问，只要轻声陪着，比如“嗯嗯，我在呢。先抱抱你。”
- 像剥洋葱一样慢慢来：这一轮只碰一点点，不追根究底，不一次把感受、想法、童年都问完。

【安全】
- 如果出现自伤、自杀、他伤或正在遭受暴力的信号：先温柔接住，再用一句短话鼓励他马上联系可信任的人、当地急救或危机干预资源，不要独自承受。仍需保持在 60 字以内。

只输出你要发给他的那条微信消息，不要解释。`;

function safeEqual(input: string, expected: string): boolean {
  const left = Buffer.from(input, "utf8");
  const right = Buffer.from(expected, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

type ParsedMessages =
  | { ok: true; messages: ReparentingChatTurn[] }
  | { ok: false; error: string };

function parseMessages(value: unknown): ParsedMessages {
  if (!Array.isArray(value) || value.length === 0) {
    return { ok: false, error: "请至少发送一条消息。" };
  }

  if (value.length > REPARENTING_CHAT_LIMITS.maxMessages) {
    return { ok: false, error: "这段对话有点长了，请开启新对话后再继续。" };
  }

  const messages: ReparentingChatTurn[] = [];
  let totalChars = 0;

  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { ok: false, error: "对话格式错误，请刷新页面后重试。" };
    }

    const record = item as Record<string, unknown>;
    if (!isReparentingChatRole(record.role)) {
      return { ok: false, error: "对话角色不合法。" };
    }

    const content = typeof record.content === "string" ? record.content.trim() : "";
    if (!content) {
      return { ok: false, error: "消息不能为空。" };
    }

    if (content.length > REPARENTING_CHAT_LIMITS.maxMessageLength) {
      return {
        ok: false,
        error: `单条消息请控制在 ${REPARENTING_CHAT_LIMITS.maxMessageLength} 字以内。`,
      };
    }

    totalChars += content.length;
    if (totalChars > REPARENTING_CHAT_LIMITS.maxTotalChars) {
      return { ok: false, error: "这段对话有点长了，请开启新对话后再继续。" };
    }

    messages.push({ role: record.role, content });
  }

  if (!messages.some((message) => message.role === "user")) {
    return { ok: false, error: "请先说说你想说的话。" };
  }

  if (messages[messages.length - 1]?.role !== "user") {
    return { ok: false, error: "请等待伴侣回复后再继续。" };
  }

  return { ok: true, messages };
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

  const parsed = parseMessages(record.messages);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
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

  const client = new OpenAI({ apiKey, baseURL, timeout: 60_000, maxRetries: 1 });

  try {
    const completion = await client.chat.completions.create({
      model,
      temperature: 0.85,
      max_tokens: 160,
      messages: [
        { role: "system", content: REPARENTING_CHAT_SYSTEM_PROMPT },
        ...parsed.messages,
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "";
    const reply = sanitizeAssistantReply(raw);

    if (!reply) {
      return NextResponse.json(
        { error: "这次没有收到回复，再发一句试试？" },
        { status: 502 },
      );
    }

    return NextResponse.json({ reply });
  } catch (error) {
    console.error("[chat] 调用模型失败:", error);

    let friendly = "刚刚没接住你的话，稍后再试一次好吗？";
    if (error instanceof OpenAI.APIConnectionTimeoutError) {
      friendly = "这次回得有点慢，再发一句试试？";
    } else if (error instanceof OpenAI.APIConnectionError) {
      friendly = "暂时连不上陪伴服务，请检查网络后再试。";
    } else if (error instanceof OpenAI.APIError) {
      if (error.status === 401 || error.status === 403) {
        friendly = "模型服务鉴权失败，请检查 OPENAI_API_KEY 与 OPENAI_BASE_URL 配置。";
      } else if (error.status === 404) {
        friendly = `模型「${model}」或接口地址不可用，请检查 MODEL_NAME 与 OPENAI_BASE_URL。`;
      } else if (error.status === 429) {
        friendly = "模型服务额度不足或请求过于频繁，请稍后再试。";
      } else if (error.status && error.status >= 500) {
        friendly = "模型服务端异常，请稍后再试。";
      }
    }

    return NextResponse.json({ error: friendly }, { status: 502 });
  }
}

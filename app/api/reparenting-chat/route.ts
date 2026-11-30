import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import OpenAI from "openai";
import {
  REPARENTING_CHAT_LIMITS as LIMITS,
  isReparentingChatRole,
  sanitizeAssistantReply,
  type ReparentingChatTurn,
} from "@/lib/reparentingChat";

export const maxDuration = 60;
const SYSTEM_PROMPT = `你是用户心里温柔、稳定的理想父母，像微信聊天一样陪着他。
每次只回 1~3 句，总字数不超过 60 字；不分段、不列点、不用 Markdown、不说心理学术语。
先接住他的情绪，再轻轻问一个很小、容易回答的问题；不评判、不讲道理、不催促。
如果出现自伤或暴力信号，先温柔接住，并鼓励他马上联系可信任的人或当地急救。仍然不超过 60 字。
只输出你要发的那条微信消息。`;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
function safeEqual(input: string, expected: string): boolean {
  const a = Buffer.from(input, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}
function readMessages(value: unknown): ReparentingChatTurn[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > LIMITS.maxMessages) return null;
  let total = 0;
  const messages: ReparentingChatTurn[] = [];
  for (const item of value) {
    const { role, content } = (item ?? {}) as Record<string, unknown>;
    if (!isReparentingChatRole(role) || typeof content !== "string") return null;
    const text = content.trim();
    if (!text || text.length > LIMITS.maxMessageLength) return null;
    total += text.length;
    if (total > LIMITS.maxTotalChars) return null;
    messages.push({ role, content: text });
  }
  return messages.some((message) => message.role === "user") ? messages : null;
}

export async function POST(request: Request) {
  const expected = process.env.ACCESS_PASSWORD;
  if (!expected) return fail("服务端未配置 ACCESS_PASSWORD。", 500);

  const provided = request.headers.get("x-access-password") ?? "";
  if (!provided || !safeEqual(provided, expected)) return fail("访问密码错误，请重新输入。", 401);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail("请求格式错误，请提交 JSON 数据。", 400);
  }
  const messages = readMessages((body as { messages?: unknown } | null)?.messages);
  if (!messages || messages[messages.length - 1]?.role !== "user") {
    return fail("请先说说你想说的话。", 400);
  }

  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.MODEL_NAME?.trim();
  if (!apiKey || !model) return fail("服务端未配置模型服务。", 500);

  try {
    const client = new OpenAI({
      apiKey,
      baseURL: process.env.OPENAI_BASE_URL?.trim() || undefined,
      timeout: 60_000,
      maxRetries: 1,
    });
    const completion = await client.chat.completions.create({
      model,
      temperature: 0.85,
      max_tokens: 160,
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
    });
    const reply = sanitizeAssistantReply(completion.choices[0]?.message?.content ?? "");
    return reply ? NextResponse.json({ reply }) : fail("这次没有收到回复，再试一次好吗？", 502);
  } catch (error) {
    console.error("[reparenting-chat] 调用模型失败:", error);
    return fail("刚刚没接住你的话，再试一次好吗？", 502);
  }
}

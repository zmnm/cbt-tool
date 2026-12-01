import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import OpenAI from "openai";
import {
  buildLanguageReminder,
  buildTextLanguageDirective,
  readResponseLang,
} from "@/lib/language";
import { apiErrorMessage, readRequestLanguage } from "@/lib/apiErrors";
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
  const headerLang = readRequestLanguage(request);
  const expected = process.env.ACCESS_PASSWORD;
  if (!expected) {
    return fail(apiErrorMessage(headerLang, "missingAccessPassword"), 500);
  }

  const provided = request.headers.get("x-access-password") ?? "";
  if (!provided || !safeEqual(provided, expected)) {
    return fail(apiErrorMessage(headerLang, "invalidPassword"), 401);
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(apiErrorMessage(headerLang, "invalidJson"), 400);
  }
  const record =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};

  // 输出语言：请求体 lang 优先，其次 x-response-lang；未知值回落到简体中文。
  const lang = readResponseLang(
    record.lang ?? request.headers.get("x-response-lang"),
  );

  const messages = readMessages(record.messages);
  if (!messages || messages[messages.length - 1]?.role !== "user") {
    return fail(apiErrorMessage(lang, "chatEmpty"), 400);
  }

  // 语言强约束放在 System Prompt 最顶部，末尾再补一句提醒，避免长对话跑偏。
  const systemPrompt = [
    buildTextLanguageDirective(lang),
    SYSTEM_PROMPT,
    buildLanguageReminder(lang, "text"),
  ]
    .filter(Boolean)
    .join("\n\n");

  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.MODEL_NAME?.trim();
  if (!apiKey || !model) return fail(apiErrorMessage(lang, "modelNotConfigured"), 500);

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
      messages: [{ role: "system", content: systemPrompt }, ...messages],
    });
    const reply = sanitizeAssistantReply(
      completion.choices[0]?.message?.content ?? "",
      lang,
    );
    return reply
      ? NextResponse.json({ reply })
      : fail(apiErrorMessage(lang, "reparentingEmptyReply"), 502);
  } catch (error) {
    console.error("[reparenting-chat] 调用模型失败:", error);
    return fail(apiErrorMessage(lang, "reparentingFailed"), 502);
  }
}

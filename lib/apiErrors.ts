/**
 * 接口错误文案的多语言版本（服务端返回给前端的 `error` 字段）。
 * 通过请求头 `x-response-lang`（请求体解析前）或请求体 `lang` 选择语言，
 * 保证 400 / 401 / 500 / 502 等错误提示与界面语言一致。
 */
import { readResponseLang, type ResponseLang } from "./language";

const MESSAGES = {
  zh: {
    missingAccessPassword: "服务端未配置 ACCESS_PASSWORD，已拒绝本次请求。",
    invalidPassword: "访问密码错误，请重新输入。",
    invalidJson: "请求格式错误，请提交 JSON 数据。",
    legacyReparenting: "温柔再抚育已升级为多轮聊天，请使用 /api/chat。",
    complaintRequired: "请至少输入 {min} 个字，描述具体情境、想法与感受。",
    complaintTooLong: "主诉过长，请精简到 {max} 字以内。",
    thoughtRequired: "请至少填写 {min} 个字的具体自动思维后再深挖。",
    thoughtTooLong: "自动思维过长，请精简到 {max} 字以内。",
    contextTooLong: "背景情境过长，请精简到 {max} 字以内。",
    chatEmpty: "请先说说你想说的话。",
    modelEnvMissing:
      "服务端未配置 OPENAI_API_KEY 或 MODEL_NAME，请联系管理员检查 .env.local。",
    modelNotConfigured: "服务端未配置模型服务。",
    emptyModelResponse: "模型未返回内容，请稍后重试或更换模型。",
    emptySocraticResponse: "模型未返回深挖内容，请稍后重试或更换模型。",
    invalidModelJson: "模型返回的 JSON 无法解析，请重试一次或更换模型。",
    emptyResult: "模型返回内容为空，请补充更具体的主诉后重试。",
    emptySocraticResult:
      "模型返回的深挖内容为空，请换一种更具体的自动思维后重试。",
    modelUnavailable: "模型服务暂时不可用，请稍后重试。",
    analysisTimeout: "模型响应超时，请稍后重试或精简主诉。",
    socraticTimeout: "模型响应超时，请稍后重试或精简自动思维。",
    modelConnection: "无法连接模型服务，请检查 OPENAI_BASE_URL 与网络。",
    modelAuth: "模型服务鉴权失败，请检查 OPENAI_API_KEY 与 OPENAI_BASE_URL 配置。",
    modelNotFound:
      "模型「{model}」或接口地址不可用，请检查 MODEL_NAME 与 OPENAI_BASE_URL。",
    modelQuota: "模型服务额度不足或请求过于频繁，请稍后重试。",
    modelServerError: "模型服务端异常，请稍后重试。",
    reparentingEmptyReply: "这次没有收到回复，再发一次试试？",
    reparentingFailed: "刚刚没接住你的话，再试一次好吗？",
  },
  ja: {
    missingAccessPassword:
      "サーバーに ACCESS_PASSWORD が設定されていないため、このリクエストは拒否されました。",
    invalidPassword: "アクセスパスワードが違います。もう一度入力してください。",
    invalidJson: "リクエストの形式が正しくありません。JSON で送信してください。",
    legacyReparenting:
      "ほっと雑談は多輪チャットに移行しました。/api/chat をご利用ください。",
    complaintRequired:
      "{min} 文字以上で、具体的な場面・考え・感情を入力してください。",
    complaintTooLong: "入力が長すぎます。{max} 文字以内に短縮してください。",
    thoughtRequired:
      "具体的な自動思考を {min} 文字以上入力してから深掘りしてください。",
    thoughtTooLong: "自動思考が長すぎます。{max} 文字以内に短縮してください。",
    contextTooLong: "背景の場面が長すぎます。{max} 文字以内に短縮してください。",
    chatEmpty: "まず話したいことを入力してください。",
    modelEnvMissing:
      "サーバーに OPENAI_API_KEY または MODEL_NAME が設定されていません。管理者に .env.local の確認を依頼してください。",
    modelNotConfigured: "サーバーにモデルサービスが設定されていません。",
    emptyModelResponse:
      "モデルから内容が返されませんでした。しばらくしてから、または別のモデルでお試しください。",
    emptySocraticResponse:
      "モデルから深掘り内容が返されませんでした。しばらくしてから、または別のモデルでお試しください。",
    invalidModelJson:
      "モデルが返した JSON を解析できませんでした。もう一度お試しいただくか、別のモデルに変更してください。",
    emptyResult:
      "モデルの返答が空でした。より具体的な主訴を入力してからお試しください。",
    emptySocraticResult:
      "モデルの深掘り結果が空でした。より具体的な自動思考に変えてお試しください。",
    modelUnavailable:
      "モデルサービスを一時的に利用できません。しばらくしてからお試しください。",
    analysisTimeout:
      "モデルの応答がタイムアウトしました。しばらくしてから、または主訴を短くしてお試しください。",
    socraticTimeout:
      "モデルの応答がタイムアウトしました。しばらくしてから、または自動思考を短くしてお試しください。",
    modelConnection:
      "モデルサービスに接続できません。OPENAI_BASE_URL とネットワークを確認してください。",
    modelAuth:
      "モデルサービスの認証に失敗しました。OPENAI_API_KEY と OPENAI_BASE_URL の設定を確認してください。",
    modelNotFound:
      "モデル「{model}」または API エンドポイントを利用できません。MODEL_NAME と OPENAI_BASE_URL を確認してください。",
    modelQuota:
      "モデルサービスの利用枠が不足しているか、リクエストが多すぎます。しばらくしてからお試しください。",
    modelServerError:
      "モデルサービスのサーバーでエラーが発生しました。しばらくしてからお試しください。",
    reparentingEmptyReply:
      "今回は返信が届きませんでした。もう一度送ってみてください。",
    reparentingFailed:
      "うまく受け止められませんでした。もう一度試してみてください。",
  },
  en: {
    missingAccessPassword:
      "The server is missing ACCESS_PASSWORD, so this request was rejected.",
    invalidPassword: "Incorrect access password. Please try again.",
    invalidJson: "Invalid request format. Please send JSON data.",
    legacyReparenting:
      "Warm Chat has moved to a multi-turn chat. Please use /api/chat.",
    complaintRequired:
      "Please enter at least {min} characters describing the situation, thoughts, and feelings.",
    complaintTooLong:
      "The intake text is too long. Please shorten it to {max} characters.",
    thoughtRequired:
      "Please enter at least {min} characters of a specific automatic thought before the deep dive.",
    thoughtTooLong:
      "The automatic thought is too long. Please shorten it to {max} characters.",
    contextTooLong:
      "The context is too long. Please shorten it to {max} characters.",
    chatEmpty: "Please say something first.",
    modelEnvMissing:
      "The server is missing OPENAI_API_KEY or MODEL_NAME. Ask the administrator to check .env.local.",
    modelNotConfigured: "The server has no model service configured.",
    emptyModelResponse:
      "The model returned nothing. Try again later or switch models.",
    emptySocraticResponse:
      "The model returned no deep-dive content. Try again later or switch models.",
    invalidModelJson:
      "The model's JSON could not be parsed. Try again or switch models.",
    emptyResult:
      "The model returned an empty result. Add a more specific intake text and try again.",
    emptySocraticResult:
      "The model returned an empty deep-dive result. Try a more specific automatic thought.",
    modelUnavailable:
      "The model service is temporarily unavailable. Try again later.",
    analysisTimeout:
      "The model timed out. Try again later or shorten the intake text.",
    socraticTimeout:
      "The model timed out. Try again later or shorten the automatic thought.",
    modelConnection:
      "Could not reach the model service. Check OPENAI_BASE_URL and your network.",
    modelAuth:
      "Model service authentication failed. Check OPENAI_API_KEY and OPENAI_BASE_URL.",
    modelNotFound:
      'Model "{model}" or the API endpoint is unavailable. Check MODEL_NAME and OPENAI_BASE_URL.',
    modelQuota:
      "The model service quota is exhausted or requests are too frequent. Try again later.",
    modelServerError:
      "The model service had a server error. Try again later.",
    reparentingEmptyReply:
      "No reply came through this time. Try sending it again?",
    reparentingFailed: "I couldn't catch that just now. Could you try again?",
  },
} as const;

export type ApiErrorKey = keyof typeof MESSAGES.zh;

function interpolate(
  template: string,
  vars?: Record<string, string | number>,
): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = vars[name];
    return value === undefined ? match : String(value);
  });
}

/** 取接口错误的本地化文案。 */
export function apiErrorMessage(
  lang: ResponseLang,
  key: ApiErrorKey,
  vars?: Record<string, string | number>,
): string {
  return interpolate(MESSAGES[lang][key], vars);
}

/** 请求体解析前先用 `x-response-lang` 请求头判断语言（用于 401 / 400）。 */
export function readRequestLanguage(request: Request): ResponseLang {
  return readResponseLang(request.headers.get("x-response-lang"));
}


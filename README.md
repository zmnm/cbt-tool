# CBT 认知概念化助手 · 温柔再抚育

面向心理咨询师 / 受训治疗师的移动端优先小工具，包含两个独立模式，支持 **中文 / 日本語 / English** 三语界面与 AI 输出：

- **专业 CBT 分析**（`/`，日语 `/jp`，英语 `/en`）：输入脱敏后的来访者主诉，生成结构化的 **Beck 认知概念化**（触发事件 → 自动思维 → 认知扭曲 → 中间信念 → 核心信念 → 历史溯源 → 下一步行动指南），并按五因素模型指出维持痛苦的行为恶性循环。
- **温柔再抚育模式**（`/reparenting`，日语 `/jp/reparenting`，英语 `/en/reparenting`）：以理想父母般的稳定与无条件接纳，先接住情绪，再温和引导觉察自动思维与核心信念，最后给一个毫无压力的自我照顾小建议。

## 功能

- 顶部双标签导航，在两种模式之间一键切换，手机端与桌面端自适应
- 顶部右侧地球胶囊一键切换 **中 / 日 / EN**：界面文案、校验提示、语音识别与朗读语言、AI 回复语言同步切换，选择保存在 LocalStorage
- `/jp`、`/en`（含 `/jp/reparenting`、`/en/reparenting`）为语言专属入口，直接访问即进入对应语言；切换语言时 URL 前缀同步更新
- 单手握持优化的移动端界面，桌面端亦有完整布局
- CBT 模式支持「结构化引导 / 自由口述」两种输入，草稿分别保留
- 结构化引导按标准 CBT 五因素模型组织为四个核心模块：触发情景（时间 / 地点 / 谁说了或做了什么）、自动思维（那一瞬间最害怕或最确信的一句话）、情绪与身体反应（5 个情绪标签多选 + 0–100 强度滑块 + 身体感受）、行为反应（逃避 / 讨好 / 发脾气 / 反复确认）
- 第 4 个模块下方提供默认折叠的「+ 补充深层背景（选填：过去类似经历 / 童年印记）」，展开后可填写历史背景，不占用默认输入空间
- 输入区上方提供可折叠的「CBT 完整会谈流程向导」：默认只占一行 5 个阶段胶囊，点选展开本阶段核心目标与 2 条可直接复制的话术
- 后端提示词按情绪强度分层：强度 ≥80 时先做共情与情绪稳定化，在「下一步行动指南」第一项最前面提示「先做生理安抚降温」，再进入认知重构；同时结合具体行为反应输出「行为恶性循环」与行为改变建议
- 填写深层背景时，后端会把过去经历与当下核心信念（无能 / 不可爱 / 无价值）联结，温和指出旧创伤在当下的闪回，并输出针对性的安抚与认知松动建议
- 再抚育模式为温暖治愈系独立界面，草稿同样只保存在本机
- 支持浏览器原生语音输入（Chrome / Edge / Safari，需 HTTPS 或 localhost），识别语言跟随界面语言，结果自动追加到当前输入框
- 访问密码保护：前端弹窗输入，服务端用常量时间比较校验
- 密码、草稿、历史记录只保存在浏览器 LocalStorage，不上传服务器
- 大模型返回 JSON 经过 `normalizeAnalysis()` 容错归一化，服务端与客户端共用同一套逻辑
- 后端提示词会先清理语音转写中的口语噪音，再提取情境、自动思维、情绪强度、身体感受、行为反应与信念，信息不足时标注「待澄清」
- 结果一键复制（含纯文本回退），CBT 历史记录可单条删除或一键清空
- 专业 CBT 分析页提供「箭头向下 / 苏格拉底深挖」抽屉工作台：右下角悬浮入口随时调用，自动思维卡片可一键预填；独立生成向下箭头链、5 组苏格拉底提问、理性替代思维与应对方式，不覆盖主分析结果
- 再抚育回信支持四层对话卡片展示、浏览器中文温柔朗读与一键复制

## 环境变量

复制 `.env.example` 为 `.env.local` 并填写：

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `ACCESS_PASSWORD` | 是 | 前端访问密码，需与服务端一致 |
| `OPENAI_API_KEY` | 是 | 模型服务 API Key |
| `OPENAI_BASE_URL` | 否 | 兼容 OpenAI 协议的网关地址，留空走官方接口 |
| `MODEL_NAME` | 是 | 模型名称，如 `gpt-4o-mini`、`deepseek-chat`、`qwen-plus` |

## 本地开发

```bash
npm install
npm run dev       # http://localhost:3000
```

其他脚本：

```bash
npm run build     # 生产构建
npm run start     # 运行生产构建
npm run lint      # ESLint
npx tsc --noEmit  # 类型检查
```

## API

`POST /api/analyze`

- 请求头：`x-access-password: <ACCESS_PASSWORD>`；可选 `x-response-lang: zh | ja | en`（用于 400/401 等错误的本地化）
- 请求体：`{ "complaint": "10-4000 字的脱敏材料", "mode": "cbt | reparenting", "lang": "zh | ja | en", "emotionIntensity": 0-100, "behaviors": "可选行为反应", "pastContext": "可选的过去类似经历 / 童年印记" }`
  - `mode` 可省略，默认 `cbt`；未知值也按 `cbt` 处理，保持旧客户端兼容。
  - `lang` 可省略，默认 `zh`；`ja-JP`、`en-US`、`jp` 等写法会被归一化，未知值回落到 `zh`。
  - `emotionIntensity`、`behaviors`、`pastContext` 可省略；`behaviors` 与 `pastContext` 最长按 1200 字截断。`emotionIntensity` 会归一化到 0-100 的整数。
- 成功响应：
  - CBT：`{ "mode": "cbt", "result": AnalysisResult }`
    - `AnalysisResult` 除触发事件、自动思维、认知扭曲、中间信念、核心信念、模型路径与下一步行动指南外，还包含 `historicalLink`（历史溯源，未填写深层背景时为空字符串）、`behaviorCycle`（行为恶性循环）与 `behaviorChangeSuggestions`（对应的行为改变建议）。
  - 再抚育：`{ "mode": "reparenting", "result": { "warm_greeting": string, "unconditional_soothing": string, "gentle_socratic_questions": string[], "tiny_self_care": string } }`
- 再抚育回信的字数约束：`warm_greeting` ≤35 字（1-2 句）；`unconditional_soothing` 60-80 字（2-3 句）；`gentle_socratic_questions` 固定 2 个、每个 ≤30 字；`tiny_self_care` ≤30 字（1 个具体动作）。服务端会对超长字段做兜底裁剪。

`POST /api/socratic`

- 请求头：`x-access-password: <ACCESS_PASSWORD>`；可选 `x-response-lang: zh | ja | en`
- 请求体：`{ "thought": "2-500 字的自动思维 NAT", "context": "可选背景情境，≤1200 字", "lang": "zh | ja | en" }`
- 成功响应：`{ "result": { "downward_arrow_chain": DownwardArrowStep[], "socratic_questions_and_feedback": SocraticQuestion[], "balanced_thought": string, "recommended_coping": string[] } }`
  - `downward_arrow_chain`：3-4 步，每步含 `layer`（层级）、`content`（该层想法/信念）、`question`（继续向下追问）。
  - `socratic_questions_and_feedback`：4-5 组，每组含 `dimension`（提问维度）、`question`（可直接说出口的话术）、`guided_feedback`（预期认知松动与理性视角）。
  - `balanced_thought`：一句客观、有力量的理性替代思维。
  - `recommended_coping`：2-3 条认知与行为层面的应对策略。
- 该接口只处理单句自动思维，不读写主分析结果；深挖记录当前仅存在于页面内存中，关闭页面后不会保留。

`POST /api/reparenting-chat`

- 请求头：`x-access-password: <ACCESS_PASSWORD>`；可选 `x-response-lang: zh | ja | en`
- 请求体：`{ "messages": [{ "role": "user | assistant", "content": "..." }], "lang": "zh | ja | en" }`
- 成功响应：`{ "reply": string }`，回复语言由 `lang` 控制。

状态码约定：

| 状态码 | 含义 |
| --- | --- |
| 200 | 分析 / 深挖成功 |
| 400 | JSON 格式错误 / 主诉或自动思维长度不合法 |
| 401 | 访问密码错误 |
| 500 | 服务端缺少环境变量 |
| 502 | 模型服务调用失败（鉴权、超时、返回内容无法解析等） |

模型返回的 JSON 解析失败或字段为空时，接口会返回 502 并在 `error` 中给出可读原因，前端不会因此崩溃。`/api/socratic` 的返回值还会经过 `normalizeSocratic()` 容错归一化，兼容字段名漂移与字符串数组。

错误文案同样支持三语：请求体解析前用 `x-response-lang` 判断，解析后用请求体 `lang`；两者都缺失时回落到简体中文。

## 隐私与部署

- 本工具不持久化任何来访者数据；CBT 历史与两个模式的草稿仅存于当前浏览器的 LocalStorage
- 箭头向下工作台的深挖结果只保留在当前页面内存，不写入 LocalStorage；刷新或关闭页面后即丢失
- 语音输入使用浏览器内置的 Web Speech API，音频可能由浏览器厂商的语音服务处理；本工具不会把音频上传到自己的服务器
- 页面已设置 `robots: noindex`，避免被搜索引擎收录
- 部署到 Vercel 或其他平台时，请在平台环境变量中配置上述四项，并确认运行时支持 Node.js（`node:crypto`、`openai` SDK）

## 技术栈

Next.js 16（App Router / Turbopack）+ React 19 + TypeScript + Tailwind CSS 4 + OpenAI Node SDK。


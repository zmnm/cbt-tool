"use client";

import { CheckIcon, CopyIcon } from "./icons";
import { formatDateTime, type AnalysisResult } from "@/lib/types";

type ResultViewProps = {
  result: AnalysisResult;
  createdAt: string;
  copiedAll: boolean;
  onCopyAll: () => void;
  onCopy: (text: string, message?: string) => void;
  onDeepDive?: (thought: string) => void;
};

function CardHeader({ index, title, hint }: { index: string; title: string; hint?: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-900/[0.04] text-[11px] font-bold text-slate-500">
        {index}
      </span>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {hint ? <span className="ml-auto text-[11px] text-slate-400">{hint}</span> : null}
    </div>
  );
}

function EmptyHint({ text }: { text: string }) {
  return (
    <p className="mt-3 rounded-xl border border-dashed border-slate-200 px-3 py-2.5 text-xs leading-5 text-slate-400">
      {text}
    </p>
  );
}

function splitDistortion(text: string): { name: string; evidence: string } {
  const match = text.match(/^(.{1,24}?)[：:]\s*([\s\S]+)$/);
  if (match) return { name: match[1].trim(), evidence: match[2].trim() };
  return { name: text, evidence: "" };
}

export default function ResultView({
  result,
  createdAt,
  copiedAll,
  onCopyAll,
  onCopy,
  onDeepDive,
}: ResultViewProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal-600">
            Cognitive Conceptualization
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">
            结构化认知概念化
          </h2>
          {createdAt ? (
            <p className="mt-1 text-xs text-slate-400">生成于 {formatDateTime(createdAt)}</p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onCopyAll}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-600 shadow-sm transition hover:border-teal-200 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20"
        >
          {copiedAll ? (
            <CheckIcon className="h-4 w-4 text-teal-600" />
          ) : (
            <CopyIcon className="h-4 w-4" />
          )}
          {copiedAll ? "已复制" : "复制全部"}
        </button>
      </div>

      {result.modelSummary ? (
        <section className="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-sky-50 via-white to-teal-50/70 p-4 sm:p-5">
          <CardHeader index="→" title="认知模型路径" hint="CBT 模型" />
          <p className="mt-2 text-sm leading-7 text-slate-700">{result.modelSummary}</p>
        </section>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:col-span-2 sm:p-5">
          <CardHeader index="01" title="触发事件" hint="情境线索" />
          {result.triggerEvent ? (
            <p className="mt-2 text-sm leading-7 text-slate-700">{result.triggerEvent}</p>
          ) : (
            <EmptyHint text="未识别到明确的触发事件，可在主诉中补充时间、地点、人物与具体事件。" />
          )}
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
          <CardHeader
            index="02"
            title="自动思维"
            hint={
              result.automaticThoughts.length > 0
                ? `${result.automaticThoughts.length} 条`
                : undefined
            }
          />
          {result.automaticThoughts.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {result.automaticThoughts.map((thought, index) => (
                <li
                  key={`${index}-${thought.slice(0, 12)}`}
                  className="rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-slate-100"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 flex-1 text-[13px] leading-6 text-slate-700">
                      <span className="mr-1 select-none text-slate-300">“</span>
                      {thought}
                    </p>
                    {onDeepDive ? (
                      <button
                        type="button"
                        onClick={() => onDeepDive(thought)}
                        className="shrink-0 whitespace-nowrap rounded-lg border border-teal-200 bg-white px-2 py-1 text-[10.5px] font-semibold text-teal-700 shadow-sm transition hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/30"
                      >
                        🎯 深挖此思维
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyHint text="未识别到自动思维。" />
          )}
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
          <CardHeader
            index="03"
            title="认知扭曲"
            hint={
              result.cognitiveDistortions.length > 0
                ? `${result.cognitiveDistortions.length} 项`
                : undefined
            }
          />
          {result.cognitiveDistortions.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {result.cognitiveDistortions.map((item, index) => {
                const { name, evidence } = splitDistortion(item);
                return (
                  <li
                    key={`${index}-${name}`}
                    className="rounded-xl border border-rose-100 bg-rose-50/60 px-3 py-2.5"
                  >
                    <span className="inline-block rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-rose-600 ring-1 ring-rose-100">
                      {name}
                    </span>
                    {evidence ? (
                      <p className="mt-1.5 text-[13px] leading-6 text-slate-600">{evidence}</p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyHint text="未识别到典型认知扭曲。" />
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
        <CardHeader index="04" title="中间信念" hint="规则 / 态度 / 假设" />
        {result.intermediateBeliefs ? (
          <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-700">
            {result.intermediateBeliefs}
          </p>
        ) : (
          <EmptyHint text="未识别到中间信念。" />
        )}
      </section>

      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-teal-700 via-teal-700 to-cyan-800 p-5 text-white shadow-lg shadow-teal-900/25 ring-1 ring-teal-500/30">
        <div
          className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-white/10 blur-2xl"
          aria-hidden
        />
        <div className="relative">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/15 text-[11px] font-bold text-teal-50">
              05
            </span>
            <h3 className="text-sm font-semibold text-white">核心信念</h3>
            <span className="ml-auto rounded-full bg-amber-300/90 px-2 py-0.5 text-[10px] font-bold tracking-wide text-teal-950">
              重点关注
            </span>
          </div>

          {result.coreBeliefs.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {result.coreBeliefs.map((belief, index) => (
                <li
                  key={`${index}-${belief.slice(0, 12)}`}
                  className="flex gap-2.5 rounded-xl bg-white/10 px-3 py-2.5 text-[13px] leading-6 text-teal-50 ring-1 ring-white/10"
                >
                  <span className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-teal-300/25 text-[10px] font-bold text-teal-50">
                    {index + 1}
                  </span>
                  <span>{belief}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 rounded-xl border border-dashed border-white/25 px-3 py-2.5 text-xs leading-5 text-teal-100/80">
              尚未形成明确的核心信念，可继续使用向下箭头技术向下探索。
            </p>
          )}

          <p className="mt-3 text-[11px] leading-5 text-teal-100/70">
            核心信念常以「我……」「他人……」「世界……」的绝对化陈述出现，是长程干预的核心靶点。
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-teal-200/80 bg-teal-50/40 p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-teal-600/10 text-[11px] font-bold text-teal-700">
            06
          </span>
          <h3 className="text-sm font-semibold text-slate-900">治疗策略</h3>
          <span className="ml-auto rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white">
            干预建议
          </span>
        </div>

        {result.interventions.length > 0 ? (
          <ol className="mt-3 space-y-3">
            {result.interventions.map((item, index) => (
              <li
                key={`${index}-${item.name}`}
                className="rounded-xl border border-teal-100 bg-white p-3.5 shadow-sm"
              >
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-[11px] font-bold text-white">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-slate-900">{item.name}</h4>
                    {item.goal ? (
                      <p className="mt-0.5 text-xs leading-5 text-slate-500">目标：{item.goal}</p>
                    ) : null}
                  </div>
                </div>

                {item.steps.length > 0 ? (
                  <ol className="mt-2.5 space-y-1.5">
                    {item.steps.map((step, stepIndex) => (
                      <li
                        key={stepIndex}
                        className="flex gap-2 text-[13px] leading-6 text-slate-700"
                      >
                        <span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-teal-400" />
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                ) : null}

                {item.questions.length > 0 ? (
                  <div className="mt-3 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700/80">
                      提问示例
                    </p>
                    {item.questions.map((question, questionIndex) => (
                      <div
                        key={questionIndex}
                        className="flex items-start gap-1 rounded-xl bg-teal-50/70 py-2 pl-3 pr-1.5"
                      >
                        <p className="flex-1 text-[13px] leading-6 text-teal-950">
                          「{question}」
                        </p>
                        <button
                          type="button"
                          onClick={() => onCopy(question, "已复制该提问")}
                          aria-label="复制这句提问"
                          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-teal-600/70 transition hover:bg-white hover:text-teal-800"
                        >
                          <CopyIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </li>
            ))}
          </ol>
        ) : (
          <EmptyHint text="未生成干预策略，请补充情绪、行为与信念相关信息后重试。" />
        )}

        <p className="mt-3 text-[11px] leading-5 text-teal-800/60">
          以上为基于描述生成的假设性概念化，需在会谈中与来访者共同验证与修正。
        </p>
      </section>
    </div>
  );
}

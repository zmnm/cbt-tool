"use client";

import { CheckIcon, CopyIcon } from "./icons";
import { formatDateTime, type AnalysisResult } from "@/lib/types";
import { useLanguage } from "@/lib/i18n";

type ResultViewProps = {
  result: AnalysisResult;
  createdAt: string;
  copiedAll: boolean;
  onCopyAll: () => void;
  onCopy: (text: string, message?: string) => void;
  onDeepDive?: (thought: string) => void;
  onExport?: () => void;
  exportDisabled?: boolean;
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
  onExport,
  exportDisabled = false,
}: ResultViewProps) {
  const { t, language } = useLanguage();
  const countUnit = (key: string, count: number) =>
    language === "en" ? `${count}` : t(key, { count });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal-600">
            {t("cbt.result.kicker")}
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">
            {t("cbt.result.title")}
          </h2>
          {createdAt ? (
            <p className="mt-1 text-xs text-slate-400">
              {t("cbt.result.generatedAt", {
                time: formatDateTime(createdAt),
              })}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onExport ? (
            <button
              type="button"
              onClick={onExport}
              disabled={exportDisabled}
              aria-label={t("cbt.cases.exportAria")}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 text-sm font-medium text-teal-700 shadow-sm transition hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-300"
            >
              {t("cbt.cases.exportShort")}
            </button>
          ) : null}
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
            {copiedAll ? t("cbt.result.copied") : t("cbt.result.copyAll")}
          </button>
        </div>
      </div>

      {result.modelSummary ? (
        <section className="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-sky-50 via-white to-teal-50/70 p-4 sm:p-5">
          <CardHeader
            index="→"
            title={t("cbt.result.modelPath")}
            hint={t("cbt.result.modelHint")}
          />
          <p className="mt-2 text-sm leading-7 text-slate-700">{result.modelSummary}</p>
        </section>
      ) : null}

      {result.behaviorCycle || result.behaviorChangeSuggestions.length > 0 ? (
        <section className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50 via-white to-orange-50/60 p-4 shadow-sm sm:p-5">
          <CardHeader
            index="↻"
            title={t("cbt.result.behaviorCycle")}
            hint={t("cbt.result.behaviorCycleHint")}
          />
          {result.behaviorCycle ? (
            <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-700">
              {result.behaviorCycle}
            </p>
          ) : (
            <EmptyHint text={t("cbt.result.behaviorCycleEmpty")} />
          )}

          {result.behaviorChangeSuggestions.length > 0 ? (
            <div className="mt-4 border-t border-amber-200/70 pt-3">
              <div className="flex items-center gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800/80">
                  {t("cbt.result.behaviorSuggestions")}
                </p>
                <span className="ml-auto rounded-full bg-amber-200/80 px-2 py-0.5 text-[10px] font-bold tracking-wide text-amber-950">
                  {t("cbt.result.behaviorSuggestionsBadge")}
                </span>
              </div>
              <ul className="mt-2 space-y-2">
                {result.behaviorChangeSuggestions.map((item, index) => (
                  <li
                    key={`${index}-${item.slice(0, 12)}`}
                    className="flex gap-2.5 rounded-xl bg-white/80 px-3 py-2.5 text-[13px] leading-6 text-slate-700 ring-1 ring-amber-100"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white">
                      {index + 1}
                    </span>
                    <span className="min-w-0">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:col-span-2 sm:p-5">
          <CardHeader
            index="01"
            title={t("cbt.result.trigger")}
            hint={t("cbt.result.triggerHint")}
          />
          {result.triggerEvent ? (
            <p className="mt-2 text-sm leading-7 text-slate-700">{result.triggerEvent}</p>
          ) : (
            <EmptyHint text={t("cbt.result.triggerEmpty")} />
          )}
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
          <CardHeader
            index="02"
            title={t("cbt.result.thoughts")}
            hint={
              result.automaticThoughts.length > 0
                ? countUnit("cbt.result.thoughtCount", result.automaticThoughts.length)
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
                        {t("cbt.result.deepDive")}
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyHint text={t("cbt.result.thoughtsEmpty")} />
          )}
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
          <CardHeader
            index="03"
            title={t("cbt.result.distortions")}
            hint={
              result.cognitiveDistortions.length > 0
                ? countUnit("cbt.result.distortionCount", result.cognitiveDistortions.length)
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
            <EmptyHint text={t("cbt.result.distortionsEmpty")} />
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
        <CardHeader
          index="04"
          title={t("cbt.result.intermediate")}
          hint={t("cbt.result.intermediateHint")}
        />
        {result.intermediateBeliefs ? (
          <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-700">
            {result.intermediateBeliefs}
          </p>
        ) : (
          <EmptyHint text={t("cbt.result.intermediateEmpty")} />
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
            <h3 className="text-sm font-semibold text-white">{t("cbt.result.core")}</h3>
            <span className="ml-auto rounded-full bg-amber-300/90 px-2 py-0.5 text-[10px] font-bold tracking-wide text-teal-950">
              {t("cbt.result.coreFocus")}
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
              {t("cbt.result.coreEmpty")}
            </p>
          )}

          <p className="mt-3 text-[11px] leading-5 text-teal-100/70">
            {t("cbt.result.coreHint")}
          </p>
        </div>
      </section>

      {result.historicalLink ? (
        <section className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50 via-white to-sky-50/60 p-4 shadow-sm sm:p-5">
          <CardHeader
            index="06"
            title={t("cbt.result.historicalLink")}
            hint={t("cbt.result.historicalLinkHint")}
          />
          <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-700">
            {result.historicalLink}
          </p>
        </section>
      ) : null}

      <section className="rounded-2xl border border-teal-200/80 bg-teal-50/40 p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-teal-600/10 text-[11px] font-bold text-teal-700">
            {result.historicalLink ? "07" : "06"}
          </span>
          <h3 className="text-sm font-semibold text-slate-900">{t("cbt.result.strategies")}</h3>
          <span className="ml-auto rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white">
            {t("cbt.result.strategiesBadge")}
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
                      <p className="mt-0.5 text-xs leading-5 text-slate-500">
                        {t("cbt.result.goal", { goal: item.goal })}
                      </p>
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
                      {t("cbt.result.questions")}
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
                          onClick={() =>
                            onCopy(question, t("cbt.result.copyQuestionToast"))
                          }
                          aria-label={t("cbt.result.copyQuestionAria")}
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
          <EmptyHint text={t("cbt.result.strategiesEmpty")} />
        )}

        <p className="mt-3 text-[11px] leading-5 text-teal-800/60">
          {t("cbt.result.footnote")}
        </p>
      </section>
    </div>
  );
}

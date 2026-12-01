"use client";

import {
  EMOTION_INTENSITY_MAX,
  EMOTION_INTENSITY_MIN,
  EMOTION_INTENSITY_STEP,
  EMOTION_TAG_IDS,
  type EmotionTagId,
} from "@/lib/emotions";
import { useLanguage } from "@/lib/i18n";

type EmotionFieldProps = {
  selected: EmotionTagId[];
  intensity: number;
  body: string;
  maxLength: number;
  onToggle: (tag: EmotionTagId) => void;
  onIntensityChange: (value: number) => void;
  onBodyChange: (value: string) => void;
  onFocus: () => void;
};

export default function EmotionField({
  selected,
  intensity,
  body,
  maxLength,
  onToggle,
  onIntensityChange,
  onBodyChange,
  onFocus,
}: EmotionFieldProps) {
  const { t } = useLanguage();
  const isHigh = intensity >= 80;
  const bodyCount = body.trim().length;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 transition focus-within:border-teal-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-teal-500/10">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-100 text-[10px] font-bold text-teal-700">
          3
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-6 text-slate-800">
            {t("cbt.emotionsLabel")}
          </p>
          <p className="mt-0.5 text-[11px] leading-4 text-slate-400">
            {t("cbt.emotionsHint")}
          </p>
        </div>
      </div>

      <div className="mt-3" role="group" aria-label={t("cbt.emotionChipsAria")}>
        <p className="text-[12px] font-semibold text-slate-500">
          {t("cbt.emotionChipsHint")}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {EMOTION_TAG_IDS.map((tag) => {
            const active = selected.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={active}
                onClick={() => onToggle(tag)}
                className={`min-h-10 rounded-full border px-4 text-[14px] font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20 ${
                  active
                    ? "border-teal-600 bg-teal-600 text-white shadow-sm shadow-teal-600/20"
                    : "border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:text-teal-700"
                }`}
              >
                {t(`cbt.emotionOptions.${tag}`)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-baseline justify-between gap-3">
          <label
            htmlFor="guided-intensity"
            className="text-[13px] font-semibold text-slate-600"
          >
            {t("cbt.intensityLabel")}
          </label>
          <output
            htmlFor="guided-intensity"
            className={`text-lg font-bold tabular-nums ${
              isHigh ? "text-rose-600" : "text-teal-700"
            }`}
          >
            {t("cbt.intensityValue", { value: intensity })}
          </output>
        </div>
        <input
          id="guided-intensity"
          type="range"
          min={EMOTION_INTENSITY_MIN}
          max={EMOTION_INTENSITY_MAX}
          step={EMOTION_INTENSITY_STEP}
          value={intensity}
          aria-valuetext={t("cbt.intensityValue", { value: intensity })}
          aria-describedby="guided-intensity-help"
          onChange={(event) => onIntensityChange(Number(event.target.value))}
          className={`mt-2 h-2 w-full cursor-pointer ${
            isHigh ? "accent-rose-500" : "accent-teal-600"
          }`}
        />
        <div className="mt-1 flex justify-between text-[10.5px] leading-4 text-slate-400">
          <span>{t("cbt.intensityLow")}</span>
          <span>{t("cbt.intensityHigh")}</span>
        </div>
        <p
          id="guided-intensity-help"
          className="mt-1 text-[11px] leading-5 text-slate-400"
        >
          {t("cbt.intensityHint")}
        </p>
        {isHigh ? (
          <p className="mt-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11.5px] leading-5 text-rose-700">
            {t("cbt.intensityHighHint")}
          </p>
        ) : null}
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="guided-body"
            className="text-[13px] font-semibold text-slate-600"
          >
            {t("cbt.bodyLabel")}
          </label>
          <span
            className={`shrink-0 text-[10.5px] ${
              bodyCount > maxLength - 120 ? "text-rose-500" : "text-slate-400"
            }`}
          >
            {bodyCount}/{maxLength}
          </span>
        </div>
        <textarea
          id="guided-body"
          value={body}
          onChange={(event) => onBodyChange(event.target.value)}
          onFocus={onFocus}
          rows={2}
          maxLength={maxLength}
          placeholder={t("cbt.bodyPlaceholder")}
          aria-describedby="guided-body-hint"
          className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 bg-white px-2.5 py-2.5 text-[15.5px] leading-7 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-400"
        />
        <p
          id="guided-body-hint"
          className="mt-1 text-[10.5px] leading-5 text-slate-400"
        >
          {t("cbt.bodyHint")}
        </p>
      </div>
    </div>
  );
}

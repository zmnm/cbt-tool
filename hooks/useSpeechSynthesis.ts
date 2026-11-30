"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type UseSpeechSynthesisOptions = {
  /** 朗读语言，默认简体中文 */
  lang?: string;
  /** 语速，默认略慢，更贴近温柔陪伴的语气 */
  rate?: number;
  /** 音调 */
  pitch?: number;
  /** 音量 */
  volume?: number;
  /** 不支持或朗读中断时回调，用于展示友好提示 */
  onError?: (message: string) => void;
};

function getSynth(): SpeechSynthesis | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  return window.speechSynthesis;
}

function pickChineseVoice(
  voices: SpeechSynthesisVoice[],
  lang: string,
): SpeechSynthesisVoice | null {
  const normalized = lang.toLowerCase();
  return (
    voices.find((voice) => voice.lang.toLowerCase() === normalized) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith("zh")) ??
    null
  );
}

/**
 * 浏览器原生语音朗读（Web Speech Synthesis）的最小封装。
 * 不依赖第三方服务；按片段排队朗读，并在结束时同步 speaking 状态。
 */
export function useSpeechSynthesis({
  lang = "zh-CN",
  rate = 0.9,
  pitch = 1.02,
  volume = 1,
  onError,
}: UseSpeechSynthesisOptions = {}) {
  const [speaking, setSpeaking] = useState(false);
  const stoppedRef = useRef(false);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  const stop = useCallback(() => {
    stoppedRef.current = true;
    getSynth()?.cancel();
    setSpeaking(false);
  }, []);

  const speak = useCallback(
    (segments: string[]) => {
      const synth = getSynth();
      if (!synth || typeof SpeechSynthesisUtterance === "undefined") {
        onErrorRef.current?.(
          "当前浏览器不支持语音朗读。建议使用 Chrome、Edge 或 Safari，也可以直接阅读文字。",
        );
        return;
      }

      const chunks = segments.map((item) => item.trim()).filter(Boolean);
      if (chunks.length === 0) {
        onErrorRef.current?.("暂时没有可朗读的内容。");
        return;
      }

      // 先停止上一段朗读，避免重复排队。
      synth.cancel();
      stoppedRef.current = false;

      const voice = pickChineseVoice(synth.getVoices(), lang);

      try {
        synth.resume();

        chunks.forEach((chunk, index) => {
          const utterance = new SpeechSynthesisUtterance(chunk);
          utterance.lang = lang;
          utterance.rate = rate;
          utterance.pitch = pitch;
          utterance.volume = volume;
          if (voice) utterance.voice = voice;

          utterance.onend = () => {
            if (index === chunks.length - 1 && !stoppedRef.current) {
              setSpeaking(false);
            }
          };

          utterance.onerror = (event) => {
            if (
              stoppedRef.current ||
              event.error === "canceled" ||
              event.error === "interrupted"
            ) {
              return;
            }
            stoppedRef.current = true;
            setSpeaking(false);
            onErrorRef.current?.("语音朗读中断了，你可以再点一次朗读按钮。");
          };

          synth.speak(utterance);
        });

        setSpeaking(true);
      } catch {
        stoppedRef.current = true;
        setSpeaking(false);
        onErrorRef.current?.("无法启动语音朗读，请检查浏览器设置后重试。");
      }
    },
    [lang, pitch, rate, volume],
  );

  useEffect(() => {
    return () => {
      stoppedRef.current = true;
      getSynth()?.cancel();
    };
  }, []);

  return { speaking, speak, stop };
}

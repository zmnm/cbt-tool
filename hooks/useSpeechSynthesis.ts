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
  /** 覆盖默认的中文提示；未提供的键回落到中文。 */
  messages?: Partial<SpeechSynthesisMessages>;
  /** 不支持或朗读中断时回调，用于展示友好提示 */
  onError?: (message: string) => void;
};

export type SpeechSynthesisMessages = {
  unsupported: string;
  empty: string;
  interrupted: string;
  startFailed: string;
};

const DEFAULT_MESSAGES: SpeechSynthesisMessages = {
  unsupported:
    "当前浏览器不支持语音朗读。建议使用 Chrome、Edge 或 Safari，也可以直接阅读文字。",
  empty: "暂时没有可朗读的内容。",
  interrupted: "语音朗读中断了，你可以再点一次朗读按钮。",
  startFailed: "无法启动语音朗读，请检查浏览器设置后重试。",
};

function getSynth(): SpeechSynthesis | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  return window.speechSynthesis;
}

function pickVoice(
  voices: SpeechSynthesisVoice[],
  lang: string,
): SpeechSynthesisVoice | null {
  const normalized = lang.toLowerCase();
  const primary = normalized.split("-")[0];
  return (
    voices.find((voice) => voice.lang.toLowerCase() === normalized) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith(primary)) ??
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
  messages,
  onError,
}: UseSpeechSynthesisOptions = {}) {
  const [speaking, setSpeaking] = useState(false);
  const stoppedRef = useRef(false);
  const onErrorRef = useRef(onError);
  const messagesRef = useRef<SpeechSynthesisMessages>({
    ...DEFAULT_MESSAGES,
    ...messages,
  });

  useEffect(() => {
    messagesRef.current = { ...DEFAULT_MESSAGES, ...messages };
  }, [messages]);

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
        onErrorRef.current?.(messagesRef.current.unsupported);
        return;
      }

      const chunks = segments.map((item) => item.trim()).filter(Boolean);
      if (chunks.length === 0) {
        onErrorRef.current?.(messagesRef.current.empty);
        return;
      }

      // 先停止上一段朗读，避免重复排队。
      synth.cancel();
      stoppedRef.current = false;

      const voice = pickVoice(synth.getVoices(), lang);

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
            onErrorRef.current?.(messagesRef.current.interrupted);
          };

          synth.speak(utterance);
        });

        setSpeaking(true);
      } catch {
        stoppedRef.current = true;
        setSpeaking(false);
        onErrorRef.current?.(messagesRef.current.startFailed);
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

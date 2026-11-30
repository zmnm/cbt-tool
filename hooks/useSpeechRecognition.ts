"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * 浏览器原生语音识别（Web Speech API）的最小封装。
 * - 使用 zh-CN、continuous、interimResults，适合口语化长文本录入。
 * - 不依赖任何第三方库；不支持时由调用方给出友好提示。
 */

type RecognitionResultLike = {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: { readonly transcript: string } | undefined;
};

type RecognitionResultListLike = {
  readonly length: number;
  [index: number]: RecognitionResultLike | undefined;
};

type RecognitionEventLike = {
  readonly resultIndex: number;
  readonly results: RecognitionResultListLike;
};

type RecognitionErrorEventLike = {
  readonly error: string;
  readonly message?: string;
};

type RecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((event: RecognitionEventLike) => void) | null;
  onerror: ((event: RecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
};

type RecognitionConstructor = new () => RecognitionLike;

type UseSpeechRecognitionOptions = {
  /** 识别语言，默认简体中文 */
  lang?: string;
  /** 每得到一段最终识别结果时回调（已 trim） */
  onFinal: (text: string) => void;
  /** 无法启动或识别出错时回调，用于展示友好提示 */
  onError?: (message: string) => void;
};

const ERROR_MESSAGES: Record<string, string> = {
  "not-allowed": "麦克风权限被拒绝。请在浏览器的站点设置中允许麦克风后重试。",
  "service-not-allowed":
    "浏览器未允许使用语音识别服务，请检查系统或浏览器权限，或改用 Chrome / Edge / Safari。",
  "audio-capture": "没有检测到可用的麦克风，请检查设备连接后重试。",
  network: "语音识别需要联网，请检查网络后重试。",
  "language-not-supported": "当前浏览器不支持中文语音识别，请改用文字输入。",
};

const UNSUPPORTED_MESSAGE =
  "当前浏览器不支持语音输入。建议使用 Chrome、Edge 或 Safari（需 HTTPS 或 localhost），也可以直接手动输入文字。";

function getRecognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const scoped = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return scoped.SpeechRecognition ?? scoped.webkitSpeechRecognition ?? null;
}

export function useSpeechRecognition({
  lang = "zh-CN",
  onFinal,
  onError,
}: UseSpeechRecognitionOptions) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");

  const recognitionRef = useRef<RecognitionLike | null>(null);
  const shouldListenRef = useRef(false);
  const restartTimerRef = useRef<number | null>(null);
  const onFinalRef = useRef(onFinal);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onFinalRef.current = onFinal;
  }, [onFinal]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  const stop = useCallback(() => {
    shouldListenRef.current = false;
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    setListening(false);
    setInterim("");

    const recognition = recognitionRef.current;
    if (!recognition) return;
    try {
      recognition.stop();
    } catch {
      /* 尚未启动时 stop() 会抛 InvalidStateError，忽略即可 */
    }
  }, []);

  const start = useCallback(() => {
    if (shouldListenRef.current) return;

    const Recognition = getRecognitionConstructor();
    if (!Recognition) {
      onErrorRef.current?.(UNSUPPORTED_MESSAGE);
      return;
    }

    setInterim("");
    shouldListenRef.current = true;

    let recognition = recognitionRef.current;
    if (!recognition) {
      recognition = new Recognition();
      recognition.lang = lang;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setListening(true);
      };

      recognition.onresult = (event) => {
        let finalText = "";
        let interimText = "";

        for (let index = event.resultIndex; index < event.results.length; index += 1) {
          const result = event.results[index];
          const transcript = result?.[0]?.transcript ?? "";
          if (!transcript) continue;
          if (result?.isFinal) finalText += transcript;
          else interimText += transcript;
        }

        setInterim(interimText.trim());
        const cleaned = finalText.trim();
        if (cleaned) onFinalRef.current(cleaned);
      };

      recognition.onerror = (event) => {
        if (event.error === "aborted") return;

        // 没听到声音时浏览器会结束识别，交给 onend 自动续听，不打断用户。
        if (event.error === "no-speech" && shouldListenRef.current) {
          setInterim("");
          return;
        }

        shouldListenRef.current = false;
        setListening(false);
        setInterim("");
        if (restartTimerRef.current !== null) {
          window.clearTimeout(restartTimerRef.current);
          restartTimerRef.current = null;
        }
        onErrorRef.current?.(
          ERROR_MESSAGES[event.error] ?? "语音识别出错，请稍后重试或改用文字输入。",
        );
      };

      recognition.onend = () => {
        setInterim("");
        if (!shouldListenRef.current) {
          setListening(false);
          return;
        }

        // 手机端静音一段时间后会自动结束，这里延迟重启以保持连续识别。
        restartTimerRef.current = window.setTimeout(() => {
          restartTimerRef.current = null;
          if (!shouldListenRef.current) return;
          try {
            recognition?.start();
            setListening(true);
          } catch {
            shouldListenRef.current = false;
            setListening(false);
            onErrorRef.current?.("语音识别已停止，请重新点击「语音输入」继续。");
          }
        }, 260);
      };

      recognitionRef.current = recognition;
    }

    try {
      recognition.start();
      setListening(true);
    } catch (error) {
      if (error instanceof DOMException && error.name === "InvalidStateError") {
        setListening(true);
        return;
      }
      shouldListenRef.current = false;
      setListening(false);
      onErrorRef.current?.("无法启动语音输入，请检查麦克风权限后重试。");
    }
  }, [lang]);

  const toggle = useCallback(() => {
    if (shouldListenRef.current) stop();
    else start();
  }, [start, stop]);

  useEffect(() => {
    return () => {
      shouldListenRef.current = false;
      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current);
        restartTimerRef.current = null;
      }

      const recognition = recognitionRef.current;
      if (!recognition) return;
      recognition.onstart = null;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.abort();
      } catch {
        /* ignore */
      }
      recognitionRef.current = null;
    };
  }, []);

  return { listening, interim, start, stop, toggle };
}

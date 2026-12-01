"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CaseDrawer from "@/components/CaseDrawer";
import EmotionField from "@/components/EmotionField";
import PasswordDialog from "@/components/PasswordDialog";
import ResultView from "@/components/ResultView";
import SessionFlow from "@/components/SessionFlow";
import SocraticWorkbench, {
  SocraticResultView,
} from "@/components/SocraticWorkbench";
import {
  AlertIcon,
  BrainIcon,
  ChatIcon,
  CheckIcon,
  ChevronDownIcon,
  FolderIcon,
  KeyIcon,
  ListIcon,
  MicIcon,
  SparklesIcon,
  StopIcon,
  TrashIcon,
} from "@/components/icons";
import { useAccessPassword } from "@/hooks/useAccessPassword";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import {
  addCaseEntry,
  buildCaseReport,
  caseReportFilename,
  clearCaseEntries,
  createAnalysisCaseEntry,
  createCaseFile,
  createSocraticCaseEntry,
  deleteCaseEntry,
  downloadTextFile,
  readCaseArchive,
  saveCases,
  saveCurrentCaseId,
  type CaseEntry,
  type CaseFile,
  type SocraticArchivePayload,
} from "@/lib/cases";
import { copyToClipboard } from "@/lib/clipboard";
import {
  DEFAULT_EMOTION_INTENSITY,
  EMOTION_INTENSITY_MAX,
  type EmotionTagId,
} from "@/lib/emotions";
import { useLanguage } from "@/lib/i18n";
import { buildSocraticText, type SocraticResult } from "@/lib/socratic";
import {
  buildAnalysisText,
  isResultEmpty,
  normalizeAnalysis,
  type AnalysisResult,
} from "@/lib/types";
import {
  readDraft,
  saveDraft,
  type DraftInput,
  type InputMode,
} from "@/lib/storage";

const MIN_LENGTH = 10;
const MAX_LENGTH = 4000;
const GUIDED_FIELD_MAX_LENGTH = 1200;

type Toast = { id: number; message: string };

type AnalyzePayload = { result?: unknown; error?: string };

type GuidedFieldKey = "situation" | "thoughts" | "body" | "behaviors" | "pastContext";
type ActiveFieldKey = GuidedFieldKey | "free";

type GuidedValues = {
  situation: string;
  thoughts: string;
  bodyReactions: string;
  behaviors: string;
  pastContext: string;
};

type GuidedSections = {
  situation: string;
  thoughts: string;
  emotions: string;
  behaviors: string;
  pastContext: string;
};

function composeGuidedComplaint(
  values: GuidedValues,
  sections: GuidedSections,
  emotionLines: string,
): string {
  const groups: Array<[string, string]> = [
    [sections.situation, values.situation],
    [sections.thoughts, values.thoughts],
    [sections.emotions, emotionLines],
    [sections.behaviors, values.behaviors],
    [sections.pastContext, values.pastContext],
  ];

  return groups
    .map(([label, value]) => [label, value.trim()] as const)
    .filter(([, value]) => value.length > 0)
    .map(([label, value]) => `【${label}】\n${value}`)
    .join("\n\n");
}

function composeComplaint(
  mode: InputMode,
  freeText: string,
  values: GuidedValues,
  sections: GuidedSections,
  emotionLines: string,
): string {
  return mode === "guided"
    ? composeGuidedComplaint(values, sections, emotionLines)
    : freeText.trim();
}

/** 只统计用户真正输入的字数，避免结构化标签凑够最小长度。 */
function countContentChars(
  mode: InputMode,
  freeText: string,
  values: GuidedValues,
): number {
  if (mode === "free") return freeText.trim().length;
  // 进阶的 pastContext 不计入最小长度，避免只写背景就绕过必填内容。
  return [
    values.situation,
    values.thoughts,
    values.bodyReactions,
    values.behaviors,
  ].reduce((total, value) => total + value.trim().length, 0);
}

/** 语音片段追加：按当前语言补一个分隔符，并遵守字段长度上限。 */
function appendTranscript(
  previous: string,
  addition: string,
  limit: number,
  separator: string,
): string {
  const base = previous.replace(/\s+$/, "");
  if (!base) return addition.slice(0, limit);
  const needsSeparator = !/[，。！？；、,.!?;:：\n]$/.test(base);
  return `${base}${needsSeparator ? separator : ""}${addition}`.slice(0, limit);
}

export default function CbtWorkspace() {
  const { language, t, speechLang } = useLanguage();
  const [hydrated, setHydrated] = useState(false);
  const {
    password,
    dialogOpen: passwordDialogOpen,
    error: passwordError,
    openDialog: openPasswordDialog,
    closeDialog: closePasswordDialog,
    submit: handlePasswordSubmit,
    invalidate: invalidatePassword,
  } = useAccessPassword();
  const [inputMode, setInputMode] = useState<InputMode>("guided");
  const [situation, setSituation] = useState("");
  const [thoughts, setThoughts] = useState("");
  const [emotionTags, setEmotionTags] = useState<EmotionTagId[]>([]);
  const [intensity, setIntensity] = useState(DEFAULT_EMOTION_INTENSITY);
  const [bodyReactions, setBodyReactions] = useState("");
  const [behaviors, setBehaviors] = useState("");
  const [pastContext, setPastContext] = useState("");
  const [pastContextOpen, setPastContextOpen] = useState(false);
  const [freeText, setFreeText] = useState("");
  const [activeField, setActiveField] = useState<ActiveFieldKey>("situation");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [resultCreatedAt, setResultCreatedAt] = useState("");
  const [caseFiles, setCaseFiles] = useState<CaseFile[]>([]);
  const [currentCaseId, setCurrentCaseId] = useState<string | null>(null);
  const [caseDrawerOpen, setCaseDrawerOpen] = useState(false);
  const [loadedSocratic, setLoadedSocratic] = useState<{
    createdAt: string;
    thought: string;
    context: string;
    result: SocraticResult;
  } | null>(null);
  const [loadedEntryId, setLoadedEntryId] = useState<string | null>(null);
  const [socraticCopied, setSocraticCopied] = useState(false);
  const [socraticOpen, setSocraticOpen] = useState(false);
  const [socraticSeed, setSocraticSeed] = useState("");
  const [socraticSession, setSocraticSession] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const pendingAnalyzeRef = useRef(false);
  const casesRef = useRef<CaseFile[]>([]);
  const currentCaseIdRef = useRef<string | null>(null);
  const defaultCaseNameRef = useRef(t("cbt.cases.defaultName"));
  const migratedNoteRef = useRef(t("cbt.cases.migratedNote"));

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect --
       首次挂载时需要从 LocalStorage 恢复草稿与历史，属于与外部系统同步的一次性初始化，
       且必须放在 effect 里避免服务端渲染与客户端 HTML 不一致。 */
    const draft = readDraft();
    setInputMode(draft.mode);
    setSituation(draft.situation);
    setThoughts(draft.thoughts);
    setEmotionTags(draft.emotionTags);
    setIntensity(draft.intensity);
    setBodyReactions(draft.bodyReactions);
    setBehaviors(draft.behaviors);
    setPastContext(draft.pastContext);
    setFreeText(draft.freeText);
    setActiveField(draft.mode === "free" ? "free" : "situation");
    const archive = readCaseArchive(
      defaultCaseNameRef.current,
      migratedNoteRef.current,
    );
    casesRef.current = archive.cases;
    currentCaseIdRef.current = archive.currentCaseId;
    setCaseFiles(archive.cases);
    setCurrentCaseId(archive.currentCaseId);
    setHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      saveDraft({
        mode: inputMode,
        situation,
        thoughts,
        emotionTags,
        intensity,
        bodyReactions,
        behaviors,
        pastContext,
        freeText,
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [
    behaviors,
    bodyReactions,
    emotionTags,
    freeText,
    hydrated,
    inputMode,
    intensity,
    pastContext,
    situation,
    thoughts,
  ]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const guidedValues = useMemo<GuidedValues>(
    () => ({ situation, thoughts, bodyReactions, behaviors, pastContext }),
    [behaviors, bodyReactions, pastContext, situation, thoughts],
  );

  const complaintSections = useMemo<GuidedSections>(
    () => ({
      situation: t("cbt.complaintSections.situation"),
      thoughts: t("cbt.complaintSections.thoughts"),
      emotions: t("cbt.complaintSections.emotions"),
      behaviors: t("cbt.complaintSections.behaviors"),
      pastContext: t("cbt.complaintSections.pastContext"),
    }),
    [t],
  );

  const fieldLabels = useMemo<Record<ActiveFieldKey, string>>(
    () => ({
      situation: t("cbt.situationLabel"),
      thoughts: t("cbt.thoughtsLabel"),
      body: t("cbt.bodyLabel"),
      behaviors: t("cbt.behaviorsLabel"),
      pastContext: t("cbt.pastContext.label"),
      free: t("cbt.freeLabel"),
    }),
    [t],
  );

  const emotionLines = useMemo(() => {
    const lines: string[] = [];
    const hasBody = Boolean(bodyReactions.trim());

    if (emotionTags.length > 0) {
      const separator = language === "en" ? ", " : "、";
      const labels = emotionTags.map((tag) => t(`cbt.emotionOptions.${tag}`));
      lines.push(
        `${t("cbt.complaintSections.emotionTags")}：${labels.join(separator)}`,
      );
    }

    if (
      emotionTags.length > 0 ||
      hasBody ||
      intensity !== DEFAULT_EMOTION_INTENSITY
    ) {
      lines.push(
        `${t("cbt.complaintSections.intensity")}：${intensity}/${EMOTION_INTENSITY_MAX}`,
      );
    }

    if (hasBody) {
      lines.push(
        `${t("cbt.complaintSections.body")}：${bodyReactions.trim()}`,
      );
    }

    return lines.join("\n");
  }, [bodyReactions, emotionTags, intensity, language, t]);

  const speechSeparator = useMemo(
    () => (language === "zh" ? "，" : language === "ja" ? "、" : ", "),
    [language],
  );

  const complaint = useMemo(
    () =>
      composeComplaint(
        inputMode,
        freeText,
        guidedValues,
        complaintSections,
        emotionLines,
      ),
    [complaintSections, emotionLines, freeText, guidedValues, inputMode],
  );

  const contentChars = useMemo(
    () => countContentChars(inputMode, freeText, guidedValues),
    [freeText, guidedValues, inputMode],
  );

  /** 只选了情绪标签时也要允许清空，因此单独判断是否存在任何输入。 */
  const hasInputContent = useMemo(
    () =>
      inputMode === "free"
        ? Boolean(freeText.trim())
        : contentChars > 0 ||
          emotionTags.length > 0 ||
          intensity !== DEFAULT_EMOTION_INTENSITY ||
          Boolean(pastContext.trim()),
    [
      contentChars,
      emotionTags.length,
      freeText,
      inputMode,
      intensity,
      pastContext,
    ],
  );

  const pastContextCount = pastContext.trim().length;
  const hasPastContext = pastContextCount > 0;

  /** 只有情绪模块真的被使用过时才发送强度，避免默认 50 被误读为已评估。 */
  const hasEmotionSignal =
    emotionTags.length > 0 ||
    Boolean(bodyReactions.trim()) ||
    intensity !== DEFAULT_EMOTION_INTENSITY;

  const activeFieldLabel = fieldLabels[activeField];

  const appendToActiveField = useCallback(
    (text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      setError(null);

      if (activeField === "situation") {
        setSituation((previous) =>
          appendTranscript(
            previous,
            cleaned,
            GUIDED_FIELD_MAX_LENGTH,
            speechSeparator,
          ),
        );
      } else if (activeField === "thoughts") {
        setThoughts((previous) =>
          appendTranscript(
            previous,
            cleaned,
            GUIDED_FIELD_MAX_LENGTH,
            speechSeparator,
          ),
        );
      } else if (activeField === "body") {
        setBodyReactions((previous) =>
          appendTranscript(
            previous,
            cleaned,
            GUIDED_FIELD_MAX_LENGTH,
            speechSeparator,
          ),
        );
      } else if (activeField === "behaviors") {
        setBehaviors((previous) =>
          appendTranscript(
            previous,
            cleaned,
            GUIDED_FIELD_MAX_LENGTH,
            speechSeparator,
          ),
        );
      } else if (activeField === "pastContext") {
        setPastContext((previous) =>
          appendTranscript(
            previous,
            cleaned,
            GUIDED_FIELD_MAX_LENGTH,
            speechSeparator,
          ),
        );
      } else {
        setFreeText((previous) =>
          appendTranscript(previous, cleaned, MAX_LENGTH, speechSeparator),
        );
      }
    },
    [activeField, speechSeparator],
  );

  const handleSpeechFinal = useCallback(
    (text: string) => {
      appendToActiveField(text);
    },
    [appendToActiveField],
  );

  const handleSpeechError = useCallback((message: string) => {
    setSpeechError(message);
  }, []);

  const {
    listening,
    interim,
    toggle: toggleSpeech,
    stop: stopListening,
  } = useSpeechRecognition({
    lang: speechLang,
    messages: {
      notAllowed: t("speechRecognition.notAllowed"),
      serviceNotAllowed: t("speechRecognition.serviceNotAllowed"),
      audioCapture: t("speechRecognition.audioCapture"),
      network: t("speechRecognition.network"),
      languageNotSupported: t("speechRecognition.languageNotSupported"),
      fallback: t("speechRecognition.fallback"),
      unsupported: t("speechRecognition.unsupported"),
      stopped: t("speechRecognition.stopped"),
      startFailed: t("speechRecognition.startFailed"),
    },
    onFinal: handleSpeechFinal,
    onError: handleSpeechError,
  });

  const handleToggleSpeech = useCallback(() => {
    setSpeechError(null);
    toggleSpeech();
  }, [toggleSpeech]);

  const copyText = useCallback(
    async (
      text: string,
      message?: string,
    ): Promise<boolean> => {
      if (!text.trim()) {
        setToast({ id: Date.now(), message: t("cbt.toast.nothing") });
        return false;
      }

      const ok = await copyToClipboard(text);

      setToast({
        id: Date.now(),
        message: ok ? (message ?? t("cbt.toast.copied")) : t("cbt.toast.copyFailed"),
      });
      return ok;
    },
    [t],
  );

  const currentCase = useMemo(
    () => caseFiles.find((item) => item.id === currentCaseId) ?? null,
    [caseFiles, currentCaseId],
  );

  const commitCases = useCallback(
    (nextCases: CaseFile[], nextCurrentId?: string | null) => {
      casesRef.current = nextCases;
      setCaseFiles(nextCases);
      saveCases(nextCases);
      if (nextCurrentId !== undefined) {
        currentCaseIdRef.current = nextCurrentId;
        setCurrentCaseId(nextCurrentId);
        saveCurrentCaseId(nextCurrentId);
      }
    },
    [],
  );

  /** 自动归档到当前个案；尚未选择个案时创建一个默认个案。 */
  const archiveCaseEntry = useCallback(
    (entry: CaseEntry) => {
      let nextCases = casesRef.current;
      let caseId = currentCaseIdRef.current;

      if (!caseId || !nextCases.some((item) => item.id === caseId)) {
        const autoCase = createCaseFile(
          t("cbt.cases.defaultName"),
          t("cbt.cases.defaultNote"),
        );
        nextCases = [autoCase, ...nextCases];
        caseId = autoCase.id;
      }

      commitCases(addCaseEntry(nextCases, caseId, entry), caseId);
    },
    [commitCases, t],
  );

  const handleExportCase = useCallback(
    (targetCase?: CaseFile) => {
      const caseFile =
        targetCase ??
        casesRef.current.find((item) => item.id === currentCaseIdRef.current) ??
        null;
      if (!caseFile || caseFile.entries.length === 0) {
        setToast({ id: Date.now(), message: t("cbt.cases.exportEmpty") });
        return;
      }

      downloadTextFile(
        caseReportFilename(caseFile),
        buildCaseReport(caseFile, t),
      );
      setToast({ id: Date.now(), message: t("cbt.cases.exportToast") });
    },
    [t],
  );

  const handleAnalyze = useCallback(async () => {
    stopListening();
    const trimmed = complaint.trim();

    if (contentChars < MIN_LENGTH) {
      setError(
        inputMode === "guided"
          ? t("cbt.errors.minGuided", { min: MIN_LENGTH })
          : t("cbt.errors.minFree", { min: MIN_LENGTH }),
      );
      return;
    }

    if (trimmed.length > MAX_LENGTH) {
      setError(
        t("cbt.errors.tooLong", {
          length: trimmed.length,
          max: MAX_LENGTH,
        }),
      );
      return;
    }

    if (!password) {
      pendingAnalyzeRef.current = true;
      openPasswordDialog();
      return;
    }

    const emotionIntensity =
      inputMode === "guided" && hasEmotionSignal ? intensity : null;
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-access-password": password,
          "x-response-lang": language,
        },
        body: JSON.stringify({
          complaint: trimmed,
          mode: "cbt",
          lang: language,
          emotionIntensity,
          behaviors: inputMode === "guided" ? behaviors.trim() : "",
          pastContext: inputMode === "guided" ? pastContext.trim() : "",
        }),
      });

      let payload: AnalyzePayload = {};
      try {
        payload = (await response.json()) as AnalyzePayload;
      } catch {
        payload = {};
      }

      if (response.status === 401) {
        pendingAnalyzeRef.current = false;
        invalidatePassword(payload.error ?? t("cbt.errors.password"));
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? t("cbt.errors.analyzeFailed"));
        return;
      }

      const normalized = normalizeAnalysis(payload.result);
      if (isResultEmpty(normalized)) {
        setError(t("cbt.errors.emptyResult"));
        return;
      }

      const createdAt = new Date().toISOString();
      setResult(normalized);
      setResultCreatedAt(createdAt);
      setLoadedSocratic(null);
      setLoadedEntryId(null);
      setCopiedAll(false);
      setSocraticCopied(false);

      const draftSnapshot: DraftInput = {
        mode: inputMode,
        situation,
        thoughts,
        emotionTags: [...emotionTags],
        intensity,
        bodyReactions,
        behaviors,
        pastContext,
        freeText,
      };
      archiveCaseEntry(
        createAnalysisCaseEntry({
          createdAt,
          complaint: trimmed,
          intensity: emotionIntensity,
          draft: draftSnapshot,
          result: normalized,
        }),
      );

      if (window.matchMedia("(max-width: 1023px)").matches) {
        window.requestAnimationFrame(() => {
          resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
    } catch {
      setError(t("cbt.errors.network"));
    } finally {
      setLoading(false);
    }
  }, [
    archiveCaseEntry,
    behaviors,
    bodyReactions,
    complaint,
    contentChars,
    emotionTags,
    freeText,
    hasEmotionSignal,
    inputMode,
    intensity,
    invalidatePassword,
    language,
    openPasswordDialog,
    password,
    pastContext,
    situation,
    stopListening,
    t,
    thoughts,
  ]);

  useEffect(() => {
    if (!pendingAnalyzeRef.current || !password) return;
    pendingAnalyzeRef.current = false;
    void handleAnalyze();
  }, [password, handleAnalyze]);

  const handleCopyAll = useCallback(async () => {
    if (!result) return;
    const ok = await copyText(
      buildAnalysisText(complaint, result, resultCreatedAt || undefined),
      t("cbt.toast.copiedAll"),
    );
    if (ok) {
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 2000);
    }
  }, [complaint, copyText, result, resultCreatedAt, t]);

  const handleFillExample = useCallback(() => {
    stopListening();
    setError(null);
    if (inputMode === "guided") {
      setSituation(t("cbt.example.situation"));
      setThoughts(t("cbt.example.thoughts"));
      setEmotionTags(["anxiety", "wronged", "shame"]);
      setIntensity(85);
      setBodyReactions(t("cbt.example.bodyReactions"));
      setBehaviors(t("cbt.example.behaviors"));
      setPastContext(t("cbt.example.pastContext"));
      setPastContextOpen(true);
    } else {
      setFreeText(t("cbt.example.complaint"));
    }
  }, [inputMode, stopListening, t]);

  const handleClearComplaint = useCallback(() => {
    stopListening();
    setSituation("");
    setThoughts("");
    setEmotionTags([]);
    setIntensity(DEFAULT_EMOTION_INTENSITY);
    setBodyReactions("");
    setBehaviors("");
    setPastContext("");
    setPastContextOpen(false);
    setFreeText("");
    setActiveField(inputMode === "free" ? "free" : "situation");
    setResult(null);
    setResultCreatedAt("");
    setLoadedSocratic(null);
    setLoadedEntryId(null);
    setError(null);
    setCopiedAll(false);
    setSocraticCopied(false);
    saveDraft({
      mode: inputMode,
      situation: "",
      thoughts: "",
      emotionTags: [],
      intensity: DEFAULT_EMOTION_INTENSITY,
      bodyReactions: "",
      behaviors: "",
      pastContext: "",
      freeText: "",
    });
  }, [inputMode, stopListening]);

  const clearLoadedView = useCallback(() => {
    setResult(null);
    setResultCreatedAt("");
    setLoadedSocratic(null);
    setLoadedEntryId(null);
    setCopiedAll(false);
    setSocraticCopied(false);
  }, []);

  const handleSelectCase = useCallback(
    (caseId: string) => {
      if (caseId === currentCaseIdRef.current) return;
      commitCases(casesRef.current, caseId);
      clearLoadedView();
      setError(null);
    },
    [clearLoadedView, commitCases],
  );

  const handleCreateCase = useCallback(
    (code: string, note: string) => {
      const created = createCaseFile(code, note);
      commitCases([created, ...casesRef.current], created.id);
      clearLoadedView();
      setError(null);
    },
    [clearLoadedView, commitCases],
  );

  const handleSelectEntry = useCallback(
    (entry: CaseEntry) => {
      stopListening();
      setError(null);
      setCopiedAll(false);
      setSocraticCopied(false);
      setLoadedEntryId(entry.id);

      if (entry.kind === "analysis") {
        const draft = entry.draft;
        setInputMode(draft.mode);
        setSituation(draft.situation);
        setThoughts(draft.thoughts);
        setEmotionTags([...draft.emotionTags]);
        setIntensity(draft.intensity);
        setBodyReactions(draft.bodyReactions);
        setBehaviors(draft.behaviors);
        setPastContext(draft.pastContext);
        setPastContextOpen(Boolean(draft.pastContext.trim()));
        setActiveField(draft.mode === "free" ? "free" : "situation");
        setResult(entry.result);
        setResultCreatedAt(entry.createdAt);
        setLoadedSocratic(null);
      } else {
        setResult(null);
        setResultCreatedAt("");
        setLoadedSocratic({
          createdAt: entry.createdAt,
          thought: entry.thought,
          context: entry.context,
          result: entry.result,
        });
      }

      setCaseDrawerOpen(false);
      setToast({ id: Date.now(), message: t("cbt.cases.loadedToast") });
      if (window.matchMedia("(max-width: 1023px)").matches) {
        window.requestAnimationFrame(() => {
          resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
    },
    [stopListening, t],
  );

  const handleDeleteEntry = useCallback(
    (caseId: string, entryId: string) => {
      commitCases(deleteCaseEntry(casesRef.current, caseId, entryId));
      if (loadedEntryId === entryId) clearLoadedView();
    },
    [clearLoadedView, commitCases, loadedEntryId],
  );

  const handleClearCase = useCallback(
    (caseId: string) => {
      commitCases(clearCaseEntries(casesRef.current, caseId));
      if (currentCaseIdRef.current === caseId) clearLoadedView();
      setToast({ id: Date.now(), message: t("cbt.cases.clearToast") });
    },
    [clearLoadedView, commitCases, t],
  );

  const handleArchiveSocratic = useCallback(
    (payload: SocraticArchivePayload) => {
      archiveCaseEntry(createSocraticCaseEntry(payload));
    },
    [archiveCaseEntry],
  );

  const handleCopyLoadedSocratic = useCallback(async () => {
    if (!loadedSocratic) return;
    const ok = await copyText(
      buildSocraticText(
        loadedSocratic.thought,
        loadedSocratic.context,
        loadedSocratic.result,
        loadedSocratic.createdAt,
      ),
      t("cbt.socratic.copyToast"),
    );
    if (ok) {
      setSocraticCopied(true);
      window.setTimeout(() => setSocraticCopied(false), 2200);
    }
  }, [copyText, loadedSocratic, t]);

  /** 打开独立深挖工作台；传入自动思维时预填并开始一次新的工作台会话。 */
  const handleOpenSocratic = useCallback(
    (thought = "") => {
      stopListening();
      const seed = thought.trim();
      if (seed) {
        setSocraticSeed(seed);
        setSocraticSession((current) => current + 1);
      } else {
        setSocraticSeed("");
      }
      setSocraticOpen(true);
    },
    [stopListening],
  );

  const handleCloseSocratic = useCallback(() => {
    setSocraticOpen(false);
    setSocraticSeed("");
  }, []);

  const handleModeChange = useCallback(
    (mode: InputMode) => {
      if (mode === inputMode) return;
      stopListening();
      setInputMode(mode);
      setActiveField(mode === "free" ? "free" : "situation");
      setError(null);
    },
    [inputMode, stopListening],
  );

  const handleTogglePastContext = useCallback(() => {
    if (pastContextOpen && activeField === "pastContext") {
      setActiveField("behaviors");
    }
    setPastContextOpen((open) => !open);
  }, [activeField, pastContextOpen]);

  if (!hydrated) {
    return (
      <div className="flex min-h-[calc(100dvh-3.5rem)] flex-col items-center justify-center gap-4 bg-slate-50">
        <div className="flex h-14 w-14 animate-pulse items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg shadow-teal-600/25">
          <BrainIcon className="h-7 w-7" />
        </div>
        <p className="text-sm text-slate-400">{t("cbt.init")}</p>
      </div>
    );
  }


  return (
    <div className="relative min-h-[calc(100dvh-3.5rem)] overflow-x-hidden bg-slate-50 pb-32 text-slate-900 lg:pb-10">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-teal-100/70 via-sky-50/50 to-transparent"
        aria-hidden
      />

      <div className="relative mx-auto w-full max-w-6xl px-4 sm:px-6">
        <header className="flex items-start justify-between gap-3 pt-6 sm:pt-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg shadow-teal-600/25">
              <BrainIcon className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
                {t("cbt.title")}
              </h1>
              <p className="mt-0.5 truncate text-xs text-slate-500 sm:text-[13px]">
                {t("cbt.subtitle")}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setCaseDrawerOpen(true)}
              aria-label={t("cbt.cases.openAria")}
              className="relative flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white/80 px-2.5 text-sm font-medium text-slate-600 shadow-sm backdrop-blur transition hover:border-teal-200 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20 sm:px-3"
            >
              <FolderIcon className="h-4.5 w-4.5" />
              <span className="hidden sm:inline">{t("cbt.cases.manage")}</span>
              {currentCase && currentCase.entries.length > 0 ? (
                <span className="ml-0.5 rounded-full bg-teal-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                  {currentCase.entries.length}
                </span>
              ) : null}
            </button>
            <button
              type="button"
              onClick={openPasswordDialog}
              aria-label={t("cbt.passwordAria")}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white/80 text-slate-600 shadow-sm backdrop-blur transition hover:border-teal-200 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20 sm:w-auto sm:gap-1.5 sm:px-3"
            >
              <KeyIcon className="h-4.5 w-4.5" />
              <span className="hidden text-sm font-medium sm:inline">{t("cbt.password")}</span>
            </button>
          </div>
        </header>

        <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/80 px-3 py-2 text-[11px] shadow-sm backdrop-blur">
          <span className="hidden items-center gap-1.5 font-medium text-slate-400 sm:flex">
            <FolderIcon className="h-3.5 w-3.5" />
            {t("cbt.cases.barLabel")}
          </span>
          <button
            type="button"
            onClick={() => setCaseDrawerOpen(true)}
            aria-label={t("cbt.cases.openAria")}
            className="flex min-w-0 items-center gap-1.5 rounded-lg bg-teal-50 px-2.5 py-1 text-[12px] font-semibold text-teal-800 ring-1 ring-teal-100 transition hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20"
          >
            <span className="max-w-[11rem] truncate sm:max-w-[20rem]">
              {currentCase?.code ?? t("cbt.cases.untitled")}
            </span>
            <ChevronDownIcon className="h-3.5 w-3.5 shrink-0" />
          </button>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-500">
            {t("cbt.cases.recordCount", {
              count: currentCase?.entries.length ?? 0,
            })}
          </span>
          <span className="ml-auto hidden text-[10px] text-slate-400 sm:inline">
            {t("cbt.cases.localOnly")}
          </span>
        </div>

        <SessionFlow
          key={currentCase?.id ?? "no-case"}
          caseFile={currentCase}
        />

        <main className="mt-5 grid grid-cols-1 gap-5 pb-2 lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] lg:items-start lg:gap-6">
          <div className="min-w-0 space-y-4">
            <div className="flex gap-2.5 rounded-2xl border border-amber-200/70 bg-amber-50/80 px-3.5 py-3 text-amber-900 shadow-sm">
              <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="text-[12.5px] leading-5">
                <span className="font-semibold">{t("cbt.privacyTitle")}</span>
                {t("cbt.privacyBody")}
              </p>
            </div>

            <section className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm shadow-slate-200/50 backdrop-blur sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-900">{t("cbt.materialTitle")}</h2>
                  <p className="mt-0.5 truncate text-[11px] leading-4 text-slate-400">
                    {t("cbt.materialSubtitle")}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={handleFillExample}
                    className="flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-teal-700 transition hover:bg-teal-50"
                  >
                    <SparklesIcon className="h-3.5 w-3.5" />
                    {t("cbt.fillExample")}
                  </button>
                  <button
                    type="button"
                    onClick={handleClearComplaint}
                    disabled={!hasInputContent}
                    className="flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <TrashIcon className="h-3.5 w-3.5" />
                    {t("cbt.clear")}
                  </button>
                </div>
              </div>

              <div
                role="tablist"
                aria-label={t("cbt.inputModeAria")}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                  event.preventDefault();
                  handleModeChange(inputMode === "guided" ? "free" : "guided");
                }}
                className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  id="guided-input-tab"
                  aria-selected={inputMode === "guided"}
                  aria-controls="guided-input-panel"
                  onClick={() => handleModeChange("guided")}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold transition ${
                    inputMode === "guided"
                      ? "bg-white text-teal-700 shadow-sm"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <ListIcon className="h-4 w-4" />
                  {t("cbt.guidedTab")}
                </button>
                <button
                  type="button"
                  role="tab"
                  id="free-input-tab"
                  aria-selected={inputMode === "free"}
                  aria-controls="free-input-panel"
                  onClick={() => handleModeChange("free")}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold transition ${
                    inputMode === "free"
                      ? "bg-white text-teal-700 shadow-sm"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <ChatIcon className="h-4 w-4" />
                  {t("cbt.freeTab")}
                </button>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleToggleSpeech}
                  aria-pressed={listening}
                  className={`flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/20 ${
                    listening
                      ? "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                      : "border-teal-200 bg-teal-50/70 text-teal-700 hover:bg-teal-50"
                  }`}
                >
                  {listening ? <StopIcon className="h-4 w-4" /> : <MicIcon className="h-4 w-4" />}
                  {listening ? t("cbt.speechStop") : t("cbt.speechStart")}
                </button>
                <span className="flex items-center gap-1.5 text-[11px] leading-4 text-slate-400">
                  {listening ? (
                    <>
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-500" />
                      {t("cbt.speechListeningTo", { field: activeFieldLabel })}
                    </>
                  ) : (
                    <>{t("cbt.speechAppendTo", { field: activeFieldLabel })}</>
                  )}
                </span>
              </div>

              {listening ? (
                <p
                  aria-live="polite"
                  className="mt-1.5 line-clamp-2 rounded-lg bg-teal-50/70 px-2.5 py-1.5 text-[12px] leading-5 text-teal-800"
                >
                  {interim
                    ? t("cbt.speechInterim", { text: interim })
                    : t("cbt.speechWaiting")}
                </p>
              ) : null}

              {speechError ? (
                <div
                  role="alert"
                  className="mt-1.5 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11.5px] leading-5 text-amber-900"
                >
                  <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0 break-words">{speechError}</span>
                </div>
              ) : (
                <p className="mt-1 text-[10.5px] leading-4 text-slate-400">
                  {t("cbt.speechPrivacy")}
                </p>
              )}

              <div className="mt-3 space-y-2.5">
                {inputMode === "guided" ? (
                  <div
                    id="guided-input-panel"
                    role="tabpanel"
                    aria-labelledby="guided-input-tab"
                    className="space-y-2.5"
                  >
                    <GuidedField
                      id="guided-situation"
                      index="1"
                      label={t("cbt.situationLabel")}
                      hint={t("cbt.situationHint")}
                      placeholder={t("cbt.situationPlaceholder")}
                      value={situation}
                      onChange={setSituation}
                      onFocus={() => setActiveField("situation")}
                      rows={3}
                    />
                    <GuidedField
                      id="guided-thoughts"
                      index="2"
                      label={t("cbt.thoughtsLabel")}
                      hint={t("cbt.thoughtsHint")}
                      placeholder={t("cbt.thoughtsPlaceholder")}
                      value={thoughts}
                      onChange={setThoughts}
                      onFocus={() => setActiveField("thoughts")}
                      rows={3}
                    />
                    <EmotionField
                      selected={emotionTags}
                      intensity={intensity}
                      body={bodyReactions}
                      maxLength={GUIDED_FIELD_MAX_LENGTH}
                      onToggle={(tag) => {
                        setError(null);
                        setEmotionTags((previous) =>
                          previous.includes(tag)
                            ? previous.filter((item) => item !== tag)
                            : [...previous, tag],
                        );
                      }}
                      onIntensityChange={(value) => {
                        setError(null);
                        setIntensity(value);
                      }}
                      onBodyChange={(value) => {
                        setError(null);
                        setBodyReactions(value);
                      }}
                      onFocus={() => setActiveField("body")}
                    />
                    <GuidedField
                      id="guided-behaviors"
                      index="4"
                      label={t("cbt.behaviorsLabel")}
                      hint={t("cbt.behaviorsHint")}
                      placeholder={t("cbt.behaviorsPlaceholder")}
                      value={behaviors}
                      onChange={setBehaviors}
                      onFocus={() => setActiveField("behaviors")}
                      rows={3}
                    />

                    <div className="pt-0.5">
                      <button
                        type="button"
                        onClick={handleTogglePastContext}
                        aria-expanded={pastContextOpen}
                        aria-controls={
                          pastContextOpen ? "guided-past-context" : undefined
                        }
                        className="flex w-full items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-transparent px-3 py-2.5 text-left text-[13.5px] font-medium leading-5 text-slate-500 transition hover:border-teal-300 hover:bg-white hover:text-teal-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/15"
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[13px] font-bold leading-none transition-transform ${
                            pastContextOpen
                              ? "rotate-45 border-slate-300 bg-slate-100 text-slate-500"
                              : "border-teal-200 bg-teal-50 text-teal-700"
                          }`}
                          aria-hidden
                        >
                          +
                        </span>
                        <span className="min-w-0 flex-1">
                          {t("cbt.pastContext.toggle")}
                        </span>
                        {hasPastContext ? (
                          <span className="shrink-0 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 ring-1 ring-teal-100">
                            {t("cbt.pastContext.added")}
                          </span>
                        ) : null}
                      </button>

                      {pastContextOpen ? (
                        <div
                          id="guided-past-context"
                          className="mt-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 transition focus-within:border-teal-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-teal-500/10"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor="guided-past-context-input"
                              className="text-[13px] font-semibold text-slate-600"
                            >
                              {t("cbt.pastContext.label")}
                            </label>
                            <span
                              className={`shrink-0 text-[10.5px] ${
                                pastContextCount >
                                GUIDED_FIELD_MAX_LENGTH - 120
                                  ? "text-rose-500"
                                  : "text-slate-400"
                              }`}
                            >
                              {pastContextCount}/{GUIDED_FIELD_MAX_LENGTH}
                            </span>
                          </div>
                          <p
                            id="guided-past-context-hint"
                            className="mt-1 text-[12px] leading-5 text-slate-500"
                          >
                            {t("cbt.pastContext.hint")}
                          </p>
                          <textarea
                            id="guided-past-context-input"
                            value={pastContext}
                            onChange={(event) => {
                              setError(null);
                              setPastContext(event.target.value);
                            }}
                            onFocus={() => setActiveField("pastContext")}
                            rows={3}
                            maxLength={GUIDED_FIELD_MAX_LENGTH}
                            placeholder={t("cbt.pastContext.placeholder")}
                            aria-describedby="guided-past-context-hint"
                            className="mt-2 w-full resize-y rounded-lg border border-slate-200 bg-white px-2.5 py-2.5 text-[15.5px] leading-7 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-400"
                          />
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <div
                    id="free-input-panel"
                    role="tabpanel"
                    aria-labelledby="free-input-tab"
                  >
                    <textarea
                      id="free-complaint"
                      value={freeText}
                      onChange={(event) => setFreeText(event.target.value)}
                      onFocus={() => setActiveField("free")}
                      rows={9}
                      maxLength={MAX_LENGTH}
                      placeholder={t("cbt.freePlaceholder")}
                      className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-base leading-7 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-400 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
                    />
                  </div>
                )}
              </div>

              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="truncate">
                  {inputMode === "guided"
                    ? t("cbt.guidedHint")
                    : t("cbt.freeHint")}
                </span>
                <span className={contentChars > MAX_LENGTH - 200 ? "text-rose-500" : undefined}>
                  {contentChars}/{MAX_LENGTH}
                </span>
              </div>

              {error ? (
                <div
                  role="alert"
                  className="mt-3 flex gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-[13px] leading-5 text-rose-700"
                >
                  <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="min-w-0 break-words">{error}</span>
                </div>
              ) : null}

              <button
                type="button"
                onClick={handleAnalyze}
                disabled={loading || contentChars < MIN_LENGTH}
                className="mt-4 hidden h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-600 text-[15px] font-semibold text-white shadow-lg shadow-teal-600/25 transition hover:bg-teal-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/30 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none lg:flex"
              >
                {loading ? (
                  <>
                    <LoadingSpinner />
                    {t("cbt.analyzing")}
                  </>
                ) : (
                  <>
                    <SparklesIcon className="h-5 w-5" />
                    {t("cbt.analyze")}
                  </>
                )}
              </button>

              <p className="mt-3 hidden text-center text-[11px] leading-4 text-slate-400 lg:block">
                {t("cbt.disclaimer")}
              </p>
            </section>
          </div>

          <section ref={resultRef} className="min-w-0 scroll-mt-20 lg:scroll-mt-24">
            {loading ? (
              <LoadingPanel />
            ) : loadedSocratic ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200/80 bg-sky-50/80 px-3 py-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-sky-800">
                    {t("cbt.cases.socraticLoaded")}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleExportCase()}
                    disabled={!currentCase || currentCase.entries.length === 0}
                    aria-label={t("cbt.cases.exportAria")}
                    className="flex h-8 items-center rounded-lg border border-sky-200 bg-white px-2.5 text-[11px] font-semibold text-sky-700 transition hover:bg-sky-100 disabled:cursor-not-allowed disabled:text-slate-300"
                  >
                    {t("cbt.cases.exportShort")}
                  </button>
                </div>
                <SocraticResultView
                  thought={loadedSocratic.thought}
                  context={loadedSocratic.context}
                  createdAt={loadedSocratic.createdAt}
                  result={loadedSocratic.result}
                  speaking={false}
                  copied={socraticCopied}
                  ttsError={null}
                  onCopy={handleCopyLoadedSocratic}
                />
              </div>
            ) : result ? (
              <ResultView
                result={result}
                createdAt={resultCreatedAt}
                copiedAll={copiedAll}
                onCopyAll={handleCopyAll}
                onCopy={copyText}
                onDeepDive={handleOpenSocratic}
                onExport={() => handleExportCase()}
                exportDisabled={!currentCase || currentCase.entries.length === 0}
              />
            ) : (
              <EmptyPanel />
            )}
          </section>
        </main>
      </div>

      <button
        type="button"
        onClick={() => handleOpenSocratic()}
        aria-label={t("cbt.fabAria")}
        className="fixed bottom-[calc(env(safe-area-inset-bottom)_+_6.5rem)] right-3 z-[45] flex h-14 items-center gap-2 rounded-2xl bg-gradient-to-br from-teal-600 via-teal-700 to-cyan-800 px-3.5 text-left text-white shadow-xl shadow-teal-900/25 ring-1 ring-white/20 transition hover:-translate-y-0.5 hover:shadow-2xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/30 active:translate-y-0 lg:bottom-8 lg:right-8 lg:h-12 lg:px-4"
      >
        <span className="text-xl leading-none" aria-hidden>
          🎯
        </span>
        <span className="text-[12px] font-bold leading-tight">
          {t("cbt.fabTitle")}
          <span className="mt-0.5 block text-[10px] font-normal text-teal-50/80">
            {t("cbt.fabSubtitle")}
          </span>
        </span>
      </button>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/90 px-4 pb-[calc(env(safe-area-inset-bottom)_+_0.75rem)] pt-3 shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.18)] backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={handleAnalyze}
          disabled={loading || contentChars < MIN_LENGTH}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-teal-600 text-base font-semibold text-white shadow-lg shadow-teal-600/25 transition active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
        >
          {loading ? (
            <>
              <LoadingSpinner />
              {t("cbt.analyzing")}
            </>
          ) : (
            <>
              <SparklesIcon className="h-5 w-5" />
              {t("cbt.analyze")}
            </>
          )}
        </button>
        <p className="mt-2 text-center text-[10.5px] leading-4 text-slate-400">
          {t("cbt.disclaimer")}
        </p>
      </div>

      <SocraticWorkbench
        key={`socratic-${socraticSession}`}
        open={socraticOpen}
        initialThought={socraticSeed}
        password={password}
        keyboardDisabled={passwordDialogOpen}
        onClose={handleCloseSocratic}
        onRequestPassword={openPasswordDialog}
        onInvalidPassword={invalidatePassword}
        onCopy={copyText}
        onArchiveResult={handleArchiveSocratic}
      />

      <PasswordDialog
        key={`password-dialog-${passwordDialogOpen ? "open" : "closed"}`}
        open={passwordDialogOpen}
        dismissible={Boolean(password)}
        initialPassword={password}
        error={passwordError}
        onCancel={closePasswordDialog}
        onSubmit={handlePasswordSubmit}
      />

      <CaseDrawer
        key={`case-drawer-${caseDrawerOpen ? "open" : "closed"}`}
        open={caseDrawerOpen}
        cases={caseFiles}
        currentCaseId={currentCaseId}
        onClose={() => setCaseDrawerOpen(false)}
        onSelectCase={handleSelectCase}
        onCreateCase={handleCreateCase}
        onSelectEntry={handleSelectEntry}
        onDeleteEntry={handleDeleteEntry}
        onClearCase={handleClearCase}
        onExport={handleExportCase}
      />

      {toast ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-28 z-[80] flex justify-center px-4 lg:bottom-8">
          <div className="flex items-center gap-2 rounded-full bg-slate-900/90 px-4 py-2 text-[13px] font-medium text-white shadow-xl">
            <CheckIcon className="h-4 w-4 text-teal-300" />
            {toast.message}
          </div>
        </div>
      ) : null}
    </div>
  );
}

type GuidedFieldProps = {
  id: string;
  index: string;
  label: string;
  hint: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onFocus: () => void;
  rows: number;
};

function GuidedField({
  id,
  index,
  label,
  hint,
  placeholder,
  value,
  onChange,
  onFocus,
  rows,
}: GuidedFieldProps) {
  const count = value.trim().length;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 transition focus-within:border-teal-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-teal-500/10">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="flex min-w-0 items-center gap-1.5 text-[15px] font-semibold leading-6 text-slate-800"
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-100 text-[10px] font-bold text-teal-700">
            {index}
          </span>
          <span className="truncate">{label}</span>
          <span className="hidden truncate text-[11px] font-normal text-slate-400 sm:inline">
            {hint}
          </span>
        </label>
        <span
          className={`shrink-0 text-[10.5px] ${
            count > GUIDED_FIELD_MAX_LENGTH - 120 ? "text-rose-500" : "text-slate-400"
          }`}
        >
          {count}/{GUIDED_FIELD_MAX_LENGTH}
        </span>
      </div>
      <textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={onFocus}
        rows={rows}
        maxLength={GUIDED_FIELD_MAX_LENGTH}
        placeholder={placeholder}
        className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 bg-white px-2.5 py-2.5 text-[15.5px] leading-7 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-400"
      />
    </div>
  );
}

function LoadingSpinner({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
    />
  );
}

function LoadingPanel() {
  const { t } = useLanguage();

  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="flex items-center gap-3 rounded-2xl border border-teal-200/70 bg-teal-50/70 px-4 py-3.5 text-teal-800">
        <LoadingSpinner />
        <div className="min-w-0">
          <p className="text-sm font-semibold">{t("cbt.loading.title")}</p>
          <p className="mt-0.5 text-xs text-teal-700/70">{t("cbt.loading.hint")}</p>
        </div>
      </div>

      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5"
        >
          <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
          <div className="mt-3 space-y-2">
            <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
            <div className="h-3 w-[88%] animate-pulse rounded bg-slate-100" />
            <div className="h-3 w-[64%] animate-pulse rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyPanel() {
  const { t, tList } = useLanguage();
  const sections = tList("cbt.empty.sections");

  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/90 bg-white/70 px-6 py-12 text-center shadow-sm lg:min-h-[560px]">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <BrainIcon className="h-7 w-7" />
      </div>
      <h2 className="mt-4 text-[15px] font-semibold text-slate-700">
        {t("cbt.empty.title")}
      </h2>
      <p className="mt-1.5 max-w-xs text-[13px] leading-6 text-slate-400">
        {t("cbt.empty.body")}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-1.5">
        {sections.map((label) => (
          <span
            key={label}
            className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500"
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

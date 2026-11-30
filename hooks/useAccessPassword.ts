"use client";

import { useCallback, useEffect, useState } from "react";
import { readPassword, savePassword } from "@/lib/storage";

/**
 * 访问密码的前端状态封装，供 CBT 与再抚育两个页面共用。
 * 密码只保存在 LocalStorage；没有保存过密码时自动弹出密码框。
 */
export function useAccessPassword() {
  const [password, setPassword] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect --
       首次挂载时从 LocalStorage 恢复密码，属于与外部系统同步的一次性初始化；
       必须放在 effect 里，避免服务端渲染与客户端 HTML 不一致。 */
    const saved = readPassword();
    setPassword(saved);
    if (!saved) setDialogOpen(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const openDialog = useCallback(() => {
    setError(null);
    setDialogOpen(true);
  }, []);

  const closeDialog = useCallback(() => {
    setError(null);
    setDialogOpen(false);
  }, []);

  const submit = useCallback((next: string) => {
    const trimmed = next.trim();
    if (!trimmed) return;

    savePassword(trimmed);
    setPassword(trimmed);
    setError(null);
    setDialogOpen(false);
  }, []);

  /** 服务端返回 401 时清空本机密码，并带错误原因重新弹出密码框。 */
  const invalidate = useCallback((message?: string | null) => {
    savePassword("");
    setPassword("");
    setError(message || "密码错误，请重新输入。");
    setDialogOpen(true);
  }, []);

  return {
    password,
    dialogOpen,
    error,
    openDialog,
    closeDialog,
    submit,
    invalidate,
  };
}

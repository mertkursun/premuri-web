import { useCallback, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { setLeaveGuard } from "../routes/location";

/** Asks before leaving while a section has unsaved changes: in-console links and closing or reloading the tab. `text`: another question than "you have unsaved changes". */
export function useUnsavedGuard(text?: string): (section: string, isDirty: boolean) => void {
  const { t } = useTranslation("console");
  const dirty = useRef(new Set<string>());
  const question = text ?? t("settings.leave");
  useEffect(() => {
    const onUnload = (event: BeforeUnloadEvent) => {
      if (dirty.current.size > 0) event.preventDefault();
    };
    setLeaveGuard(() => dirty.current.size === 0 || window.confirm(question));
    window.addEventListener("beforeunload", onUnload);
    return () => {
      setLeaveGuard(null);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [question]);
  return useCallback((section, isDirty) => {
    dirty.current = new Set([...dirty.current].filter((item) => item !== section).concat(isDirty ? [section] : []));
  }, []);
}

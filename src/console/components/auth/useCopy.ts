import { useCallback, useEffect, useRef, useState } from "react";

const COPIED_MS = 2000;

/** Copies text and reports "copied" for 2 seconds (DESIGN-CONSOLE §7 QrPanel, BackupCodes). */
export function useCopy(): { isCopied: boolean; copy: (text: string) => Promise<void> } {
  const [isCopied, setIsCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setIsCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setIsCopied(false), COPIED_MS);
    } catch {
      /* Clipboard refused (permissions, insecure context): the text stays selectable on the page. */
    }
  }, []);
  return { isCopied, copy };
}

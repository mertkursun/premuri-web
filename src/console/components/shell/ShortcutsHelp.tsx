import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useIsFacilityRail } from "../../hooks/facility/useOrgMix";
import { useDisplayPreferences } from "../../hooks/preferences";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";

const GROUPS = {
  general: ["help", "search"],
  alerts: ["rows", "acknowledge", "resolve"],
  schedule: ["travel", "move", "drop"],
} as const;

const isTyping = (target: EventTarget | null): boolean => target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable]") !== null;

/** `?` lists the shortcuts, `/` goes to the search of the panel that has focus. Both are off with the setting (WCAG 2.1.4). */
export function ShortcutsHelp() {
  const { t } = useTranslation("console");
  const { hasShortcuts } = useDisplayPreferences();
  const [isOpen, setIsOpen] = useState(false);
  /* The shift plan is not in the rail of a facility without home-care patients: its keys are not listed there. */
  const isFacilityRail = useIsFacilityRail();
  const groups = Object.entries(GROUPS).filter(([group]) => !(isFacilityRail && group === "schedule"));
  useEffect(() => {
    if (!hasShortcuts) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target) || document.querySelector("dialog[open]")) return;
      if (event.key === "?") setIsOpen(true);
      if (event.key !== "/") return;
      const search = event.target instanceof HTMLElement ? event.target.closest(".pc-panel")?.querySelector<HTMLElement>(".pc-search input") : null;
      if (!search) return;
      event.preventDefault();
      search.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [hasShortcuts]);
  if (!isOpen) return null;
  return (
    <Dialog title={t("shortcuts.title")} onClose={() => setIsOpen(false)}>
      {groups.map(([group, items]) => (
        <section key={group} className="pc-shortcuts" aria-label={t(`shortcuts.${group}`)}>
          <h3 className="pc-caption">{t(`shortcuts.${group}`)}</h3>
          <dl>
            {items.map((item) => (
              <div key={item}>
                <dt><kbd>{t(`shortcuts.key.${item}`)}</kbd></dt>
                <dd>{t(`shortcuts.${item}`)}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <p className="pc-caption">{t("shortcuts.off")}</p>
      <div className="pc-dialog__actions"><Button variant="ghost" onClick={() => setIsOpen(false)}>{t("common.close")}</Button></div>
    </Dialog>
  );
}

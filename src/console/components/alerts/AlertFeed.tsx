import { AnimatePresence } from "motion/react";
import { useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { useDisplayPreferences } from "../../hooks/preferences";
import type { AlertActions } from "../../hooks/useAlertActions";
import type { Formatter } from "../../lib/format";
import type { OrgAlert } from "../../types/org";
import { Button } from "../ui/Button";
import { AlertRow } from "./AlertRow";

const PAGE = 100;

interface AlertFeedProps {
  alerts: readonly OrgAlert[];
  selectedId: string | null;
  newIds: ReadonlySet<string>;
  actions: AlertActions;
  format: Formatter;
  now: Date;
  nameOf: (userId: string | null) => string;
  onSelect: (id: string | null) => void;
}

/** The list and its shortcuts: J/K move, Enter opens, A and R act, Escape closes; only while focus is in the list (WCAG 2.1.4). */
export function AlertFeed({ alerts, selectedId, newIds, actions, format, now, nameOf, onSelect }: AlertFeedProps) {
  const { t } = useTranslation("console");
  const list = useRef<HTMLUListElement>(null);
  const { hasShortcuts } = useDisplayPreferences();
  const [limit, setLimit] = useState(PAGE);
  const shown = alerts.slice(0, limit);

  const focusRow = (index: number) => {
    const target = shown[Math.min(Math.max(index, 0), shown.length - 1)];
    if (target) list.current?.querySelector<HTMLElement>(`[data-alert="${CSS.escape(target.id)}"]`)?.focus();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const row = event.target instanceof HTMLElement ? event.target.closest("li")?.querySelector<HTMLElement>("[data-alert]") : null;
    const index = shown.findIndex((alert) => alert.id === row?.dataset.alert);
    const current = shown[index];
    const commands: Record<string, () => void> = {
      j: () => focusRow(index + 1),
      k: () => focusRow(index - 1),
      a: () => {
        if (current?.status === "open") void actions.act(current.id, "acknowledge");
      },
      r: () => {
        if (current && current.status !== "resolved") void actions.act(current.id, "resolve");
      },
      escape: () => onSelect(null),
    };
    const command = commands[event.key.toLowerCase()];
    /* Single letters can be switched off in Settings (WCAG 2.1.4); Escape always works. */
    if (!command || (!hasShortcuts && event.key !== "Escape")) return;
    event.preventDefault();
    command();
  };

  return (
    <>
      <ul className="pc-alerts" ref={list} onKeyDown={onKeyDown} aria-label={t("alerts.list")} aria-describedby="alerts-keys">
        <AnimatePresence initial={false}>
          {shown.map((alert) => (
            <AlertRow key={alert.id} alert={alert} isSelected={alert.id === selectedId} isNew={newIds.has(alert.id)} actions={actions} format={format} now={now} nameOf={nameOf} onOpen={() => onSelect(alert.id)} />
          ))}
        </AnimatePresence>
      </ul>
      {alerts.length > limit ? (
        <Button variant="ghost" onClick={() => setLimit(limit + PAGE)}>
          {t("alerts.more", { count: alerts.length - limit })}
        </Button>
      ) : null}
      <p className="pc-panel__foot" id="alerts-keys">
        {t(hasShortcuts ? "alerts.keys" : "alerts.keysOff")}
      </p>
    </>
  );
}

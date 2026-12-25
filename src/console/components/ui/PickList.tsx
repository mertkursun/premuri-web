import { Check } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { OrgError } from "../../services/errors";
import { SearchField } from "./SearchField";
import { LoadError, LoadingState } from "./states";

export interface PickItem {
  id: string;
  title: string;
  meta?: string;
  /** Set = the row cannot be chosen; the reason is written in the row, not hidden in a tooltip. */
  disabledReason?: string;
}

interface PickListProps {
  id: string;
  label: string;
  /** The rows that pass the search and the filters; the selection may hold rows that are not listed right now. */
  items: readonly PickItem[];
  selected: ReadonlySet<string>;
  onChange: (next: ReadonlySet<string>) => void;
  search: { label: string; value: string; onChange: (value: string) => void };
  filters?: ReactNode;
  /** "4 seçili". */
  countLabel: string;
  /** Label of the box that takes every listed row that can be chosen. */
  selectAllLabel: string;
  emptyText: string;
  emptyAction?: ReactNode;
  isLoading?: boolean;
  error?: OrgError | null;
  onRetry?: () => void;
}

const optionId = (listId: string, itemId: string): string => `${listId}-opt-${itemId}`;

/**
 * A searchable multi-select list (DESIGN-CONSOLE §14.1). The list is one tab stop: arrows move, Space chooses,
 * Shift + arrow chooses along the way, Home and End jump. A closed row still takes the focus and says why it is closed.
 */
export function PickList({ id, label, items, selected, onChange, search, filters, countLabel, selectAllLabel, emptyText, emptyAction, isLoading = false, error = null, onRetry }: PickListProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const allBox = useRef<HTMLInputElement>(null);
  const open = items.filter((item) => !item.disabledReason);
  const chosen = open.filter((item) => selected.has(item.id)).length;
  const isAll = open.length > 0 && chosen === open.length;
  const at = Math.max(0, items.findIndex((item) => item.id === activeId));
  const active = items[at] ?? null;

  useEffect(() => {
    if (allBox.current) allBox.current.indeterminate = chosen > 0 && !isAll;
  }, [chosen, isAll]);
  useEffect(() => {
    if (activeId) document.getElementById(optionId(id, activeId))?.scrollIntoView?.({ block: "nearest" });
  }, [id, activeId]);

  const withItem = (base: ReadonlySet<string>, item: PickItem | null, isOn: boolean): ReadonlySet<string> => {
    if (!item || item.disabledReason) return base;
    const rest = [...base].filter((value) => value !== item.id);
    return new Set(isOn ? [...rest, item.id] : rest);
  };
  const toggle = (item: PickItem | null) => onChange(withItem(selected, item, !(item && selected.has(item.id))));
  const toggleAll = () => {
    const listed = new Set(open.map((item) => item.id));
    onChange(new Set(isAll ? [...selected].filter((value) => !listed.has(value)) : [...selected, ...listed]));
  };
  const move = (to: number, isExtending: boolean) => {
    const next = items[Math.min(items.length - 1, Math.max(0, to))] ?? null;
    if (!next) return;
    setActiveId(next.id);
    if (isExtending) onChange(withItem(withItem(selected, active, true), next, true));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const steps: Record<string, number> = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 };
    const target = steps[event.key];
    if (target !== undefined) {
      event.preventDefault();
      move(target, event.shiftKey);
    } else if (event.key === " ") {
      event.preventDefault();
      toggle(active);
    } else if (event.key.toLowerCase() === "a" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (!isAll) toggleAll();
    }
  };

  const body = () => {
    if (error) return <LoadError error={error} onRetry={onRetry ?? (() => undefined)} />;
    if (isLoading) return <LoadingState />;
    if (items.length === 0) {
      return (
        <div className="pc-pick__empty">
          <p className="pc-caption">{emptyText}</p>
          {emptyAction}
        </div>
      );
    }
    return (
      <>
        <span className="pc-check pc-pick__all">
          <input ref={allBox} id={`${id}-all`} type="checkbox" checked={isAll} onChange={toggleAll} />
          <label htmlFor={`${id}-all`}>{selectAllLabel}</label>
        </span>
        <ul
          className="pc-pick__list"
          role="listbox"
          aria-multiselectable="true"
          aria-labelledby={`${id}-title`}
          aria-activedescendant={active ? optionId(id, active.id) : undefined}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onFocus={() => setActiveId((current) => current ?? items[0]?.id ?? null)}
        >
          {items.map((item) => {
            const isChosen = selected.has(item.id);
            const reasonId = `${optionId(id, item.id)}-why`;
            return (
              <li
                key={item.id}
                id={optionId(id, item.id)}
                className="pc-pick__row"
                role="option"
                aria-selected={isChosen}
                aria-disabled={item.disabledReason ? true : undefined}
                aria-describedby={item.disabledReason ? reasonId : undefined}
                data-active={active?.id === item.id || undefined}
                onClick={() => {
                  setActiveId(item.id);
                  toggle(item);
                }}
              >
                <span className="pc-pick__box" aria-hidden="true">{isChosen ? <Check size={14} /> : null}</span>
                <span className="pc-pick__title">{item.title}</span>
                {item.meta ? <span className="pc-pick__meta pc-num">{item.meta}</span> : null}
                {item.disabledReason ? <span className="pc-pick__meta" id={reasonId}>{item.disabledReason}</span> : null}
              </li>
            );
          })}
        </ul>
      </>
    );
  };

  return (
    <section className="pc-card pc-pick" aria-labelledby={`${id}-title`}>
      <div className="pc-block__head">
        <h3 className="pc-subtitle" id={`${id}-title`}>{label}</h3>
        <p className="pc-caption pc-num">{countLabel}</p>
      </div>
      <SearchField id={`${id}-search`} label={search.label} value={search.value} onChange={search.onChange} />
      {filters ? <div className="pc-pick__filters">{filters}</div> : null}
      {body()}
    </section>
  );
}

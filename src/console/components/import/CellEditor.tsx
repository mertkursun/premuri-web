import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useImportText } from "../../hooks/import/useImportText";
import { FIELD_OPTIONS } from "../../lib/import/previewModel";
import type { Field } from "../../lib/import/types";
import { MAX_CELL_CHARS } from "../../lib/import/limits";

interface CellEditorProps { id: string; field: Field; label: string; value: string; describedBy: string; onCommit: (text: string) => void }

/** The wrong cell, always open. It is looked at when the focus leaves it or on Enter, never while typing. */
export function CellEditor({ id, field, label, value, describedBy, onCommit }: CellEditorProps) {
  const { tx } = useImportText();
  const { t } = useTranslation("console");
  const [draft, setDraft] = useState<string | null>(null);
  const options = FIELD_OPTIONS[field];
  const commit = () => {
    if (draft !== null && draft !== value) onCommit(draft);
    setDraft(null);
  };
  if (options) {
    return (
      <span className="pc-filterselect pc-imp-choose"><span className="pc-filterselect__frame">
        <select id={id} aria-label={label} aria-invalid="true" aria-describedby={describedBy} value={options.includes(value) ? value : ""} onChange={(event) => (event.target.value === "" ? undefined : onCommit(event.target.value))}>
          <option value="">{value === "" ? tx("preview.choose") : tx("preview.chooseFrom", { value })}</option>
          {options.map((option) => <option key={option} value={option}>{field === "role" ? t(`roles.${option}`) : tx(`options.${field}.${option}`)}</option>)}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </span></span>
    );
  }
  return (
    <input
      id={id}
      className="pc-imp-cell"
      aria-label={label}
      aria-invalid="true"
      aria-describedby={describedBy}
      autoComplete="off"
      spellCheck={false}
      maxLength={MAX_CELL_CHARS}
      inputMode={field === "birth_year" ? "numeric" : field.endsWith("phone") ? "tel" : field === "email" ? "email" : undefined}
      value={draft ?? value}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") commit();
        if (event.key === "Escape") setDraft(null);
      }}
    />
  );
}

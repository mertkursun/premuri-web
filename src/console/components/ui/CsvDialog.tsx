import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOrgAction } from "../../hooks/useOrgAction";
import { CSV_SEPARATORS, defaultSeparator, type CsvSeparator } from "../../lib/csv";
import type { OrgResult } from "../../services/orgSession";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import { OrgErrorNotice } from "./states";

interface CsvDialogProps {
  title: string;
  /** What the file will hold. */
  summary: string;
  /** Writes the audit row, builds the file and hands it over; an error means that nothing was downloaded. */
  onExport: (separator: CsvSeparator) => Promise<OrgResult<unknown>>;
  onClose: () => void;
}

/** Separator choice and the note that a download is written to the audit log, before the download. */
export function CsvDialog({ title, summary, onExport, onClose }: CsvDialogProps) {
  const { t, i18n } = useTranslation("console");
  const [separator, setSeparator] = useState<CsvSeparator>(() => defaultSeparator(i18n.language));
  const action = useOrgAction();
  const submit = async () => {
    if (action.isPending) return;
    const result = await action.run(() => onExport(separator));
    if (result.ok) onClose();
  };
  return (
    <Dialog title={title} onClose={onClose} isLocked={action.isPending}>
      <form
        className="pc-form"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <p className="pc-num">{summary}</p>
        <fieldset className="pc-fieldset">
          <legend>{t("csv.separator")}</legend>
          {CSV_SEPARATORS.map((value) => (
            <label key={value} className="pc-option">
              <input type="radio" name="csv-separator" value={value} checked={separator === value} onChange={() => setSeparator(value)} />
              <span>{t(value === ";" ? "csv.semicolon" : "csv.comma")}</span>
            </label>
          ))}
        </fieldset>
        <p className="pc-caption">{t("csv.audited")}</p>
        {action.error ? <OrgErrorNotice error={action.error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={action.isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={action.isPending}>{t("csv.download")}</Button>
        </div>
      </form>
    </Dialog>
  );
}

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOrgAction } from "../../hooks/useOrgAction";
import { matches } from "../../lib/format";
import type { OrgError } from "../../services/errors";
import type { OrgResult } from "../../services/orgSession";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { PickList, type PickItem } from "../ui/PickList";
import { OrgErrorNotice } from "../ui/states";

interface TeamPickDialogProps {
  title: string;
  label: string;
  searchLabel: string;
  emptyText: string;
  /** Everyone who can be in the team; null while that list loads. */
  items: readonly PickItem[] | null;
  readError?: OrgError | null;
  onRetry?: () => void;
  /** Who is in the team now; they arrive selected. */
  initial: readonly string[];
  onSave: (ids: readonly string[]) => Promise<OrgResult<unknown>>;
  onClose: () => void;
}

/** Edits the staff or the patients of a team: the whole list is replaced by what is selected. */
export function TeamPickDialog({ title, label, searchLabel, emptyText, items, readError = null, onRetry, initial, onSave, onClose }: TeamPickDialogProps) {
  const { t } = useTranslation("console");
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set(initial));
  const [query, setQuery] = useState("");
  const { run, isPending, error } = useOrgAction();
  const shown = (items ?? []).filter((item) => matches(query, item.title, item.meta ?? null));
  /* Only people who can still be in the team are sent: somebody who left since is dropped by saving. */
  const known = new Set((items ?? []).map((item) => item.id));
  const submit = async () => {
    if (isPending || !items) return;
    const result = await run(() => onSave([...selected].filter((id) => known.has(id))));
    if (result.ok) onClose();
  };
  return (
    <Dialog title={title} onClose={onClose} isLocked={isPending} isWide>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <PickList
          id="team-pick"
          label={label}
          items={shown}
          selected={selected}
          onChange={setSelected}
          search={{ label: searchLabel, value: query, onChange: setQuery }}
          countLabel={t("bulk.selected", { count: [...selected].filter((id) => known.has(id)).length })}
          selectAllLabel={t("teams.pick.all", { count: shown.length })}
          emptyText={query.trim() ? t("teams.pick.noMatch") : emptyText}
          isLoading={!items}
          error={items ? null : readError}
          onRetry={onRetry}
        />
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" disabled={isPending} onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" isLoading={isPending}>{t("teams.pick.save")}</Button>
        </div>
      </form>
    </Dialog>
  );
}

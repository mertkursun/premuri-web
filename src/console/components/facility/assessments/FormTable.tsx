import { useTranslation } from "react-i18next";
import { useOrgScope } from "../../../hooks/useOrgScope";
import type { FormListItem, FormStatus } from "../../../types/facilityG2bAssess";
import { Button } from "../../ui/Button";
import { DataTable, type Column } from "../../ui/DataTable";
import { Tag, type TagTone } from "../../ui/Tag";

const TONES: Record<FormStatus, TagTone> = { draft: "warning", published: "success", archived: "neutral" };

export type FormAction = "edit" | "publish" | "archive";
interface FormTableProps { forms: readonly FormListItem[]; canEdit: boolean; onAction: (action: FormAction, form: FormListItem) => void }

/** The forms of the organisation, one row per version that is still of use. Without `canEdit` no row has a button. */
export function FormTable({ forms, canEdit, onAction }: FormTableProps) {
  const { t } = useTranslation("console");
  const { format } = useOrgScope();
  const button = (action: FormAction, label: string, form: FormListItem) => (
    <Button key={label} variant="ghost" size="sm" aria-label={t("facility.g2bAssess.actions.of", { action: t(`facility.g2bAssess.actions.${label}`), title: form.title })} onClick={() => onAction(action, form)}>
      {t(`facility.g2bAssess.actions.${label}`)}
    </Button>
  );
  const actionsOf = (form: FormListItem) => {
    if (form.status === "archived") return null;
    const isDraft = form.status === "draft";
    return <div className="pc-actions">{[button("edit", isDraft ? "edit" : "newVersion", form), ...(isDraft ? [button("publish", "publish", form)] : []), button("archive", "archive", form)]}</div>;
  };
  const columns: Column<FormListItem>[] = [
    { id: "title", header: t("facility.g2bAssess.columns.title"), isRowHeader: true, render: (form) => form.title },
    { id: "version", header: t("facility.g2bAssess.columns.version"), render: (form) => <span className="pc-num">{t("facility.g2bAssess.versionValue", { version: form.version })}</span> },
    { id: "status", header: t("facility.g2bAssess.columns.status"), render: (form) => <Tag tone={TONES[form.status]}>{t(`facility.g2bAssess.status.${form.status}`)}</Tag> },
    { id: "questions", header: t("facility.g2bAssess.columns.questions"), render: (form) => <span className="pc-num">{form.questionCount}</span> },
    { id: "max", header: t("facility.g2bAssess.columns.maxScore"), render: (form) => <span className="pc-num">{form.maxScore}</span> },
    { id: "published", header: t("facility.g2bAssess.columns.publishedAt"), render: (form) => (form.publishedAt ? format.date(form.publishedAt) : t("facility.g2bAssess.none")) },
    ...(canEdit ? [{ id: "actions", header: t("facility.g2.actions"), isHeaderHidden: true, render: actionsOf } satisfies Column<FormListItem>] : []),
  ];
  return <DataTable caption={t("facility.g2bAssess.caption")} columns={columns} rows={forms} rowKey={(form) => form.id} />;
}

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Notice } from "../../../console/components/ui/Notice";
import { SelectField } from "../../../console/components/ui/SelectField";
import { TextField } from "../../../console/components/ui/TextField";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { errorKey } from "../../errors";
import type { AdminCall } from "../../services/call";
import { useAdminAction } from "../../services/useAdmin";
import { normalizeCode, parseCount, type Offer } from "./model";

interface CreateCodeDialogProps {
  call: AdminCall;
  offer: Offer;
  kind: "custom" | "batch";
  onClose: () => void;
}

export function CreateCodeDialog({ call, offer, kind, onClose }: CreateCodeDialogProps) {
  const { t } = useTranslation();
  const [code, setCode] = useState("");
  const [count, setCount] = useState("");
  const [expiresOn, setExpiresOn] = useState("");
  const [environment, setEnvironment] = useState("PRODUCTION");
  const save = useAdminAction(call);
  const isCustom = kind === "custom";
  const number = parseCount(count);
  const isValid = number !== null && (isCustom ? code.length >= 3 : expiresOn !== "");
  const confirm = (reason: string) => {
    const input = isCustom
      ? { offerId: offer.id, code, count: number, expiresOn: expiresOn || null }
      : { offerId: offer.id, count: number, expiresOn, environment };
    const action = isCustom ? "storecodes.create_custom" : "storecodes.create_batch";
    save.mutate({ action, input, reason }, { onSuccess: onClose });
  };
  return (
    <ConfirmDialog title={t(`codes.${kind}.title`)} description={t(`codes.${kind}.text`, { offer: offer.name })} confirmLabel={t("codes.create")} tone="primary"
      isValid={isValid} isBusy={save.isPending} onConfirm={confirm} onClose={onClose}>
      {isCustom ? (
        <TextField id="code-text" label={t("codes.code")} hint={t("codes.codeHint")} value={code} autoComplete="off" spellCheck={false}
          onChange={(event) => setCode(normalizeCode(event.target.value))} />
      ) : null}
      <TextField id="code-count" label={t("codes.count")} hint={t("codes.countHint")} value={count} inputMode="numeric" onChange={(event) => setCount(event.target.value)} />
      <TextField id="code-expiry" type="date" label={t(isCustom ? "codes.expiryOptional" : "codes.expiry")} hint={t("codes.expiryHint")} value={expiresOn}
        onChange={(event) => setExpiresOn(event.target.value)} />
      {isCustom ? null : (
        <SelectField id="code-environment" label={t("codes.environment")} value={environment} onChange={setEnvironment}
          options={["PRODUCTION", "SANDBOX"].map((value) => ({ value, label: t(`codes.env.${value}`) }))} />
      )}
      {save.error ? <Notice tone="error">{t(errorKey(save.error))}</Notice> : null}
    </ConfirmDialog>
  );
}

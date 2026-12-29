import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { TextField } from "../../../console/components/ui/TextField";

interface CodeConfirmProps {
  id: string;
  isBusy: boolean;
  onConfirm: (code: string) => void;
}

/** The holder of the new address reads the mailed code to support; the change waits for it. */
export function CodeConfirm({ id, isBusy, onConfirm }: CodeConfirmProps) {
  const { t } = useTranslation();
  const [code, setCode] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (code.trim()) onConfirm(code.trim());
  };
  return (
    <form onSubmit={submit}>
      <TextField id={`code-${id}`} label={t("pending.code.label")} value={code} autoComplete="off"
        onChange={(event) => setCode(event.target.value)} />
      <Button type="submit" variant="outline" size="sm" disabled={isBusy || !code.trim()}>{t("pending.code.confirm")}</Button>
    </form>
  );
}

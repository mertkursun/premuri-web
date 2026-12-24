import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { OrgError } from "../../services/errors";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import { OrgErrorNotice } from "./states";
import { TextField } from "./TextField";

interface ConfirmByNameProps {
  title: string;
  /** The effects, listed. */
  children: ReactNode;
  /** What has to be typed to enable the action. */
  name: string;
  confirmLabel: string;
  isPending: boolean;
  error: OrgError | null;
  onConfirm: () => void;
  onClose: () => void;
}

const same = (a: string, b: string): boolean => a.trim().toLocaleLowerCase("tr") === b.trim().toLocaleLowerCase("tr");

/** Confirmation of something that cannot be undone: effects first, then the name, then the red button (§8.7, §8.10). */
export function ConfirmByName({ title, children, name, confirmLabel, isPending, error, onConfirm, onClose }: ConfirmByNameProps) {
  const { t } = useTranslation("console");
  const [typed, setTyped] = useState("");
  const [hasError, setHasError] = useState(false);
  return (
    <Dialog title={title} onClose={onClose} isLocked={isPending}>
      <form
        className="pc-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (isPending) return;
          setHasError(!same(typed, name));
          if (same(typed, name)) onConfirm();
        }}
      >
        {children}
        <TextField
          id="confirm-name"
          label={t("confirm.label", { name })}
          value={typed}
          autoComplete="off"
          error={hasError ? t("confirm.mismatch", { name }) : null}
          onChange={(event) => {
            setTyped(event.target.value);
            setHasError(false);
          }}
        />
        {error ? <OrgErrorNotice error={error} /> : null}
        <div className="pc-dialog__actions">
          <Button variant="ghost" onClick={onClose} disabled={isPending}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="danger" isLoading={isPending}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

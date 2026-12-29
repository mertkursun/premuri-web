import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Notice } from "../../../console/components/ui/Notice";
import { TextField } from "../../../console/components/ui/TextField";
import { Section } from "../../components/Facts";
import { errorKey } from "../../errors";
import { navigate, useLocationParts } from "../../router";
import type { AdminCall } from "../../services/call";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Exact e-mail or id only: there is no list of users to browse. */
export function UserSearch({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const isDeleted = useLocationParts().query.has("silindi");
  const [query, setQuery] = useState("");
  const [isInvalid, setIsInvalid] = useState(false);
  const find = useMutation({
    mutationFn: (input: Record<string, string>) => call<{ userId: string | null }>({ action: "users.find", input }),
    onSuccess: ({ userId }) => {
      if (userId) navigate(`/kullanicilar/${userId}`);
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = query.trim();
    const isId = UUID.test(value);
    setIsInvalid(!isId && !EMAIL.test(value));
    if (isId) find.mutate({ userId: value });
    else if (EMAIL.test(value)) find.mutate({ email: value });
  };

  return (
    <Section title={t("users.title")}>
      {isDeleted ? <Notice tone="success">{t("danger.delete.done")}</Notice> : null}
      <p>{t("users.lead")}</p>
      <form className="pc-form" onSubmit={submit} noValidate>
        <TextField id="user-query" label={t("users.query")} value={query} autoComplete="off" spellCheck={false}
          onChange={(event) => setQuery(event.target.value)} />
        <div><Button type="submit" isLoading={find.isPending}>{t("users.search")}</Button></div>
      </form>
      {isInvalid ? <Notice tone="error">{t("users.invalid")}</Notice> : null}
      {find.error ? <Notice tone="error">{t(errorKey(find.error))}</Notice> : null}
      {find.data && !find.data.userId ? <Notice tone="info">{t("users.none")}</Notice> : null}
    </Section>
  );
}

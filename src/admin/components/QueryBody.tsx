import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../console/components/ui/Button";
import { Notice } from "../../console/components/ui/Notice";
import { errorKey } from "../errors";
import { Loading } from "./states";

interface QueryBodyProps<T> {
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
}

/** Loading and error (with retry) for one query; the child draws the data and its empty state. */
export function QueryBody<T>({ query, children }: QueryBodyProps<T>) {
  const { t } = useTranslation();
  if (query.isPending) return <Loading />;
  if (query.data === undefined) {
    const retry = <Button variant="outline" size="sm" onClick={() => void query.refetch()}>{t("common.retry")}</Button>;
    return <Notice tone="error" action={retry}>{t(errorKey(query.error))}</Notice>;
  }
  return <>{children(query.data)}</>;
}

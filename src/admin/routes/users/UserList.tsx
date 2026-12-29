import { useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Notice } from "../../../console/components/ui/Notice";
import { SearchField } from "../../../console/components/ui/SearchField";
import { Section } from "../../components/Facts";
import { Link } from "../../components/Link";
import { Empty, Loading } from "../../components/states";
import { Table, type Column } from "../../components/Table";
import { errorKey } from "../../errors";
import { day } from "../../format";
import { useLocationParts } from "../../router";
import type { AdminCall } from "../../services/call";
import type { UserCursor, UserPage, UserRow } from "./model";

const SEARCH_DELAY_MS = 300;
const SEARCH_MIN = 2;
/** The next page is asked for a little before the end of the list is reached. */
const AHEAD = "400px";
/** The table scrolls in its own box, so the end is measured against that box and not the window. */
const SCROLLER = ".pc-table-scroll";

function useSettled(value: string): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}

/** Calls `onReach` when the marked end of the list comes near; `rows` makes it look again after each page. */
function useListEnd(isActive: boolean, rows: number, onReach: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isActive || !ref.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => { if (entry?.isIntersecting) onReach(); }, { root: ref.current.closest(SCROLLER), rootMargin: AHEAD });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [isActive, rows, onReach]);
  return ref;
}

/** Every account, newest first; 20 more are read as the end of the list comes near. */
export function UserList({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const isDeleted = useLocationParts().query.has("silindi");
  const [text, setText] = useState("");
  const typed = useSettled(text.trim());
  const search = typed.length >= SEARCH_MIN ? typed : null;
  const { data, error, isPending, isFetchingNextPage, hasNextPage, fetchNextPage, refetch } = useInfiniteQuery({
    queryKey: ["users.list", search],
    queryFn: ({ pageParam }) =>
      call<UserPage>({ action: "users.list", input: { search, afterAt: pageParam?.at ?? null, afterId: pageParam?.id ?? null } }),
    initialPageParam: null as UserCursor | null,
    getNextPageParam: (page) => page.next,
  });
  const rows = data?.pages.flatMap((page) => page.rows) ?? [];
  const total = data?.pages[0]?.total ?? 0;
  // After a failed page the reader asks again; the list does not keep trying by itself.
  const end = useListEnd(hasNextPage && !isFetchingNextPage && !error, rows.length, fetchNextPage);

  const columns: Column<UserRow>[] = [
    {
      id: "name",
      label: t("users.col.name"),
      cell: (row) => (
        <span className="pc-cell-name">
          <Link className="pc-row-link" href={`/kullanicilar/${row.userId}`}>{row.fullName ?? t("user.noName")}</Link>
          <span className="pc-cell-sub">{row.email}</span>
        </span>
      ),
    },
    {
      id: "plan",
      label: t("users.col.plan"),
      cell: (row) => <span className={row.tier === "free" ? "pc-tag" : "pc-tag pc-tag--primary"}>{t(`users.tier.${row.tier}`)}</span>,
    },
    {
      id: "kind",
      label: t("users.col.kind"),
      cell: (row) => (["isAdmin", "isStaff", "isDemo"] as const).filter((kind) => row[kind]).map((kind) => t(`users.kind.${kind}`)).join(", ") || t("users.kind.individual"),
    },
    { id: "seen", label: t("users.col.seen"), cell: (row) => day(row.lastSeenAt) },
    { id: "created", label: t("users.col.created"), cell: (row) => day(row.createdAt) },
  ];
  const more = () => void fetchNextPage();
  const listEnd = hasNextPage && !error ? (
    <div ref={end} className="pc-userlist__more">
      <Button variant="ghost" size="sm" isLoading={isFetchingNextPage} onClick={more}>{t("users.more")}</Button>
    </div>
  ) : null;

  return (
    <Section title={t("users.title")} action={<SearchField id="user-search" maxLength={100} label={t("users.query")} value={text} onChange={setText} />}>
      {isDeleted ? <Notice tone="success">{t("danger.delete.done")}</Notice> : null}
      {isPending ? <Loading /> : null}
      {data && rows.length === 0 ? <Empty title={t("users.none")} /> : null}
      {rows.length > 0 ? (
        <>
          <p className="pc-caption" role="status">{t("users.shown", { shown: rows.length, total: Math.max(total, rows.length) })}</p>
          <Table caption={t("users.title")} columns={columns} rows={rows} rowKey={(row) => row.userId} end={listEnd} />
        </>
      ) : null}
      {error ? (
        <Notice tone="error" action={<Button variant="outline" size="sm" onClick={() => (data ? more() : void refetch())}>{t("common.retry")}</Button>}>
          {t(errorKey(error))}
        </Notice>
      ) : null}
    </Section>
  );
}

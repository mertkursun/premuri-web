import { ArrowLeft, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useGuide } from "../../hooks/useAssist";
import type { AskConsent } from "../../hooks/useAiRequest";
import { useOrgMix } from "../../hooks/facility/useOrgMix";
import { AI_NS } from "../../i18n/ns";
import { byNumber, FREQUENT, searchGuide, toEntries, type GuideEntry } from "../../lib/assist/guide";
import { offersAi } from "../../lib/assist/aiState";
import type { AiState } from "../../services/consoleAi";
import { Button } from "../ui/Button";
import { GuideAnswer } from "./GuideAnswer";
import { GuideText } from "./GuideText";

/** Search and reading work with no model at all; the answer is an extra on top. */
export function HelpPane({ state, isShown, askConsent }: { state: AiState; isShown: boolean; askConsent: AskConsent }) {
  const { t, i18n } = useTranslation(AI_NS);
  const { mix } = useOrgMix();
  const guide = useGuide(isShown);
  const entries = useMemo(() => (guide.sections ? toEntries(guide.sections) : []), [guide.sections]);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const results = useMemo(() => searchGuide(entries, query), [entries, query]);
  const inputId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const open = entries.find((entry) => entry.id === openId) ?? null;
  const isSearching = query.trim() !== "";
  useEffect(() => {
    if (openId) headingRef.current?.focus();
    else returnTo.current?.focus();
  }, [openId]);

  const show = (id: string) => {
    returnTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpenId(id);
  };
  const list = (items: readonly GuideEntry[]) => (
    <ul>
      {items.map((entry) => (
        <li key={entry.id}>
          <button type="button" className="pc-assist__row pc-assist__row--two" onClick={() => show(entry.id)}>
            <span lang="tr">{entry.name}</span>
            {entry.parentName ? <span className="pc-caption" lang="tr">{[entry.parentName, entry.number].filter(Boolean).join(" · ")}</span> : null}
          </button>
        </li>
      ))}
    </ul>
  );
  const frequent = [
    ...(mix !== "facilityOnly" ? [{ key: "home", items: byNumber(entries, FREQUENT.home) }] : []),
    ...(mix !== "homeCare" ? [{ key: "facility", items: byNumber(entries, FREQUENT.facility) }] : []),
  ] as const;

  if (guide.hasFailed) {
    return (
      <div className="pc-assist__scroll">
        <p>{t("assist.help.failed")}</p>
        <Button variant="outline" onClick={guide.retry}>{t("assist.retry")}</Button>
      </div>
    );
  }
  if (!guide.sections) return <p className="pc-assist__scroll pc-caption" role="status">{t("assist.loading")}</p>;
  return (
    <>
      <div className="pc-assist__scroll">
        {i18n.language.startsWith("tr") ? null : <p className="pc-caption">{t("assist.help.turkish")}</p>}
        <div hidden={open !== null} className="pc-assist__find">
          <div className="pc-assist__search">
            <Search size={18} aria-hidden="true" />
            <label htmlFor={inputId} className="pc-sr">{t("assist.help.search")}</label>
            <input id={inputId} type="search" maxLength={200} autoComplete="off" placeholder={t("assist.help.example")} value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
          <p className="pc-caption" role="status">
            {isSearching ? (results.length > 0 ? t("assist.help.found", { count: results.length }) : t("assist.help.none", { query: query.trim() })) : ""}
          </p>
          {isSearching ? (
            results.length > 0 ? list(results) : <Button variant="outline" onClick={() => setQuery("")}>{t("assist.help.clear")}</Button>
          ) : (
            frequent.map((group) => (
              <section key={group.key}>
                <h3 className="pc-assist__group">{frequent.length > 1 ? t(`assist.help.frequent_${group.key}`) : t("assist.help.frequent")}</h3>
                {list(group.items)}
              </section>
            ))
          )}
        </div>
        {open ? (
          <article className="pc-assist__section">
            <button type="button" className="pc-link pc-assist__back" onClick={() => setOpenId(null)}>
              <ArrowLeft size={16} aria-hidden="true" />{t("assist.help.back")}
            </button>
            <h3 tabIndex={-1} ref={headingRef} lang="tr">{open.number ? `${open.number} ${open.name}` : open.name}</h3>
            <GuideText body={open.body} />
          </article>
        ) : null}
      </div>
      <GuideAnswer
        state={state}
        query={query.trim()}
        sectionIds={results.slice(0, 3).map((entry) => entry.id)}
        isOffered={offersAi(state) && results.length > 0 && open === null}
        askConsent={askConsent}
        onSource={show}
      />
    </>
  );
}

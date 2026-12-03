import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { LEGAL_UPDATED } from "../../config/site";
import { useLegalNs } from "../../hooks/useLegalNs";
import { usePageMeta } from "../../hooks/usePageMeta";
import { renderRich } from "./renderRich";
import "./LegalPage.css";

interface Section {
  id: string;
  title: string;
  body?: string[];
  list?: string[];
  table?: { head: string[]; rows: string[][] };
  after?: string[];
}

/** Shared layout for every legal and support page. Text lives in the page's i18n namespace (`legal.*`-style). */
export default function LegalPage({ ns }: { ns: string }) {
  const isReady = useLegalNs(ns);
  return isReady ? <LegalContent ns={ns} /> : <div className="legal legal--loading" aria-busy="true" />;
}

function LegalContent({ ns }: { ns: string }) {
  const { t, i18n } = useTranslation(ns);
  const sections = t("sections", { returnObjects: true }) as Section[];
  usePageMeta(t("meta.title"), t("meta.description"));
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: "long" }).format(new Date(`${LEGAL_UPDATED}T12:00:00`));
  return (
    <article className="legal">
      <header className="legal__head wrap">
        <p className="eyebrow">{t("meta.kicker")}</p>
        <h1>{t("title")}</h1>
        <p className="legal__updated">{t("updated", { ns: "common" })}: <time dateTime={LEGAL_UPDATED}>{date}</time></p>
        <p className="legal__intro">{renderRich(t("intro"))}</p>
      </header>
      <div className="legal__layout wrap">
        <nav className="legal__toc" aria-label={t("toc", { ns: "common" })}>
          <ol>
            {sections.map((s) => (
              <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>
            ))}
          </ol>
        </nav>
        <div className="legal__body">
          {sections.map((s) => (
            <section key={s.id} id={s.id} className="legal__section">
              <h2>{s.title}</h2>
              {s.body?.map((p) => <p key={p}>{renderRich(p)}</p>)}
              {s.list ? <ul>{s.list.map((li) => <li key={li}>{renderRich(li)}</li>)}</ul> : null}
              {s.table ? (
                <div className="legal__tablewrap" tabIndex={0} role="region" aria-label={s.title}>
                  <table>
                    <thead><tr>{s.table.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
                    <tbody>
                      {s.table.rows.map((row) => (
                        <tr key={row[0]}>{row.map((cell, i) => (i === 0 ? <th key={i} scope="row">{renderRich(cell)}</th> : <td key={i}>{renderRich(cell)}</td>))}</tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
              {s.after?.map((p) => <p key={p}>{renderRich(p)}</p>)}
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}

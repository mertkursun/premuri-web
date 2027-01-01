import { useTranslation } from "react-i18next";
import DemoLink from "../components/enterprise/DemoLink";
import LeadSection from "../components/enterprise/LeadSection";
import ShotImage from "../components/enterprise/ShotImage";
import ConsoleShots from "../components/enterprise/type/ConsoleShots";
import DayFlow from "../components/enterprise/type/DayFlow";
import TypeNav from "../components/enterprise/type/TypeNav";
import { DataFacts, FamilySide, Faq, Setup } from "../components/enterprise/type/TypeSections";
import { TYPE_PAGES } from "../components/enterprise/type/typePages";
import Reveal from "../components/ui/Reveal";
import SplitText from "../components/ui/SplitText";
import { demoLabel, LEAD_ID, type EnterpriseType } from "../config/enterprise";
import { useAnchorOnMount } from "../hooks/useAnchorOnMount";
import { usePageMeta } from "../hooks/usePageMeta";
import { registerStoryNs } from "../i18n/storyNs";
import en from "../i18n/locales/en/enterprise.json";
import enTypes from "../i18n/locales/en/enterpriseTypes.json";
import tr from "../i18n/locales/tr/enterprise.json";
import trTypes from "../i18n/locales/tr/enterpriseTypes.json";
import "./EnterprisePage.css";
import "./EnterpriseTypePage.css";

/* The shared form and demo texts, and this page's own. */
registerStoryNs("enterprise", { tr, en });
registerStoryNs("enterpriseTypes", { tr: trTypes, en: enTypes });

/**
 * The page for one kind of organisation: one skeleton, filled from TYPE_PAGES and enterpriseTypes.json.
 * As the entry page (/enterprise, /kurumsal) it leaves the form's kind unchosen: the visitor has not picked one.
 */
export default function EnterpriseTypePage({ type, isEntry = false }: { type: EnterpriseType; isEntry?: boolean }) {
  const { t } = useTranslation("enterpriseTypes");
  usePageMeta(t(`${type}.meta.title`), t(`${type}.meta.description`));
  useAnchorOnMount();
  const hero = TYPE_PAGES[type].hero;
  return (
    <article className="ent">
      <div className="wrap">
        <TypeNav current={type} />
        <header className="entthero">
          <div>
            <p className="eyebrow ent__eyebrow">{t(`${type}.hero.eyebrow`)}</p>
            <SplitText as="h1" when="load" className="ent__h1" text={t(`${type}.hero.title`)} />
            <Reveal as="p" index={3} className="ent__herolead">{t(`${type}.hero.lead`)}</Reveal>
            <Reveal index={4} className="ent__actions">
              <DemoLink variant="primary" type={type} />
              <a className={demoLabel(type) ? "ent__demo" : "ent__cta"} href={`#${LEAD_ID}`} data-track="enterprise_cta" data-track-cta="contact" data-track-place="hero">{t("common.request")}</a>
            </Reveal>
            {demoLabel(type) ? <Reveal as="p" index={5} className="entthero__note">{t("enterprise:demo.note")}</Reveal> : null}
          </div>
          <Reveal index={2} className="entthero__shot"><ShotImage id={hero} alt={t(`alt.${hero}`)} isFirst /></Reveal>
        </header>
      </div>
      <DayFlow type={type} />
      <ConsoleShots type={type} />
      <FamilySide type={type} />
      <DataFacts />
      <Setup type={type} />
      <Faq type={type} />
      <LeadSection title={t(`${type}.leadTitle`)} type={isEntry ? undefined : type} />
    </article>
  );
}

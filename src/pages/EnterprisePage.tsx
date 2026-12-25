import {
  BellRing, Building2, ClipboardList, FileText, Gauge, Globe, HeartHandshake, House, KeyRound, ListChecks, PhoneCall, Scale, ScrollText,
  ShieldCheck, Siren, Smartphone, UserCog, Users, UsersRound, EyeOff, CalendarClock, type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import DemoLink from "../components/enterprise/DemoLink";
import LeadForm from "../components/enterprise/LeadForm";
import Reveal from "../components/ui/Reveal";
import SplitText from "../components/ui/SplitText";
import { usePageMeta } from "../hooks/usePageMeta";
import { registerStoryNs } from "../i18n/storyNs";
import en from "../i18n/locales/en/enterprise.json";
import tr from "../i18n/locales/tr/enterprise.json";
import "./EnterprisePage.css";

/* The page's copy ships in the page's own chunk, like the stories'. */
registerStoryNs("enterprise", { tr, en });

type Item = readonly [id: string, Icon: LucideIcon];
const LEAD_ID = "lead";
const AUDIENCE: readonly Item[] = [["homeCare", House], ["careHome", Building2], ["nursingHome", HeartHandshake]];
const CONSOLE: readonly Item[] = [
  ["patients", Users], ["staff", UserCog], ["bulk", ListChecks], ["teams", UsersRound], ["schedule", CalendarClock], ["alerts", Siren],
  ["audit", ScrollText], ["load", Gauge], ["rules", BellRing], ["line", PhoneCall], ["reports", FileText],
];
const MOBILE: readonly Item[] = [["carers", ClipboardList], ["families", Smartphone]];
const TRUST: readonly Item[] = [["consent", ShieldCheck], ["scope", EyeOff], ["twoStep", KeyRound], ["hosting", Globe], ["roles", Scale]];

interface CardsProps {
  /** Key of the section in the namespace; each card reads `<section>.<id>.title` and `.body`. */
  section: string;
  items: readonly Item[];
  columns: 2 | 3;
}

function Cards({ section, items, columns }: CardsProps) {
  const { t } = useTranslation("enterprise");
  return (
    <ul className="ent__cards" data-columns={columns}>
      {items.map(([id, Icon], index) => (
        <Reveal as="li" key={id} index={index % columns} className="ent__card">
          <Icon size={22} aria-hidden="true" />
          <h3>{t(`${section}.${id}.title`)}</h3>
          <p>{t(`${section}.${id}.body`)}</p>
        </Reveal>
      ))}
    </ul>
  );
}

function Head({ section, hasLead = false }: { section: string; hasLead?: boolean }) {
  const { t } = useTranslation("enterprise");
  return (
    <>
      <Reveal as="p" className="eyebrow ent__eyebrow">{t(`${section}.eyebrow`)}</Reveal>
      <SplitText id={`ent-${section}`} className="ent__title" text={t(`${section}.title`)} />
      {hasLead ? <Reveal as="p" index={2} className="ent__lead">{t(`${section}.lead`)}</Reveal> : null}
    </>
  );
}

/** The page for care organisations: who it is for, what the console and the app do, how access is guarded, and the request form. */
export default function EnterprisePage() {
  const { t } = useTranslation("enterprise");
  usePageMeta(t("meta.title"), t("meta.description"));
  return (
    <article className="ent">
      <header className="ent__hero wrap">
        <p className="eyebrow ent__eyebrow">{t("hero.eyebrow")}</p>
        <SplitText as="h1" when="load" className="ent__h1" text={t("hero.title")} />
        <Reveal as="p" index={3} className="ent__herolead">{t("hero.lead")}</Reveal>
        <Reveal index={4} className="ent__actions">
          <a className="ent__cta" href={`#${LEAD_ID}`}>{t("hero.cta")}</a>
          <DemoLink variant="button" />
        </Reveal>
      </header>
      <section className="ent__section" aria-labelledby="ent-audience">
        <div className="wrap">
          <Head section="audience" hasLead />
          <Cards section="audience" items={AUDIENCE} columns={3} />
        </div>
      </section>
      <section className="ent__section" aria-labelledby="ent-console">
        <div className="wrap">
          <Head section="console" hasLead />
          <Cards section="console.items" items={CONSOLE} columns={3} />
          <DemoLink variant="note" />
        </div>
      </section>
      <section className="ent__section" aria-labelledby="ent-mobile">
        <div className="wrap">
          <Head section="mobile" />
          <Cards section="mobile" items={MOBILE} columns={2} />
        </div>
      </section>
      <section className="ent__section" aria-labelledby="ent-trust">
        <div className="wrap">
          <Head section="trust" />
          <Cards section="trust" items={TRUST} columns={3} />
        </div>
      </section>
      <section className="ent__section" id={LEAD_ID} aria-labelledby="ent-lead">
        <div className="wrap ent__leadwrap">
          <div>
            <Head section="lead" />
            <Reveal as="p" index={2} className="ent__lead">{t("lead.body")}</Reveal>
          </div>
          <LeadForm />
        </div>
      </section>
    </article>
  );
}

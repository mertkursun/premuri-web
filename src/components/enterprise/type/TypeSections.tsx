import { ChevronDown, Globe, KeyRound, Scale, ScrollText, type LucideIcon } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import type { EnterpriseType } from "../../../config/enterprise";
import { ROUTES } from "../../../config/site";
import { Link } from "../../../router/Link";
import Reveal from "../../ui/Reveal";
import SectionHead from "../SectionHead";
import { PhoneShot } from "./DayFlow";
import { TYPE_PAGES } from "./typePages";

const FACTS: readonly (readonly [id: string, Icon: LucideIcon])[] = [["hosting", Globe], ["twoStep", KeyRound], ["audit", ScrollText], ["contract", Scale]];

interface TypeProps {
  type: EnterpriseType;
}

/** What reaches the family, and what the organisation has to switch on first. */
export function FamilySide({ type }: TypeProps) {
  const { t } = useTranslation("enterpriseTypes");
  return (
    <section className="ent__section" aria-labelledby="ent-family">
      <div className="wrap entsplit entsplit--family">
        <div>
          <SectionHead id="ent-family" eyebrow={t("common.familyEyebrow")} title={t(`${type}.familyTitle`)} lead={t(`${type}.familyLead`)} />
          <ul className="rows">
            {TYPE_PAGES[type].family.map(({ id, Icon, isOptional }, index) => (
              <Reveal as="li" key={id} index={index} className="rowcard">
                <span className="rowcard__icon"><Icon size={20} aria-hidden="true" /></span>
                <div>
                  <h3>{t(`${type}.family.${id}.title`)}{isOptional ? <span className="pill pill--opt">{t("common.optional")}</span> : null}</h3>
                  <p>{t(`${type}.family.${id}.body`)}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>
        <PhoneShot id={type === "homeCare" ? "homecareFamily" : "familyHome"} />
      </div>
    </section>
  );
}

/** Where the data stays and who answers for it: the same four facts for every kind. */
export function DataFacts() {
  const { t } = useTranslation("enterpriseTypes");
  return (
    <section className="ent__section" aria-labelledby="ent-data">
      <div className="wrap">
        <SectionHead id="ent-data" eyebrow={t("common.dataEyebrow")} title={t("common.dataTitle")} />
        <ul className="ent__cards" data-columns={4}>
          {FACTS.map(([id, Icon], index) => (
            <Reveal as="li" key={id} index={index} className="ent__card">
              <Icon size={22} aria-hidden="true" />
              <h3>{t(`common.facts.${id}.title`)}</h3>
              <p>{t(`common.facts.${id}.body`)}</p>
            </Reveal>
          ))}
        </ul>
        <Reveal as="p" className="ent__fine">
          <Trans t={t} i18nKey="common.dataMore" components={{ kvkk: <Link to={ROUTES.kvkk} />, privacy: <Link to={ROUTES.privacy} /> }} />
        </Reveal>
      </div>
    </section>
  );
}

/** From the first talk to the first shift, in order. */
export function Setup({ type }: TypeProps) {
  const { t } = useTranslation("enterpriseTypes");
  return (
    <section className="ent__section" aria-labelledby="ent-setup">
      <div className="wrap">
        <SectionHead id="ent-setup" eyebrow={t("common.setupEyebrow")} title={t("common.setupTitle")} />
        <ol className="steps">
          {TYPE_PAGES[type].setup.map((id, index) => (
            <Reveal as="li" key={id} index={index}>
              <span className="steps__n" aria-hidden="true">{index + 1}</span>
              <h3>{t(`${type}.setup.${id}.title`)}</h3>
              <p>{t(`${type}.setup.${id}.body`)}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Faq({ type }: TypeProps) {
  const { t } = useTranslation("enterpriseTypes");
  return (
    <section className="ent__section" aria-labelledby="ent-faq">
      <div className="wrap entsplit">
        <div><SectionHead id="ent-faq" eyebrow={t("common.faqEyebrow")} title={t("common.faqTitle")} /></div>
        <div className="faq">
          {TYPE_PAGES[type].faq.map((id, index) => (
            <details key={id} open={index === 0}>
              <summary>{t(`${type}.faq.${id}.q`)}<ChevronDown size={20} aria-hidden="true" /></summary>
              <p>{t(`${type}.faq.${id}.a`)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

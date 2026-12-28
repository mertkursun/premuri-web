import { useTranslation } from "react-i18next";
import type { EnterpriseType } from "../../../config/enterprise";
import Reveal from "../../ui/Reveal";
import DemoLink from "../DemoLink";
import SectionHead from "../SectionHead";
import ShotImage from "../ShotImage";
import { TYPE_PAGES } from "./typePages";

const COLUMNS = 2;

/** The console's real screens for this kind of organisation, then what else it holds. */
export default function ConsoleShots({ type }: { type: EnterpriseType }) {
  const { t } = useTranslation("enterpriseTypes");
  const { shots, extras } = TYPE_PAGES[type];
  return (
    <section className="ent__section" aria-labelledby="ent-console">
      <div className="wrap">
        <SectionHead id="ent-console" eyebrow={t("common.consoleEyebrow")} title={t(`${type}.consoleTitle`)} lead={t("common.consoleLead")} />
        <ul className="shots">
          {shots.map(({ id, shot, isOptional }, index) => (
            <Reveal as="li" key={id} index={index % COLUMNS} className="shot">
              <ShotImage id={shot} alt={t(`alt.${shot}`)} />
              <div className="shot__text">
                <h3>{t(`${type}.shots.${id}.title`)}{isOptional ? <> <span className="pill pill--opt">{t("common.optional")}</span></> : null}</h3>
                <p>{t(`${type}.shots.${id}.body`)}</p>
              </div>
            </Reveal>
          ))}
        </ul>
        <ul className="ent__cards ent__cards--after" data-columns={3}>
          {extras.map(({ id, Icon }, index) => (
            <Reveal as="li" key={id} index={index} className="ent__card">
              <Icon size={22} aria-hidden="true" />
              <h3>{t(`${type}.extras.${id}.title`)}</h3>
              <p>{t(`${type}.extras.${id}.body`)}</p>
            </Reveal>
          ))}
        </ul>
        <DemoLink variant="note" type={type} />
      </div>
    </section>
  );
}

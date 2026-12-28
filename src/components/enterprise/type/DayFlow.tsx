import { Monitor, Smartphone } from "lucide-react";
import { motion } from "motion/react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import type { EnterpriseType } from "../../../config/enterprise";
import type { ShotId } from "../../../config/enterpriseShots";
import PhoneFrame from "../../phone/PhoneFrame";
import Reveal from "../../ui/Reveal";
import { usePass } from "../../ui/scrollLinked";
import SectionHead from "../SectionHead";
import ShotImage from "../ShotImage";
import { TYPE_PAGES, type Where } from "./typePages";

const WHERE_ICONS = { mobile: Smartphone, console: Monitor } as const;

/** One real phone screen in the site's phone frame. */
export function PhoneShot({ id, caption }: { id: ShotId; caption?: string }) {
  const { t } = useTranslation("enterpriseTypes");
  return (
    <figure className="entphone">
      <PhoneFrame label={t(`alt.${id}`)}><ShotImage id={id} alt="" /></PhoneFrame>
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}

function WherePill({ where }: { where: Where }) {
  const { t } = useTranslation("enterpriseTypes");
  if (where === "optional") return <span className="pill pill--opt">{t("common.optional")}</span>;
  const Icon = WHERE_ICONS[where];
  return <span className="pill"><Icon size={14} aria-hidden="true" />{t(`common.${where}`)}</span>;
}

/**
 * A day in five steps on the halo line, which draws with the scroll. The carers' phone screens follow under it; a kind with a single
 * screen stands it beside the steps instead.
 */
export default function DayFlow({ type }: { type: EnterpriseType }) {
  const { t } = useTranslation("enterpriseTypes");
  const list = useRef<HTMLOListElement>(null);
  const pass = usePass(list);
  const { day, phones } = TYPE_PAGES[type];
  const isBeside = phones.length === 1;
  return (
    <section className="ent__section" aria-labelledby="ent-day">
      <div className="wrap">
        <SectionHead id="ent-day" eyebrow={t("common.dayEyebrow")} title={t(`${type}.dayTitle`)} lead={t("common.dayLead")} />
        <div className={isBeside ? "entday entday--beside" : "entday"}>
          <motion.ol ref={list} className="day" style={{ ["--day-pass" as string]: pass }}>
            {day.map(({ id, Icon, where }, index) => (
              <Reveal as="li" key={id} index={isBeside ? 0 : index}>
                <span className="day__node"><Icon size={20} aria-hidden="true" /></span>
                <span className="day__when">{t(`${type}.day.${id}.when`)}</span>
                <h3>{t(`${type}.day.${id}.title`)}</h3>
                <p>{t(`${type}.day.${id}.body`)}</p>
                <div className="where">{where.map((each) => <WherePill key={each} where={each} />)}</div>
              </Reveal>
            ))}
          </motion.ol>
          {/* On phones the row scrolls sideways, so it can take the keyboard's focus. */}
          <div className="ent__phones" data-count={phones.length} role="group" aria-label={t("common.phones")} tabIndex={phones.length > 1 ? 0 : undefined}>
            {phones.map((id) => <PhoneShot key={id} id={id} caption={t(`caption.${id}`)} />)}
          </div>
        </div>
      </div>
    </section>
  );
}

import { Ban, EyeOff, Globe, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ROUTES } from "../../config/site";
import { motion } from "motion/react";
import { useRef } from "react";
import Reveal from "../ui/Reveal";
import SplitText from "../ui/SplitText";
import { usePass } from "../ui/scrollLinked";
import { Link } from "../../router/Link";
import "./Trust.css";

const FACTS = [
  { id: "eu", Icon: Globe },
  { id: "ads", Icon: Ban },
  { id: "track", Icon: EyeOff },
  { id: "consent", Icon: ShieldCheck },
] as const;

/** Four facts that match the App Privacy declaration; links to the full policy. */
export default function Trust() {
  const { t } = useTranslation("home");
  const list = useRef<HTMLDivElement>(null);
  /* A line beside the facts draws itself as the list passes through the viewport. */
  const drawn = usePass(list);
  return (
    <section className="trust" id="privacy-facts" aria-labelledby="trust-title">
      <div className="wrap trust__inner">
        <div>
          <Reveal as="p" className="eyebrow trust__eyebrow">{t("trust.eyebrow")}</Reveal>
          <SplitText id="trust-title" className="trust__title" text={t("trust.title")} />
          <Reveal index={3}><Link to={ROUTES.privacy} className="trust__link">{t("trust.link")}</Link></Reveal>
        </div>
        <div ref={list} className="trust__facts">
          <motion.span className="trust__line" style={{ scaleY: drawn }} aria-hidden="true" />
          <ul className="trust__list">
            {FACTS.map(({ id, Icon }, index) => (
              <Reveal as="li" key={id} index={index} from="side">
                <Icon size={22} aria-hidden="true" />
                <div><strong>{t(`trust.${id}.title`)}</strong><p>{t(`trust.${id}.body`)}</p></div>
              </Reveal>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

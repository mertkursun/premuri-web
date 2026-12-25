import { Check } from "lucide-react";
import { motion } from "motion/react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { ROUTES } from "../../config/site";
import { Link } from "../../router/Link";
import Reveal from "../ui/Reveal";
import SplitText from "../ui/SplitText";
import StoreBadge from "../ui/StoreBadge";
import { REVEAL, useDrift } from "../ui/scrollLinked";
import "./Pricing.css";

const PLANS = ["free", "plus", "pro"] as const;
const FEATURED = "plus";

/** The plans, on the same night ground as the sections around them. No prices anywhere; the App Store shows them. */
export default function Pricing() {
  const { t } = useTranslation("home");
  const grid = useRef<HTMLDivElement>(null);
  /* The featured plan rides a little higher than its neighbours as the row passes through the viewport. */
  const lift = useDrift(grid, REVEAL.drift / 2);
  return (
    <section className="price" id="plans" aria-labelledby="price-title">
      <div className="wrap">
        <Reveal as="p" className="eyebrow price__eyebrow">{t("pricing.eyebrow")}</Reveal>
        <SplitText id="price-title" className="price__title" text={t("pricing.title")} />
        <Reveal as="p" index={2} className="price__lead">{t("pricing.lead")}</Reveal>
        <div ref={grid} className="price__grid">
          {PLANS.map((plan, index) => {
            const items = t(`pricing.${plan}.items`, { returnObjects: true }) as string[];
            const isFeatured = plan === FEATURED;
            return (
              <motion.div key={plan} className="price__cell" style={isFeatured ? { y: lift } : undefined}>
                <Reveal as="article" index={index} data-spot className={isFeatured ? "plan plan--mid" : "plan"}>
                  <h3>{t(`pricing.${plan}.name`)}</h3>
                  <p className="plan__for">{t(`pricing.${plan}.for`)}</p>
                  <ul>
                    {items.map((item) => (
                      <li key={item}><Check size={18} aria-hidden="true" />{item}</li>
                    ))}
                  </ul>
                </Reveal>
              </motion.div>
            );
          })}
        </div>
        <Reveal as="p" className="price__fine">{t("pricing.fine")}</Reveal>
        <Reveal as="p" className="price__org">{t("pricing.org")} <Link to={ROUTES.enterprise}>{t("pricing.orgLink")}</Link></Reveal>
        <Reveal className="price__cta" index={1}><span className="price__magnet" data-magnetic><StoreBadge tone="light" /></span></Reveal>
      </div>
    </section>
  );
}

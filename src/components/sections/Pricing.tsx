import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import SplitText from "../ui/SplitText";
import StoreBadge from "../ui/StoreBadge";
import "./Pricing.css";

const PLANS = ["free", "plus", "pro"] as const;

/** Dawn: back to the light sky. No prices anywhere; the App Store shows them. */
export default function Pricing() {
  const { t } = useTranslation("home");
  return (
    <section className="price" id="plans" aria-labelledby="price-title">
      <div className="wrap">
        <p className="eyebrow price__eyebrow">{t("pricing.eyebrow")}</p>
        <SplitText id="price-title" className="price__title" text={t("pricing.title")} />
        <p className="price__lead">{t("pricing.lead")}</p>
        <div className="price__grid">
          {PLANS.map((plan) => {
            const items = t(`pricing.${plan}.items`, { returnObjects: true }) as string[];
            return (
              <article key={plan} data-spot className={plan === "plus" ? "plan plan--mid" : "plan"}>
                <h3>{t(`pricing.${plan}.name`)}</h3>
                <p className="plan__for">{t(`pricing.${plan}.for`)}</p>
                <ul>
                  {items.map((item) => (
                    <li key={item}><Check size={18} aria-hidden="true" />{item}</li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
        <p className="price__fine">{t("pricing.fine")}</p>
        <div className="price__cta"><span className="price__magnet" data-magnetic><StoreBadge /></span></div>
      </div>
    </section>
  );
}

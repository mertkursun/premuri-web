import { Ban, EyeOff, Globe, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ROUTES } from "../../config/site";
import SplitText from "../ui/SplitText";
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
  return (
    <section className="trust" id="privacy-facts" aria-labelledby="trust-title">
      <div className="wrap trust__inner">
        <div>
          <p className="eyebrow trust__eyebrow">{t("trust.eyebrow")}</p>
          <SplitText id="trust-title" className="trust__title" text={t("trust.title")} />
          <Link to={ROUTES.privacy} className="trust__link">{t("trust.link")}</Link>
        </div>
        <ul className="trust__list">
          {FACTS.map(({ id, Icon }) => (
            <li key={id}>
              <Icon size={22} aria-hidden="true" />
              <div><strong>{t(`trust.${id}.title`)}</strong><p>{t(`trust.${id}.body`)}</p></div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

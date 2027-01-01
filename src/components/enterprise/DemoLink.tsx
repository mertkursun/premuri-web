import { useTranslation } from "react-i18next";
import { demoLabel, type EnterpriseType } from "../../config/enterprise";
import { DEMO_ENTRY_PATH } from "../../console/routes/paths";

interface DemoLinkProps {
  /** "primary" is the filled button, "button" the outlined one, "note" a link with one line of explanation. */
  variant: "primary" | "button" | "note";
  /** The kind of organisation whose page this is; none on the general page. */
  type?: EnterpriseType;
}

/**
 * The way into the console demo (DESIGN-DEMO-ENTRY §6): a plain link to the console's own door, so the site never loads the
 * Supabase client. Drawn only when the build switches it on and the demo shows this kind of organisation (config/demoReady.ts).
 */
export default function DemoLink({ variant, type }: DemoLinkProps) {
  const { t } = useTranslation("enterprise");
  const label = demoLabel(type);
  if (!label) return null;
  if (variant !== "note") return <a className={variant === "primary" ? "ent__cta" : "ent__demo"} href={DEMO_ENTRY_PATH} data-track="enterprise_cta" data-track-cta="demo" data-track-place={variant === "primary" ? "hero" : "lead"}>{t(`demo.${label}`)}</a>;
  return (
    <p className="ent__demonote">
      <a href={DEMO_ENTRY_PATH} data-track="enterprise_cta" data-track-cta="demo" data-track-place="console">{t(`demo.${label}`)}</a>
      <span>{t("demo.note")}</span>
    </p>
  );
}

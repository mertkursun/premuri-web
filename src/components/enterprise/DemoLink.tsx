import { useTranslation } from "react-i18next";
import { isDemoEntryEnabled } from "../../config/publicEnv";
import { DEMO_ENTRY_PATH } from "../../console/routes/paths";

/**
 * The way into the console demo (DESIGN-DEMO-ENTRY §6): a plain link to the console's own door, so the site never loads the
 * Supabase client. Drawn only when the build switches it on; "button" sits beside the hero's request button, "note" under
 * the console cards with one line of explanation.
 */
export default function DemoLink({ variant }: { variant: "button" | "note" }) {
  const { t } = useTranslation("enterprise");
  if (!isDemoEntryEnabled()) return null;
  if (variant === "button") return <a className="ent__demo" href={DEMO_ENTRY_PATH}>{t("demo.cta")}</a>;
  return (
    <p className="ent__demonote">
      <a href={DEMO_ENTRY_PATH}>{t("demo.cta")}</a>
      <span>{t("demo.note")}</span>
    </p>
  );
}

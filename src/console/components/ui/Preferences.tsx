import { Moon, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LANGS, type Lang } from "../../../i18n";
import { useThemeState } from "../../hooks/themeContext";

/** TR | EN segment and the theme button (DESIGN-CONSOLE §8.1 form column top bar; also in the shell). */
export function Preferences({ tone = "surface" }: { tone?: "surface" | "rail" }) {
  const { t, i18n } = useTranslation("console");
  const { theme, toggle } = useThemeState();
  const current: Lang = i18n.language === "en" ? "en" : "tr";
  return (
    <div className={`pc-prefs pc-prefs--${tone}`}>
      <div className="pc-segment" role="group" aria-label={t("common.language")}>
        {LANGS.map((lang) => (
          <button
            key={lang}
            type="button"
            className="pc-segment__item"
            aria-pressed={current === lang}
            lang={lang}
            aria-label={lang === "tr" ? t("common.langTrFull") : t("common.langEnFull")}
            onClick={() => void i18n.changeLanguage(lang)}
          >
            {lang === "tr" ? t("common.langTr") : t("common.langEn")}
          </button>
        ))}
      </div>
      <button type="button" className="pc-icon-btn" aria-label={t("common.themeToggle")} title={t("common.themeToggle")} onClick={toggle}>
        {theme === "dark" ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
      </button>
    </div>
  );
}

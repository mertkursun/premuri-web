import { Moon, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useThemeState } from "../../console/hooks/themeContext";

export function ThemeButton() {
  const { t } = useTranslation();
  const { theme, toggle } = useThemeState();
  const Icon = theme === "dark" ? Sun : Moon;
  return (
    <button type="button" className="pc-icon-btn" aria-label={t("common.theme")} title={t("common.theme")} onClick={toggle}>
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}

import { LogOut, ScrollText } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { LogoMark } from "../../console/components/auth/LogoMark";

interface ShellProps {
  title: string;
  email: string;
  onSignOut: () => void;
  children: ReactNode;
}

/** The console's rail and top bar. Later slices add their pages to the rail. */
export function Shell({ title, email, onSignOut, children }: ShellProps) {
  const { t } = useTranslation();
  return (
    <div className="pc-shell">
      <a className="pc-skip" href="#pc-main">{t("common.skip")}</a>
      <aside className="pc-rail">
        <div className="pc-rail__brand">
          <LogoMark size={28} />
          <span className="pc-wordmark">
            {t("brand.name")} <span className="pc-wordmark__product">{t("brand.product")}</span>
          </span>
        </div>
        <nav className="pc-rail__nav" aria-label={t("nav.menu")}>
          <div className="pc-rail__section">
            <p className="pc-rail__heading">{t("nav.security")}</p>
            <ul>
              <li>
                <a className="pc-rail__item" href="/kayit" aria-current="page">
                  <span className="pc-rail__indicator" aria-hidden="true" />
                  <ScrollText size={18} aria-hidden="true" />
                  <span>{t("nav.audit")}</span>
                </a>
              </li>
            </ul>
          </div>
        </nav>
      </aside>
      <div className="pc-shell__body">
        <header className="pc-topbar">
          <h1 className="pc-topbar__title">{title}</h1>
          <div className="pc-topbar__end">
            <span className="pc-caption">{email}</span>
            <button type="button" className="pc-btn pc-btn--ghost pc-btn--sm" onClick={onSignOut}>
              <LogOut size={16} aria-hidden="true" />
              <span>{t("common.signOut")}</span>
            </button>
          </div>
        </header>
        <main className="pc-shell__main" id="pc-main">{children}</main>
      </div>
    </div>
  );
}

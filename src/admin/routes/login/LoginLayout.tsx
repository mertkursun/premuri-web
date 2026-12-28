import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { DoorRing } from "../../../console/components/auth/DoorRing";
import { LogoMark } from "../../../console/components/auth/LogoMark";

/** The console's night door and form column. The ring stands still here. */
export function LoginLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="pc-auth">
      <aside className="pc-door">
        <div className="pc-door__brand">
          <LogoMark size={28} />
          <span className="pc-wordmark">
            {t("brand.name")} <span className="pc-wordmark__product">{t("brand.product")}</span>
          </span>
        </div>
        <div className="pc-door__stage" aria-hidden="true">
          <DoorRing isBreathing={false} />
        </div>
        <div className="pc-door__copy">
          <p className="pc-door__slogan">{t("door.slogan")}</p>
          <p className="pc-door__sub">{t("door.sub")}</p>
        </div>
      </aside>
      <div className="pc-auth__column">
        <main className="pc-auth__main" id="pc-main">
          <div className="pc-auth__step">{children}</div>
        </main>
      </div>
    </div>
  );
}

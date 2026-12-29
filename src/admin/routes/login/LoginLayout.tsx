import { Pause, Play } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { DoorRing } from "../../../console/components/auth/DoorRing";
import { LogoMark } from "../../../console/components/auth/LogoMark";
import { useDoorMotion } from "../../../console/hooks/useDoorMotion";
import { SPRING } from "../../../console/motion";
import { ThemeButton } from "../../components/ThemeButton";

/** The console's sign-in page (NightDoor + AuthLayout): the breathing door narrows into the rail after sign-in. */
export function LoginLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { isBreathing, isPaused, canPause, togglePaused } = useDoorMotion();
  const MotionIcon = isPaused ? Play : Pause;
  return (
    <div className="pc-auth">
      <motion.aside className="pc-door" layoutId="pc-rail" transition={SPRING.door}>
        <div className="pc-door__brand">
          <LogoMark size={28} />
          <span className="pc-wordmark">
            {t("brand.wordmark")} <span className="pc-wordmark__product">{t("brand.wordmarkProduct")}</span>
          </span>
        </div>
        <div className="pc-door__stage" aria-hidden="true">
          <DoorRing isBreathing={isBreathing} />
        </div>
        <div className="pc-door__copy">
          <p className="pc-door__slogan">{t("door.slogan")}</p>
          <p className="pc-door__sub">{t("door.sub")}</p>
        </div>
        <div className="pc-door__foot">
          {canPause ? (
            <button type="button" className="pc-door__motion" onClick={togglePaused}>
              <MotionIcon size={16} aria-hidden="true" />
              <span>{t(isPaused ? "door.play" : "door.pause")}</span>
            </button>
          ) : null}
        </div>
      </motion.aside>
      <div className="pc-auth__column">
        <div className="pc-auth__bar">
          <div className="pc-prefs pc-prefs--surface"><ThemeButton /></div>
        </div>
        <main className="pc-auth__main" id="pc-main">
          <div className="pc-auth__step">{children}</div>
        </main>
      </div>
    </div>
  );
}

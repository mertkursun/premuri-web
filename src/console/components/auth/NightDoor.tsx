import { ArrowLeft, Pause, Play } from "lucide-react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { useDoorMotion } from "../../hooks/useDoorMotion";
import { SPRING } from "../../motion";
import { DoorRing } from "./DoorRing";
import { LogoMark } from "./LogoMark";
import { siteHref } from "../../routes/host";

/**
 * Gece kapısı (DESIGN-CONSOLE §8.1): dark in every theme. Only two focusable things: back to the site and the motion
 * switch. Shares `layoutId="pc-rail"` with the console rail, so a successful login narrows the door into the rail.
 */
export function NightDoor() {
  const { t } = useTranslation("console");
  const { isBreathing, isPaused, canPause, togglePaused } = useDoorMotion();
  return (
    <motion.aside className="pc-door" layoutId="pc-rail" transition={SPRING.door}>
      <div className="pc-door__brand">
        <LogoMark size={28} />
        <span className="pc-wordmark">
          {t("brand.name")} <span className="pc-wordmark__product">{t("brand.product")}</span>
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
        <a className="pc-door__back" href={siteHref("/")}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{t("door.backToSite")}</span>
        </a>
        {canPause ? (
          <button type="button" className="pc-door__motion" onClick={togglePaused}>
            {isPaused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
            <span>{isPaused ? t("door.play") : t("door.pause")}</span>
          </button>
        ) : null}
      </div>
    </motion.aside>
  );
}

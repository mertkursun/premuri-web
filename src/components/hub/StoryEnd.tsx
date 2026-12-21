import { ArrowDown, ArrowLeft, ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AreaId } from "../../config/areas";
import { openStory } from "../../router/history";
import { finishStory } from "../stories/storyFlow";
import { exitMap } from "./mapExit";
import { markSeen } from "./session";
import { nextArea } from "./world";
import "./exit.css";

/**
 * What closes a story when there is no live map to pull back to (reduced motion, no WebGL), as plain buttons: on to the next story,
 * down to the sections under the map, or back to the hub. The scroll leads nowhere here.
 */
export default function StoryEnd({ area }: { area: AreaId }) {
  const { t } = useTranslation("areas");
  const next = nextArea(area);
  const goNext = (to: AreaId): void => {
    markSeen(area);
    openStory(to);
  };
  const leave = (): void => {
    markSeen(area);
    exitMap();
  };
  return (
    <section className="mapback" aria-labelledby="mapback-title">
      <div className="wrap">
        <div className="mapback__inner">
          <h2 id="mapback-title" className="mapback__title">{t("hub.returnTitle")}</h2>
          <p className="mapback__lead">{t(next ? "hub.onwardLead" : "hub.returnLead")}</p>
          <div className="mapback__actions">
            {next ? <button type="button" className="mapback__link" onClick={() => goNext(next)}>{t("hub.nextStory", { name: t(`items.${next}.short`) })}<ArrowRight size={18} aria-hidden="true" /></button> : null}
            <button type="button" className="mapback__link" data-quiet={next !== null} onClick={leave}>{t("hub.exit")}<ArrowDown size={18} aria-hidden="true" /></button>
            <button type="button" className="mapback__link" data-quiet="true" onClick={() => finishStory(area)}><ArrowLeft size={18} aria-hidden="true" />{t("hub.backAria")}</button>
          </div>
        </div>
      </div>
    </section>
  );
}

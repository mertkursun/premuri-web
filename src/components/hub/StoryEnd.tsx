import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AreaId } from "../../config/areas";
import { finishStory } from "../stories/storyFlow";
import { nextArea } from "./world";
import "./exit.css";

/** What closes a story when there is no live map to pull back to (reduced motion, no WebGL): a plain way back to the hub. */
export default function StoryEnd({ area }: { area: AreaId }) {
  const { t } = useTranslation("areas");
  const next = nextArea(area);
  return (
    <section className="mapback" aria-labelledby="mapback-title">
      <div className="wrap">
        <div className="mapback__inner">
          <h2 id="mapback-title" className="mapback__title">{t("hub.returnTitle")}</h2>
          <p className="mapback__lead">{next ? t("hub.next", { name: t(`items.${next}.short`) }) : t("hub.returnLead")}</p>
          <button type="button" className="mapback__link" onClick={() => finishStory(area)}><ArrowLeft size={18} aria-hidden="true" />{t("hub.backAria")}</button>
        </div>
      </div>
    </section>
  );
}

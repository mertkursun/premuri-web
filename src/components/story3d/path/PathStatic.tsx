import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { viewBoxOf } from "../../hub/world";
import Hero from "../Hero";
import StopPanel from "../StopPanel";
import { HAZE_LINE, type Size } from "../scene/rig";
import PathMap from "./PathMap";
import { PREGNANCY_NS } from "./ns";
import { PATH_STOPS } from "./pathStops";
import { pathViewAt } from "./stones";

/** Reduced-motion and no-WebGL version of the pregnancy story: the same opening and stops as a plain page, a flat drawing per stop. */
export default function PathStatic() {
  const { t } = useTranslation(PREGNANCY_NS);
  const hero = useRef<HTMLElement>(null);
  const [size, setSize] = useState<Size | null>(null);
  useEffect(() => {
    const node = hero.current;
    if (!node) return undefined;
    const measure = (): void => setSize({ width: node.clientWidth, height: node.clientHeight });
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    measure();
    return () => observer.disconnect();
  }, []);
  /* The opening is drawn as the 3D camera frames it, under the same haze, so the text stands on the sky. */
  const view = size && size.width > 0 ? pathViewAt(0, size) : null;
  const haze = view ? ({ "--s3d-haze": `${view.haze * 100}%`, "--s3d-haze-end": `${(view.haze + HAZE_LINE.depth) * 100}%` } as CSSProperties) : undefined;
  return (
    <div className="s3d s3d--static s3d--path" id="story">
      <header className="s3d__intro" id="pregnancy" ref={hero}>
        {view && size ? <div className="s3d__placeholder" style={haze}><PathMap stop={null} viewBox={viewBoxOf(view, size)} className="s3dmap--fill" /></div> : null}
        <Hero isOn isPinned={false} ns={PREGNANCY_NS} />
      </header>
      {PATH_STOPS.map((stop) => (
        <section key={stop.id} className="s3d__stop" aria-labelledby={`s3d-${stop.id}`}>
          <PathMap stop={stop} />
          <StopPanel stop={stop} ns={PREGNANCY_NS} tag={stop.isAi ? t("aiTag") : undefined} isOn />
        </section>
      ))}
    </div>
  );
}

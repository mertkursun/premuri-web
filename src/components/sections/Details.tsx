import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import SplitText from "../ui/SplitText";
import { BleVisual, BabyVisual, CardVisual, CycleVisual, LangVisual, PregVisual, SummaryVisual } from "./detailVisuals";
import "./Details.css";

const TILES = [
  { id: "ble", Visual: BleVisual, wide: true },
  { id: "ai", Visual: SummaryVisual, wide: false },
  { id: "cycle", Visual: CycleVisual, wide: false },
  { id: "card", Visual: CardVisual, wide: true },
  { id: "baby", Visual: BabyVisual, wide: false },
  { id: "preg", Visual: PregVisual, wide: false },
  { id: "lang", Visual: LangVisual, wide: false },
] as const;

/** Seven small surfaces; each tile owns its own bit of motion instead of a shared card style. */
export default function Details() {
  const { t } = useTranslation("home");
  const isReduced = useReducedMotion();
  const grid = useRef<HTMLUListElement>(null);
  // Observe the grid (not the clipped tiles, which would never intersect).
  const isShown = useInView(grid, { once: true, amount: 0.12 });
  return (
    <section className="details" id="details" aria-labelledby="details-title">
      <div className="wrap">
        <p className="eyebrow details__eyebrow">{t("details.eyebrow")}</p>
        <SplitText id="details-title" className="details__title" text={t("details.title")} />
        <ul ref={grid} className="details__grid">
          {TILES.map(({ id, Visual, wide }, i) => (
            <motion.li
              key={id}
              className={wide ? "tile tile--wide" : "tile"}
              data-spot
              initial={isReduced ? false : { clipPath: "inset(100% 0 0 0 round 28px)" }}
              animate={isShown ? { clipPath: "inset(0% 0 0 0 round 28px)" } : undefined}
              transition={{ duration: 0.85, delay: (i % 3) * 0.1, ease: [0.2, 0, 0, 1] }}
            >
              <div className="tile__visual" aria-hidden="true"><Visual /></div>
              <div className="tile__body">
                <h3>{t(`details.${id}.title`)}</h3>
                <p>{t(`details.${id}.body`)}</p>
                <span className="tile__tag">{t(`details.${id}.tag`)}</span>
              </div>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  );
}

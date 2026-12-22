import { ArrowDown } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { scrollPageTo } from "../../hooks/useSmoothScroll";
import "./StoryNext.css";

/** Where in a stop's section the button lands: past the glide in, while the camera rests on it (see timeline.ts). */
const SETTLE_AT = 0.6;
/** A target this close ahead counts as reached already. */
const AHEAD = 0.05;
/** Within this many pixels of the page's end there is nothing left to scroll to. */
const AT_END_PX = 4;
/** Before this position the opening is on screen (it leaves by timeline.ts's INTRO_OUT): the button is the centred "scroll" pill. */
const OPENING_UNTIL = 0.15;

type Mode = "off" | "opening" | "stops";

interface Track { top: number; range: number; count: number }

function readTrack(): Track | null {
  const track = document.querySelector<HTMLElement>(".s3d .s3d__track");
  if (!track) return null;
  const count = track.querySelectorAll(".s3d__stop").length;
  const range = track.offsetHeight - window.innerHeight;
  if (count === 0 || range <= 0) return null;
  return { top: track.getBoundingClientRect().top + window.scrollY, range, count };
}

/** Position in section units (0 = opening, k = end of stop k), as the stories compute it. */
const posOf = ({ top, range, count }: Track): number => Math.min(1, Math.max(0, (window.scrollY - top) / range)) * count;

/** The next stop's resting point ahead of `pos`, or null on the last one. */
function nextTarget(pos: number, count: number): number | null {
  for (let stop = 1; stop <= count; stop += 1) {
    const target = stop - 1 + SETTLE_AT;
    if (target > pos + AHEAD) return target;
  }
  return null;
}

/**
 * The story's way down, there through the whole live story: on the opening a centred "scroll" pill at the foot of the screen, from the
 * first stop on a round button at the bottom right. Each press brings the next stop; after the last one, the story's end.
 */
export default function StoryNext() {
  const { t } = useTranslation("areas");
  const isReduced = useReducedMotion();
  const [mode, setMode] = useState<Mode>("off");

  useEffect(() => {
    const update = (): void => {
      const track = readTrack();
      if (!track) return setMode("off");
      if (posOf(track) < OPENING_UNTIL) return setMode("opening");
      /* On to the pull-out after the last stop. */
      setMode(window.scrollY < document.documentElement.scrollHeight - window.innerHeight - AT_END_PX ? "stops" : "off");
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const go = useCallback(() => {
    const track = readTrack();
    if (!track) return;
    const target = nextTarget(posOf(track), track.count);
    /* Past the last stop: on to the story's end (the pull-out back to the map). */
    const top = target === null ? document.documentElement.scrollHeight - window.innerHeight : track.top + (target / track.count) * track.range;
    scrollPageTo(top, Boolean(isReduced));
  }, [isReduced]);

  const isOpening = mode === "opening";
  const isStops = mode === "stops";
  return (
    <>
      <button type="button" className="storynext storynext--opening" data-on={isOpening} aria-hidden={!isOpening} tabIndex={isOpening ? 0 : -1} onClick={go}>
        <span>{t("hub.scrollStory")}</span>
        <span className="storynext__icon" aria-hidden="true"><ArrowDown size={20} strokeWidth={2.25} /></span>
      </button>
      <button type="button" className="storynext" data-on={isStops} aria-hidden={!isStops} tabIndex={isStops ? 0 : -1} aria-label={t("hub.nextStop")} onClick={go}>
        <ArrowDown size={22} strokeWidth={2.25} aria-hidden="true" />
      </button>
    </>
  );
}

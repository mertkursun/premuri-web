import { useRef } from "react";
import { useTranslation } from "react-i18next";
import Hero from "./Hero";
import StopPanel from "./StopPanel";
import type { SpecStop, StoryConfig } from "./storyConfig";

/** Reduced-motion and no-WebGL version of a SceneSpec story: the same hero and stops as a plain vertical page with a flat drawing per stop. */
export default function SpecStatic<Stop extends SpecStop>({ config }: { config: StoryConfig<Stop> }) {
  const { ns, stops, Placeholder, Map, neverLive, endings = [] } = config;
  const anchors: Partial<Record<string, string>> = config.anchors ?? {};
  const links: Partial<Record<string, string>> = config.links ?? {};
  const { t } = useTranslation(ns);
  const hero = useRef<HTMLDivElement>(null);
  return (
    <div className={`s3d s3d--static ${config.className}`} id="story">
      <header className="s3d__intro" ref={hero} id={config.introAnchor}>
        <Placeholder stage={hero} isHidden={false} />
        <Hero isOn isPinned={false} ns={ns} />
      </header>
      {stops.map((stop) => (
        <section key={stop.id} id={anchors[stop.id]} className={stop.isNight ? "s3d__stop s3d__stop--night" : "s3d__stop"} aria-labelledby={`s3d-${stop.id}`}>
          <Map stop={stop} />
          <StopPanel stop={stop} ns={ns} tag={stop.isAi ? t("aiTag") : undefined} isOn isLive={!neverLive.includes(stop.id)} isEnding={endings.includes(stop.id)} link={links[stop.id]} />
        </section>
      ))}
    </div>
  );
}

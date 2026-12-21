import { useRef } from "react";
import Hero from "./Hero";
import Placeholder from "./Placeholder";
import StaticMap from "./StaticMap";
import StopPanel from "./StopPanel";
import "./care/care.css";
import { STOPS } from "./stops";

/** Reduced-motion and no-WebGL version: the same hero and stops as a plain vertical page with a static map per stop. */
export default function StoryStatic() {
  const hero = useRef<HTMLDivElement>(null);
  return (
    <div className="s3d s3d--static s3d--care" id="story">
      <header className="s3d__intro" ref={hero}>
        <Placeholder stage={hero} isHidden={false} />
        <div className="s3d__dawn" aria-hidden="true"><span className="s3d__sun" /></div>
        <Hero isOn isPinned={false} />
      </header>
      {STOPS.map((stop) => (
        <section key={stop.id} className={stop.isNight ? "s3d__stop s3d__stop--night" : "s3d__stop"} aria-labelledby={`s3d-${stop.id}`}>
          <StaticMap stop={stop} />
          {/* The late-dose phone keeps its alert on the page: the cleared inbox says nothing by itself. */}
          <StopPanel stop={stop} isOn isLive={stop.id !== "late"} />
        </section>
      ))}
    </div>
  );
}

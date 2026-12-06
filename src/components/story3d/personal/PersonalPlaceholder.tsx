import { useEffect, useState, type RefObject } from "react";
import { frameFor, type Size } from "../scene/rig";
import { PERSONAL_BOUNDS, PERSONAL_MAX_ZOOM } from "./days";
import RingMap from "./RingMap";

/** Viewport of the opening shot in image-plane units, so the SVG lines up with the 3D camera. */
function openingViewBox(size: Size): string {
  const frame = frameFor(PERSONAL_BOUNDS, 0, size, PERSONAL_MAX_ZOOM);
  const [width, height] = [size.width / frame.zoom, size.height / frame.zoom];
  return [frame.cx - width / 2, -(frame.cy + height / 2), width, height].map((n) => n.toFixed(3)).join(" ");
}

interface PersonalPlaceholderProps {
  stage: RefObject<HTMLDivElement | null>;
  /** The WebGL scene is on screen: fade this out. */
  isHidden: boolean;
}

/** What the first viewport shows until the 3D chunk has loaded: the same shot as a flat SVG. */
export default function PersonalPlaceholder({ stage, isHidden }: PersonalPlaceholderProps) {
  const [size, setSize] = useState<Size | null>(null);
  useEffect(() => {
    const node = stage.current;
    if (!node) return undefined;
    const measure = () => setSize({ width: node.clientWidth, height: node.clientHeight });
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    measure();
    return () => observer.disconnect();
  }, [stage]);
  return (
    <div className="s3d__placeholder s3d__placeholder--plain" data-hidden={isHidden}>
      {size ? <RingMap stop={null} viewBox={openingViewBox(size)} className="ringmap--fill" /> : null}
    </div>
  );
}

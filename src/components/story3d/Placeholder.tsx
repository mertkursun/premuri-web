import { useEffect, useState, type CSSProperties, type RefObject } from "react";
import StaticMap from "./StaticMap";
import { HAZE_LINE, frameAt, isDesktop, type Size } from "./scene/rig";

/** Viewport of the opening shot in image-plane units, so the SVG lines up with the 3D camera pixel for pixel. */
function openingViewBox(size: Size): string {
  const frame = frameAt(0, size);
  const [width, height] = [size.width / frame.zoom, size.height / frame.zoom];
  return [frame.cx - width / 2, -(frame.cy + height / 2), width, height].map((n) => n.toFixed(3)).join(" ");
}

interface PlaceholderProps {
  stage: RefObject<HTMLDivElement | null>;
  /** The WebGL scene is on screen: fade this out. */
  isHidden: boolean;
}

/** What the first viewport shows until the 3D chunk has loaded: the same shot as a flat SVG, under the same haze. */
export default function Placeholder({ stage, isHidden }: PlaceholderProps) {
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
  if (!size || size.width === 0) return null;
  const line = (isDesktop(size) ? HAZE_LINE.desktop : HAZE_LINE.phone) * 100;
  return (
    <div className="s3d__placeholder" data-hidden={isHidden} style={{ "--s3d-haze": `${line}%`, "--s3d-haze-end": `${line + HAZE_LINE.depth * 100}%` } as CSSProperties}>
      <StaticMap stop={null} viewBox={openingViewBox(size)} className="s3dmap--fill" />
    </div>
  );
}

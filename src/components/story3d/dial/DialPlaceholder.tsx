import { useEffect, useState } from "react";
import type { Size } from "../scene/rig";
import type { PlaceholderProps } from "../storyConfig";
import DialMap from "./DialMap";
import { dialFrameAt } from "./framing";

/** The opening shot of the dial as a flat SVG lined up with the 3D camera, until the 3D chunk has loaded. */
export default function DialPlaceholder({ stage, isHidden }: PlaceholderProps) {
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
  if (!size) return <div className="s3d__placeholder s3d__placeholder--plain" data-hidden={isHidden} />;
  const frame = dialFrameAt(0, size);
  const [width, height] = [size.width / frame.zoom, size.height / frame.zoom];
  const viewBox = [frame.cx - width / 2, -(frame.cy + height / 2), width, height].map((n) => n.toFixed(3)).join(" ");
  return <div className="s3d__placeholder s3d__placeholder--plain" data-hidden={isHidden}><DialMap stop={null} viewBox={viewBox} className="dialmap--fill" /></div>;
}

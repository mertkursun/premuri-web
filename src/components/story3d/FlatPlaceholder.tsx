import { useEffect, useState, type ReactNode } from "react";
import { frameFor, type Size } from "./scene/rig";
import type { Bounds } from "./scene/view";
import type { PlaceholderProps } from "./storyConfig";

interface FlatPlaceholderProps extends PlaceholderProps {
  bounds: readonly Bounds[];
  maxZoom: number;
  /** Draws the opening shot for a viewBox that lines up with the 3D camera. */
  children: (viewBox: string) => ReactNode;
}

/** What the first viewport shows until the 3D chunk has loaded: the same shot as a flat SVG. */
export default function FlatPlaceholder({ stage, isHidden, bounds, maxZoom, children }: FlatPlaceholderProps) {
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
  const frame = frameFor(bounds, 0, size, maxZoom);
  const [width, height] = [size.width / frame.zoom, size.height / frame.zoom];
  const viewBox = [frame.cx - width / 2, -(frame.cy + height / 2), width, height].map((n) => n.toFixed(3)).join(" ");
  return <div className="s3d__placeholder s3d__placeholder--plain" data-hidden={isHidden}>{children(viewBox)}</div>;
}

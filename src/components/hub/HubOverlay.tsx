import type { Ref } from "react";
import type { AreaId } from "../../config/areas";
import type { BuildingShape, Vec3 } from "../story3d/scene/layout";
import { PITCH, toPlane } from "../story3d/scene/view";
import { HUB_HOUSES, HUB_ORDER, roofOf } from "./world";

/** Highlights drawn over the map, in the map's own coordinates: a glow under the houses of the area in focus, the care thread, a lamp on the houses already visited, a pulse under the house suggested next. */

const project = (point: Vec3): readonly [number, number] => { const [x, y] = toPlane(point); return [x, -y]; };
/** The care thread on the hub: from the mother's roof to each of the two other homes, as arcs. */
const ARC_LIFT = 5;
const [GRAN, ...OTHERS] = HUB_HOUSES.care.map(roofOf);
const CARE_ARCS = OTHERS.map((to) => {
  const mid: Vec3 = [(GRAN[0] + to[0]) / 2, Math.max(GRAN[1], to[1]) + ARC_LIFT, (GRAN[2] + to[2]) / 2];
  const [a, b, c] = [GRAN, mid, to].map((point) => project(point).map((n) => n.toFixed(2)).join(","));
  return `M${a} Q${b} ${c}`;
});

function Glow({ shape, className }: { shape: BuildingShape; className: string }) {
  const [cx, cy] = project([shape.x, shape.base, shape.z]);
  /* Around the footprint: half its diagonal, with a little room (same as the live map's rings, see hubMarks.ts). */
  const radius = (Math.hypot(shape.width, shape.depth) / 2) * 1.12;
  return <ellipse cx={cx} cy={cy} rx={radius} ry={radius * Math.sin(PITCH)} className={className} />;
}

interface HubOverlayProps { active: AreaId | null; seen: readonly AreaId[]; next?: AreaId | null; ref?: Ref<SVGSVGElement> }

export default function HubOverlay({ active, seen, next = null, ref }: HubOverlayProps) {
  return (
    <svg ref={ref} className="hub__overlay" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {HUB_ORDER.filter((area) => seen.includes(area) && area !== active).flatMap((area) => HUB_HOUSES[area].map((shape) => (
        <Glow key={`${area}:${shape.x}`} shape={shape} className="hub__seen" />
      )))}
      {next && next !== active ? (
        <g data-area={next}>{HUB_HOUSES[next].map((shape) => <Glow key={shape.x} shape={shape} className="hub__next" />)}</g>
      ) : null}
      {active ? (
        <g data-area={active}>
          {HUB_HOUSES[active].map((shape) => <Glow key={shape.x} shape={shape} className="hub__glow" />)}
          {active === "care" ? CARE_ARCS.map((d) => <path key={d} className="hub__thread" d={d} />) : null}
        </g>
      ) : null}
    </svg>
  );
}

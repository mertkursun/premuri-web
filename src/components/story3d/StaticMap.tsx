import type { ReactNode, Ref } from "react";
import { BUILDINGS, FILLERS, HUB_SIBLING, HUB_YOU, NEIGHBOUR, ROOF_RISE, buildingById, type BuildingShape, type Vec3 } from "./scene/layout";
import { KEY_BOUNDS } from "./scene/framing";
import { BUMPS, PATHS, PLATEAU_HEIGHT, SEA_LEVEL, TOWNS, coastAt, fromMap, groundY, samplePath } from "./scene/terrain";
import { THREADS, threadControl, threadPoint, type ThreadSpec } from "./scene/threads";
import { PITCH, toPlane } from "./scene/view";
import { KEY, type StopId, type StoryStop } from "./stops";
import "./StaticMap.css";

/** Static SVG drawing of the same region, framed per stop exactly as the 3D camera frames it. */

type Point = readonly [number, number];

const SHADE = "rgba(18, 21, 43, 0.14)";
const PULSE_AT = 0.55;
const VIEW_PAD = 0.6;
const FAR = 220;
const COAST_STEP = 4;
const PLATEAU = { top: 9.5, foot: 14, sides: 18 } as const;

/** Threads drawn at each stop; the ones listed in PULSING also carry a pulse. */
const CARE = ["you", "sibling", "family"] as const;
const SHOWN: Record<StopId, readonly string[]> = {
  dose: CARE, vitals: CARE, appt: [...CARE, "share", "call"], visit: [...CARE, "summary"], pharmacy: [...CARE, "medication"], duty: CARE, late: [...CARE, "call"],
  night: [...CARE, "call"], notes: CARE, tasks: [...CARE, "share"], closing: CARE,
};
const PULSING: Record<StopId, readonly string[]> = {
  dose: ["you", "sibling"], vitals: ["you", "sibling"], appt: ["share", "call"], visit: ["summary"], pharmacy: ["medication"], duty: ["family"], late: ["sibling", "call"],
  night: ["call"], notes: ["you", "sibling"], tasks: ["share"], closing: CARE,
};
const DUTY_STOPS: readonly StopId[] = ["duty", "late", "night", "notes", "tasks", "closing"];

/** SVG y grows downwards; the image plane's y grows upwards. */
const project = (point: Vec3): Point => {
  const [x, y] = toPlane(point);
  return [x, -y];
};
const points = (corners: readonly Vec3[]): string => corners.map((corner) => project(corner).map((n) => n.toFixed(2)).join(",")).join(" ");
/** Map point (plus a height) to world coordinates. */
const onMap = (u: number, v: number, y = 0): Vec3 => {
  const [x, z] = fromMap(u, v);
  return [x, y, z];
};
const onGround = (u: number, v: number): Vec3 => {
  const [x, z] = fromMap(u, v);
  return [x, Math.max(groundY(x, z), SEA_LEVEL), z];
};
const circle = (centre: readonly [number, number], radius: number, y: number): Vec3[] =>
  Array.from({ length: PLATEAU.sides }, (_, index) => {
    const angle = (index / PLATEAU.sides) * Math.PI * 2;
    return onMap(centre[0] + Math.cos(angle) * radius, centre[1] + Math.sin(angle) * radius, y);
  });

const LAND = points([
  ...Array.from({ length: (FAR * 2) / COAST_STEP + 1 }, (_, index) => onMap(-FAR + index * COAST_STEP, coastAt(-FAR + index * COAST_STEP))),
  onMap(FAR, -FAR), onMap(-FAR, -FAR),
]);
const SEA = points([onMap(-FAR, FAR), onMap(FAR, FAR), onMap(FAR, -FAR), onMap(-FAR, -FAR)]);
const PATH_LINES = PATHS.map((path) => ({ id: path.id, width: path.width, d: points(samplePath(path.points).map(([u, v]) => onGround(u, v))) }));
/* Far blocks and hills first, so nearer ones paint over them. */
const HILLS = BUMPS.toSorted((a, b) => a.v - b.v);
const BLOCKS: readonly BuildingShape[] = [...BUILDINGS, ...FILLERS].toSorted((a, b) => a.x + a.z - (b.x + b.z));

function Block({ shape, isLit }: { shape: BuildingShape; isLit: boolean }) {
  const { x, z, base, width, depth } = shape;
  const top = base + shape.height;
  const [x0, x1, z0, z1] = [x - width / 2, x + width / 2, z - depth / 2, z + depth / 2];
  const side: Vec3[] = [[x1, base, z1], [x1, base, z0], [x1, top, z0], [x1, top, z1]];
  const apex: Vec3 = [x, top + ROOF_RISE, z];
  const windowY = base + Math.min(1.2, shape.height - 0.35);
  const pane = Math.min(0.3, width * 0.14);
  return (
    <g>
      <polygon points={points([[x0, base, z1], [x1, base, z1], [x1, top, z1], [x0, top, z1]])} fill={shape.wall} />
      <polygon points={points(side)} fill={shape.wall} />
      <polygon points={points(side)} fill={SHADE} />
      <polygon points={points([[x0, top, z0], [x1, top, z0], [x1, top, z1], [x0, top, z1]])} fill={shape.roofColor} />
      {shape.roof === "pyramid" ? (
        <>
          <polygon points={points([[x0, top, z1], [x1, top, z1], apex])} fill={shape.roofColor} />
          <polygon points={points([[x1, top, z1], [x1, top, z0], apex])} fill={shape.roofColor} />
          <polygon points={points([[x1, top, z1], [x1, top, z0], apex])} fill={SHADE} />
        </>
      ) : null}
      <polygon
        className={isLit ? "s3dmap__window is-lit" : "s3dmap__window"}
        points={points([[x - pane, windowY - pane, z1], [x + pane, windowY - pane, z1], [x + pane, windowY + pane, z1], [x - pane, windowY + pane, z1]])}
      />
    </g>
  );
}

function ThreadPath({ spec, hasPulse }: { spec: ThreadSpec; hasPulse: boolean }) {
  const [from, mid, to] = [project(spec.from), project(threadControl(spec)), project(spec.to)];
  const d = `M${from[0].toFixed(2)},${from[1].toFixed(2)} Q${mid[0].toFixed(2)},${mid[1].toFixed(2)} ${to[0].toFixed(2)},${to[1].toFixed(2)}`;
  const pulse = project(threadPoint(spec, PULSE_AT));
  return (
    <g className="s3dmap__thread">
      <path d={d} className="s3dmap__glow" strokeWidth={spec.radius * 8} />
      <path d={d} strokeWidth={spec.radius * 2.8} />
      {hasPulse ? <circle cx={pulse[0]} cy={pulse[1]} r={0.6} className="s3dmap__pulse" /> : null}
    </g>
  );
}

/** Ellipse on the ground around a building: marks the stop's focus, or the house on duty. */
function GroundRing({ shape, className }: { shape: BuildingShape; className: string }) {
  const [cx, cy] = project([shape.x, shape.base, shape.z]);
  const radius = Math.max(shape.width, shape.depth) * 0.95;
  return <ellipse cx={cx} cy={cy} rx={radius} ry={radius * Math.sin(PITCH)} className={className} />;
}

function PhoneMark({ at }: { at: Vec3 }) {
  const [x, y] = project(at);
  return (
    <g transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}>
      <rect x={-0.8} y={-1.5} width={1.6} height={3} rx={0.32} className="s3dmap__phone" />
      <rect x={-0.55} y={-1} width={1.1} height={0.6} rx={0.12} className="s3dmap__row" />
    </g>
  );
}

interface StaticMapProps {
  /** The stop to draw; null draws the opening (morning, the care threads, nothing highlighted). */
  stop: StoryStop | null;
  /** Overrides the framing, e.g. to match the 3D camera pixel for pixel. Defaults to the stop's own framing. */
  viewBox?: string;
  className?: string;
  /** The map alone: no threads and no phones (the home page hub and the openings of the other stories). */
  isBare?: boolean;
  ref?: Ref<SVGSVGElement>;
  /** Drawn over the map, in its image-plane units (y down). */
  children?: ReactNode;
}

export default function StaticMap({ stop, viewBox, className = "", isBare = false, ref, children }: StaticMapProps) {
  const key = stop ? KEY[stop.id] : 0;
  const shown = stop ? SHOWN[stop.id] : CARE;
  const pulsing = stop ? PULSING[stop.id] : CARE;
  const focus = stop ? stop.focus : [];
  const isNight = stop?.isNight ?? false;
  /* At night the neighbour (an emergency contact) has heard too: their window is lit with the family's. */
  const lit = new Set<BuildingShape>([...focus.map((id) => buildingById(id)), ...(stop?.id === "night" ? [NEIGHBOUR] : [])]);
  const bounds = KEY_BOUNDS[key];
  const ownBox = [bounds.minX - VIEW_PAD, -bounds.maxY - VIEW_PAD, bounds.maxX - bounds.minX + VIEW_PAD * 2, bounds.maxY - bounds.minY + VIEW_PAD * 2].map((n) => n.toFixed(2)).join(" ");
  return (
    <svg ref={ref} className={`${isNight ? "s3dmap s3dmap--night" : "s3dmap"} ${className}`} viewBox={viewBox ?? ownBox} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <g className="s3dmap__world">
        <polygon points={SEA} className="s3dmap__sea" />
        <polygon points={LAND} className="s3dmap__ground" />
        {HILLS.map((bump) => (
          <g key={`${bump.u}:${bump.v}`}>
            <polygon points={points([onMap(bump.u - bump.radius, bump.v), onMap(bump.u, bump.v, bump.height), onMap(bump.u + bump.radius, bump.v)])} className="s3dmap__hill" />
            <polygon points={points([onMap(bump.u, bump.v), onMap(bump.u, bump.v, bump.height), onMap(bump.u + bump.radius, bump.v)])} fill={SHADE} />
          </g>
        ))}
        <polygon points={points(circle(TOWNS.hill, PLATEAU.foot, 0))} className="s3dmap__hill" />
        <polygon points={points(circle(TOWNS.hill, PLATEAU.top, PLATEAU_HEIGHT))} className="s3dmap__ground" />
        {PATH_LINES.map((path) => <polyline key={path.id} points={path.d} strokeWidth={path.width * 0.7} className={`s3dmap__path s3dmap__path--${path.id}`} />)}
      </g>
      {focus.map((id) => <GroundRing key={id} shape={buildingById(id)} className="s3dmap__focus" />)}
      {stop && DUTY_STOPS.includes(stop.id) ? <GroundRing shape={buildingById("sibling")} className="s3dmap__duty" /> : null}
      <g className="s3dmap__world">
        {BLOCKS.map((shape) => <Block key={`${shape.x}:${shape.z}`} shape={shape} isLit={isNight && lit.has(shape)} />)}
      </g>
      {isBare ? null : (
        <>
          {THREADS.filter((spec) => shown.includes(spec.id)).map((spec) => <ThreadPath key={spec.id} spec={spec} hasPulse={pulsing.includes(spec.id)} />)}
          <PhoneMark at={HUB_YOU} />
          <PhoneMark at={HUB_SIBLING} />
        </>
      )}
      {children}
    </svg>
  );
}

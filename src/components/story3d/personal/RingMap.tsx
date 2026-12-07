import type { Vec3 } from "../scene/layout";
import { toPlane } from "../scene/view";
import {
  CONTACTS, DAY_COUNT, FRONT, HOUSE, PAGE, PAGE_SIZE, PERSONAL_BOUNDS, RING_RADIUS, STEP, TILE, onRing, pageCell, tileAngle, toWorld,
} from "./days";
import { PERSONAL_KEY, type PersonalStop } from "./stops";
import "./RingMap.css";

/** Flat SVG drawing of the ring, framed per stop as the 3D camera frames it: the static story, the WebGL placeholder and the home card. */

const VIEW_PAD = 0.6;
const ARC_COUNT = 3;
const GROUND_STEPS = 48;
/** SVG y grows downwards; the image plane's y grows upwards. */
const project = (point: Vec3): string => {
  const [x, y] = toPlane(point);
  return `${x.toFixed(2)},${(-y).toFixed(2)}`;
};
const polygon = (points: readonly Vec3[]): string => points.map(project).join(" ");
const depth = (point: Vec3): number => toPlane(point)[1];

/** Top face of a day's tile for a ring turned by `turn`, raised by `lift`. */
function tileTop(day: number, turn: number, lift: number): Vec3[] {
  const angle = tileAngle(day);
  const [inner, outer, half] = [RING_RADIUS - TILE.across / 2, RING_RADIUS + TILE.across / 2, (STEP * 0.82) / 2];
  const y = TILE.height + lift;
  return [onRing(angle - half, inner, y), onRing(angle - half, outer, y), onRing(angle + half, outer, y), onRing(angle + half, inner, y)].map((point) => toWorld(point, turn));
}

const arcClass = (day: number): string => `ringmap__tile--arc${Math.min(ARC_COUNT, Math.floor(((day - 1) / DAY_COUNT) * ARC_COUNT) + 1)}`;
const GROUND = polygon(Array.from({ length: GROUND_STEPS }, (_, index) => onRing((index / GROUND_STEPS) * Math.PI * 2, RING_RADIUS + 3.4)));
const HALF = HOUSE.width / 2;
const ROOF = HALF + 0.25;
const FACES: readonly { id: string; points: Vec3[] }[] = [
  { id: "side", points: [[HALF, 0, -HALF], [HALF, 0, HALF], [HALF, HOUSE.height, HALF], [HALF, HOUSE.height, -HALF]] },
  { id: "front", points: [[-HALF, 0, HALF], [HALF, 0, HALF], [HALF, HOUSE.height, HALF], [-HALF, HOUSE.height, HALF]] },
  { id: "roof-side", points: [[ROOF, HOUSE.height, -ROOF], [ROOF, HOUSE.height, ROOF], [0, HOUSE.height + HOUSE.roof, 0]] },
  { id: "roof-front", points: [[-ROOF, HOUSE.height, ROOF], [ROOF, HOUSE.height, ROOF], [0, HOUSE.height + HOUSE.roof, 0]] },
];
const HOUSE_FACES = FACES.map((face) => ({ id: face.id, d: polygon(face.points) }));

const PAGE_RIGHT: Vec3 = [Math.SQRT1_2, 0, -Math.SQRT1_2];
const PAGE_AWAY: Vec3 = [-Math.SQRT1_2, 0, -Math.SQRT1_2];
const onPage = (centre: Vec3, right: number, away: number): Vec3 => [
  centre[0] + PAGE_RIGHT[0] * right + PAGE_AWAY[0] * away, centre[1], centre[2] + PAGE_RIGHT[2] * right + PAGE_AWAY[2] * away,
];
const square = (centre: Vec3, width: number, deep: number): string =>
  polygon([onPage(centre, -width / 2, -deep / 2), onPage(centre, width / 2, -deep / 2), onPage(centre, width / 2, deep / 2), onPage(centre, -width / 2, deep / 2)]);

interface RingMapProps {
  /** The stop to draw; null draws the opening (no day lit yet). */
  stop: PersonalStop | null;
  /** Overrides the framing, e.g. to match the 3D camera pixel for pixel. */
  viewBox?: string;
  className?: string;
}

export default function RingMap({ stop, viewBox, className = "" }: RingMapProps) {
  const key = stop ? PERSONAL_KEY[stop.id] : 0;
  const isSos = stop?.id === "sos";
  const isClosing = stop?.id === "closing";
  /* Both the SOS and the missed check-in reach the emergency contacts standing outside the ring. */
  const hasContacts = stop !== null && (isSos || stop.id === "checkin");
  /* The SOS stop ends one tile later, on the day "İyiyim" is marked. */
  const day = stop ? stop.day + (isSos ? 1 : 0) : 0;
  const turn = tileAngle(Math.max(1, day)) - FRONT;
  const bounds = PERSONAL_BOUNDS[key];
  const ownBox = [bounds.minX - VIEW_PAD, -bounds.maxY - VIEW_PAD, bounds.maxX - bounds.minX + VIEW_PAD * 2, bounds.maxY - bounds.minY + VIEW_PAD * 2].map((n) => n.toFixed(2)).join(" ");
  const tiles = Array.from({ length: DAY_COUNT }, (_, index) => index + 1)
    .map((tileDay) => ({ tileDay, top: tileTop(tileDay, turn, stop && !isClosing && tileDay === day ? TILE.lift : 0) }))
    .sort((a, b) => depth(b.top[0]) - depth(a.top[0]));
  const source = toWorld(onRing(tileAngle(stop?.day ?? 1), RING_RADIUS, TILE.height), turn);
  return (
    <svg className={`${stop?.isNight ? "ringmap ringmap--night" : "ringmap"} ${className}`} viewBox={viewBox ?? ownBox} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <polygon points={GROUND} className="ringmap__ground" />
      {isClosing ? (
        <g>
          <polygon points={square([0, PAGE.y, 0], PAGE_SIZE.width, PAGE_SIZE.depth)} className="ringmap__page" />
          {tiles.map(({ tileDay }) => <polygon key={tileDay} points={square(pageCell(tileDay), PAGE.tile, PAGE.tileDepth)} className={`ringmap__tile is-lit ${arcClass(tileDay)}`} />)}
        </g>
      ) : (
        <g>
          {tiles.filter(({ top }) => depth(top[0]) > 0).map(({ tileDay, top }) => <Tile key={tileDay} tileDay={tileDay} top={top} day={day} isSos={isSos} />)}
          {HOUSE_FACES.map((face) => <polygon key={face.id} points={face.d} className={`ringmap__house ringmap__house--${face.id}`} />)}
          {tiles.filter(({ top }) => depth(top[0]) <= 0).map(({ tileDay, top }) => <Tile key={tileDay} tileDay={tileDay} top={top} day={day} isSos={isSos} />)}
          {hasContacts ? [-1, 1].map((side) => {
            const contact = toWorld(onRing(tileAngle(stop.day) + side * CONTACTS.spread, CONTACTS.radius, 0.6), turn);
            return (
              <g key={side}>
                <polyline points={`${project(source)} ${project(contact)}`} className="ringmap__thread" />
                <circle cx={toPlane(contact)[0]} cy={-toPlane(contact)[1]} r={0.55} className="ringmap__contact" />
              </g>
            );
          }) : null}
        </g>
      )}
    </svg>
  );
}

function Tile({ tileDay, top, day, isSos }: { tileDay: number; top: Vec3[]; day: number; isSos: boolean }) {
  const isLit = tileDay <= day;
  const mark = isSos && tileDay === day ? " ringmap__tile--okay" : isSos && tileDay === day - 1 ? " ringmap__tile--alert" : "";
  const side = top.map(([x, , z]): Vec3 => [x, 0, z]);
  return (
    <g>
      <polygon points={polygon(side)} className="ringmap__side" />
      <polygon points={polygon(top)} className={`ringmap__tile ${arcClass(tileDay)}${isLit ? " is-lit" : ""}${mark}`} />
    </g>
  );
}

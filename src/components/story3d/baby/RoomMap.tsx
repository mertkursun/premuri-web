import type { Vec3 } from "../scene/layout";
import { toPlane } from "../scene/view";
import { BABY_BOUNDS, CHAIR, CRIB, GROWTH_POINTS, MOBILE, ROOM, RULER, WINDOW, chartPoint, onLeftWall, onRightWall } from "./room";
import { BABY_KEY, BABY_STOPS, type BabyStop } from "./stops";
import "./RoomMap.css";

/** Flat SVG drawing of the nursery, framed per stop as the 3D camera frames it: the static story, the WebGL placeholder and the home card. */

const VIEW_PAD = 0.5;
const H = ROOM.half;
/** SVG y grows downwards; the image plane's y grows upwards. */
const project = (point: Vec3): string => {
  const [x, y] = toPlane(point);
  return `${x.toFixed(2)},${(-y).toFixed(2)}`;
};
const polygon = (points: readonly Vec3[]): string => points.map(project).join(" ");
/** The three faces of a box that the camera sees (top, the +x side, the +z side). */
function box([x, y, z]: Vec3, [width, height, depth]: Vec3): { id: string; points: string }[] {
  const [x0, x1, y1, z0, z1] = [x - width / 2, x + width / 2, y + height, z - depth / 2, z + depth / 2];
  return [
    { id: "side", points: polygon([[x1, y, z0], [x1, y, z1], [x1, y1, z1], [x1, y1, z0]]) },
    { id: "front", points: polygon([[x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1]]) },
    { id: "top", points: polygon([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]) },
  ];
}
const FLOOR = polygon([[-H, 0, -H], [H, 0, -H], [H, 0, H], [-H, 0, H]]);
const LEFT_WALL = polygon([[-H, 0, -H], [-H, 0, H], [-H, ROOM.height, H], [-H, ROOM.height, -H]]);
const RIGHT_WALL = polygon([[-H, 0, -H], [H, 0, -H], [H, ROOM.height, -H], [-H, ROOM.height, -H]]);
const PANE = polygon([
  onRightWall(WINDOW.x - WINDOW.width / 2, WINDOW.bottom), onRightWall(WINDOW.x + WINDOW.width / 2, WINDOW.bottom),
  onRightWall(WINDOW.x + WINDOW.width / 2, WINDOW.bottom + WINDOW.height), onRightWall(WINDOW.x - WINDOW.width / 2, WINDOW.bottom + WINDOW.height),
]);
const RULER_LINE = polygon([onLeftWall(RULER.z, 0.2), onLeftWall(RULER.z, RULER.height + 0.2)]);
const CRIB_FACES = box([CRIB.at[0], CRIB.legs, CRIB.at[2]], [CRIB.width, CRIB.height - CRIB.legs, CRIB.length]);
const CHAIR_FACES = [...box([CHAIR.at[0], 0, CHAIR.at[2] - CHAIR.depth / 2 + 0.2], [CHAIR.width, CHAIR.back, 0.45]), ...box([CHAIR.at[0], 0, CHAIR.at[2] + 0.15], [CHAIR.width, CHAIR.seat, CHAIR.depth])];
const CURVE = polygon(GROWTH_POINTS.map((point) => chartPoint(point)));
const FIGURE_STEP = (Math.PI * 2) / BABY_STOPS.length;

interface RoomMapProps {
  /** The stop to draw; null draws the opening. */
  stop: BabyStop | null;
  /** Overrides the framing, e.g. to match the 3D camera pixel for pixel. */
  viewBox?: string;
  className?: string;
}

export default function RoomMap({ stop, viewBox, className = "" }: RoomMapProps) {
  const key = stop ? BABY_KEY[stop.id] : 0;
  const bounds = BABY_BOUNDS[key];
  const ownBox = [bounds.minX - VIEW_PAD, -bounds.maxY - VIEW_PAD, bounds.maxX - bounds.minX + VIEW_PAD * 2, bounds.maxY - bounds.minY + VIEW_PAD * 2].map((n) => n.toFixed(2)).join(" ");
  const hasChart = key >= BABY_KEY.growth;
  const figures = BABY_STOPS.map((item, index) => {
    const angle = Math.PI / 4 + (index - (key - 1)) * FIGURE_STEP;
    const isFront = index === key - 1;
    const at: Vec3 = [MOBILE.hub[0] + Math.cos(angle) * MOBILE.radius, MOBILE.hub[1] - MOBILE.drop - (isFront ? MOBILE.lower : 0), MOBILE.hub[2] + Math.sin(angle) * MOBILE.radius];
    return { id: item.id, isFront, at, top: [at[0], MOBILE.hub[1], at[2]] as Vec3 };
  });
  return (
    <svg className={`${stop?.isNight ? "roommap roommap--night" : "roommap"} ${className}`} viewBox={viewBox ?? ownBox} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <polygon points={LEFT_WALL} className="roommap__wall roommap__wall--left" />
      <polygon points={RIGHT_WALL} className="roommap__wall" />
      <polygon points={FLOOR} className="roommap__floor" />
      <polygon points={PANE} className="roommap__pane" />
      <polyline points={RULER_LINE} className="roommap__ruler" />
      {hasChart ? <polyline points={CURVE} className="roommap__curve" /> : null}
      {CRIB_FACES.map((face) => <polygon key={face.id} points={face.points} className={`roommap__crib roommap__face--${face.id}`} />)}
      {CHAIR_FACES.map((face, index) => <polygon key={index} points={face.points} className={`roommap__chair roommap__face--${face.id}`} />)}
      {figures.map(({ id, isFront, at, top }) => (
        <g key={id}>
          <polyline points={`${project(top)} ${project(at)}`} className="roommap__cord" />
          <circle cx={toPlane(at)[0]} cy={-toPlane(at)[1]} r={isFront ? 0.42 : 0.26} className={isFront ? "roommap__figure is-front" : "roommap__figure"} />
        </g>
      ))}
    </svg>
  );
}

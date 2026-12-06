import { CatmullRomCurve3, Mesh, TubeGeometry, Vector3 } from "three";
import { GEO, glow, lit, part, type Stage } from "../../scene/kit";
import { eventProgress, ramp } from "../../timeline";
import { CHART, GROWTH_POINTS, RULER, chartPoint, onLeftWall } from "../room";
import { BABY_KEY, MOMENT } from "../stops";
import { GUIDE_COLOR, readRoomPalette } from "./colors";
import { HIDDEN } from "../../scene/facing";

const SEGMENTS = 36;
/** Reference lines of the chart (upper and lower), as age and height fractions. */
const GUIDES: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 0.26], [0.3, 0.56], [0.65, 0.8], [1, 0.95]],
  [[0, 0], [0.3, 0.24], [0.65, 0.44], [1, 0.58]],
];
const tube = (points: readonly (readonly [number, number])[], radius: number, color: string): Mesh<TubeGeometry> =>
  new Mesh(new TubeGeometry(new CatmullRomCurve3(points.map((point) => new Vector3(...chartPoint(point)))), SEGMENTS, radius, 5), glow(color));

/**
 * Month 6: marks collect on the wall ruler and the growth chart draws beside it: two reference lines, the readings
 * and the baby's own line through them. The first mark arrives a stop earlier, read off the vaccine card. They stay.
 */
export function addGrowth(stage: Stage): void {
  const palette = readRoomPalette();
  const marks = GROWTH_POINTS.map((_, index) => part(GEO.box, glow(palette.area), { at: onLeftWall(RULER.z, 1.7 + index * 0.52, 0.09), scale: [0.04, 0.09, RULER.width + 0.16] }));
  const dots = GROWTH_POINTS.map((point) => part(GEO.orb, glow(palette.area), { at: chartPoint(point, 0.1), scale: 0.11 }));
  const guides = GUIDES.map((points) => tube(points, 0.025, GUIDE_COLOR));
  const line = tube(GROWTH_POINTS, 0.055, palette.blue);
  const total = line.geometry.index?.count ?? 0;
  const axes = [
    part(GEO.box, lit(GUIDE_COLOR), { at: onLeftWall(CHART.toZ + 0.1, CHART.bottom + CHART.height / 2, 0.04), scale: [0.03, CHART.height + 0.2, 0.03] }),
    part(GEO.box, lit(GUIDE_COLOR), { at: onLeftWall((CHART.fromZ + CHART.toZ) / 2, CHART.bottom - 0.1, 0.04), scale: [0.03, 0.03, CHART.toZ - CHART.fromZ + 0.2] }),
  ];
  stage.root.add(...marks, ...dots, ...guides, line, ...axes);
  stage.onFrame((pos) => {
    const fromCard = ramp(eventProgress(pos, BABY_KEY.vaccine), MOMENT.read + 0.1, MOMENT.read + 0.25);
    const event = eventProgress(pos, BABY_KEY.growth);
    const opened = ramp(pos, BABY_KEY.growth - 0.6, BABY_KEY.growth - 0.4);
    [...guides, ...axes].forEach((node) => { node.visible = opened > 0.5; });
    marks.forEach((mark, index) => {
      const shown = index === 0 ? fromCard : ramp(event, index * 0.09, index * 0.09 + 0.12);
      mark.visible = shown > HIDDEN;
      mark.scale.z = (RULER.width + 0.16) * Math.max(HIDDEN, shown);
    });
    dots.forEach((dot, index) => {
      const shown = ramp(event, 0.3 + index * 0.08, 0.38 + index * 0.08);
      dot.visible = shown > HIDDEN;
      dot.scale.setScalar(0.11 * Math.max(HIDDEN, shown));
    });
    const drawn = ramp(event, 0.5, 0.95);
    line.visible = drawn > HIDDEN;
    line.geometry.setDrawRange(0, Math.floor((total * drawn) / 6) * 6);
  });
}

import { Color, ExtrudeGeometry, Group, Mesh, MeshPhongMaterial, Shape, TorusGeometry, CylinderGeometry, CircleGeometry } from "three";
import { GEO, glow, group, part } from "../../scene/kit";
import { clamp01 } from "../../timeline";
import { DIAL, around } from "../world";
import { BEZEL_COLOR, DOT_COLOR, PLATE_COLOR, TRACK_COLOR, WELL_COLOR } from "./colors";
import { centrePrint, facePrint, type FaceLabel } from "./face";

/** One dial: plate, bezel, the segmented track, the dashed estimate, the marker with its hand and the number in the middle. */

export interface RingSpec {
  count: number;
  /** Colour stops of the lit arc, from the first segment to the last. */
  colors: readonly string[];
  /** Leading segments that can be drawn wider (the days of the period). */
  wideCount: number;
  labels: readonly FaceLabel[];
  dashColor: string;
  ink: string;
}

export interface RingState {
  /** Share of the turn that is lit (0 at the top, clockwise). */
  lit: number;
  marker: number;
  /** The leading segments are drawn wide. */
  isWide: boolean;
  /** Dashed estimate: its ends as shares of the turn and how much of it shows. */
  dash: readonly [number, number];
  dashAmount: number;
  numeral: string;
  unit: string;
  /** Extra glow on every lit segment (the dial is complete). */
  glow: number;
}

const TURN = Math.PI * 2;
const SEGMENT = { depth: 0.07, bevel: 0.028, gap: 0.016, rest: 0.03, lift: 0.045, pop: 0.1 } as const;
/** The dashed estimate: at most this many dashes, each about this long with this share of it drawn. */
const DASH = { most: 12, length: 0.3, drawn: 0.58, width: 0.3 } as const;
const DOTS = 72;
const shine = (color: string, shininess = 70): MeshPhongMaterial => new MeshPhongMaterial({ color, shininess, specular: "#5d6190" });

function sector(count: number, band: number): ExtrudeGeometry {
  const [inner, outer] = [DIAL.track - band / 2 + SEGMENT.bevel, DIAL.track + band / 2 - SEGMENT.bevel];
  const half = Math.PI / count - SEGMENT.gap;
  const shape = new Shape();
  shape.absarc(0, 0, outer, Math.PI / 2 + half, Math.PI / 2 - half, true);
  shape.absarc(0, 0, inner, Math.PI / 2 - half, Math.PI / 2 + half, false);
  shape.closePath();
  return new ExtrudeGeometry(shape, { depth: SEGMENT.depth, bevelEnabled: true, bevelThickness: SEGMENT.bevel, bevelSize: SEGMENT.bevel, bevelSegments: 2, curveSegments: 5 });
}

/** Colour at a share (0..1) of a list of stops. */
function mix(stops: readonly Color[], share: number): Color {
  const at = clamp01(share) * (stops.length - 1);
  const index = Math.min(stops.length - 2, Math.floor(at));
  return stops[index].clone().lerp(stops[index + 1], at - index);
}

export function buildRing(spec: RingSpec): { node: Group; update: (state: RingState, turn: number) => void } {
  const { count } = spec;
  const stops = spec.colors.map((color) => new Color(color));
  const track = new Color(TRACK_COLOR);
  const [narrow, wide] = [sector(count, DIAL.band), sector(count, DIAL.band * 1.38)];
  const segments = Array.from({ length: count }, (_, index) => {
    const own = mix(stops, index / (count - 1));
    const material = shine(TRACK_COLOR);
    const mesh = new Mesh(narrow, material);
    mesh.rotation.z = -((index + 0.5) / count) * TURN;
    return { mesh, material, own };
  });
  const plate = new Mesh(new CylinderGeometry(DIAL.plate, DIAL.plate, 0.4, 96).rotateX(Math.PI / 2), shine(PLATE_COLOR, 30));
  plate.position.z = -0.2;
  const bezel = new Mesh(new TorusGeometry(DIAL.plate, 0.14, 14, 120), shine(BEZEL_COLOR, 110));
  const well = new Mesh(new CircleGeometry(DIAL.well, 72), shine(WELL_COLOR, 20));
  well.position.z = 0.012;
  const wellRim = new Mesh(new TorusGeometry(DIAL.well, 0.035, 8, 96), shine(BEZEL_COLOR, 110));
  wellRim.position.z = 0.012;
  const centre = centrePrint(spec.ink);
  /* A ring of small dots under the bezel that turns with the scroll, like the bezel of a watch. */
  const dots = group(Array.from({ length: DOTS }, (_, index) => part(GEO.disc, glow(DOT_COLOR), { at: [...around(index / DOTS, DIAL.dots), 0.008], scale: index % 6 === 0 ? 0.045 : 0.026 })));
  const dashes = Array.from({ length: DASH.most }, () => part(GEO.box, glow(spec.dashColor), { scale: [0.2, DIAL.band * DASH.width, 0.04] }));
  const markerColor = glow(spec.colors[0], 0.3);
  const halo = part(GEO.disc, markerColor, { scale: 0.62 });
  const bead = group([part(GEO.orb, glow("#ffffff"), { scale: 0.15 }), part(GEO.ring, glow(spec.colors[0]), { scale: 0.2 })]);
  const hand = group([part(GEO.pyramid, shine(spec.ink), { at: [0, DIAL.well + 0.17, 0.05], scale: [0.2, 0.26, 0.07] })]);
  const node = group([plate, bezel, facePrint(count, spec.labels), dots, well, wellRim, centre.mesh, ...segments.map((segment) => segment.mesh), ...dashes, halo, bead, hand]);

  return {
    node,
    update(state, turn) {
      const at = state.marker * count - 0.5;
      const markerTint = mix(stops, state.marker);
      segments.forEach(({ mesh, material, own }, index) => {
        const fill = clamp01(state.lit * count - index);
        const active = fill > 0 ? Math.max(0, 1 - Math.abs(index - at)) : 0;
        material.color.lerpColors(track, own, fill);
        material.emissive.copy(own).multiplyScalar(fill * (0.1 + 0.3 * state.glow) + 0.34 * active);
        mesh.position.z = SEGMENT.rest + SEGMENT.lift * fill + SEGMENT.pop * active;
        const geometry = state.isWide && index < spec.wideCount && fill > 0 ? wide : narrow;
        if (mesh.geometry !== geometry) mesh.geometry = geometry;
      });
      const [from, to] = state.dash;
      const shown = Math.min(DASH.most, Math.max(2, Math.round(((to - from) * TURN * DIAL.track) / DASH.length)));
      const step = (to - from) / shown;
      dashes.forEach((dash, index) => {
        const share = from + (index + 0.5) * step;
        dash.visible = index < shown && state.dashAmount > 0.02;
        dash.position.set(...around(share, DIAL.track), 0.24);
        dash.rotation.z = -share * TURN;
        dash.scale.x = Math.max(0.01, step * TURN * DIAL.track * DASH.drawn * state.dashAmount);
      });
      const [x, y] = around(state.marker, DIAL.track);
      bead.position.set(x, y, 0.3);
      halo.position.set(x, y, 0.26);
      (halo.material as typeof markerColor).color.copy(markerTint);
      hand.rotation.z = -state.marker * TURN;
      dots.rotation.z = -turn;
      centre.set(state.numeral, state.unit);
    },
  };
}

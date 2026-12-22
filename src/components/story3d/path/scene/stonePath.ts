import { Color, InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Object3D, type BufferGeometry, type Material } from "three";
import { GEO, glow, group, part, type Stage } from "../../scene/kit";
import { STONE_COLOR, token } from "../../scene/palette";
import { eventProgress, ramp, stopPresence } from "../../timeline";
import { CHECKUP_AT, PATH_KEY, REGULAR_AT } from "../moments";
import { LAST_WEEKS, STONES, WEEKS, weekAt, weekPoint } from "../stones";
import { walk } from "../walk";

/**
 * The forty stepping stones of the pregnancy story, on the live map. They are part of the map's scene but belong to the story: they
 * rise out of the ground one after the other as the story comes on (door first) and sink again as it leaves. A stone is lit once its
 * week has come; check-up weeks are larger (they swell at the check-up stop); the stops' weeks are ringed; a lamp stands on the current week; the last stones
 * beat while labour is on, unevenly at first, then evenly.
 */
const SIZE = { stone: 0.66, checkup: 1, thick: 0.16, light: 0.4, ring: 0.62 } as const;
const LIFT = 0.05;
const SUNK = 0.5;
/** Shares of the story's arrival over which the stones come up: the last one starts at `spread`, each takes `each`. */
const RISE = { spread: 0.55, each: 0.45 } as const;
const HIDDEN = 0.01;
const FLAT = -Math.PI / 2;
const BEAT = { calm: 2.1, regular: 4.6, swell: 0.22 } as const;
/** The check-up stones swell a little while the check-up stop points them out. */
const CHECKUP_PULSE = { rate: 2.6, swell: 0.16 } as const;
const LAMP = { rise: 0.85, bob: 0.07, size: 0.17, ring: 0.5 } as const;

const dummy = new Object3D();
const NOWHERE = new Matrix4().makeScale(0, 0, 0);
/** The stones are drawn (as nothing) with the map's first frames, so their shaders are compiled then and not when the story opens. */
const WARM_FRAMES = 4;
function instanced(geometry: BufferGeometry, material: Material, count: number): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  /* Nothing of it shows yet (every stone is a point), but it is drawn with the map's first frames: see WARM_FRAMES. */
  for (let index = 0; index < count; index += 1) mesh.setMatrixAt(index, NOWHERE);
  return mesh;
}
function setAt(mesh: InstancedMesh, index: number, [x, y, z]: readonly [number, number, number], width: number, height: number, isFlat: boolean): void {
  dummy.position.set(x, y, z);
  dummy.rotation.set(isFlat ? FLAT : 0, 0, 0);
  if (isFlat) dummy.scale.set(width, width, 1);
  else dummy.scale.set(width, height, width);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
}

/** The contractions: an uneven swell at first, an even beat once they are regular; one stone after the other. */
function beatOf(time: number, order: number, regular: number): number {
  const uneven = Math.max(0, Math.sin(time * BEAT.calm + order * 1.3) * Math.sin(time * 0.83 + order));
  const even = Math.max(0, Math.sin(time * BEAT.regular - order * 0.9));
  return uneven * (1 - regular) + even * regular;
}

export function addStonePath(stage: Stage): void {
  const area = token("--area-pregnancy", stage.palette.thread);
  const [unlit, lit, mixed] = [new Color(STONE_COLOR), new Color(area), new Color()];
  const stops = STONES.filter((stone) => stone.isStop);
  const bodies = instanced(GEO.post, new MeshLambertMaterial({ flatShading: true }), WEEKS);
  const lights = instanced(GEO.disc, new MeshBasicMaterial({ color: stage.palette.lamp, toneMapped: false }), WEEKS);
  const rings = instanced(GEO.ring, new MeshBasicMaterial({ color: area, toneMapped: false }), stops.length);
  const halo = glow(stage.palette.lamp, 0.9);
  const lampRing = part(GEO.ring, halo, { turn: [FLAT, 0, 0], scale: LAMP.ring });
  const lamp = group([part(GEO.orb, glow(stage.palette.lamp), { at: [0, LAMP.rise, 0], scale: LAMP.size }), part(GEO.post, glow(stage.palette.lamp), { at: [0, LAMP.rise / 2, 0], scale: [0.04, LAMP.rise, 0.04] }), lampRing]);
  lamp.scale.setScalar(HIDDEN);
  STONES.forEach((_stone, index) => bodies.setColorAt(index, unlit));
  stage.root.add(bodies, lights, rings, lamp);
  let warming = WARM_FRAMES;

  stage.onFrame((_pos, time) => {
    const isOn = walk.share > HIDDEN;
    warming = Math.max(0, warming - 1);
    [bodies, lights, rings, lamp].forEach((node) => { node.visible = isOn || warming > 0; });
    if (!isOn) return;
    const week = weekAt(walk.pos);
    /* The last stones beat while labour is on: uneven as the stop opens, even once it has settled in. */
    const labour = stopPresence(walk.pos, PATH_KEY.labor);
    const regular = ramp(eventProgress(walk.pos, PATH_KEY.labor), REGULAR_AT - 0.2, REGULAR_AT);
    const pointed = stopPresence(walk.pos, PATH_KEY.checkups) * ramp(eventProgress(walk.pos, PATH_KEY.checkups), CHECKUP_AT - 0.1, CHECKUP_AT);
    let ring = 0;
    STONES.forEach((stone, index) => {
      /* Coming on, the door's stones are first; at the story's end the ones at the hospital are the last to go. */
      const order = index / (WEEKS - 1);
      const start = (walk.isHoming ? 1 - order : order) * RISE.spread;
      const up = ramp(walk.share, start, start + RISE.each);
      const shine = ramp(week, stone.week - 0.7, stone.week);
      const last = stone.week - (WEEKS - LAST_WEEKS);
      const beat = last > 0 ? labour * beatOf(time, last, regular) : 0;
      const pulse = stone.isCheckup ? pointed * CHECKUP_PULSE.swell * (0.5 + 0.5 * Math.sin(time * CHECKUP_PULSE.rate - order * 9)) : 0;
      const width = (stone.isCheckup ? SIZE.checkup : SIZE.stone) * up * (1 + beat * BEAT.swell + pulse);
      const [x, y, z] = stone.at;
      const top = y + LIFT - (1 - up) * SUNK;
      setAt(bodies, index, [x, top, z], width, SIZE.thick, false);
      bodies.setColorAt(index, mixed.copy(unlit).lerp(lit, Math.max(shine, beat * 0.6)));
      setAt(lights, index, [x, top + SIZE.thick / 2 + 0.012, z], width * SIZE.light * Math.max(shine, beat), 1, true);
      if (stone.isStop) {
        /* Sized for a check-up stone, so a small stop stone still gets a clear ring. */
        setAt(rings, ring, [x, top + 0.02, z], Math.max(width, SIZE.checkup * up) * SIZE.ring, 1, true);
        ring += 1;
      }
    });
    [bodies, lights, rings].forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; });
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    /* The lamp walks with the week; it comes up with the first stone and goes down with it. */
    const [x, y, z] = weekPoint(week);
    const stands = ramp(walk.share, 0.5, 0.95);
    lamp.position.set(x, y + LIFT + SIZE.thick + Math.sin(time * 2.4) * LAMP.bob * stands, z);
    lamp.scale.setScalar(Math.max(HIDDEN, stands));
    halo.opacity = 0.55 + 0.35 * Math.sin(time * 3.4);
  });
}

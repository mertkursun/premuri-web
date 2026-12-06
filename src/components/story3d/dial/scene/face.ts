import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from "three";
import { token } from "../../scene/palette";
import { DIAL, around } from "../world";
import { LABEL_COLOR } from "./colors";

/** The printed parts of a dial: tick marks and numbers on the plate, and the number with its unit in the middle. Drawn on 2D canvases. */

const FACE_PX = 1024;
const CENTRE_PX = 512;
/** Site font tokens: body text for the labels, the number face for the numeral. */
const bodyFont = (): string => token("--font-body", "Inter, system-ui, sans-serif");
const numeralFont = (): string => token("--font-num", "serif");

export interface FaceLabel { text: string; share: number }

function sheet(pixels: number, size: number, z: number): { mesh: Mesh; context: CanvasRenderingContext2D; texture: CanvasTexture } {
  const canvas = document.createElement("canvas");
  canvas.width = pixels;
  canvas.height = pixels;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas is not available");
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false, fog: false });
  material.addEventListener("dispose", () => texture.dispose());
  const mesh = new Mesh(new PlaneGeometry(size, size), material);
  mesh.position.z = z;
  return { mesh, context, texture };
}

/** Ticks at every segment edge and the numbers of the labelled segments, printed on the plate. */
export function facePrint(count: number, labels: readonly FaceLabel[]): Mesh {
  const { mesh, context, texture } = sheet(FACE_PX, DIAL.plate * 2, 0.006);
  const scale = FACE_PX / (DIAL.plate * 2);
  const draw = (): void => {
    context.clearRect(0, 0, FACE_PX, FACE_PX);
    context.save();
    context.translate(FACE_PX / 2, FACE_PX / 2);
    context.scale(scale, -scale);
    context.strokeStyle = LABEL_COLOR;
    context.lineCap = "round";
    Array.from({ length: count }, (_, index) => index / count).forEach((share, index) => {
      const isLong = labels.some((label) => Math.abs(label.share - share) < 0.5 / count) || index === 0;
      const [from, to] = [around(share, DIAL.ticks - (isLong ? 0.07 : 0.03)), around(share, DIAL.ticks + (isLong ? 0.07 : 0.03))];
      context.globalAlpha = isLong ? 0.9 : 0.45;
      context.lineWidth = isLong ? 0.035 : 0.022;
      context.beginPath();
      context.moveTo(...from);
      context.lineTo(...to);
      context.stroke();
    });
    context.restore();
    context.globalAlpha = 1;
    context.fillStyle = LABEL_COLOR;
    context.font = `600 ${Math.round(0.25 * scale)}px ${bodyFont()}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    labels.forEach(({ text, share }) => {
      const [x, y] = around(share, DIAL.labels);
      context.fillText(text, FACE_PX / 2 + x * scale, FACE_PX / 2 - y * scale);
    });
    texture.needsUpdate = true;
  };
  draw();
  /* The web font may arrive after the first frame: print again with it. */
  void document.fonts?.ready.then(draw);
  return mesh;
}

/** The number in the middle of the dial with its unit, redrawn only when either changes. */
export function centrePrint(ink: string): { mesh: Mesh; set: (numeral: string, unit: string) => void } {
  const { mesh, context, texture } = sheet(CENTRE_PX, DIAL.well * 2, 0.03);
  let shown = "";
  const draw = (numeral: string, unit: string): void => {
    context.clearRect(0, 0, CENTRE_PX, CENTRE_PX);
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    context.fillStyle = ink;
    context.font = `400 ${Math.round(CENTRE_PX * 0.5)}px ${numeralFont()}`;
    context.fillText(numeral, CENTRE_PX / 2, CENTRE_PX * 0.6);
    context.fillStyle = LABEL_COLOR;
    context.font = `600 ${Math.round(CENTRE_PX * 0.105)}px ${bodyFont()}`;
    context.fillText(unit, CENTRE_PX / 2, CENTRE_PX * 0.76);
    texture.needsUpdate = true;
  };
  let isFontReady = false;
  void document.fonts?.ready.then(() => { isFontReady = true; shown = ""; });
  return {
    mesh,
    set(numeral, unit) {
      const next = `${numeral}|${unit}|${isFontReady}`;
      if (next === shown) return;
      shown = next;
      draw(numeral, unit);
    },
  };
}

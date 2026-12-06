let cached: boolean | null = null;

/** True when the browser can create a WebGL context. Checked once; the probe context is released straight away. */
export function hasWebGL(): boolean {
  if (cached !== null) return cached;
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    cached = context !== null;
  } catch {
    cached = false;
  }
  return cached;
}

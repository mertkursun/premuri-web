/** Whole-number axis from zero: a clean step (1, 2, 5 × 10ⁿ) with at most `count` steps above zero. */
export function ticks(max: number, count: number): number[] {
  const rough = Math.max(max, 1) / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].map((factor) => factor * power).find((value) => value >= rough) ?? rough);
  const steps = Math.ceil(Math.max(max, 1) / step);
  return Array.from({ length: steps + 1 }, (_, i) => i * step);
}

/** Which of `length` labels are written so that each has `room` px; the last one always is. */
export function labelled(length: number, width: number, room = 64): number[] {
  const every = Math.max(1, Math.ceil((length * room) / Math.max(width, 1)));
  return Array.from({ length }, (_, i) => i).filter((i) => (length - 1 - i) % every === 0);
}

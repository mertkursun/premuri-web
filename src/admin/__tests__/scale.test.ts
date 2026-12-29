import { describe, expect, it } from "vitest";
import { labelled, ticks } from "../components/chart/scale";

describe("chart scale", () => {
  it.each([[0, 4, [0, 1]], [3, 4, [0, 1, 2, 3]], [63, 4, [0, 20, 40, 60, 80]], [27, 2, [0, 20, 40]], [1200, 4, [0, 500, 1000, 1500]]])(
    "covers %i in at most %i clean steps", (max, count, axis) => expect(ticks(max, count)).toEqual(axis));

  it("always writes the last label and leaves room between the others", () => {
    expect(labelled(30, 660)).toEqual([2, 5, 8, 11, 14, 17, 20, 23, 26, 29]);
    expect(labelled(12, 1000)).toHaveLength(12);
  });
});

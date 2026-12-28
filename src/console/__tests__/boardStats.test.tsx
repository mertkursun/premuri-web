import { render } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { BoardStats } from "../components/facility/BoardStats";
import type { UnitOverview } from "../types/facility";

const total: UnitOverview = { unitId: null, unitName: null, bedsUsable: 8, bedsOccupied: 5, bedsReserved: 1, bedsOutOfService: 0, residentsPresent: 4, staff: 2, onDuty: 2, openAlerts: 3 };

const tiles = (row: UnitOverview) => {
  const { container } = render(<BoardStats total={row} unitCount={2} hrefOf={(path) => path} />);
  return [...container.querySelectorAll("a")];
};

describe("BoardStats", () => {
  // Reduced motion: the figures are there at once, no counting to wait for.
  beforeAll(() => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: true, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  });

  it("shows six linked tiles with the summed figures", () => {
    const links = tiles(total);
    expect(links).toHaveLength(6);
    expect(links[1].textContent).toContain("63");
    expect(links[2].textContent).toContain("3");
    expect(links[5].getAttribute("data-tone")).toBe("warning");
  });

  it("drops the warning tone when nothing is open", () => {
    expect(tiles({ ...total, openAlerts: 0 })[5].getAttribute("data-tone")).toBeNull();
  });
});

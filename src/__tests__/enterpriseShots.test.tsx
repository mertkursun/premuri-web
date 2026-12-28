import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ShotImage from "../components/enterprise/ShotImage";
import { TYPE_PAGES } from "../components/enterprise/type/typePages";
import { SHOTS, shotImage, type ShotId } from "../config/enterpriseShots";
import i18n from "../i18n";

/** Lazy: only the names of what is in public/ are read. */
const onDisk = new Set(Object.keys(import.meta.glob("../../public/enterprise/**/*.webp", { query: "?url" })).map((path) => path.replace("../../public", "")));
const ids = Object.keys(SHOTS) as ShotId[];
const paths = [...new Set(ids.flatMap((id) => ["tr", "en"].map((lang) => shotImage(id, lang).src)))];

afterEach(cleanup);

describe("the screens for organisations", () => {
  it.each(paths)("has %s in public/", (path) => {
    expect(onDisk.has(path)).toBe(true);
  });

  it("shows the console in the visitor's language and the phones as they are", async () => {
    await i18n.changeLanguage("en");
    render(<><ShotImage id="careMar" alt="console" /><ShotImage id="staffRound" alt="phone" /></>);
    expect(screen.getByAltText("console").getAttribute("src")).toBe("/enterprise/en/console-care-mar.webp");
    expect(screen.getByAltText("phone").getAttribute("src")).toBe("/enterprise/app-staff-round.webp");
    cleanup();
    await i18n.changeLanguage("tr");
    render(<ShotImage id="careMar" alt="console" />);
    expect(screen.getByAltText("console").getAttribute("src")).toBe("/enterprise/console-care-mar.webp");
  });

  it("gives the nursing home its own bed map", () => {
    expect(TYPE_PAGES.nursingHome.shots.find(({ id }) => id === "beds")?.shot).toBe("nursingBeds");
    expect(TYPE_PAGES.careHome.shots.find(({ id }) => id === "beds")?.shot).toBe("careBeds");
  });
});

import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import enConsole from "../../i18n/locales/en/console.json";
import enFacility from "../../i18n/locales/en/consoleFacility.json";
import trConsole from "../../i18n/locales/tr/console.json";
import trFacility from "../../i18n/locales/tr/consoleFacility.json";
import { createFake } from "./fakeSupabase";
import { seedFacility } from "./facilityRows";

/* The vocabulary of a care home / nursing home on the shared pages: "Sakin" and "Personel", from one dictionary. */
let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");

type Tree = { [key: string]: string | Tree };
const leaves = (tree: Tree, prefix = ""): Record<string, string> =>
  Object.entries(tree).reduce<Record<string, string>>((all, [key, value]) => (typeof value === "string" ? { ...all, [`${prefix}${key}`]: value } : { ...all, ...leaves(value, `${prefix}${key}.`) }), {});
const variables = (text: string): string[] => [...text.matchAll(/\{\{\s*(\w+)/g)].map((match) => match[1] ?? "").sort();
const withoutVariables = (text: string): string => text.replace(/\{\{.*?\}\}/g, "");

const WORDS = { tr: { base: leaves(trConsole as Tree), facility: leaves(trFacility as Tree) }, en: { base: leaves(enConsole as Tree), facility: leaves(enFacility as Tree) } };

beforeEach(() => {
  fake = createFake();
  seedFacility(fake);
  fake.state.rpcs.org_seat_usage = () => [{ seat_limit: 20, seats_used: 7 }];
  fake.state.tables.org_member_invites_public = [];
});
afterEach(cleanup);

describe("the facility dictionary", () => {
  it("has the same keys in both languages", () => {
    expect(Object.keys(WORDS.en.facility).sort()).toEqual(Object.keys(WORDS.tr.facility).sort());
  });

  it.each(["tr", "en"] as const)("only rewords texts the console already has, with the same values in them (%s)", (lang) => {
    const { base, facility } = WORDS[lang];
    for (const [key, text] of Object.entries(facility)) {
      expect(typeof base[key], key).toBe("string");
      expect(variables(text), key).toEqual(variables(base[key] ?? ""));
    }
  });

  it("speaks of residents and staff, never of patients and carers", () => {
    for (const [key, text] of Object.entries(WORDS.tr.facility)) expect(withoutVariables(text), key).not.toMatch(/hasta(?!ne)|bakıcı/i);
    for (const [key, text] of Object.entries(WORDS.en.facility)) expect(withoutVariables(text), key).not.toMatch(/patient|carer|caregiver/i);
  });
});

describe("the shared pages of an organisation", () => {
  it("that runs a facility only speak the facility's words, and offer no monthly statement of home visits", async () => {
    fake.state.tables.org_patients = [];
    await renderConsole("/console/staff", "owner");
    expect(await screen.findByText("Bakım personeli koltuğu 7 / 20")).toBeTruthy();
    expect(screen.queryByText(/Bakıcı/)).toBeNull();
    cleanup();
    await renderConsole("/console/reports", "owner");
    expect(await screen.findByRole("heading", { name: "Sakin aylık durum raporu" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Aylık hizmet dökümü" })).toBeNull();
  });

  it("with a facility and patients at home keep the home care words and the statement", async () => {
    await renderConsole("/console/staff", "owner");
    expect(await screen.findByText("Bakıcı koltuğu 7 / 20")).toBeTruthy();
    cleanup();
    await renderConsole("/console/reports", "owner");
    expect(await screen.findByRole("heading", { name: "Aylık hizmet dökümü" })).toBeTruthy();
  });

  it("without a facility read every text as before", async () => {
    seedFacility(fake, null);
    fake.state.tables.org_patients = [];
    await renderConsole("/console/staff", "owner");
    expect(await screen.findByText("Bakıcı koltuğu 7 / 20")).toBeTruthy();
    expect(screen.queryByText(/Bakım personeli/)).toBeNull();
  });
});

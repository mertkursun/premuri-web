import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import LegalPage from "../components/legal/LegalPage";
import { LEGAL } from "../config/legal";
import i18n from "../i18n";
import enPage from "../i18n/locales/en/enterprise.json";
import enKvkk from "../i18n/locales/en/kvkk.json";
import enPrivacy from "../i18n/locales/en/privacy.json";
import trPage from "../i18n/locales/tr/enterprise.json";
import trKvkk from "../i18n/locales/tr/kvkk.json";
import trPrivacy from "../i18n/locales/tr/privacy.json";

interface Section {
  id: string;
  title: string;
  body?: string[];
  list?: string[];
  table?: { head: string[]; rows: string[][] };
  after?: string[];
}
const LANGS = ["tr", "en"] as const;
type Lang = (typeof LANGS)[number];
const PRIVACY: Record<Lang, Section[]> = { tr: trPrivacy.sections, en: enPrivacy.sections };
const KVKK: Record<Lang, Section[]> = { tr: trKvkk.sections, en: enKvkk.sections };
const NOTICE: Record<Lang, string> = { tr: trPage.lead.notice, en: enPage.lead.notice };
const GROUPS_ID = "organization-groups";
const ORG_ID = "organizations";

const section = (sections: Section[], id: string): Section => {
  const found = sections.find((entry) => entry.id === id);
  if (!found) throw new Error(`Missing section ${id}`);
  return found;
};
const textOf = (entry: Section): string =>
  [...(entry.body ?? []), ...(entry.list ?? []), ...(entry.table?.rows.flat() ?? []), ...(entry.after ?? [])].join("\n");
const ids = (sections: Section[]): string[] => sections.map((entry) => entry.id);

afterEach(cleanup);

describe("the organisation texts of the privacy policy", () => {
  it("keeps the two languages on the same sections, in the same order", () => {
    expect(ids(PRIVACY.en)).toEqual(ids(PRIVACY.tr));
    expect(ids(KVKK.en)).toEqual(ids(KVKK.tr));
  });

  it("places both organisation sections right after the care group section", () => {
    const at = ids(PRIVACY.tr).indexOf("groups");
    expect(ids(PRIVACY.tr).slice(at + 1, at + 3)).toEqual([GROUPS_ID, ORG_ID]);
  });

  it.each([GROUPS_ID, ORG_ID])("has the same number of paragraphs in both languages for %s", (id) => {
    expect(section(PRIVACY.en, id).body).toHaveLength(section(PRIVACY.tr, id).body?.length ?? 0);
  });

  it.each([
    ["tr", ["veri sorumlusudur", "veri işleyen olarak", "Fabrica BT Danışmanlık Ltd. Şti.", "panelde gösterilmez", "5 yıl", "3 yıl", "90 gün", "İrlanda", "24 saat", "örnek verilerden", "12 ay", "koordinat saklanmaz", "pazarlama iletisi göndermeyiz"]],
    ["en", ["is the controller", "as a processor", "Fabrica BT Danışmanlık Ltd. Şti.", "are not shown in the panel", "5 years", "3 years", "90 days", "Ireland", "24 hours", "sample data only", "12 months", "coordinates are not stored", "do not send you marketing messages"]],
  ] as const)("states the facts the organisations section rests on in %s", (lang, facts) => {
    const text = textOf(section(PRIVACY[lang], ORG_ID));
    for (const fact of facts) expect(text).toContain(fact);
  });

  it.each(LANGS)("never says the console shows the family's emergency contacts in %s", (lang) => {
    const groups = textOf(section(PRIVACY[lang], GROUPS_ID));
    expect(groups).toContain(lang === "tr" ? "acil kişiler ve tıbbi kart panelde görünmez" : "emergency contacts and the medical card are not shown in the panel");
    const all = PRIVACY[lang].map(textOf).join("\n");
    expect(all).not.toMatch(/can see the name, relationship and phone number|acil kişilerinin adını, yakınlığını ve telefonunu görebilir/);
  });

  it.each(LANGS)("carries no invented company register number in %s", (lang) => {
    const text = [...PRIVACY[lang], ...KVKK[lang]].map(textOf).join("\n");
    expect(text).not.toMatch(/MERS[İI]S/i);
  });

  it.each(LANGS)("lists the organisation and request retention periods in %s", (lang) => {
    const privacy = textOf(section(PRIVACY[lang], "retention"));
    const kvkk = textOf(section(KVKK[lang], "retention"));
    for (const text of [privacy, kvkk]) {
      expect(text).toContain(lang === "tr" ? "ziyaretler 5 yıl" : "visits 5 years");
      expect(text).toContain(lang === "tr" ? "denetim kaydı 3 yıl" : "audit log 3 years");
      expect(text).toContain(lang === "tr" ? "12 ay" : "12 months");
    }
  });

  it.each(LANGS)("names the organisation as controller in the KVKK notice in %s", (lang) => {
    const text = textOf(section(KVKK[lang], "controller"));
    expect(text).toContain(lang === "tr" ? "Premuri veri işleyendir (m.12)" : "Premuri is the processor (art. 12)");
    expect(textOf(section(KVKK[lang], "categories"))).toContain(lang === "tr" ? "Kurumsal başvuru" : "Organization request");
  });
});

describe("the notice under the organisation request form", () => {
  it.each([
    ["tr", ["yalnız talebinizi yanıtlamak için", "12 ay", "izniniz olmadan pazarlama iletisi göndermeyiz", "2 gün"]],
    ["en", ["only to answer your request", "12 months", "without your permission", "2 days"]],
  ] as const)("says what is collected for, how long and that there is no marketing in %s", (lang, facts) => {
    for (const fact of facts) expect(NOTICE[lang]).toContain(fact);
    expect(NOTICE[lang]).toMatch(/<privacy>.+<\/privacy>/);
    expect(NOTICE[lang]).toMatch(/<kvkk>.+<\/kvkk>/);
  });
});

describe("the privacy page", () => {
  it.each(LANGS)("renders both organisation sections with a table of contents entry in %s", async (lang) => {
    await i18n.changeLanguage(lang);
    render(<LegalPage ns="privacy" />);
    const org = section(PRIVACY[lang], ORG_ID);
    const heading = await screen.findByRole("heading", { level: 2, name: org.title });
    expect(heading.closest("section")?.id).toBe(ORG_ID);
    const toc = within(screen.getByRole("navigation"));
    expect(toc.getByRole("link", { name: org.title }).getAttribute("href")).toBe(`#${ORG_ID}`);
    expect(toc.getByRole("link", { name: section(PRIVACY[lang], GROUPS_ID).title }).getAttribute("href")).toBe(`#${GROUPS_ID}`);
    const mail = within(heading.closest("section") as HTMLElement).getByRole("link", { name: LEGAL.email });
    expect(mail.getAttribute("href")).toBe(`mailto:${LEGAL.email}`);
  });
});

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../../i18n";
import en from "../../i18n/locales/en/console.json";
import tr from "../../i18n/locales/tr/console.json";
import { EMPTY_ORG_STATE, OrgContext } from "../auth/orgContext";
import { createFake } from "./fakeSupabase";
import { facilityRow, seedFacility } from "./facilityRows";
import { membership } from "./fixtures";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
const { AccountMenu } = await import("../components/shell/AccountMenu");

const trigger = () => screen.findByRole("button", { name: /^Kurum ve hesap/ });
const open = async () => {
  const button = await trigger();
  fireEvent.click(button);
  return { button, menu: within(await screen.findByRole("menu", { name: "Hesap" })) };
};

beforeEach(() => {
  fake = createFake();
  seedFacility(fake, null);
});
afterEach(cleanup);

describe("the account menu in the top bar", () => {
  it("is a closed menu button named after the organisation, at the end of the bar", async () => {
    await renderConsole("/console/nowhere");
    const button = await trigger();
    expect(button.getAttribute("aria-haspopup")).toBe("menu");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(button.getAttribute("aria-label")).toBe("Kurum ve hesap: Sarmaşık Evde Bakım");
    expect(document.querySelector(".pc-topbar__end")?.lastElementChild?.contains(button)).toBe(true);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("opens with the organisation, the signed-in address, the settings and the way out", async () => {
    await renderConsole("/console/nowhere");
    const { button, menu } = await open();
    expect(button.getAttribute("aria-expanded")).toBe("true");
    const panel = document.querySelector(".pc-account__panel") as HTMLElement;
    expect(within(panel).getByText("Sarmaşık Evde Bakım", { selector: ".pc-account__org" })).toBeTruthy();
    expect(within(panel).getByText("deniz@kurum.com.tr")).toBeTruthy();
    expect(menu.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Ayarlar", "Çıkış yap"]);
    expect(menu.getByRole("menuitem", { name: "Ayarlar" }).getAttribute("href")).toBe("/console/settings");
    /* One organisation: nothing to switch to. */
    expect(menu.queryByRole("menuitemradio")).toBeNull();
    expect(menu.queryByText("Kurum değiştir")).toBeNull();
  });

  it("shows the kind of a facility organisation in the button and in the menu", async () => {
    seedFacility(fake);
    fake.state.tables.org_facilities = [facilityRow({ kind: "rest_home", seen_deadline: "11:00:00", night_check_time: "23:00:00", module_overrides: {} })];
    await renderConsole("/console/nowhere");
    await waitFor(() => expect(document.querySelector(".pc-account__trigger .pc-orgkind")?.textContent).toBe("Kurum türü: Huzurevi"));
    await open();
    expect(document.querySelector(".pc-account__head .pc-orgkind .pc-tag")?.textContent).toBe("Huzurevi");
  });

  it("moves with the arrow keys, closes on Escape and gives the focus back", async () => {
    await renderConsole("/console/nowhere");
    const { button, menu } = await open();
    const [settings, signOut] = menu.getAllByRole("menuitem");
    await waitFor(() => expect(document.activeElement).toBe(settings));
    fireEvent.keyDown(settings as HTMLElement, { key: "ArrowDown" });
    expect(document.activeElement).toBe(signOut);
    fireEvent.keyDown(signOut as HTMLElement, { key: "ArrowDown" });
    expect(document.activeElement).toBe(settings);
    fireEvent.keyDown(settings as HTMLElement, { key: "End" });
    expect(document.activeElement).toBe(signOut);
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    expect(document.activeElement).toBe(button);
  });

  it("closes on a press outside", async () => {
    await renderConsole("/console/nowhere");
    await open();
    fireEvent.pointerDown(document.body);
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });

  it("has taken the organisation and the way out off the rail; the fold button stays", async () => {
    await renderConsole("/console/nowhere");
    await trigger();
    const rail = document.querySelector(".pc-rail") as HTMLElement;
    expect(rail.textContent).not.toContain("Sarmaşık Evde Bakım");
    expect(rail.textContent).not.toContain("deniz@kurum.com.tr");
    expect(within(rail).queryByText("Çıkış yap")).toBeNull();
    expect(within(rail).getByRole("button", { name: "Menüyü daralt" })).toBeTruthy();
  });
});

describe("the account menu by itself", () => {
  const selectOrg = vi.fn();
  const onSignOut = vi.fn();
  const mount = async (count: number) => {
    await i18n.changeLanguage("tr");
    const memberships = [membership({ role: "owner" }), membership({ memberId: "m2", orgId: "o2", orgName: "Çınar Huzurevi ve Yaşlı Bakım Merkezi Anonim Şirketi", role: "manager" })].slice(0, count);
    const selected = memberships[0] ?? null;
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <OrgContext value={{ ...EMPTY_ORG_STATE, status: "ready", memberships, selected, selectedOrgId: selected?.orgId ?? null, selectOrg }}>
          <AccountMenu email="deniz@kurum.com.tr" onSignOut={onSignOut} />
        </OrgContext>
      </QueryClientProvider>,
    );
  };
  beforeEach(() => {
    selectOrg.mockReset();
    onSignOut.mockReset();
  });

  it("calls the sign-out it was given and closes", async () => {
    await mount(1);
    const { menu } = await open();
    fireEvent.click(menu.getByRole("menuitem", { name: "Çıkış yap" }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });

  it("lists the organisations only when there are several, and switches", async () => {
    await mount(2);
    const { menu } = await open();
    expect(menu.getAllByRole("menuitemradio")).toHaveLength(2);
    expect(menu.getByRole("menuitemradio", { name: /Sarmaşık Evde Bakım/ }).getAttribute("aria-checked")).toBe("true");
    expect(menu.getByText("Kurum değiştir")).toBeTruthy();
    const other = menu.getByRole("menuitemradio", { name: /Çınar Huzurevi/ });
    expect(other.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(other);
    expect(selectOrg).toHaveBeenCalledWith("o2");
    expect(window.location.pathname).toBe("/console");
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });

  it("does nothing but close when the organisation chosen is the one in use", async () => {
    await mount(2);
    const { menu } = await open();
    fireEvent.click(menu.getByRole("menuitemradio", { name: /Sarmaşık Evde Bakım/ }));
    expect(selectOrg).not.toHaveBeenCalled();
  });

  it.each([["tr", tr], ["en", en]] as const)("has every text it shows in %s", (_lang, texts) => {
    const values = [texts.shell.accountMenu, texts.shell.account, texts.shell.orgList, texts.shell.orgSwitch, texts.shell.signOut, texts.menu.items.settings, texts.facility.orgKind.label, ...["owner", "manager", "coordinator"].map((role) => (texts.roles as Record<string, string>)[role]), ...["rest_home", "care_center", "mixed"].map((kind) => (texts.facility.orgKind as Record<string, string>)[kind])];
    expect(values.filter((value) => typeof value !== "string" || value === "")).toEqual([]);
  });
});

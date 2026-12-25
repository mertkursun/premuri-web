import { cleanup, createEvent, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake } from "./fakeSupabase";
import { alertRow, detailJson, memberRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, setWidth } = await import("./renderConsole");

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.rpcs.console_group_detail = ({ p_group_id }) => detailJson(String(p_group_id));
  fake.state.tables.org_alerts = [alertRow("1", "sos", "Hatice Yıldırım")];
  fake.state.tables.org_members = [memberRow("deniz", "owner")];
});
afterEach(() => {
  cleanup();
  setWidth(1440);
});

/* What the browser does on Escape in a modal dialog; jsdom does not. */
const escape = (dialog: HTMLElement) => fireEvent(dialog, createEvent("cancel", dialog, { cancelable: true }));
const gone = () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

describe("menu drawer below 1024 px", () => {
  const menuButton = () => screen.findByRole("button", { name: "Menü" });
  const openMenu = async (path = "/console/alerts") => {
    setWidth(1023);
    await renderConsole(path);
    const button = await menuButton();
    button.focus();
    fireEvent.click(button);
    return { button, drawer: screen.getByRole("dialog", { name: "Menü" }) };
  };

  it("is closed at first, after the skip link, and the wide window keeps its rail", async () => {
    setWidth(1023);
    await renderConsole("/console/alerts");
    const button = await menuButton();
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("navigation", { name: "Ana menü" })).toBeNull();
    expect(document.querySelector("a, button")?.textContent).toBe("İçeriğe geç");
    cleanup();
    setWidth(1024);
    await renderConsole("/console/alerts");
    expect(await screen.findByRole("navigation", { name: "Ana menü" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Menü" })).toBeNull();
  });

  it.each(["escape", "backdrop", "button"])("closes by %s and returns the focus", async (way) => {
    const { button, drawer } = await openMenu();
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(within(drawer).getByRole("link", { name: /^Uyarılar/ }).getAttribute("aria-current")).toBe("page");
    if (way === "escape") escape(drawer);
    else fireEvent.click(way === "backdrop" ? drawer : within(drawer).getByRole("button", { name: "Menüyü kapat" }));
    await gone();
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(button);
  });

  it("stays open for a click on its own surface", async () => {
    const { drawer } = await openMenu();
    fireEvent.click(within(drawer).getByRole("navigation"));
    expect(screen.getByRole("dialog", { name: "Menü" })).toBe(drawer);
  });

  it("closes on navigation and moves the focus to the new page's heading", async () => {
    const { drawer } = await openMenu();
    fireEvent.click(within(drawer).getByRole("link", { name: "Personel" }));
    await gone();
    expect(window.location.pathname).toBe("/console/staff");
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1, name: "Personel" }));
  });

  it("closes when the current page is chosen again", async () => {
    const { button, drawer } = await openMenu();
    fireEvent.click(within(drawer).getByRole("link", { name: /^Uyarılar/ }));
    await gone();
    expect(document.activeElement).toBe(button);
  });
});

describe("alert detail", () => {
  const openAlert = async (width: number) => {
    setWidth(width);
    await renderConsole("/console/alerts");
    const row = await screen.findByRole("button", { name: /Açık SOS · Hatice/ });
    row.focus();
    fireEvent.click(row);
    await screen.findByText("Adrese 40 m");
    return row;
  };

  it.each(["escape", "backdrop", "button"])("is a drawer below 1280 px, closed by %s", async (way) => {
    const row = await openAlert(1279);
    const drawer = screen.getByRole("dialog", { name: "Uyarı ayrıntısı" });
    if (way === "escape") escape(drawer);
    else fireEvent.click(way === "backdrop" ? drawer : within(drawer).getByRole("button", { name: "Ayrıntıyı kapat" }));
    await gone();
    expect(window.location.search).toBe("");
    expect(document.activeElement).toBe(row);
  });

  it("stands beside the list from 1280 px; Escape inside closes it and returns the focus", async () => {
    const row = await openAlert(1280);
    expect(screen.queryByRole("dialog")).toBeNull();
    const close = screen.getByRole("button", { name: "Ayrıntıyı kapat" });
    close.focus();
    fireEvent.keyDown(close, { key: "Escape" });
    expect(screen.queryByText("Adrese 40 m")).toBeNull();
    expect(document.activeElement).toBe(row);
  });
});

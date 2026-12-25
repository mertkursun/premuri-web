/** E61: an address without a page, a page that cannot be drawn and the wait before the first page all say what happens. */
import { act, cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake } from "./fakeSupabase";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
const { AuthContext, SIGNED_OUT } = await import("../auth/authContext");
const { EMPTY_ORG_STATE, OrgContext } = await import("../auth/orgContext");
const { OrgArea } = await import("../routes/OrgArea");
const { PageBoundary } = await import("../routes/org/PageBoundary");

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("an address without a page", () => {
  it("says that there is no page, names it in the tab title and leads back to the overview", async () => {
    await renderConsole("/console/nope/deeper");
    expect(await screen.findByRole("heading", { level: 2, name: "Bu adreste bir sayfa yok" })).toBeTruthy();
    expect(screen.queryByText(/hazırlanıyor/)).toBeNull();
    expect(document.title).toBe("Sayfa bulunamadı · Sarmaşık Evde Bakım · Premuri Konsol");
    expect(screen.getByRole("link", { name: "Kurum paneline dön" }).getAttribute("href")).toBe("/console");
  });

  it("is the same for every console role", async () => {
    await renderConsole("/console/nope", "coordinator");
    expect(await screen.findByRole("heading", { level: 2, name: "Bu adreste bir sayfa yok" })).toBeTruthy();
  });
});

describe("a page that cannot be drawn", () => {
  it("leaves a message and a reload instead of an empty window", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const Broken = (): never => {
      throw new Error("chunk");
    };
    render(
      <PageBoundary>
        <Broken />
      </PageBoundary>,
    );
    expect(screen.getByRole("alert").textContent).toContain("Bu sayfa açılamadı");
    expect(screen.getByRole("button", { name: "Sayfayı yenile" })).toBeTruthy();
  });
});

describe("the wait before the first page", () => {
  it("announces loading and shows the spinner after the usual delay", () => {
    vi.useFakeTimers();
    window.history.replaceState({}, "", "/console");
    const view = render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthContext value={{ ...SIGNED_OUT, status: "signedIn", userId: "u-me", email: "deniz@kurum.com.tr", currentAal: "aal2", nextAal: "aal2" }}>
          <OrgContext value={{ ...EMPTY_ORG_STATE, status: "loading" }}>
            <OrgArea />
          </OrgContext>
        </AuthContext>
      </QueryClientProvider>,
    );
    expect(screen.getByRole("status").textContent).toBe("Yükleniyor…");
    expect(view.container.querySelector(".pc-spin")).toBeNull();
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(view.container.querySelector(".pc-spin")).not.toBeNull();
  });
});

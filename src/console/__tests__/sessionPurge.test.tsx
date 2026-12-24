import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../auth/AuthProvider";
import { AuthContext, SIGNED_OUT, useAuth } from "../auth/authContext";
import { OrgProvider } from "../auth/OrgProvider";
import { useOrg } from "../auth/orgContext";
import { IDLE_TIMEOUT_MS } from "../auth/useIdleTimeout";
import { clearFlash, showFlash, useFlash } from "../hooks/flash";
import { keys } from "../hooks/queryKeys";
import { abortInFlight, sessionFetch } from "../services/inFlight";
import { createFake } from "./fakeSupabase";
import { patientRow } from "./rows";

type Listener = (event: string, session: unknown) => void;
let emit: Listener = () => undefined;
let signOutCall: () => Promise<{ error: null }> = async () => ({ error: null });
let fake = createFake();
const auth = {
  onAuthStateChange: (listener: Listener) => {
    emit = listener;
    return { data: { subscription: { unsubscribe: () => undefined } } };
  },
  mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: "aal2", nextLevel: "aal2" } }) },
  signOut: () => signOutCall(),
};
vi.mock("../services/supabase", () => ({ getSupabase: () => Object.assign(fake.client, { auth }), ConsoleConfigError: class extends Error {} }));
const { renderConsole } = await import("./renderConsole");

const session = (id: string) => ({ user: { id, email: `${id}@kurum.com.tr` } });
const SECRET = [{ displayName: "Hatice Yıldırım" }];
let client = new QueryClient();
const inClient = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
const flash = () => renderHook(() => useFlash()).result.current;

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  fake = createFake();
  signOutCall = async () => ({ error: null });
  window.sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  clearFlash();
  vi.useRealTimers();
});

describe("a session that ends or changes hands", () => {
  const start = async () => {
    render(<AuthProvider><Who /></AuthProvider>, { wrapper: inClient });
    act(() => emit("INITIAL_SESSION", session("a")));
    await screen.findByText("user a");
    client.setQueryData(keys.patients("o1"), SECRET);
    showFlash("Hatice Yıldırım erişimi kapatıldı", { label: "Geri al", onAction: () => undefined });
  };
  function Who() {
    return <p>user {useAuth().userId ?? "none"}</p>;
  }

  it("drops cached data and messages on SIGNED_OUT, before anything else runs", async () => {
    await start();
    act(() => emit("SIGNED_OUT", null));
    expect(client.getQueryCache().getAll()).toEqual([]);
    expect(flash()).toBeNull();
  });

  it("drops them when another user takes over without a sign-out", async () => {
    await start();
    act(() => emit("SIGNED_IN", session("b")));
    expect(client.getQueryData(keys.patients("o1"))).toBeUndefined();
    expect(flash()).toBeNull();
  });

  it("keeps them when the same user's token is renewed", async () => {
    await start();
    act(() => emit("TOKEN_REFRESHED", session("a")));
    expect(client.getQueryData(keys.patients("o1"))).toEqual(SECRET);
    expect(flash()?.text).toMatch(/Hatice/);
  });

  it("does not let a late answer refill the cache", async () => {
    await start();
    let answer: (value: unknown) => void = () => undefined;
    const late = renderHook(() => useQuery({ queryKey: keys.staff("o1"), queryFn: () => new Promise((resolve) => { answer = resolve; }) }), { wrapper: inClient });
    expect(client.isFetching()).toBe(1);
    act(() => emit("SIGNED_OUT", null));
    late.unmount();
    await act(async () => answer(SECRET));
    expect(client.getQueryCache().getAll()).toEqual([]);
  });
});

describe("requests under way", () => {
  it("are aborted with the session, except those of Supabase Auth", async () => {
    const signals: (AbortSignal | null | undefined)[] = [];
    vi.stubGlobal("fetch", async (_url: unknown, init?: RequestInit) => (signals.push(init?.signal), new Response("[]")));
    const own = new AbortController();
    await sessionFetch("https://x.supabase.co/rest/v1/visits");
    await sessionFetch("https://x.supabase.co/rest/v1/visits", { signal: own.signal });
    await sessionFetch("https://x.supabase.co/auth/v1/logout?scope=local");
    abortInFlight();
    await sessionFetch("https://x.supabase.co/rest/v1/visits");
    vi.unstubAllGlobals();
    expect(signals.map((signal) => signal?.aborted)).toEqual([true, true, undefined, false]);
    expect(own.signal.aborted).toBe(false);
  });
});

describe("idle sign-out", () => {
  it("takes the page and its data away before the server has answered", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date("2026-12-23T09:00:00Z") });
    fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım")];
    signOutCall = () => new Promise(() => undefined);
    const view = await renderConsole("/console/patients");
    await screen.findAllByText("Hatice Yıldırım");
    showFlash("Hatice Yıldırım erişimi kapatıldı", { label: "Geri al", onAction: () => undefined });
    vi.setSystemTime(Date.now() + IDLE_TIMEOUT_MS);
    fireEvent.pointerMove(window);
    expect(document.body.textContent).not.toMatch(/Hatice/);
    expect(view.client.getQueryCache().getAll()).toEqual([]);
    expect(flash()).toBeNull();
  });
});

describe("switching the organization", () => {
  function Switch() {
    const org = useOrg();
    return <button type="button" onClick={() => org.selectOrg("o2")}>{org.selectedOrgId}</button>;
  }

  it("drops the data and messages of the organization left behind", async () => {
    window.sessionStorage.setItem("pc.org", "o1");
    client.setQueryData(keys.patients("o1"), SECRET);
    client.setQueryData(keys.patients("o2"), []);
    client.setQueryData(keys.policy(), "v1");
    showFlash("Hatice Yıldırım erişimi kapatıldı");
    render(<AuthContext value={SIGNED_OUT}><OrgProvider><Switch /></OrgProvider></AuthContext>, { wrapper: inClient });
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(screen.getByRole("button").textContent).toBe("o2"));
    expect(client.getQueryData(keys.patients("o1"))).toBeUndefined();
    expect(client.getQueryData(keys.patients("o2"))).toEqual([]);
    expect(client.getQueryData(keys.policy())).toBe("v1");
    expect(flash()).toBeNull();
  });
});

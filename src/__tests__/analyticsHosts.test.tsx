import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import "../i18n";
import { saveChoice } from "../analytics/consent";
import { initAnalytics, isAnalyticsAvailable, trackEvent, trackPageView } from "../analytics/ga4";
import ConsentBar from "../components/consent/ConsentBar";
import Footer from "../components/sections/Footer";

vi.mock("../config/site", async (original) => ({ ...(await original<typeof import("../config/site")>()), GA_MEASUREMENT_ID: "G-TEST123456" }));
afterEach(cleanup);

/* The test page runs on localhost: with a measurement ID and an accepted answer, still nothing may happen. */
describe("off the marketing host", () => {
  it("never sends a hit or writes a cookie, even with a measurement ID and consent", () => {
    const beacon = vi.fn(() => true);
    const fetchMock = vi.fn(() => Promise.resolve(new Response(null)));
    Object.defineProperty(navigator, "sendBeacon", { value: beacon, configurable: true });
    vi.stubGlobal("fetch", fetchMock);
    expect(window.location.hostname).toBe("localhost");
    expect(isAnalyticsAvailable()).toBe(false);
    initAnalytics();
    saveChoice("granted");
    trackPageView();
    trackEvent("store_click", { store: "app_store", place: "hub" });
    window.dispatchEvent(new Event("pagehide"));
    expect(beacon).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(document.cookie).toBe("");
    expect(document.querySelectorAll("script[src]")).toHaveLength(0);
    vi.unstubAllGlobals();
  });

  it("draws neither the consent bar nor the footer's way back to it", () => {
    render(<><ConsentBar /><Footer /></>);
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

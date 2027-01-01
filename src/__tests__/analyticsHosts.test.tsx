import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import "../i18n";
import { saveChoice } from "../analytics/consent";
import { initAnalytics, isAnalyticsAvailable, trackPageView } from "../analytics/gtag";
import ConsentBar from "../components/consent/ConsentBar";
import Footer from "../components/sections/Footer";

vi.mock("../config/site", async (original) => ({ ...(await original<typeof import("../config/site")>()), GA_MEASUREMENT_ID: "G-TEST123456" }));
afterEach(cleanup);

/* The test page runs on localhost: with a measurement ID and an accepted answer, still nothing may happen. */
describe("off the marketing host", () => {
  it("never loads analytics, even with a measurement ID and consent", () => {
    expect(window.location.hostname).toBe("localhost");
    expect(isAnalyticsAvailable()).toBe(false);
    initAnalytics();
    saveChoice("granted");
    trackPageView();
    expect(document.querySelector('script[src*="googletagmanager"]')).toBeNull();
    expect(window.dataLayer).toBeUndefined();
  });

  it("draws neither the consent bar nor the footer's way back to it", () => {
    render(<><ConsentBar /><Footer /></>);
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

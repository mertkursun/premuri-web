import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import "./renderConsole";
import ConsoleRoot from "../ConsoleRoot";

afterEach(cleanup);

it("sends no address of a console page to another site", async () => {
  window.history.replaceState({}, "", "/console/login");
  const view = render(<ConsoleRoot />);
  await waitFor(() => expect(document.head.querySelector('meta[name="referrer"]')?.getAttribute("content")).toBe("no-referrer"));
  view.unmount();
  expect(document.head.querySelector('meta[name="referrer"]')).toBeNull();
});

it("keeps every console address out of search results, and only while the console is open (E61)", async () => {
  window.history.replaceState({}, "", "/console/login");
  const view = render(<ConsoleRoot />);
  await waitFor(() => expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex, nofollow"));
  view.unmount();
  expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
});

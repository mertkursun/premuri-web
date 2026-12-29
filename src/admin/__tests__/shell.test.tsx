import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountMenu } from "../components/AccountMenu";
import { Rail } from "../components/Rail";
import { adminI18n } from "../i18n";

const show = (node: ReactNode) => render(<I18nextProvider i18n={adminI18n}>{node}</I18nextProvider>);

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

describe("Rail", () => {
  it("highlights only the current entry", () => {
    const { container } = show(<Rail section="/kurumlar" />);
    expect(container.querySelectorAll(".pc-rail__indicator")).toHaveLength(1);
    expect(screen.getByRole("link", { current: "page" }).textContent).toBe("Kurumlar");
  });

  it("folds, unfolds and remembers the choice", () => {
    const { container, unmount } = show(<Rail section="/" />);
    fireEvent.click(screen.getByRole("button", { name: "Menüyü daralt" }));
    expect(container.querySelector(".pc-rail--collapsed")).not.toBeNull();
    unmount();
    show(<Rail section="/" />);
    fireEvent.click(screen.getByRole("button", { name: "Menüyü genişlet" }));
    expect(screen.getByRole("button", { name: "Menüyü daralt" })).toBeTruthy();
  });
});

describe("AccountMenu", () => {
  it("opens, closes on Escape and signs out", () => {
    const onSignOut = vi.fn();
    show(<AccountMenu email="a@example.test" onSignOut={onSignOut} />);
    const trigger = screen.getByRole("button", { expanded: false });
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    fireEvent.keyDown(screen.getByRole("menuitem", { name: "Çıkış yap" }), { key: "Escape" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: "Çıkış yap" }));
    expect(onSignOut).toHaveBeenCalledOnce();
  });
});

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, fireEvent, render, screen } from "@testing-library/react";
import { MotionGlobalConfig } from "motion/react";
import i18n from "../../i18n";
import { AuthContext, SIGNED_OUT } from "../auth/authContext";
import { EMPTY_ORG_STATE, OrgContext } from "../auth/orgContext";
import { registerConsoleNs } from "../i18n/ns";
import { OrgArea } from "../routes/OrgArea";
import type { ConsoleRole, OrgMembership } from "../types/org";
import { membership } from "./fixtures";

registerConsoleNs();
MotionGlobalConfig.skipAnimations = true;

/* The pages load on demand. Transforming them is the runner's work, not the screen's: without this the first test of a file
   waits for the compiler inside its first `findBy`, and fails on a busy machine. */
await Promise.all(Object.values(import.meta.glob("../routes/org/*Page.tsx")).map((load) => load()));
/* An upper bound for a busy machine; a wait still ends as soon as its condition holds. */
configure({ asyncUtilTimeout: 5_000 });

/* jsdom has no layout: media queries answer for this width (`setWidth` before rendering). */
let width = 1440;
export const setWidth = (value: number): void => {
  width = value;
};
window.matchMedia = (media: string) => {
  const max = /max-width: (\d+)px/.exec(media)?.[1];
  return Object.assign(new EventTarget(), { matches: max !== undefined && width <= Number(max), media, onchange: null, addListener: () => undefined, removeListener: () => undefined });
};

/* jsdom has no modal dialogs. */
HTMLDialogElement.prototype.showModal = function showModal() {
  this.setAttribute("open", "");
};
HTMLDialogElement.prototype.close = function close() {
  this.removeAttribute("open");
};


/** The signed-in console at a path: guards, shell, live connection and page, as `ConsoleRoot` mounts them. */
export async function renderConsole(path: string, role: ConsoleRole = "owner", org: Partial<OrgMembership> = {}) {
  await i18n.changeLanguage("tr");
  window.history.replaceState({}, "", path);
  const selected = membership({ ...org, role });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <AuthContext value={{ ...SIGNED_OUT, status: "signedIn", userId: "u-me", email: "deniz@kurum.com.tr", currentAal: "aal2", nextAal: "aal2" }}>
        <OrgContext value={{ ...EMPTY_ORG_STATE, status: "ready", memberships: [selected], selected, selectedOrgId: selected.orgId }}>
          <OrgArea />
        </OrgContext>
      </AuthContext>
    </QueryClientProvider>,
  );
  return { ...view, client };
}

export const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
export const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

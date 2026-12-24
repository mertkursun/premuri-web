import type { Transition, Variants } from "motion/react";

/** Motion tokens of the console (DESIGN-CONSOLE §13.2, console-tokens.json › motion). Components use these names only. */
export const EASE_OUT = [0.2, 0, 0, 1] as const;
export const EASE_IN_OUT = [0.4, 0, 0.2, 1] as const;
export const DUR = { quick: 0.15, base: 0.22, enter: 0.3, exit: 0.15, ring: 0.6, tint: 1.2, draw: 1.2, breath: 6.4, door: 0.5 } as const;
export const DIST = { nudge: 4, page: 8, enter: 12, sheet: 24 } as const;
export const STAGGER = { tight: 0.03, door: 0.07, arc: 0.12 } as const;
export const SPRING = {
  snap: { type: "spring", duration: 0.25, bounce: 0 },
  layout: { type: "spring", duration: 0.3, bounce: 0 },
  door: { type: "spring", duration: 0.5, bounce: 0 },
} as const satisfies Record<string, Transition>;

export const BASE_TRANSITION: Transition = { duration: DUR.base, ease: EASE_OUT };

/** §13.4: only the content area enters; the old page leaves at once. */
export const pageEnter: Variants = {
  hidden: { opacity: 0, y: DIST.page },
  shown: { opacity: 1, y: 0, transition: { duration: DUR.base, ease: EASE_OUT } },
};

/** §13.13 form column: five parts, 70 ms apart, after 200 ms. */
export const doorForm: Variants = {
  hidden: {},
  shown: { transition: { staggerChildren: STAGGER.door, delayChildren: 0.2 } },
};
export const doorFormPart: Variants = {
  hidden: { opacity: 0, y: DIST.enter, filter: "blur(4px)" },
  shown: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: DUR.enter, ease: EASE_OUT } },
};

/** §13.13 step change: forward slides in from the end side, back from the start side. */
export const doorStep: Variants = {
  enter: (dir: number) => ({ opacity: 0, x: DIST.enter * dir }),
  center: { opacity: 1, x: 0, transition: { duration: DUR.enter, ease: EASE_OUT } },
  exit: (dir: number) => ({ opacity: 0, x: -DIST.enter * dir, transition: { duration: DUR.exit, ease: EASE_OUT } }),
};

/** Notices and banners: opacity + 4 px, no shake (§13.13 "Hata bildirimi"). */
export const noticeEnter: Variants = {
  hidden: { opacity: 0, y: -DIST.nudge },
  shown: { opacity: 1, y: 0, transition: { duration: DUR.quick, ease: EASE_OUT } },
};

/** Organization cards (§13.13). */
export const orgList: Variants = { hidden: {}, shown: { transition: { staggerChildren: STAGGER.door } } };
export const orgCard: Variants = {
  hidden: { opacity: 0, y: DIST.enter },
  shown: { opacity: 1, y: 0, transition: { duration: DUR.enter, ease: EASE_OUT } },
};

/** Rail items after the door has become the rail (§13.13, 800 ms). */
export const railItems: Variants = { hidden: {}, shown: { transition: { staggerChildren: STAGGER.tight } } };
export const railItem: Variants = {
  hidden: { opacity: 0 },
  shown: { opacity: 1, transition: { duration: DUR.quick, ease: EASE_OUT } },
};

/** §13.7 an alert that was let into the list, and §13.8 one that leaves it. */
export const feedRow: Variants = {
  hidden: { opacity: 0, y: -DIST.enter },
  shown: { opacity: 1, y: 0, transition: { duration: DUR.enter, ease: EASE_OUT } },
  gone: { opacity: 0, transition: { duration: DUR.exit, ease: EASE_OUT } },
};
/** §13.6 a number that changed. */
export const numberRoll: Variants = {
  hidden: { opacity: 0, y: DIST.page },
  shown: { opacity: 1, y: 0, transition: { duration: DUR.base, ease: EASE_OUT } },
  gone: { opacity: 0, y: -DIST.page, transition: { duration: DUR.exit, ease: EASE_OUT } },
};
/** §13.10 toast: from below, out the same way. */
export const toastEnter: Variants = {
  hidden: { opacity: 0, y: DIST.enter },
  shown: { opacity: 1, y: 0, transition: { duration: DUR.enter, ease: EASE_OUT } },
  gone: { opacity: 0, y: DIST.enter, transition: { duration: DUR.exit, ease: EASE_OUT } },
};
/** §13.10 the permanent side panel only fades when its content changes. */
/** §13.10 sheets: 24 px from their edge, quicker out than in. */
export const drawerEnd: Variants = {
  hidden: { opacity: 0, x: DIST.sheet },
  shown: { opacity: 1, x: 0, transition: { duration: DUR.enter, ease: EASE_OUT } },
  gone: { opacity: 0, x: DIST.sheet, transition: { duration: DUR.exit, ease: EASE_OUT } },
};
export const drawerTop: Variants = {
  hidden: { opacity: 0, y: -DIST.sheet },
  shown: { opacity: 1, y: 0, transition: { duration: DUR.enter, ease: EASE_OUT } },
  gone: { opacity: 0, y: -DIST.sheet, transition: { duration: DUR.exit, ease: EASE_OUT } },
};
export const panelFade: Variants = { hidden: { opacity: 0 }, shown: { opacity: 1, transition: { duration: DUR.quick, ease: EASE_OUT } } };

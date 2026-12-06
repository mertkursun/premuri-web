---
name: premuri-hub-world
description: Round 7 (2026-12-06) hub-and-spokes decisions for premuri-web — map hub home, launch/return mechanics, rejected alternatives
metadata:
  type: project
---

Home page is the map hub; each area is a house; stories live on their own routes and return to the hub by a scroll-driven pull-out.

**Why:** the user rejected chaining stories into one long scroll (too much scrolling before the rest of the home page) and later replaced the "Haritaya dön / Sıradaki" buttons with an automatic scroll-driven return. The hub must never trap or hijack scroll.

**How to apply:**
- Order is fixed: care, personal, cycle, pregnancy, baby. After cycle nothing is suggested (must not read as the way into pregnancy); pregnancy points at baby.
- Header is logo + TR/EN only (+ "← Harita" off-home). Do not bring back area links or a mobile menu.
- All framings come from `viewOf` in `src/components/hub/world.ts`; hub modules imported by `Hub.tsx` must stay three-free (only `HubCanvas`/`hubSpec` import three). See [[premuri-five-areas-ia]].
- Care shares ONE live map with the home page (2026-12-06, user-required: "the map's wholeness never disturbed"): `WorldStage` in `App.tsx`, `world.story` share, no View Transition, no flat map, no outro for care. The other four areas still use flight + View Transition + MapGate/MapExit until the user approves extending the pattern.
- Headless screenshots taken mid-scroll show a ~24px dark band and shifted fixed elements; DOM rects say nothing moved. Capture after the scroll settles.
- Known weak spots told to the coordinator: flat SVG map and WebGL map differ in palette (visible at both cuts); cycle home is a plain tower, no lit window; mobile launch from a list row has no flight.
- Verification: programmatic `scrollTo` works for `useScroll` here, but test the exit with real wheel events because Lenis keeps gliding (`jumpToTop` exists for that).

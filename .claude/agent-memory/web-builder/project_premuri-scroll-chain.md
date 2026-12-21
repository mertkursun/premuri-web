---
name: premuri-scroll-chain
description: Round 16 (2026-12-19) — scroll enters the stories one after the other, "Haritadan çık" in the nav; which earlier hub decisions this overrides
metadata:
  type: project
---

On the live map the scroll is the way into the stories and chains through all five areas; "Haritadan çık" in the nav bar leaves the map from anywhere. Mechanics and thresholds are in `docs/MOTION.md` Round 16.

**Why:** the owner found that visitors did not understand they had to click an area. This reverses three earlier decisions on purpose: "the hub never hijacks scroll / no chained stories" ([[premuri-hub-world]]), "no map button in the top bar during a story" ([[premuri-gate-and-reveals]]) and "nothing is offered after Döngü" (the brief said all five; the offer text only names the area, it was reported back as a point to confirm).

**How to apply:**
- Do not restore the click-only hub or the cycle exception unless the owner asks; do keep rows and houses as shortcuts.
- The wheel gate stays wheel-only; touch and narrow screens use the in-flow card at the hub's foot (native scroll, nothing prevented). Reduced motion / no WebGL must never take the scroll (buttons in `StoryEnd`).
- Once the visitor has left the map the chain is off for the visit; opening a story by hand turns it on again.
- A continuous wheel stream runs through the whole chain with about 1.5 s on the hub between stories: write browser tests with pauses, and check `history.state.story` rather than assuming which story is open.
- Verified headless (Chromium, swiftshader) with real wheel events and CDP touch gestures; real trackpad inertia and iOS Safari momentum were not.

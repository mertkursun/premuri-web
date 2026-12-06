---
name: premuri-home-story-decisions
description: Owner decisions of 2026-12-05 for premuri.app home page (3D story is the home page, "sen" voice, screen and claim rules)
metadata:
  type: project
---

On 2026-12-05 the owner decided: the scroll-driven 3D neighbourhood story IS the home page of premuri.app (old Hero / DayStory / ScrollClock / Details removed); the home page speaks in "sen" in Turkish while legal pages stay formal "siz".

**Why:** the story ("Aynı uygulama, iki kuşak") replaced the earlier "ring of a day" direction; the owner reviewed the prototype and promoted it.

**How to apply:**
- Every feature claim on the site must be confirmed first in `apps/premuri/docs/PRD.md`, `apps/premuri/CLAUDE.md` or the app's `lib/i18n/locales/*.json`. That repo is read-only for this agent.
- Phone screens are drawn in code with fictional data (see `docs/SCREEN-PARITY.md`); real captures in `raw-screens/` are reference only and are never committed.
- Product term is "durum raporu", never "doktor raporu"; app terms: "Bakım akışı", "Nöbet çizelgesi", "İyiyim" (EN "I'm okay"), "Fotoğrafla ekle".
- Missed check-in copy: the ladder goes to the group first, then emergency contacts in turn; do not claim the on-duty person is alerted first (that rule is for late doses).
- Related: [[premuri-web-verify-setup]]

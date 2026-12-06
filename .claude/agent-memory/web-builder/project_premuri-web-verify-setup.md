---
name: premuri-web-verify-setup
description: How to screenshot-verify premuri-web locally (dev server lock, Playwright without a project install)
metadata:
  type: project
---

Verifying premuri-web visually: the user usually has their own `vite` dev server running for this repo on http://localhost:5173, and Vite refuses a second one ("Found another Vite dev process", command lock). Use the running server; do not pass `--bypass-lock` or kill it.

Playwright is not a project dependency, but Chromium builds exist in `~/Library/Caches/ms-playwright/` (headless shell 1255 as of 2026-12-05). Install `playwright-core` in the session scratchpad and launch with `executablePath` pointing at that headless shell; WebGL works with `--use-angle=swiftshader --enable-unsafe-swiftshader`.

**Why:** the brief forbids installing browsers and the dev-server lock otherwise looks like a broken setup.
**How to apply:** scroll with `page.mouse.wheel` (Lenis runs on pointer devices), full-page screenshots of tall pages need `deviceScaleFactor: 1`.

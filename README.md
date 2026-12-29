# FEAST Prep

Unofficial practice app for the abilities behind ATC aptitude tests such as EUROCONTROL's FEAST:
mental arithmetic, spatial reasoning, memory, attention, planning and multitasking.
All exercises are original; the app does **not** reproduce FEAST test items and is not affiliated
with or endorsed by EUROCONTROL. For the real test format use the official FEAST training platform.

**Live:** https://kirjanovilja.github.io/feast-prep/ — works offline after the first visit
(iPhone: Safari → Share → Add to Home Screen). Progress is stored on the device only.

## Modules
- [x] Mental math — arithmetic, headings, speed/time/distance, clock times; sprint or fixed set; typed or multiple choice
- [x] Shapes & colours — pair or colour, sorting rules (first match wins, rules change), same/different, flash memory, count fast, colour clash
- [x] Spatial — fold the cube (all 11 nets), equal/unequal line figures, left/right from the figure's view
- [x] Memory — instrument readings, symbols kept through sums, spoken numbers (device voice), digit span
- [x] Radar — spot the conflict, distances & directions, heading & shortest turn, landing sequence, priority & route (the app's own stated rules)
- [x] Attention (real time) — vigilance, divided attention, multi-attention (shapes + sums + tones)

Learning tools: **pause** any drill (P / Esc) — every clock freezes, and "Show solution" reveals the answer
and explanation and sets that item aside (not scored). **Learn style** — no clock; after each answer you see
the solution and why, then continue when ready. Learn runs and runs with studied items don't set bests.

## Develop
No Node needed — vanilla JS, Python 3 build, headless Chrome for tests.

    python3 tools/build.py        # dist/feast-prep.html (single file) + docs/ (GitHub Pages site)
    python3 tools/test.py         # test suite in headless Chrome
    python3 tools/shots.py OUT    # iPhone-width screenshots
    python3 tools/icons.py        # regenerate home-screen icons (assets/)

Open `src/index.html` directly in a browser for development.
GitHub Pages serves the `docs/` folder of `main`.

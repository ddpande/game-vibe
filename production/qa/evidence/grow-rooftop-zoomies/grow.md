# Grow record: rooftop-zoomies

Grown 2026-12-27 from `prototypes/rooftop-zoomies/` at `8cb4ca2`, which is untouched.

| Step | What | Result |
|---|---|---|
| 1 Reference | The one-shot played twice, same seed and inputs, 3600 steps | exact yes |
| 2 Copy | Moved into Vite, still JavaScript; three.js 0.186.1 from npm; upgrade cards into `data/upgrades.json` | match yes |
| 3 TypeScript | Split into `src/game/` (rules, no browser) and view, screen, hud, audio, input | match yes, strict, no type errors |
| 4 Tests | 11 rule tests (Vitest), 2 browser tests (Playwright); the ram rule was broken once and its test failed | 13 passed |
| 5 Record | `npm run build`, `test-run.sh web`, `npm run smoke` | pass, `web:pass`, pass |

- Seen in: `typescript.png`, byte for byte the same picture as `reference.png`.
- The reference run ends in a loss 25 s into the night. A one-off extra comparison of the one-shot and the
  grown build, whole state every half second for 45 s, was also the same from 1:40 (raccoons, bin
  raccoons, hairball, yarn, meow) and from 4:22 (the King, Wrecking Yarn, the win), with extra health and a
  weakened King.
- NOT ASSESSED: sound (not heard), mouse steering under pointer lock, a full night at normal settings.
- Still `Loose`: nothing.

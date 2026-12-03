# Banshee

A ghost that fuzzes your web app, screams when it dies, and shrinks the 300-click rampage to the three steps that killed it. Banshee is a browser-side monkey tester with QuickCheck-style shrinking: a seeded generator drives a page with real DOM events, a detector stops at the first uncaught error, rejected promise, `console.error` or broken invariant, and a ddmin shrinker replays the trace against a reload-and-replay oracle until only the steps that still reproduce the failure remain. The result is a repro you can act on: a step list, a shareable URL, a JSON download and a ready-to-run Playwright test. Zero install, zero runtime dependencies, everything runs in the browser.

**Live demo:** https://yakubilik.github.io/banshee/ (GitHub Pages, built by `.github/workflows/pages.yml` with `BASE_PATH=/banshee/`).

![Banshee dashboard: seed 0xACE, TypeError at step 70, shrunk to 3 steps](docs/hero.png)

## Quickstart

```sh
pnpm install
pnpm dev          # or: pnpm --filter @banshee/site dev
```

Open `/` for the dashboard (the default target is `/haunted-house/`, a small shop with four planted bugs), pick a seed, press **Haunt**. When the ghost screams, press **Shrink**, then **Replay**, **Copy repro URL** or **Export Playwright test**. Query parameters for scripted runs: `?seed=0xACE&budget=300&pace=0&autohaunt=1&invariant=1&console=0&target=haunted-house/`. To haunt your own page, type its path into the **Target** field (or pass `?target=`; relative paths resolve against the dashboard URL, so the same value works at `/` and under `/banshee/`): the page runs in a same-origin iframe, so serve it from the same origin as the dashboard (a second Vite input, or proxy the dashboard into your dev server); other origins are refused with a message in the status line.

```sh
pnpm -r test      # 93 tests, including fast-check properties
pnpm -r typecheck
pnpm -r build     # static site in apps/site/dist
```

## How it works

1. **Haunt**: `createPrng(seed)` feeds `generateActions`, which collects every visible, enabled target not under `data-banshee-ignore` and emits clicks, typing (realistic and evil strings such as `-1`, `1e309`, `<script>`, 1000-character strings, RTL text), Tab/Enter/Escape and select changes. `dispatch` fires real events with the React/Vue-safe value-setter recipe and waits for `requestAnimationFrame` + `setTimeout(0)` after each action. It never leaves the origin, never opens `_blank`, never submits a form.
2. **Scream**: `createDetector(window)` listens for `error`, `unhandledrejection`, a patched `console.error`, and user invariants; the first counted failure stops the run and records the step.
3. **Shrink**: `shrink(actions, oracle)` first replays the full trace to confirm it reproduces, truncates to the shortest failing prefix by binary search, runs ddmin (Zeller), then a 1-minimality pass. The oracle reloads the target iframe and replays the candidate by selector; a missing target is skipped. On the planted checkout bug, seed `0xACE` goes from 70 steps to 3 in 46 replays.
4. **Repro**: the step list with human-readable labels, the stack, a URL with the trace base64url-encoded in the fragment (`/#r=…`), a JSON download, and a Playwright test. Replay always runs from the trace, never from the seed.

## Invariants API

Bugs that throw nothing need an invariant. A page declares them as `window.bansheeInvariants = [{ name, fn }]`; the Haunted House exposes `{ name: 'cart total ≥ 0', fn: () => cartTotal(state) >= 0 }`. In the dashboard, tick **Page invariants** and haunt again: the shop's `TOMB20` coupon drives the total to `-3.10` with no exception, and Banshee stops there. Expose the same array on your own page and every entry is checked after each action. Programmatically, with the core library:

```ts
import { createDetector } from '@banshee/core';

const d = createDetector(window);
d.start();
d.invariant('cart total >= 0', () => app.cartTotal() >= 0);
// after each action: d.setStep(i); ...dispatch...; d.checkInvariants(i)
```

An invariant failure is a `Failure` with `source: 'invariant'`; repro URLs carry the invariant names so a loaded repro replays under the same rules.

## Playwright export

**Export Playwright test** writes one line per step — `page.locator(selector).click()`, `bansheeType(page, selector, text)`, `.selectOption({ index })` or `.press(key)` — with the label as a comment, and asserts that no `pageerror` or `console.error` happened (plus the invariant, when one failed). `bansheeType` is a ten-line helper emitted into the file: it sets the value through the element's prototype setter and dispatches `input` and `change`, the same recipe the dispatcher uses, because Playwright's `fill()` refuses text like `"short"` on an `<input type="number">` and that is exactly what the monkey typed. Drop the file into your test directory; it stays red until the bug is fixed, then green with the same seed.

## Prior art and what is new here

Monkey testing is old: Steve Capps' Macintosh "Monkey" (1983) and gremlins.js (2013) in the browser; both find the crash and hand you a long, irreproducible log. Shrinking is old too: QuickCheck (1999) and Zeller's delta debugging (1999), but for pure functions, not a live DOM. Quickstrom (2020) brings property checking to web apps with LTL specs over WebDriver, and chaosbringer (2023) is a Playwright CLI with trace minimisation. Banshee's delta is modest and specific: in-browser with no install, a visual ghost cursor, an invariants API, a shareable repro URL, and a regression-test export, built on the three parts that make a DOM behave like a function for long enough to shrink: a seeded trace, a reload-and-replay harness, and a ddmin oracle.

## Built with Kiro

Every file in this repository was written by Kiro CLI. Ideation, review and orchestration (writing the prompts, running tests, reading diffs) were assisted by Claude; no repository content was written by another tool. Kiro ran headless (`kiro-cli chat --v3 --no-interactive --trust-all-tools`), mostly on `qwen3-coder-next`.

- `.kiro/specs/` — four specs in EARS form (`shrinker`, `generator`, `detector-and-trace`, `haunted-house`) with design docs that carry the fast-check correctness properties and the task lists Kiro ticked.
- `.kiro/steering/` — `product.md`, `tech.md`, `structure.md`, plus `dom-dispatch.md` and `shrinking.md` (file-matched to `packages/core/**`) with the exact event recipes and the ddmin algorithm.
- `.kiro/hooks/` — `core-property-tests.json` is a `PostToolUse` hook on the file-writing tools (`fs_write`, `fs_append`, `str_replace`, `delete_file`) that reads the hook JSON from stdin and, when the written path is under `packages/core/src` or `packages/core/test`, runs the fast-check property suite and streams the result back into Kiro's context; `stop-gate.json` is a `Stop` hook that runs `pnpm -r typecheck` and the property suite at the end of every turn and reports a red gate to the agent. (The first version of these hooks had `"timeout": 120000`, which Kiro reads as seconds, a glob matcher that never compiled as a regex, and no path scope; a judge-style review caught it.)
- `.kiro/agents/exorcist.md` — a custom agent that reads a Banshee repro and the app source and writes a diagnosis with a minimal patch under `docs/exorcisms/` (it may not touch app code); see `docs/exorcisms/price-typeerror.md`.
- `.kiro/settings/mcp.json` — the Playwright MCP server; `docs/mcp-smoke.md` records a run where Kiro opened the dashboard through `browser_*` tools, waited for the scream, clicked Shrink and reported the 3-step result.
- `power/banshee/` — a shippable Kiro power (Agent Plugins manifest, instructions, steering, a `haunt` skill and the Playwright MCP config); `kiro-cli powers install ./power/banshee`.

## License

MIT © 2026 Yakup Keskin
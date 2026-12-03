# Banshee conventions

Banshee (MIT) is a browser-side monkey tester with QuickCheck-style shrinking. Keep these rules when you add it to an app or act on a repro.

## Adding Banshee to an app
- The dashboard (`apps/site/index.html`) drives a target page in a same-origin `<iframe>`. The target comes from the **Target** field or `?target=` (default `/haunted-house/`); other origins are refused with a message. To haunt your own page, serve it from the same origin as the dashboard (a second Vite input, or proxy the dashboard into your dev server). Invariants are read from `window.bansheeInvariants`, an array of `{ name, fn }` the page exposes.
- Programmatic use (no dashboard) with `@banshee/core`, zero runtime dependencies, ESM and IIFE (`window.Banshee`) builds:
  1. `const d = createDetector(window); d.start();`
  2. `d.invariant('cart total >= 0', () => app.cartTotal() >= 0);`
  3. `const actions = generateActions(seed, document, budget);`
  4. For each action: `d.setStep(i); await dispatch(action, document); await settle(window); if (d.checkInvariants(i) || d.failures.length) break;`
  5. Save `{ version: 1, seed, url: location.pathname, actions: actions.slice(0, i + 1) }` with `serializeTrace`.
  6. Shrink with `shrink(trace.actions, oracle)` where the oracle reloads the page, replays the candidate with `replay(candidate, document, detector)` and resolves `true` when the same failure appears.
- Mark elements the ghost must not touch with `data-banshee-ignore` (for example a Reset button); mark Banshee's own UI with `data-banshee-ui`.
- The generator never leaves the origin, never opens `_blank`, never submits forms, and only targets visible, enabled elements.

## Determinism rules
- Replay from the trace, never regenerate from the seed: the trace is the truth, the seed is provenance.
- Each candidate replay starts from a fresh page load; a target missing during a shrunk replay is skipped, not an error.
- Dispatch with the real-event recipes (prototype value setter + `input` + `change` for typing; pointer/mouse/click sequence for clicks; `selectedIndex` + `input` + `change` for selects), all with `bubbles: true`.
- Wait for `requestAnimationFrame` + `setTimeout(0)` after every action.

## Reading a repro
- JSON shape: `{ trace: { version, seed, url, actions: [{ kind, selector, text?, index?, key? }] }, labels: string[], failure: { source, message, step, stack? }, shrunkFrom?, invariants?, consoleErrorCounts? }`.
- A repro URL carries the same object base64url-encoded in the fragment: `/#r=<payload>`; opening it in the dashboard loads the steps and offers Replay.
- Labels are recorded during the original run and may be stale after shrinking; the selector is authoritative.

## Turning a repro into a regression test
- The dashboard's "Export Playwright test" produces one `page.locator(selector).click()/selectOption()/press()` or `bansheeType(page, selector, text)` (a helper emitted into the file that sets the value via the prototype setter and dispatches input + change, because Playwright's fill() rejects non-numeric text on number inputs) line per step and asserts that no page error or `console.error` occurred; for invariant failures it also asserts the invariant.
- Put the file under the app's Playwright test directory, keep the generated comment lines (seed, step count, observed failure), and keep the test red until the fix lands.
- Do not "fix" a repro by editing the trace; fix the app, then re-run the same seed.
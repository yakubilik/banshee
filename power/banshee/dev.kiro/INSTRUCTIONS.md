# Banshee

This power teaches an agent to haunt a web app with Banshee: seeded monkey testing in the browser, a detector that screams at the first uncaught error, rejected promise, `console.error` or broken invariant, and a ddmin shrinker that cuts the failing trace down to the few steps that still reproduce it.

## What it covers
- Running a page under the Banshee dashboard (same-origin iframe harness) and driving it through the Playwright MCP server.
- Using `@banshee/core` directly: `generateActions`, `dispatch`, `createDetector`, `shrink`, `replay`.
- Writing invariants (`detector.invariant(name, () => boolean)`) for bugs that throw nothing.
- Reading a repro (JSON or URL fragment) and turning it into a Playwright regression test.

## Where to start
Ask to "haunt <url>" and the `haunt` skill walks through it. The steering file `steering/banshee.md` carries the rules that keep replays deterministic.
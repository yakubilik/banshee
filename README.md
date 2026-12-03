# Banshee

Browser‑side monkey tester for web apps. A seeded random action generator drives a page, a detector catches errors, and a QuickCheck‑style ddmin shrinker reduces the failing action trace to a minimal replayable repro.

## Prior Art & Delta

**gremlins.js** (2014) introduced monkey testing to the browser but stops at detection—no shrinking, leaving the developer with a long, irreproducible trace.

**Quickstrom** (2020) is a research tool that uses Linear Temporal Logic (LTL) specs and WebDriver. Powerful but heavyweight; requires installing a spec language and a separate driver.

**chaosbringer** (2023) is a Playwright CLI with trace minimization. Excellent for CI, but needs Node, Playwright, and a browser binary.

**Banshee's delta**:
- **In‑browser**: zero install, works in the same context as your app.
- **Visual ghost cursor**: shows what actions are being taken while the generator runs.
- **Invariants API**: lets developers express assertions beyond DOM invariants.
- **Shareable repro URL**: serialize the failing trace into a URL you can paste into chat.
- **Playwright test export**: turn the minimal trace into a ready‑to‑run Playwright script for regression suites.

## Status

🚧 **Under construction** – the monorepo is bootstrapped, core packages are scaffolded.

## License

MIT © 2026 Yakup Keskin
# Banshee - Product Vision

Banshee is a browser-side monkey tester for web apps. A seeded random action generator drives a page, a detector catches errors, and a QuickCheck-style ddmin shrinker reduces the failing action trace to a minimal replayable repro.

## Audience
Front-end developers without dedicated QA teams, who want to catch bugs before users do. Works in any modern browser with zero installation.

## Prior Art & Our Delta

**gremlins.js** (2014) introduced monkey testing to the browser but stops at detection—no shrinking, leaving the developer with a long, irreproducible trace.

**Quickstrom** (2020) is a research tool that uses Linear Temporal Logic (LTL) specs and WebDriver. Powerful but heavyweight; requires installing a spec language and a separate driver.

**chaosbringer** (2023) is a Playwright CLI with trace minimization. Excellent for CI, but needs Node, Playwright, and a browser binary.

**Banshee's delta**:
- **In‑browser**: zero install, works in the same context as your app.
- **Visual ghost cursor**: shows what actions are being taken while the generator runs.
- **Invariants API**: lets developers express assertions beyond DOM invariants (e.g., "fetch count never exceeds 5", "store state must be consistent").
- **Shareable repro URL**: serialize the failing trace into a URL you can paste into chat.
- **Playwright test export**: turn the minimal trace into a ready‑to‑run Playwright script for regression suites.

## Demo Shape

The initial demo will be a "Haunted House" playground—a toy web app with 4 planted bugs (e.g., a button that disappears after the third click, an input that accepts only numbers but crashes on `"1e309"`, a select that mis‑aligns its options, a race condition in a simulated fetch). The dashboard will show a live iframe harness running the generator, a real‑time error log, and finally the shrunk repro with a one‑click "Copy as Playwright test" button.
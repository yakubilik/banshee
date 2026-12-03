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

The demo target is the Haunted House (`/haunted-house/`), a small shop with four planted bugs, documented in `apps/site/haunted-house/BUGS.md`:

- **(a)** type a non-numeric or negative quantity, press Apply, press Checkout: `TypeError: Cannot read properties of undefined (reading 'price')`. `applyCoupon` computes `discountLineIndex` before it filters invalid lines out of the cart, so `checkout` indexes past the end.
- **(b)** select the `TOMB20` coupon (flat €20 off) with a €12 cart and press Apply: the total becomes `-3.10` with no exception. Only the "cart total ≥ 0" invariant catches it.
- **(c)** apply a coupon, remove a product that was in the cart when it was applied, then change another quantity: `TypeError: Cannot read properties of undefined (reading 'qty')` (stale coupon baseline).
- **(d)** add the Cursed Doll (stock 1) twice: a `console.error` about the stock, and the line stays.
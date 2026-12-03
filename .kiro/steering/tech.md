# Banshee - Technical Stack

## Stack
- Package manager: **pnpm** with workspaces
- Language: **TypeScript** strict mode (see `tsconfig.base.json`)
- Bundler / dev server: **Vite** for both apps and library builds
- Test runner: **Vitest** with jsdom for unit tests
- Property‑based testing: **fast-check** (dev dependency only)
- Runtime environments: modern browsers (ES2022), Node 22+ for the runner

## TypeScript Configuration (Non‑negotiable)
- Target: **ES2022**
- Module resolution: **bundler** (Vite‑compatible)
- `strict: true`
- `noUncheckedIndexedAccess: true`
- `exactOptionalPropertyTypes: true`
- `noImplicitOverride: true`

## Non‑negotiables

### 1. Zero‑dependency core
`packages/core` must have **ZERO runtime dependencies**. Only devDependencies are allowed. This ensures the library can be used anywhere without pulling in unwanted transitive dependencies.

### 2. Safe action boundaries
- **Never navigate off‑origin**. Anchors whose `href` would leave the current origin are not valid targets.
- **Never follow links with `target="_blank"`**.
- **Never submit real forms** that would cause a navigation or POST request. If we ever support form submission, it must be explicitly configured and limited to same‑origin actions.
- **Never trigger `beforeunload`** events that could interrupt the user's session.

### 3. Deterministic replay
**Replay must NEVER regenerate actions from the seed**. The recorded trace is the source of truth; the seed is metadata only (for documentation and maybe re‑generating the full original trace for debugging). This ensures that a reproduced bug is exactly the same sequence of DOM events that originally triggered it.

### 4. Deterministic tests
- Property tests (fast‑check) must run with `numRuns >= 200`.
- On failure, the seed must be printed. (fast‑check does this by default; do not swallow it.)
- Unit tests must be deterministic—no `Math.random()` without a seeded PRNG.
- Property tests read the `FC_NUM_RUNS` environment variable (default `200`) for `fc.assert` `numRuns` so hooks can scale them.

### 5. Honest prior‑art statement
The README must contain a paragraph naming **gremlins.js**, **Quickstrom** and **chaosbringer** and plainly stating Banshee's delta (in‑browser, visual ghost cursor, invariants API, shareable repro URL, Playwright export). Do not claim originality where it's not due.
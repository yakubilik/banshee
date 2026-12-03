# Banshee - Monorepo Structure

## Layout
```
banshee-monorepo/
├── packages/
│   └── core/                 # The main library
│       ├── src/              # Source code
│       │   ├── index.ts      # Public exports
│       │   ├── prng.ts       # Seeded PRNG
│       │   ├── generator.ts  # Action generator
│       │   ├── dispatcher.ts # DOM event dispatch
│       │   ├── detector.ts   # Error detection
│       │   ├── trace.ts      # Action trace serialization
│       │   └── shrinker.ts   # ddmin shrinker
│       └── test/             # Unit & property tests
├── apps/
│   └── site/                 # Demo/landing site
│       ├── index.html        # Landing page
│       └── src/
│           ├── main.ts       # App entry
│           ├── playground/   # Haunted House demo
│           └── dashboard/    # Iframe harness UI
└── (later) packages/runner/  # Node + Playwright runner
```

## Packages

### @banshee/core
The core library with **zero runtime dependencies**.

**Exports**:
- `prng`: seeded pseudo‑random number generator
- `generator`: produces random DOM actions given a seed and DOM constraints
- `dispatcher`: executes actions on real DOM using the recipes from `dom‑dispatch.md`
- `detector`: hooks into `window.onerror`, `unhandledrejection`, `console.error` and user invariants
- `trace`: serializable action trace (JSON‑compatible)
- `shrinker`: ddmin‑style trace minimizer
- `harness`: the UI overlay (ghost cursor, progress bar, error log)

**Build**: Vite library mode producing ESM and IIFE formats. The package is consumed from `src/index.ts` inside the workspace (no build required), while `dist/banshee.iife.js` is the script‑tag build for direct browser usage.

### @banshee/site
Static Vite site hosting:
- Landing page with pitch
- Documentation
- Haunted House playground (4 planted bugs)
- Dashboard with iframe harness

### @banshee/runner (future)
Node CLI that uses Playwright to run Banshee against a target URL, collect traces, and export Playwright tests.

## Naming Conventions

- **Files**: kebab‑case (`dom-dispatch.ts`, `trace-serialize.ts`)
- **Exports**: named exports only; no default exports.
- **Types**: suffix with `*Type` only when unavoidable; prefer inferred types.
- **No classes** where a closure suffices. The core is functional; classes are allowed only when they simplify state management (e.g., the harness UI).

## Tests
- Unit tests: `*.test.ts` next to the package in `test/`.
- Property tests: `*.prop.test.ts` for fast‑check suites.
- Use `// @vitest-environment jsdom` at the top of files that need DOM.
- Test files import from `../src`. No relative imports from `src` to `test`.

## Hooks

- `.kiro/hooks/core-property-tests.json`: Auto-runs fast-check property tests when core source files change (triggered on save and writes).
- `.kiro/hooks/dogfood-haunt.json`: Placeholder for dogfooding hook that will run Banshee against the Haunted House dashboard.
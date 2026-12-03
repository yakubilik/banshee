# Banshee - Monorepo Structure

## Layout (as built)

```
banshee/
├── package.json, pnpm-workspace.yaml, tsconfig.base.json, vercel.json
├── packages/core/                 # @banshee/core: zero runtime dependencies
│   ├── src/
│   │   ├── index.ts               # public exports
│   │   ├── version.ts             # VERSION
│   │   ├── prng.ts                # createPrng (seeded), EVIL_STRINGS, REALISTIC_STRINGS
│   │   ├── targets.ts             # collectTargets(doc): visible, enabled, same-origin targets; selectorFor
│   │   ├── generator.ts           # generateAction / generateActions from a Prng and the targets
│   │   ├── dispatcher.ts          # dispatch(action, doc) with the dom-dispatch.md recipes; settle(win)
│   │   ├── trace.ts               # Action, Trace, Failure types; serializeTrace / parseTrace
│   │   ├── detector.ts            # createDetector(win): error, unhandledrejection, console.error, invariants
│   │   ├── replay.ts              # replay(actions, doc, detector): dispatch by selector, skip missing
│   │   └── shrinker.ts            # shrink(input, oracle, opts): prefix + ddmin + one-minimal
│   ├── test/                      # *.test.ts (vitest + jsdom) and *.prop.test.ts (fast-check)
│   └── vite.config.ts             # library build: es + iife
├── apps/site/                     # @banshee/site: Vite multi-page app
│   ├── index.html                 # the dashboard
│   ├── haunted-house/             # index.html (target page) and BUGS.md (the four planted bugs)
│   └── src/
│       ├── main.ts                # dashboard: state machine, buttons, ghost cursor, query params, repro loading
│       ├── dashboard.css
│       ├── dashboard/harness.ts   # iframe harness: load / haunt / replayVisible / check, describeStep
│       ├── dashboard/repro.ts     # repro URL (base64url fragment), Playwright export, JSON download
│       └── haunted-house/         # catalog.ts, state.ts, render.ts, main.ts, styles.css, global.d.ts
├── docs/                          # hero.png, mcp-smoke.md, exorcisms/
├── power/banshee/                 # Kiro power: plugin.json, mcp.json, dev.kiro/, skills/haunt
└── .kiro/                         # steering/, specs/, hooks/, agents/exorcist.md, settings/mcp.json
```

There is no `packages/runner` and no `src/playground/`; the iframe harness and the ghost cursor live in `apps/site/src`, not in core.

## Packages

### @banshee/core
The library, with **zero runtime dependencies**. Modules and exports (`src/index.ts`): `VERSION`; `createPrng`, `EVIL_STRINGS`, `REALISTIC_STRINGS`; `collectTargets`, `selectorFor`; `generateAction`, `generateActions`, `getTargetsList`; `dispatch`, `settle`; `serializeTrace`, `parseTrace`; `createDetector`; `replay`; `shrink`; and the types `Prng`, `Target`, `TargetOptions`, `Action`, `Trace`, `Failure`, `FailureSource`, `GeneratorOptions`, `Detector`, `ReplayResult`, `Oracle`, `ShrinkOptions`, `ShrinkProgress`, `ShrinkResult`.

**Build**: Vite library mode producing ESM and IIFE formats. The package is consumed from `src/index.ts` inside the workspace (no build required); `dist/banshee.iife.js` is the script-tag build.

### @banshee/site
Vite multi-page app: the dashboard at `/` (hero pitch, toolbar, iframe stage, scream and repro panels) and the Haunted House at `/haunted-house/`, a small shop with four planted bugs listed in `apps/site/haunted-house/BUGS.md`. `vercel.json` deploys `apps/site/dist`.

## Naming Conventions

- **Files**: kebab-case (`dom-dispatch.md`, `price-typeerror.md`).
- **Exports**: named exports only; no default exports.
- **Types**: suffix with `*Type` only when unavoidable; prefer inferred types.
- **No classes** where a closure suffices. The core is functional; the harness and detector are closures too.

## Tests
- Unit tests: `*.test.ts` in `packages/core/test/`.
- Property tests: `*.prop.test.ts` for fast-check suites (`FC_NUM_RUNS` env var, default 200).
- Use `// @vitest-environment jsdom` at the top of files that need DOM.
- Test files import from `../src`. No relative imports from `src` to `test`.

## Hooks

- `.kiro/hooks/core-property-tests.json`: `PostToolUse` on the file-writing tools (`fs_write`, `fs_append`, `str_replace`, `delete_file`); reads the hook JSON from stdin and runs the fast-check property suite when the written path is under `packages/core/src` or `packages/core/test`. Timeout 120 s.
- `.kiro/hooks/stop-gate.json`: `Stop` hook; runs `pnpm -r typecheck` and the property suite at the end of every turn and reports a red gate to the agent. Timeout 60 s.
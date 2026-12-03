# Detector and Trace Implementation Tasks

## Tasks

- [ ] 1. Implement trace types and serialization
  - Create `packages/core/src/trace.ts`
  - Define `Action`, `Trace`, `Failure`, `FailureSource` types
  - Implement `serializeTrace()` with 2-space indentation
  - Implements Requirements 9, 13 (Trace serialization, TypeScript interface)
  
- [ ] 2. Implement trace parsing with validation
  - Add `parseTrace()` function with shape validation
  - Validate version === 1, seed is integer
  - Validate each action kind and required fields
  - Throw TypeError for malformed input
  - Implements Requirement 10 (Trace parsing)
  
- [ ] 3. Create detector module
  - Create `packages/core/src/detector.ts`
  - Implement `createDetector()` factory
  - Add `start()`/`stop()` with idempotence
  - Patch `console.error` with passthrough
  - Store failures array
  - Implements Requirements 1, 2, 3 (Error detection, idempotence, cleanup)
  
- [ ] 4. Implement failure recording
  - Add error/unhandledrejection listeners
  - Record failures with source, message, stack, name, step
  - Add `setStep()` method
  - Implements Requirement 4 (Failure recording)
  
- [ ] 5. Add invariant support
  - Add `invariant(name, check)` method
  - Add `checkInvariants(step)` evaluating in registration order
  - Handle both false returns and thrown errors
  - Add `reset()` clearing failures but keeping invariants
  - Implements Requirements 5, 6, 7 (User invariants, checking, state management)
  
- [ ] 6. Create replay module
  - Create `packages/core/src/replay.ts`
  - Implement `replay()` walking actions in order
  - Resolve selectors via `querySelector`
  - Skip missing elements (add to skipped array)
  - Stop at first failure (checkInvariants or failures growth)
  - Implements Requirement 11 (Deterministic replay)
  
- [ ] 7. Integrate with dispatcher
  - Import `dispatch()` from dispatcher module
  - Import `settle()` for DOM settlement
  - Ensure replay ignores seed field
  - Implements Requirement 12 (Trace independence from seed)
  
- [ ] 8. Create property tests
  - Create `packages/core/test/trace.prop.test.ts` (no jsdom needed)
  - Property P1: Trace round-trip (serialize/parse)
  - Configure `numRuns >= 200`
  - Covers Requirements 9, 10
  
- [ ] 9. Create detector unit tests
  - Create `packages/core/test/detector.test.ts` with `// @vitest-environment jsdom`
  - Test each failure source (error, unhandledrejection, console.error, invariant)
  - Test start/stop idempotence and cleanup
  - Test console.error passthrough and restoration
  - Test invariant throwing counts as failed
  - Covers Requirements 1-8
  
- [ ] 10. Create replay unit tests
  - Create `packages/core/test/replay.test.ts` with `// @vitest-environment jsdom`
  - Test replay skip-on-missing selector
  - Test replay stops at first failure
  - Test replay with tampered seed yields same actions
  - Test replay stops on invariant failure
  - Test replay stops on global error
  - Covers Requirements 11, 12
  
- [ ] 11. Create integration tests
  - Test replay with dispatcher integration
  - Test settle wait behavior in jsdom
  - Test combined detector+replay scenarios
  - Covers integration between modules
  
- [ ] 12. Wire exports and verify
  - Export all functions from `packages/core/src/index.ts`
  - Run `pnpm -r test` to verify all tests pass
  - Run `pnpm -r typecheck` to verify TypeScript compliance
  - Run `pnpm -r build` to ensure build succeeds
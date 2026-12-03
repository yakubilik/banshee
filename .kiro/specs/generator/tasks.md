# Generator Implementation Tasks

## Tasks

- [ ] 1. Implement PRNG module
  - Create `packages/core/src/prng.ts` with xorshift32
  - Handle seed 0 remapping to non-zero constant
  - Implements Requirement 1 (PRNG implementation)
  
- [ ] 2. Create targets module
  - Create `packages/core/src/targets.ts`
  - Implement `collectTargets()` with DOM validity checks
  - Add jsdom detection for visibility checking
  - Implements Requirement 3 (Target collection)
  
- [ ] 3. Implement selector generation
  - Add `selectorFor()` function with preference order
  - Ensure round-trip validation (querySelector resolves back)
  - Implements Requirement 5 (Selector generation)
  
- [ ] 4. Implement element kind classification
  - Add `determineKinds()` helper function
  - Classify elements based on tag name, role, and type
  - Implements Requirement 4 (Element kind classification)
  
- [ ] 5. Create generator module
  - Create `packages/core/src/generator.ts`
  - Implement `generateAction()` with uniform target/kind selection
  - Add realistic and evil string generation
  - Implements Requirement 6 (Action generation)
  
- [ ] 6. Implement batch generation
  - Add `generateActions()` function
  - Handle empty target case returning empty array
  - Implements Requirements 2, 7 (Deterministic generation, empty target handling)
  
- [ ] 6b. Implement dispatcher module
  - Create `packages/core/src/dispatcher.ts`
  - Implement `dispatch()` following dom-dispatch.md recipes exactly
  - Implement `settle()` with rAF+setTimeout fallback
  - Handle missing selector returning false
  - Implements Requirement 9 (Dispatcher)

- [ ] 7. Create property tests
  - Create `packages/core/test/generator.prop.test.ts` with jsdom environment
  - Property P1: Determinism
  - Property P2: Targeting validity
  - Configure `numRuns >= 200`
  - Covers Requirements 2, 3, 4, 5
  
- [ ] 8. Create unit tests
  - Test PRNG with golden values for fixed seeds
  - Test selectorFor round-trip
  - Test evil string inclusion ratio
  - Test dispatcher integration with jsdom
  - Covers Requirements 1, 5, 6
  
- [ ] 9. Create dispatcher verification tests
  - Test typing fires input+change events and updates value
  - Test click fires pointer/mouse sequence in order
  - Test select changes selectedIndex
  - Test key dispatches keydown/keyup
  - Test dispatch returns false for missing selector
  - Test settle resolves in jsdom
  - Covers integration with dom-dispatch.md recipes
  
- [ ] 10. Wire exports and verify
  - Export all functions from `packages/core/src/index.ts`
  - Run `pnpm -r test` to verify all tests pass
  - Run `pnpm -r typecheck` to verify TypeScript compliance
  - Run `pnpm -r build` to ensure build succeeds

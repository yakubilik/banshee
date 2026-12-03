# Shrinker Implementation Tasks

## Tasks

- [ ] 1. Create shrinker module structure
  - Create `packages/core/src/shrinker.ts` with exported types and functions
  - Implements Requirements 10 (TypeScript interface)
  
- [ ] 2. Implement core shrink algorithm
  - Implement `shrink()` function with reproduce check
  - Add progress tracking and budget management
  - Implements Requirements 1, 6, 7 (Oracle validation, budget, progress)
  
- [ ] 3. Implement prefix truncation
  - Add `prefixTruncate()` helper with binary search
  - Handle monotonicity assumption
  - Implements Requirement 2 (Prefix truncation)
  
- [ ] 4. Implement ddmin algorithm
  - Add `ddmin()` function with granularity doubling
  - Implement `splitIntoBlocks()` helper
  - Add subset and complement testing
  - Implements Requirement 3 (ddmin algorithm)
  
- [ ] 5. Implement 1-minimality pass
  - Add `oneMinimal()` function
  - Handle iterative element removal
  - Re-check positions after successful removal
  - Implements Requirement 4 (1-minimality)
  
- [ ] 6. Ensure order preservation
  - Verify all operations maintain original order
  - Test with shuffled vs ordered sequences
  - Implements Requirement 5 (Order preservation)
  
- [ ] 7. Handle edge cases and errors
  - Empty input handling
  - Oracle exception propagation
  - Budget exhaustion scenarios
  - Implements Requirements 8, 9 (Error propagation, empty input)
  
- [ ] 8. Create property tests
  - Create `packages/core/test/shrinker.prop.test.ts`
  - Property P1: Shrink soundness
  - Property P2: Shrink minimality and idempotence
  - Configure `numRuns >= 200`
  - Covers Requirements 1, 4, 5, 6
  
- [ ] 9. Create example tests
  - Create `packages/core/test/shrinker.test.ts`
  - Test non-reproducing input
  - Test budget exhaustion
  - Test progress callback phases
  - Test order preservation
  - Test with non-monotone oracle
  - Covers edge cases from Requirements 1, 6, 7, 8
  
- [ ] 10. Wire exports and verify
  - Export shrinker from `packages/core/src/index.ts`
  - Run `pnpm -r test` to verify all tests pass
  - Run `pnpm -r typecheck` to verify TypeScript compliance
  - Run `pnpm -r build` to ensure build succeeds

# Shrinker Design

## Overview
The shrinker implements a generic ddmin-based shrinking algorithm that reduces a failing trace to its minimal reproducing subsequence. It operates purely on sequences of actions with no DOM knowledge.

## Architecture

### Core Algorithm Phases
1. **Reproduce Check**: Validate that the bug reproduces with the full input
2. **Prefix Truncation**: Binary search to find shortest failing prefix
3. **ddmin**: Zeller-style reduction with granularity doubling
4. **1-Minimality**: Final pass ensuring no single element can be removed

### Module Structure
```
src/shrinker.ts
├── shrink()                // Main entry point
├── prefixTruncate()        // Binary search for shortest failing prefix
├── ddmin()                 // Zeller's ddmin implementation
├── oneMinimal()           // 1-minimality pass
└── splitIntoBlocks()      // Helper for ddmin
```

## Data Flow
1. Input sequence → Oracle validation
2. If reproduces → Prefix truncation → ddmin → 1-minimality
3. If not reproduces → Return immediately
4. Progress reporting after each oracle call
5. Budget checking throughout

## Implementation Details

### Prefix Truncation Algorithm
```typescript
function prefixTruncate<T>(
  input: readonly T[],
  oracle: Oracle<T>
): Promise<{ prefix: T[]; calls: number }>
```
- Binary search over prefix lengths (1..input.length)
- Assumes monotonicity: longer prefixes also fail
- Returns shortest failing prefix and oracle call count

### ddmin Implementation
```typescript
async function ddmin<T>(
  sequence: T[],
  oracle: Oracle<T>,
  maxCalls: number,
  progress: (phase: 'ddmin') => void
): Promise<{ result: T[]; calls: number }>
```
- Granularity starts at 2, doubles on failure
- Tests subsets and complements
- Resets granularity to 2 after successful reduction
- Respects maxCalls budget

### 1-Minimality Pass
```typescript
async function oneMinimal<T>(
  sequence: T[],
  oracle: Oracle<T>,
  maxCalls: number,
  progress: (phase: 'one-minimal') => void
): Promise<{ result: T[]; calls: number }>
```
- Iteratively removes each element
- If removal still fails, keep the shorter sequence
- Re-checks positions after successful removal
- Stops when no more elements can be removed

## Correctness Properties

### Property 1: Shrink Soundness
**Informal**: For any monotone oracle (fails if candidate contains all elements of a fixed required subset S), the shrink result is a subsequence of input and still fails.

**Generator Strategy**:
```typescript
fc.property(
  fc.uniqueArray(fc.integer({ min: 0, max: 1000 }), { minLength: 1, maxLength: 40 }).chain(input =>
    fc.tuple(fc.constant(input), fc.subarray(input, { minLength: 1 }))
  ),
  async ([input, requiredSubset]) => {
    // Oracle fails iff candidate contains all elements of requiredSubset
    const oracle: Oracle<number> = async (candidate) => 
      requiredSubset.every(x => candidate.includes(x));
    const result = await shrink(input, oracle);
    return result.reproduced && 
           isSubsequence(result.actions, input) &&
           await oracle(result.actions);
  }
)
```
**Validates**: Requirements 1, 5 (reproduction check, order preservation)

### Property 2: Shrink Minimality and Idempotence
**Informal**: For monotone oracles, the result is 1-minimal (removing any single element makes oracle false) and shrinking the result again yields the same sequence.

**Generator Strategy**:
```typescript
fc.property(
  fc.uniqueArray(fc.integer({ min: 0, max: 1000 }), { minLength: 1, maxLength: 40 }).chain(input =>
    fc.tuple(fc.constant(input), fc.subarray(input, { minLength: 1 }))
  ),
  async ([input, requiredSubset]) => {
    const oracle: Oracle<number> = async (candidate) =>
      requiredSubset.every(x => candidate.includes(x));
    const result1 = await shrink(input, oracle);
    // 1-minimality
    for (let i = 0; i < result1.actions.length; i++) {
      const candidate = [...result1.actions.slice(0, i), ...result1.actions.slice(i + 1)];
      if (candidate.length > 0) {
        const stillFails = await oracle(candidate);
        if (stillFails) return false;
      }
    }
    // Idempotence
    const result2 = await shrink(result1.actions, oracle);
    return arraysEqual(result1.actions, result2.actions);
  }
)
```
**Note**: The `uniqueArray` generator ensures input elements are distinct, so `requiredSubset` is always a non-empty subset of `input`. For this conjunctive oracle family (fails when candidate contains all elements of `requiredSubset`), the shrunk result must have exactly `requiredSubset.length` elements.

**Validates**: Requirements 4, 6 (1-minimality, idempotence)

## Error Handling
- Oracle exceptions propagate unchanged
- Budget exhaustion returns best candidate with exhausted: true
- Empty input handled gracefully

## Testing Strategy
- Unit tests for each algorithm phase
- Property tests with fast-check (numRuns >= 200)
- Edge cases: empty input, single element, budget exhaustion
- Example tests with non-monotone oracles

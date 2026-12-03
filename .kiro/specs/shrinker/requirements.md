# Shrinker Requirements

## Purpose
Implement a generic shrinking algorithm that reduces a failing action trace to its minimal reproducing subsequence using a ddmin-based approach with prefix truncation.

## Requirements

### Requirement 1: Oracle Validation
WHEN the shrinker receives an input array and an oracle
AND the oracle returns false for the full input
THEN the shrinker SHALL return `{ reproduced: false, actions: input, oracleCalls: 1, exhausted: false }`
AND SHALL NOT perform any additional oracle calls.

### Requirement 2: Prefix Truncation
IF the oracle returns true for the full input
THEN the shrinker SHALL perform binary search to find the shortest failing prefix
AND SHALL use this prefix as the starting point for ddmin.

### Requirement 3: ddmin Algorithm
WHILE shrinking a failing sequence
THE SYSTEM SHALL apply Zeller's ddmin algorithm with granularity doubling
AND SHALL test subsets and complements
AND SHALL reset granularity to 2 after each successful reduction.

### Requirement 4: 1-Minimality Pass
AFTER ddmin completes
THE SYSTEM SHALL perform a final 1-minimality pass
WHERE removing any single element from the result makes the oracle return false.

### Requirement 5: Order Preservation
WHILE generating any candidate sequence
THE SYSTEM SHALL preserve the original order of elements
AND SHALL NOT reorder or insert new elements.

### Requirement 6: Budget Management
WHILE oracle calls exceed `maxOracleCalls`
THE SYSTEM SHALL return the best candidate found so far
WITH `exhausted: true`
AND SHALL stop further shrinking attempts.

### Requirement 7: Progress Reporting
DURING shrinking
THE SYSTEM SHALL invoke the `onProgress` callback after each oracle call
WITH current oracle call count, current sequence length, and current phase.

### Requirement 8: Error Propagation
WHEN the oracle throws an exception
THE SYSTEM SHALL propagate the exception to the caller
AND SHALL NOT swallow or hide the error.

### Requirement 9: Empty Input Handling
WHEN the input array is empty
THE SYSTEM SHALL call the oracle once with the empty array
AND return `{ reproduced: <that oracle result>, actions: [], oracleCalls: 1, exhausted: false }`

### Requirement 10: TypeScript Interface
THE SYSTEM SHALL export the following TypeScript interfaces:
```typescript
export type Oracle<T> = (candidate: readonly T[]) => Promise<boolean>;
export interface ShrinkProgress {
  tested: number;
  currentLength: number;
  phase: 'reproduce' | 'prefix' | 'ddmin' | 'one-minimal';
}
export interface ShrinkOptions {
  maxOracleCalls?: number;
  onProgress?: (p: ShrinkProgress) => void;
}
export interface ShrinkResult<T> {
  reproduced: boolean;
  actions: readonly T[];
  oracleCalls: number;
  exhausted: boolean;
}
export function shrink<T>(
  input: readonly T[],
  oracle: Oracle<T>,
  opts?: ShrinkOptions
): Promise<ShrinkResult<T>>;
```

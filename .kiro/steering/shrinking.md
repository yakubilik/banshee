---
inclusion: fileMatch
fileMatchPattern: 'packages/core/**'
---
# Shrinking Algorithm

`shrink` (`packages/core/src/shrinker.ts`) is a pure, generic function with no DOM knowledge: it only ever calls the oracle with subsequences of its input, in the original order.

## Types (as implemented)

```typescript
export type Oracle<T> = (candidate: readonly T[]) => Promise<boolean>;

export interface ShrinkProgress {
  tested: number;        // oracle calls so far
  currentLength: number; // length of the candidate just tested
  phase: 'reproduce' | 'prefix' | 'ddmin' | 'one-minimal';
}

export interface ShrinkOptions {
  maxOracleCalls?: number;                  // default Infinity
  onProgress?: (p: ShrinkProgress) => void; // called after every oracle call
}

export interface ShrinkResult<T> {
  reproduced: boolean;   // false when the oracle rejected the full input (actions is then the input)
  actions: readonly T[]; // best candidate found: a subsequence of the input, order preserved
  oracleCalls: number;
  exhausted: boolean;    // true when maxOracleCalls stopped a phase early
}

export async function shrink<T>(
  input: readonly T[],
  oracle: Oracle<T>,
  opts?: ShrinkOptions,
): Promise<ShrinkResult<T>>;
```

The oracle returns `true` when the candidate still fails. The dashboard's oracle reloads the target page in the iframe, replays the candidate and compares the failure's `source` and `message` with the original scream.

## Phases

1. **reproduce**: one oracle call on the full input. `false` → `{ reproduced: false, actions: input, oracleCalls: 1, exhausted: false }`. An empty input that reproduces returns `actions: []`.
2. **prefix**: binary search for the shortest failing prefix (`lo = 1`, `hi = length`; test `slice(0, mid)`; failing → `hi = mid`, else `lo = mid + 1`; keep `slice(0, hi)`). Assumes monotonicity, which holds for "the bug happens at step k" failures.
3. **ddmin** (Zeller): granularity `n` starts at 2. Split the current sequence into `n` chunks of `ceil(length / n)`. First try each chunk alone (success → `current = chunk`, `n = 2`). Otherwise try each complement, all chunks except one (success → `current = complement`, `n = max(n - 1, 2)`). A complement equal to the current sequence or empty is skipped: without that guard a chunk-index bug made the loop spin forever, which a mutation test found. No reduction at this granularity: stop when `n >= length`, else `n = min(2n, length)`.
4. **one-minimal**: try removing each single element; on success stay at the same index, otherwise advance.

Every phase checks `calls >= budget` before an oracle call and returns the current best with `exhausted: true`.

## Properties (`packages/core/test/shrinker.prop.test.ts`, fast-check, `FC_NUM_RUNS` default 200)

- **soundness**: for a unique-integer input and a random required subset, with the oracle "candidate contains every required element", the result reproduces, is a subsequence of the input in the original order, and has exactly the size of the required subset.
- **minimality and idempotence**: no single element can be removed from the result without the oracle turning false, and shrinking the result again returns it unchanged.

## Implementation notes

- Stateless; the oracle is async and awaited one call at a time (the dashboard oracle reloads an iframe, so calls must not overlap).
- No reordering, no insertion: every candidate is a subsequence of the input.
- The algorithm assumes the oracle is deterministic for the same candidate; the dashboard makes that true by reloading the page before each replay.
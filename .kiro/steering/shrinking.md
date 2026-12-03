---
inclusion: fileMatch
fileMatchPattern: 'packages/core/**'
---
# Shrinking Algorithm

The shrinker is a PURE function of `(trace: Action[], oracle: Oracle) => Promise<ShrinkResult>` with no DOM knowledge. It operates solely on the action sequence.

## Oracle

```typescript
type Oracle = (candidate: Action[]) => Promise<boolean>;
```

Returns `true` when the candidate still fails (i.e., still triggers the bug). Returns `false` when the bug does NOT occur.

## Algorithm Steps

### (a) Initial validation
Run `oracle(trace)` once. If it returns `false` (the bug does NOT reproduce), return:
```typescript
{ reproduced: false }
```
and refuse to shrink further.

### (b) Prefix truncation (binary search)
Find the shortest failing prefix using binary search (assumes monotonicity: if a prefix fails, any longer prefix containing it also fails). This is cheap and often reduces length dramatically.

Implementation:
1. Let `low = 1`, `high = trace.length`
2. While `low < high`:
   - `mid = Math.floor((low + high) / 2)`
   - If `oracle(trace.slice(0, mid))` returns `true` (fails), set `high = mid`
   - Else set `low = mid + 1`
3. Result: `shortestPrefix = trace.slice(0, low)`

### (c) ddmin (Zeller‑style)
Given the prefix from step (b), run ddmin:

```typescript
function ddmin(sequence: Action[], oracle: Oracle, maxCalls: number): Action[] {
  let n = 2; // start with granularity 2
  let current = sequence;
  let oracleCalls = 0;
  
  while (n <= current.length && oracleCalls < maxCalls) {
    const blocks = splitIntoBlocks(current, n);
    let changed = false;
    
    // Try removing each complement (all blocks except one)
    for (let i = 0; i < n; i++) {
      const complement = [];
      for (let j = 0; j < n; j++) {
        if (j !== i) complement.push(...blocks[j]);
      }
      
      if (complement.length > 0) {
        oracleCalls++;
        if (oracle(complement)) {
          current = complement;
          changed = true;
          break;
        }
      }
    }
    
    if (!changed) {
      n = Math.min(n * 2, current.length);
    }
  }
  
  return current;
}
```

### (d) Final 1‑minimality pass
After ddmin, ensure 1‑minimality: try removing each single action.

```typescript
let result = ddminResult;
for (let i = 0; i < result.length; i++) {
  const candidate = [...result.slice(0, i), ...result.slice(i + 1)];
  oracleCalls++;
  if (candidate.length > 0 && oracle(candidate)) {
    result = candidate;
    i--; // re‑check the new position
  }
  if (oracleCalls >= maxCalls) break;
}
```

**Important**: The result must be a subsequence of the input preserving original order.

## Progress Reporting

```typescript
type ProgressCallback = (progress: {
  tested: number;      // number of oracle calls so far
  currentLength: number; // length of current best candidate
}) => void;
```

Call the callback after each oracle invocation.

## Budget

```typescript
type ShrinkResult = 
  | { reproduced: false }
  | {
      reproduced: true;
      trace: Action[];
      exhausted?: boolean; // true when maxOracleCalls was exceeded
    };
```

When `maxOracleCalls` is exceeded, return the best candidate found so far with `exhausted: true`.

## Implementation Notes

- The shrinker must be **stateless**.
- The oracle is async; the shrinker must `await` each call.
- The shrinker should be interruptible (respect `maxOracleCalls`).
- All candidates are **subsequences** of the original trace—no reordering, no insertion.
- The algorithm assumes the oracle is deterministic for the same input.
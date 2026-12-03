/**
 * @banshee/core - Browser-side monkey tester
 * 
 * Exports:
 * - prng: seeded pseudo‑random number generator
 * - generator: produces random DOM actions given a seed and DOM constraints
 * - dispatcher: executes actions on real DOM
 * - detector: hooks into window.onerror, unhandledrejection, console.error and user invariants
 * - trace: serializable action trace (JSON‑compatible)
 * - shrinker: ddmin‑style trace minimizer
 * - harness: the UI overlay (ghost cursor, progress bar, error log)
 */
export const VERSION = '0.1.0';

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

/**
 * Shrink a failing input to its minimal reproducing subsequence using ddmin.
 * @param input The full failing input sequence
 * @param oracle Returns true if candidate still fails (reproduces bug)
 * @param opts.maxOracleCalls Maximum oracle calls (default: Infinity)
 * @param opts.onProgress Progress callback
 */
export async function shrink<T>(
  input: readonly T[],
  oracle: Oracle<T>,
  opts: ShrinkOptions = {}
): Promise<ShrinkResult<T>> {
  const budget = opts.maxOracleCalls ?? Number.POSITIVE_INFINITY;
  let calls = 0;
  const test = async (cand: readonly T[], phase: ShrinkProgress['phase']) => {
    calls++;
    const r = await oracle(cand);
    opts.onProgress?.({ tested: calls, currentLength: cand.length, phase });
    return r;
  };

  // 1. reproduce: check if full input reproduces
  const full = await test(input, 'reproduce');
  if (!full) {
    return { reproduced: false, actions: input, oracleCalls: calls, exhausted: false };
  }

  // If input is empty, we already know oracle returned true (since we got here)
  if (input.length === 0) {
    return { reproduced: true, actions: [], oracleCalls: calls, exhausted: false };
  }

  let current: T[] = [...input];

  // 2. prefix: binary search for shortest failing prefix
  let lo = 1;
  let hi = current.length; // hi is known failing
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (calls >= budget) {
      return { reproduced: true, actions: current, oracleCalls: calls, exhausted: true };
    }
    const prefix = current.slice(0, mid);
    if (await test(prefix, 'prefix')) {
      hi = mid;
    } else {
      lo = mid + 1;
    }
  }
  current = current.slice(0, hi);

  // 3. ddmin: Zeller-style reduction with granularity doubling
  let n = 2;
  while (current.length >= 2) {
    if (calls >= budget) {
      return { reproduced: true, actions: current, oracleCalls: calls, exhausted: true };
    }

    const chunks: T[][] = [];
    const chunkSize = Math.ceil(current.length / n);
    for (let i = 0; i < n; i++) {
      const start = i * chunkSize;
      const end = Math.min(start + chunkSize, current.length);
      if (start < current.length) {
        chunks.push(current.slice(start, end));
      }
    }

    let reduced = false;

    // Try subsets (each chunk individually)
    for (const chunk of chunks) {
      if (calls >= budget) {
        return { reproduced: true, actions: current, oracleCalls: calls, exhausted: true };
      }
      if (await test(chunk, 'ddmin')) {
        current = chunk;
        n = 2;
        reduced = true;
        break;
      }
    }

    if (!reduced) {
      // Try complements (all chunks except one)
      for (let i = 0; i < chunks.length; i++) {
        if (calls >= budget) {
          return { reproduced: true, actions: current, oracleCalls: calls, exhausted: true };
        }
        const complement = current.filter((_, idx) => {
          const chunkIdx = Math.floor(idx / chunkSize);
          return chunkIdx !== i;
        });
        if (complement.length === current.length || complement.length === 0) continue;
        if (await test(complement, 'ddmin')) {
          current = complement;
          n = Math.max(n - 1, 2);
          reduced = true;
          break;
        }
      }
    }

    if (!reduced) {
      if (n >= current.length) break;
      n = Math.min(n * 2, current.length);
    }
  }

  // 4. one-minimal: ensure no single element can be removed
  let i = 0;
  while (i < current.length) {
    if (calls >= budget) {
      return { reproduced: true, actions: current, oracleCalls: calls, exhausted: true };
    }
    const cand = [...current.slice(0, i), ...current.slice(i + 1)];
    if (await test(cand, 'one-minimal')) {
      current = cand;
      // Don't increment i, check the new position
    } else {
      i++;
    }
  }

  return { reproduced: true, actions: current, oracleCalls: calls, exhausted: false };
}

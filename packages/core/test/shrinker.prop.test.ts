// @vitest-environment node
import { describe, test } from 'vitest';
import fc from 'fast-check';
import { shrink } from '../src/shrinker';

const NUM_RUNS = Number(process.env.FC_NUM_RUNS ?? 200);

// Helper: check if arr2 is a subsequence of arr1
function isSubsequence<T>(arr1: readonly T[], arr2: readonly T[]): boolean {
  let i = 0;
  for (const x of arr1) {
    if (i < arr2.length && x === arr2[i]) {
      i++;
    }
  }
  return i === arr2.length;
}

// Helper: deep equality for arrays
function arraysEqual<T>(a: readonly T[], b: readonly T[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

describe('shrinker property tests', () => {
  test(
    'shrink soundness',
    async () => {
      const prop = fc.asyncProperty(
        fc.uniqueArray(fc.integer({ min: 0, max: 1000 }), { minLength: 1, maxLength: 40 }).chain(input =>
          fc.tuple(fc.constant(input), fc.subarray(input, { minLength: 1 }))
        ),
        async ([input, required]) => {
          const oracle = async (candidate: readonly number[]) =>
            required.every(x => candidate.includes(x));
          const result = await shrink(input, oracle);
          return (
            result.reproduced === true &&
            isSubsequence(input, result.actions) &&
            (await oracle(result.actions))
          );
        }
      );
      await fc.assert(prop, { numRuns: NUM_RUNS });
    },
    60_000
  );

  test(
    'shrink minimality and idempotence',
    async () => {
      const prop = fc.asyncProperty(
        fc.uniqueArray(fc.integer({ min: 0, max: 1000 }), { minLength: 1, maxLength: 40 }).chain(input =>
          fc.tuple(fc.constant(input), fc.subarray(input, { minLength: 1 }))
        ),
        async ([input, required]) => {
          const oracle = async (candidate: readonly number[]) =>
            required.every(x => candidate.includes(x));
          const result1 = await shrink(input, oracle);

          // 1-minimality: removing any single element should make oracle false
          for (let i = 0; i < result1.actions.length; i++) {
            const candidate = [...result1.actions.slice(0, i), ...result1.actions.slice(i + 1)];
            if (candidate.length > 0) {
              if (await oracle(candidate)) {
                return false;
              }
            }
          }

          // Idempotence: shrinking the result again yields the same sequence
          const result2 = await shrink(result1.actions, oracle);
          return arraysEqual(result1.actions, result2.actions) && result1.actions.length === required.length;
        }
      );
      await fc.assert(prop, { numRuns: NUM_RUNS });
    },
    60_000
  );
});

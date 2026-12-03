// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { shrink } from '../src/shrinker';

describe('shrinker unit tests', () => {
  test('non-reproducing input returns reproduced false', async () => {
    const input = [1, 2, 3];
    const oracle = async (_: readonly number[]) => false;
    const result = await shrink(input, oracle);
    expect(result.reproduced).toBe(false);
    expect(result.actions).toEqual(input);
    expect(result.oracleCalls).toBe(1);
    expect(result.exhausted).toBe(false);
  });

  test('empty input with oracle returning true', async () => {
    const input: number[] = [];
    const oracle = async (_: readonly number[]) => true;
    const result = await shrink(input, oracle);
    expect(result.reproduced).toBe(true);
    expect(result.actions).toEqual([]);
    expect(result.oracleCalls).toBe(1);
    expect(result.exhausted).toBe(false);
  });

  test('empty input with oracle returning false', async () => {
    const input: number[] = [];
    const oracle = async (_: readonly number[]) => false;
    const result = await shrink(input, oracle);
    expect(result.reproduced).toBe(false);
    expect(result.actions).toEqual([]);
    expect(result.oracleCalls).toBe(1);
    expect(result.exhausted).toBe(false);
  });

  test('budget exhaustion returns exhausted true', async () => {
    const input = Array.from({ length: 20 }, (_, i) => i);
    let calls = 0;
    const oracle = async (_: readonly number[]) => {
      calls++;
      return true;
    };
    const result = await shrink(input, oracle, { maxOracleCalls: 3 });
    expect(result.exhausted).toBe(true);
    expect(result.oracleCalls).toBeLessThanOrEqual(3);
    expect(result.reproduced).toBe(true);
    // The oracle returned true for the final candidate
    const stillFails = await oracle(result.actions);
    expect(stillFails).toBe(true);
  });

  test('progress callback reports phases and call count', async () => {
    const input = [1, 2, 3, 4];
    const oracle = async (_: readonly number[]) => true;
    const progress: { tested: number; currentLength: number; phase: string }[] = [];
    const result = await shrink(input, oracle, {
      onProgress: (p) => progress.push(p),
    });
    expect(result.reproduced).toBe(true);
    expect(progress.length ?? 0).toBeGreaterThan(0);
    expect(progress[0]!.phase).toBe('reproduce');
    const length = progress.length;
    expect(length).toBeGreaterThan(0);
    expect(progress.map((p) => p.tested)).toEqual(
      Array.from({ length }, (_, i) => i + 1)
    );
  });

  test('order preservation on shuffled input', async () => {
    const input = [5, 1, 4, 2, 3];
    const oracle = async (candidate: readonly number[]) =>
      candidate.includes(4) && candidate.includes(2);
    const result = await shrink(input, oracle);
    expect(result.reproduced).toBe(true);
    expect(result.actions).toEqual([4, 2]);
  });

  test('non-monotone oracle (even length succeeds)', async () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8]; // Even length
    const oracle = async (candidate: readonly number[]) => candidate.length % 2 === 0;
    const result = await shrink(input, oracle);
    // Oracle returns true (success) when length is even
    // After shrinking, we want the shortest even-length subsequence that still passes
    // Result should be length 2 (the minimum even length)
    expect(result.reproduced).toBe(true);
    expect(result.actions.length).toBe(2);
  });

  test('throwing oracle rejects promise', async () => {
    const input = [1, 2, 3];
    const error = new Error('Oracle failed');
    const oracle = async (_: readonly number[]) => {
      throw error;
    };
    await expect(shrink(input, oracle)).rejects.toBe(error);
  });

  test('ddmin hand-checked example with 1..8 and oracle requiring 3 and 7', async () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const oracle = async (candidate: readonly number[]) =>
      candidate.includes(3) && candidate.includes(7);
    const result = await shrink(input, oracle);
    expect(result.reproduced).toBe(true);
    expect(result.actions).toEqual([3, 7]);
  });

  test('terminates on a 64-element input with 3 required elements well under the budget', async () => {
    const input = Array.from({ length: 64 }, (_, i) => i);
    const required = [5, 40, 63];
    const oracle = async (candidate: readonly number[]) => required.every(x => candidate.includes(x));
    const result = await shrink(input, oracle, { maxOracleCalls: 400 });
    expect(result.exhausted).toBe(false);
    expect(result.actions).toEqual([5, 40, 63]);
    expect(result.oracleCalls).toBeLessThan(400);
  });
});

export interface Prng {
  nextU32(): number;
  float(): number;
  int(minInclusive: number, maxInclusive: number): number;
  pick<T>(items: readonly T[]): T;
}

export function createPrng(seed: number): Prng {
  // Remap seed 0 to a fixed non-zero constant
  let state = (seed | 0) === 0 ? 0x9e3779b9 : (seed >>> 0);

  return {
    nextU32(): number {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return state >>> 0;
    },
    float(): number {
      return this.nextU32() / 4294967296;
    },
    int(minInclusive: number, maxInclusive: number): number {
      const range = maxInclusive - minInclusive + 1;
      return minInclusive + Math.floor(this.float() * range);
    },
    pick<T>(items: readonly T[]): T {
      if (items.length === 0) {
        throw new RangeError('Cannot pick from empty array');
      }
      return items[this.int(0, items.length - 1)]!;
    }
  };
}

// Evil strings for typing (from dom-dispatch.md)
export const EVIL_STRINGS: readonly string[] = [
  '',
  'a'.repeat(1001),
  '-1',
  '0',
  '1',
  '1e309',
  'NaN',
  '🎉🙂👩‍💻',
  'זה בדיקה',
  '<script>alert(1)</script>',
  "' OR 1=1 --",
  '%s%n',
  'null',
  'undefined',
  ' \t\n ',
];

// Realistic strings
export const REALISTIC_STRINGS: readonly string[] = [
  'John Doe',
  'john@example.com',
  '0',
  '1',
  '42',
  '3.14',
  'Hello World',
  'Test input',
  'user123',
  'item_456',
  'value789',
  'short',
];
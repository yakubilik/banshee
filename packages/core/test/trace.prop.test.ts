// @vitest-environment node
import { describe, expect, test } from 'vitest';
import * as fc from 'fast-check';
import { parseTrace, serializeTrace } from '../src/trace';
import type { Action, Trace } from '../src/trace';

const NUM_RUNS = Number(process.env.FC_NUM_RUNS ?? 200);

const selectorArb = fc.string({ minLength: 1, maxLength: 30 });
const actionArb = fc.oneof(
  fc.record({ kind: fc.constant('click' as const), selector: selectorArb }),
  fc.record({ kind: fc.constant('type' as const), selector: selectorArb, text: fc.string() }),
  fc.record({ kind: fc.constant('key' as const), selector: selectorArb, key: fc.constantFrom('Tab' as const, 'Enter' as const, 'Escape' as const) }),
  fc.record({ kind: fc.constant('select' as const), selector: selectorArb, index: fc.integer({ min: 0, max: 50 }) })
);

const traceArb = fc.tuple(fc.integer(), fc.option(fc.webUrl(), { nil: undefined }), fc.array(actionArb, { maxLength: 50 })).map(([seed, url, actions]) => {
  const t: Trace = { version: 1, seed, actions };
  if (url !== undefined) t.url = url;
  return t;
});

describe('trace serialization', () => {
  test('round trip: parseTrace(serializeTrace(t)) deep-equals t', () => {
    fc.assert(fc.property(traceArb, (t) => {
      expect(parseTrace(serializeTrace(t))).toEqual(t);
    }), { numRuns: NUM_RUNS });
  });

  test('serializeTrace output is 2-space indented JSON', () => {
    fc.assert(fc.property(traceArb, (t) => {
      expect(serializeTrace(t)).toBe(JSON.stringify(t, null, 2));
    }), { numRuns: NUM_RUNS });
  });
});

describe('parseTrace error cases', () => {
  test.each([
    'not json',
    'null',
    '[]',
    JSON.stringify({ version: 2, seed: 1, actions: [] }),
    JSON.stringify({ version: 1, seed: 1.5, actions: [] }),
    JSON.stringify({ version: 1, seed: 1, actions: {} as unknown as Action[] }),
    JSON.stringify({ version: 1, seed: 1, actions: [{ kind: 'hover' as const, selector: '#a' }] }),
    JSON.stringify({ version: 1, seed: 1, actions: [{ kind: 'type' as const, selector: '#a' }] }),
    JSON.stringify({ version: 1, seed: 1, actions: [{ kind: 'select' as const, selector: '#a', index: '2' as unknown as number }] }),
    JSON.stringify({ version: 1, seed: 1, actions: [{ kind: 'key' as const, selector: '#a', key: 'Space' as const }] }),
    JSON.stringify({ version: 1, seed: 1, actions: [{ kind: 'click' } as unknown as Action] }),
    JSON.stringify({ version: 1, seed: 1, url: 5 as unknown as string, actions: [] }),
  ])('throws TypeError for %s', (s) => {
    expect(() => parseTrace(s)).toThrow(TypeError);
  });
});

describe('parseTrace trimming', () => {
  test('strips unknown action fields', () => {
    const json = JSON.stringify({ version: 1, seed: 7, actions: [{ kind: 'click' as const, selector: '#a', extra: true } as unknown as Action] });
    const result = parseTrace(json);
    expect(result).toEqual({ version: 1, seed: 7, actions: [{ kind: 'click', selector: '#a' }] });
  });
});
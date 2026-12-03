// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { createDetector } from '../src/detector';

// Keep one user-level 'error' listener registered so vitest's jsdom env does not report our synthetic ErrorEvents as unhandled.
const swallow = (): void => {};
beforeAll(() => window.addEventListener('error', swallow));
afterAll(() => window.removeEventListener('error', swallow));

let d: ReturnType<typeof createDetector>;

beforeEach(() => {
  d = createDetector(window);
});

afterEach(() => {
  d.stop();
});

describe('createDetector', () => {
  test('records window error events', () => {
    d.start();
    window.dispatchEvent(new ErrorEvent('error', { error: new TypeError('boom'), message: 'boom' }));

    const failures = d.failures;
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatchObject({ source: 'error', message: 'boom', name: 'TypeError', step: 0 });
    expect(typeof failures[0]?.stack).toBe('string');
  });

  test('records unhandledrejection', () => {
    d.start();
    const ev = new Event('unhandledrejection');
    Object.assign(ev, { reason: new Error('nope') });
    window.dispatchEvent(ev);

    const failures = d.failures;
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatchObject({ source: 'unhandledrejection', message: 'nope', name: 'Error' });
  });

  test('records errors from another realm (duck-typed, not instanceof Error)', () => {
    d.start();
    const foreign = { name: 'TypeError', message: 'cannot read price', stack: 'TypeError: cannot read price\n    at checkout (state.ts:1:1)' };
    window.dispatchEvent(new ErrorEvent('error', { error: foreign, message: 'Uncaught TypeError: cannot read price' }));
    expect(d.failures[0]).toMatchObject({ source: 'error', message: 'cannot read price', name: 'TypeError', stack: foreign.stack });
  });

  test('records unhandledrejection with non-Error reason', () => {
    d.start();
    const ev = new Event('unhandledrejection');
    Object.assign(ev, { reason: 'plain' });
    window.dispatchEvent(ev);

    const failures = d.failures;
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatchObject({ source: 'unhandledrejection', message: 'plain' });
  });

  test('patches console.error with passthrough and records', () => {
    const orig = console.error;
    const spy = vi.fn();
    console.error = spy;
    d.start();
    console.error('bad', 42);
    expect(spy).toHaveBeenCalledWith('bad', 42);
    expect(d.failures[0]).toMatchObject({ source: 'console.error', message: 'bad 42' });
    d.stop();
    expect(console.error).toBe(spy);
    console.error = orig;
  });

  test('start is idempotent (one listener)', () => {
    d.start();
    d.start();
    window.dispatchEvent(new ErrorEvent('error', { error: new TypeError('boom'), message: 'boom' }));
    expect(d.failures).toHaveLength(1);
  });

  test('stop removes listeners and allows restart', () => {
    d.start();
    d.stop();
    window.dispatchEvent(new ErrorEvent('error', { error: new TypeError('boom'), message: 'boom' }));
    expect(d.failures).toHaveLength(0);

    d.start();
    window.dispatchEvent(new ErrorEvent('error', { error: new TypeError('boom'), message: 'boom' }));
    expect(d.failures).toHaveLength(1);
  });

  test('setStep is used for subsequent failures', () => {
    d.start();
    d.setStep(17);
    window.dispatchEvent(new ErrorEvent('error', { error: new TypeError('boom'), message: 'boom' }));
    expect(d.failures[0]).toMatchObject({ source: 'error', step: 17 });
  });

  test('invariant returning false records failure with name and step', () => {
    d.invariant('cart total >= 0', () => false);
    const f = d.checkInvariants(3);
    expect(f).toMatchObject({ source: 'invariant', message: 'cart total >= 0', step: 3 });
    expect(d.failures).toHaveLength(1);
    expect(d.failures[0]).toBe(f);
  });

  test('invariant throwing counts as failed with the error message', () => {
    d.invariant('throws', () => { throw new Error('💥'); });
    const f = d.checkInvariants(0);
    expect(f).toMatchObject({ source: 'invariant', message: '💥' });
    expect(d.failures).toHaveLength(1);
  });

  test('invariants are checked in registration order and the first failing one is returned', () => {
    d.invariant('a passes', () => true);
    d.invariant('b fails', () => false);
    d.invariant('c fails', () => false);
    const f = d.checkInvariants(0);
    expect(f).toMatchObject({ source: 'invariant', message: 'b fails' });
    expect(d.failures).toHaveLength(1);
  });

  test('checkInvariants returns null when all pass', () => {
    d.invariant('a passes', () => true);
    d.invariant('b passes', () => true);
    const f = d.checkInvariants(0);
    expect(f).toBe(null);
    expect(d.failures).toHaveLength(0);
  });

  test('reset clears failures but keeps invariants and started state', () => {
    d.start();
    d.invariant('always false', () => false);
    d.checkInvariants(0);
    expect(d.failures).toHaveLength(1);

    d.reset();
    expect(d.failures).toHaveLength(0);
    expect(d.checkInvariants(1)).not.toBe(null);
    expect(d.failures).toHaveLength(1);

    window.dispatchEvent(new ErrorEvent('error', { error: new TypeError('boom'), message: 'boom' }));
    expect(d.failures).toHaveLength(2);
    expect(d.failures[1]).toMatchObject({ source: 'error' });
  });
});
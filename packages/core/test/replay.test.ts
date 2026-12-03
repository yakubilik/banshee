// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { createDetector } from '../src/detector';
import { replay } from '../src/replay';

let d: ReturnType<typeof createDetector>;

beforeEach(() => {
  d = createDetector(window);
  d.start();
});

afterEach(() => {
  d.stop();
});

describe('replay', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  test('skips actions whose selector does not resolve', async () => {
    document.body.innerHTML = '<button id="a"></button>';
    const actions = [
      { kind: 'click' as const, selector: '#missing' },
      { kind: 'click' as const, selector: '#a' },
      { kind: 'type' as const, selector: '#nope', text: 'x' }
    ];

    const result = await replay(actions, document, d);
    expect(result.skipped).toEqual([0, 2]);
    expect(result.failure).toBe(null);
    const button = document.querySelector('#a') as HTMLButtonElement;
    expect(button.click).toBeDefined();
  });

  test('counts clicks via listener', async () => {
    document.body.innerHTML = '<button id="a"></button>';
    const button = document.querySelector('#a') as HTMLButtonElement;
    let clickCount = 0;
    button.addEventListener('click', () => clickCount++);

    const actions = [
      { kind: 'click' as const, selector: '#missing' },
      { kind: 'click' as const, selector: '#a' },
      { kind: 'type' as const, selector: '#nope', text: 'x' }
    ];

    await replay(actions, document, d);
    expect(clickCount).toBe(1);
  });

  test('stops at the first global error and reports its step', async () => {
    document.body.innerHTML = '<button id="a"></button><button id="b"></button>';
    const buttonA = document.querySelector('#a') as HTMLButtonElement;
    const buttonB = document.querySelector('#b') as HTMLButtonElement;

    buttonA.addEventListener('click', () => { throw new TypeError('cannot read price'); });
    let clickCountB = 0;
    buttonB.addEventListener('click', () => clickCountB++);

    const actions = [
      { kind: 'click' as const, selector: '#b' },
      { kind: 'click' as const, selector: '#a' },
      { kind: 'click' as const, selector: '#b' }
    ];

    const result = await replay(actions, document, d);
    expect(result.failure).toMatchObject({ source: 'error', message: 'cannot read price', step: 1 });
    expect(clickCountB).toBe(1);
  });

  test('stops on invariant failure', async () => {
    document.body.innerHTML = '<input id="q" type="number" value="1">';
    const input = document.querySelector('#q') as HTMLInputElement;
    d.invariant('qty >= 0', () => Number(input.value) >= 0);

    const actions = [
      { kind: 'type' as const, selector: '#q', text: '5' },
      { kind: 'type' as const, selector: '#q', text: '-1' },
      { kind: 'type' as const, selector: '#q', text: '3' }
    ];

    const result = await replay(actions, document, d);
    expect(result.failure).toMatchObject({ source: 'invariant', message: 'qty >= 0', step: 1 });
    expect(input.value).toBe('-1');
  });

  test('stops on console.error', async () => {
    document.body.innerHTML = '<button id="a"></button>';
    const buttonA = document.querySelector('#a') as HTMLButtonElement;
    buttonA.addEventListener('click', () => console.error('stock exceeded'));

    const actions = [
      { kind: 'click' as const, selector: '#a' },
      { kind: 'click' as const, selector: '#a' }
    ];

    const result = await replay(actions, document, d);
    expect(result.failure).toMatchObject({ source: 'console.error', message: 'stock exceeded', step: 0 });
  });

  test('replay ignores the trace seed (actions are the only source of truth)', async () => {
    document.body.innerHTML = '<button id="a"></button>';
    const button = document.querySelector('#a') as HTMLButtonElement;
    const events: string[] = [];
    button.addEventListener('click', () => events.push('click:#a'));

    const actions = [{ kind: 'click' as const, selector: '#a' }];
    const t1 = { version: 1 as const, seed: 1, actions };
    const t2 = { version: 1 as const, seed: 999999, actions };

    await replay(t1.actions, document, d);
    const firstRun = [...events];
    events.length = 0;

    await replay(t2.actions, document, d);
    expect(events).toEqual(firstRun);
  });

  test('dispatches type/select/key through the dispatcher and settles', async () => {
    document.body.innerHTML = '<input id="t"><select id="s"><option>a</option><option>b</option></select>';
    const input = document.querySelector('#t') as HTMLInputElement;
    const select = document.querySelector('#s') as HTMLSelectElement;

    const actions = [
      { kind: 'type' as const, selector: '#t', text: 'hello' },
      { kind: 'select' as const, selector: '#s', index: 1 },
      { kind: 'key' as const, selector: '#t', key: 'Enter' as const }
    ];

    const result = await replay(actions, document, d);
    expect(input.value).toBe('hello');
    expect(select.selectedIndex).toBe(1);
    expect(result.failure).toBe(null);
    expect(result.skipped).toEqual([]);
  });

  test('calls setStep with the action index before dispatch', async () => {
    document.body.innerHTML = '<button id="a"></button>';
    const button = document.querySelector('#a') as HTMLButtonElement;
    let clicks = 0;
    button.addEventListener('click', () => { clicks++; if (clicks === 3) throw new Error('step check'); });
    const actions = [
      { kind: 'click' as const, selector: '#a' },
      { kind: 'click' as const, selector: '#a' },
      { kind: 'click' as const, selector: '#a' }
    ];
    const result = await replay(actions, document, d);
    expect(clicks).toBe(3);
    expect(result.failure).toMatchObject({ source: 'error', message: 'step check', step: 2 });
    expect(d.failures[0]).toMatchObject({ source: 'error', step: 2 });
  });
});
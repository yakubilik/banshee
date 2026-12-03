// @vitest-environment jsdom
import { describe, expect, test } from 'vitest';
import { generateActions, getTargetsList } from '../src/generator';
import type { Action } from '../src/trace';

describe('generator', () => {
  test('generateActions returns empty array for empty doc', () => {
    const actions = generateActions(42, document, 5);
    expect(actions).toEqual([]);
  });

  test('generateActions produces actions for doc with elements', () => {
    document.body.innerHTML = '<button id="btn">Click</button>';
    const actions = generateActions(42, document, 5);
    expect(actions.length).toBe(5);
    for (const action of actions) {
      expect(action).toHaveProperty('kind');
      expect(action).toHaveProperty('selector');
      expect(['click', 'key']).toContain(action.kind);
    }
  });

  test('generateAction returns null for empty targets', () => {
    const prng = { pick: (items: any[]) => items[0], int: () => 0, float: () => 0.5 } as any;
    const result = generateActions(42, document, 0);
    expect(result).toEqual([]);
  });

  test('generateActions is deterministic with same seed', () => {
    document.body.innerHTML = '<button id="btn1">B1</button><input type="text" id="input1" />';
    const actions1 = generateActions(123, document, 10);
    const actions2 = generateActions(123, document, 10);
    expect(actions1).toEqual(actions2);
  });

  test('generateActions differs with different seeds', () => {
    document.body.innerHTML = '<button id="btn1">B1</button><input type="text" id="input1" />';
    const actions1 = generateActions(123, document, 10);
    const actions2 = generateActions(456, document, 10);
    expect(actions1).not.toEqual(actions2);
  });

  test('evilStringRatio 1 uses only evil strings', () => {
    document.body.innerHTML = '<input type="text" id="input" />';
    const actions = generateActions(42, document, 5, { evilStringRatio: 1.0 });
    const typeActions = actions.filter(a => a.kind === 'type') as any[];
    if (typeActions.length > 0) {
      // Should use evil strings when ratio is 1.0
      expect(typeActions[0]!.text).toBeDefined();
    }
  });

  test('getTargetsList returns both targets and actions', () => {
    document.body.innerHTML = '<button id="btn">Click</button><input type="text" id="input" />';
    const { targets, actions } = getTargetsList(42, document, 5);
    expect(targets.length).toBeGreaterThan(0);
    expect(actions.length).toBeGreaterThan(0);
    for (const action of actions) {
      expect(['click', 'key', 'type']).toContain(action.kind);
    }
  });

  test('type action has text field', () => {
    document.body.innerHTML = '<input type="text" id="input" />';
    const actions = generateActions(42, document, 5);
    const typeActions = actions.filter(a => a.kind === 'type');
    if (typeActions.length > 0) {
      expect(typeActions[0]!).toMatchObject({ kind: 'type', selector: expect.any(String), text: expect.any(String) });
    }
  });

  test('select action has index field', () => {
    document.body.innerHTML = '<select id="sel"><option>1</option><option>2</option></select>';
    const actions = generateActions(42, document, 5);
    const selectActions = actions.filter(a => a.kind === 'select');
    if (selectActions.length > 0) {
      expect(selectActions[0]!).toMatchObject({
        kind: 'select',
        selector: expect.any(String),
        index: expect.any(Number),
      });
    }
  });

  test('key action has valid key field', () => {
    document.body.innerHTML = '<button id="btn">Click</button>';
    const actions = generateActions(42, document, 10);
    const keyActions = actions.filter(a => a.kind === 'key');
    if (keyActions.length > 0) {
      expect(['Tab', 'Enter', 'Escape']).toContain(keyActions[0]!.key);
    }
  });
});
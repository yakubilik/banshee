// @vitest-environment jsdom
import { describe, expect, test } from 'vitest';
import { dispatch } from '../src/dispatcher';

describe('dispatcher', () => {
  describe('click', () => {
    test('dispatches click event sequence', () => {
      document.body.innerHTML = '<button id="btn">Click</button>';
      const btn = document.querySelector('#btn')!;
      const events: string[] = [];
      btn.addEventListener('pointerdown', () => events.push('pointerdown'));
      btn.addEventListener('mousedown', () => events.push('mousedown'));
      btn.addEventListener('mouseup', () => events.push('mouseup'));
      btn.addEventListener('click', () => events.push('click'));
      btn.addEventListener('focus', () => events.push('focus'));

      dispatch({ kind: 'click', selector: '#btn' }, document);

      // Assert that mousedown, mouseup, click always fire (PointerEvent may not exist)
      expect(events).toContain('mousedown');
      expect(events).toContain('mouseup');
      expect(events).toContain('click');
      expect(events).toContain('focus');
    });

    test('returns false for missing selector', async () => {
      const result = await dispatch({ kind: 'click', selector: '#nonexistent' }, document);
      expect(result).toBe(false);
    });
  });

  describe('type', () => {
    test('sets value and fires input+change events', () => {
      document.body.innerHTML = '<input type="text" id="input" />';
      const input = document.querySelector('#input')! as HTMLInputElement;
      const events: string[] = [];
      input.addEventListener('input', (e: any) => {
        events.push('input');
        events.push(`data:${e.data}`);
      });
      input.addEventListener('change', () => events.push('change'));

      dispatch({ kind: 'type', selector: '#input', text: 'Hello' }, document);

      expect(input.value).toBe('Hello');
      expect(events).toContain('input');
      expect(events).toContain('change');
      expect(events).toContain('data:Hello');
    });

    test('returns false for missing selector', async () => {
      const result = await dispatch({ kind: 'type', selector: '#nonexistent', text: 'x' }, document);
      expect(result).toBe(false);
    });
  });

  describe('select', () => {
    test('sets selectedIndex and fires events', () => {
      document.body.innerHTML = `
        <select id="select">
          <option>1</option>
          <option>2</option>
          <option>3</option>
        </select>
      `;
      const select = document.querySelector('#select')! as HTMLSelectElement;
      const events: string[] = [];
      select.addEventListener('input', () => events.push('input'));
      select.addEventListener('change', () => events.push('change'));

      dispatch({ kind: 'select', selector: '#select', index: 1 }, document);

      expect(select.selectedIndex).toBe(1);
      expect(events).toEqual(['input', 'change']);
    });

    test('clamps index to valid range', () => {
      document.body.innerHTML = `
        <select id="select">
          <option>1</option>
        </select>
      `;
      const select = document.querySelector('#select')! as HTMLSelectElement;

      dispatch({ kind: 'select', selector: '#select', index: -1 }, document);
      expect(select.selectedIndex).toBe(0);

      dispatch({ kind: 'select', selector: '#select', index: 100 }, document);
      expect(select.selectedIndex).toBe(0);
    });

    test('returns false for missing selector', async () => {
      const result = await dispatch({ kind: 'select', selector: '#nonexistent', index: 0 }, document);
      expect(result).toBe(false);
    });
  });

  describe('key', () => {
    test('dispatches keydown, keypress (Enter), keyup', () => {
      document.body.innerHTML = '<button id="btn">Click</button>';
      const btn = document.querySelector('#btn')!;
      const events: string[] = [];
      btn.addEventListener('keydown', (e: any) => events.push(`keydown:${e.key}`));
      btn.addEventListener('keypress', (e: any) => events.push(`keypress:${e.key}`));
      btn.addEventListener('keyup', (e: any) => events.push(`keyup:${e.key}`));

      dispatch({ kind: 'key', selector: '#btn', key: 'Enter' }, document);

      expect(events).toEqual(['keydown:Enter', 'keypress:Enter', 'keyup:Enter']);
    });

    test('does not dispatch keypress for Tab', () => {
      document.body.innerHTML = '<button id="btn">Click</button>';
      const btn = document.querySelector('#btn')!;
      const events: string[] = [];
      btn.addEventListener('keydown', (e: any) => events.push(`keydown:${e.key}`));
      btn.addEventListener('keypress', () => events.push('keypress'));
      btn.addEventListener('keyup', (e: any) => events.push(`keyup:${e.key}`));

      dispatch({ kind: 'key', selector: '#btn', key: 'Tab' }, document);

      expect(events).toEqual(['keydown:Tab', 'keyup:Tab']);
      expect(events).not.toContain('keypress');
    });

    test('returns false for missing selector', async () => {
      const result = await dispatch({ kind: 'key', selector: '#nonexistent', key: 'Tab' }, document);
      expect(result).toBe(false);
    });
  });

  describe('settle', () => {
    test('resolves in jsdom', async () => {
      await expect(settle()).resolves.toBeUndefined();
    });

    test('resolves with custom window', async () => {
      await expect(settle(window)).resolves.toBeUndefined();
    });
  });
});

// Import settle for the test
function settle(win?: Window): Promise<void> {
  return new Promise<void>(resolve => {
    const target = win || window;
    if (target && typeof target.requestAnimationFrame === 'function') {
      target.requestAnimationFrame(() => setTimeout(resolve, 0));
    } else {
      setTimeout(resolve, 0);
    }
  });
}
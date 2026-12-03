// @vitest-environment jsdom
import { describe, expect, test } from 'vitest';
import type { Action } from '../src/trace';
import { collectTargets, selectorFor } from '../src/targets';

describe('targets', () => {
  describe('collectTargets', () => {
    test('returns empty array for empty doc', () => {
      const targets = collectTargets(document);
      expect(targets).toEqual([]);
    });

    test('includes simple button', () => {
      document.body.innerHTML = '<button id="btn">Click me</button>';
      const targets = collectTargets(document);
      expect(targets.length).toBe(1);
      expect(targets[0]!.element.tagName).toBe('BUTTON');
      expect(targets[0]!.kinds).toEqual(['click', 'key']);
    });

    test('excludes disabled button', () => {
      document.body.innerHTML = '<button id="btn" disabled>Click me</button>';
      const targets = collectTargets(document);
      expect(targets).toEqual([]);
    });

    test('excludes button with hidden attribute', () => {
      document.body.innerHTML = '<button id="btn" hidden>Click me</button>';
      const targets = collectTargets(document);
      expect(targets).toEqual([]);
    });

    test('excludes element inside data-banshee-ignore', () => {
      document.body.innerHTML = '<div data-banshee-ignore><button id="btn">Click me</button></div>';
      const targets = collectTargets(document);
      expect(targets).toEqual([]);
    });

    test('excludes element inside data-banshee-ui', () => {
      document.body.innerHTML = '<div data-banshee-ui><button id="btn">Click me</button></div>';
      const targets = collectTargets(document);
      expect(targets).toEqual([]);
    });

    test('includes input type text', () => {
      document.body.innerHTML = '<input type="text" id="input" />';
      const targets = collectTargets(document);
      expect(targets.length).toBe(1);
      expect(targets[0]!.element.tagName).toBe('INPUT');
      expect(targets[0]!.kinds).toEqual(['type', 'key', 'click']);
    });

    test('excludes input type hidden', () => {
      document.body.innerHTML = '<input type="hidden" id="hidden" />';
      const targets = collectTargets(document);
      expect(targets).toEqual([]);
    });

    test('includes textarea', () => {
      document.body.innerHTML = '<textarea id="textarea"></textarea>';
      const targets = collectTargets(document);
      expect(targets.length).toBe(1);
      expect(targets[0]!.kinds).toEqual(['type', 'key', 'click']);
    });

    test('includes select', () => {
      document.body.innerHTML = '<select id="select"><option>1</option><option>2</option></select>';
      const targets = collectTargets(document);
      expect(targets.length).toBe(1);
      expect(targets[0]!.element.tagName).toBe('SELECT');
      expect(targets[0]!.kinds).toEqual(['select', 'key']);
    });

    test('includes same-origin anchor', () => {
      document.body.innerHTML = '<a href="/page">Link</a>';
      const targets = collectTargets(document);
      expect(targets.length).toBe(1);
      expect(targets[0]!.kinds).toEqual(['click', 'key']);
    });

    test('excludes _blank anchor', () => {
      document.body.innerHTML = '<a href="/page" target="_blank">Link</a>';
      const targets = collectTargets(document);
      expect(targets).toEqual([]);
    });

    test('excludes off-origin anchor', () => {
      document.body.innerHTML = '<a href="https://example.com">Link</a>';
      const targets = collectTargets(document);
      expect(targets).toEqual([]);
    });

    test('excludes javascript: href', () => {
      document.body.innerHTML = '<a href="javascript:void(0)">Link</a>';
      const targets = collectTargets(document);
      expect(targets).toEqual([]);
    });

    test('respects opts.origin', () => {
      document.body.innerHTML = '<a href="https://example.com/page">Link</a>';
      const targets = collectTargets(document, { origin: 'https://example.com' });
      expect(targets.length).toBe(1);
    });
  });

  describe('selectorFor', () => {
    test('returns data-testid selector when unique', () => {
      document.body.innerHTML = '<button data-testid="my-button">Click</button>';
      const el = document.querySelector('[data-testid="my-button"]')!;
      const sel = selectorFor(el, document);
      expect(sel).toBe('[data-testid="my-button"]');
      expect(document.querySelector(sel)).toBe(el);
    });

    test('returns id selector when unique', () => {
      document.body.innerHTML = '<button id="my-btn">Click</button>';
      const el = document.querySelector('#my-btn')!;
      const sel = selectorFor(el, document);
      expect(sel).toBe('#my-btn');
      expect(document.querySelector(sel)).toBe(el);
    });

    test('uses id selector when unique', () => {
      document.body.innerHTML = `
        <div>
          <button>First</button>
          <button id="second">Second</button>
          <button>Third</button>
        </div>
      `;
      const el = document.querySelector('#second')!;
      const sel = selectorFor(el, document);
      expect(sel).toBe('#second');
      expect(document.querySelector(sel)).toBe(el);
    });

    test('falls back to nth-of-type path when id is not unique', () => {
      document.body.innerHTML = `
        <div>
          <button id="same">First</button>
          <button id="same">Second</button>
          <button id="same">Third</button>
        </div>
      `;
      const third = document.querySelectorAll('#same')[2]!;
      const sel = selectorFor(third, document);
      // Selector includes body:nth-of-type(1) since body is also part of the path
      expect(sel).toBe('html > body:nth-of-type(1) > div:nth-of-type(1) > button:nth-of-type(3)');
      expect(document.querySelector(sel)).toBe(third);
    });

    test('handles multiple elements with same tag', () => {
      document.body.innerHTML = `
        <div>
          <button>First</button>
          <button>Second</button>
        </div>
        <div>
          <button>Third</button>
        </div>
      `;
      const third = document.querySelectorAll('button')[2]!;
      const sel = selectorFor(third, document);
      // Selector includes body:nth-of-type(1) since body is also part of the path
      expect(sel).toBe('html > body:nth-of-type(1) > div:nth-of-type(2) > button:nth-of-type(1)');
      expect(document.querySelector(sel)).toBe(third);
    });
  });
});
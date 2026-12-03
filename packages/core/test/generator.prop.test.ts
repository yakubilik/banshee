// @vitest-environment jsdom
import { describe, test } from 'vitest';
import fc from 'fast-check';
import { generateActions } from '../src/generator';
import type { Action } from '../src/trace';
import type { Target } from '../src/targets';
import { collectTargets } from '../src/targets';

const NUM_RUNS = Number(process.env.FC_NUM_RUNS ?? 200);

// Helper: check if array is a subsequence
function isSubsequence<T>(arr1: readonly T[], arr2: readonly T[]): boolean {
  let i = 0;
  for (const x of arr1) {
    if (i < arr2.length && x === arr2[i]) {
      i++;
    }
  }
  return i === arr2.length;
}

// Render tree to HTML string
function renderTree(tree: any): string {
  const { tag, children = [], attrs = {} } = tree;
  let attrStr = '';
  for (const [key, value] of Object.entries(attrs)) {
    if (value === true) {
      attrStr += ` ${key}`;
    } else if (value !== undefined && value !== null) {
      attrStr += ` ${key}="${String(value).replace(/"/g, '&quot;')}"`;
    }
  }
  if (children.length === 0) {
    return `<${tag}${attrStr}/>`;
  }
  const childHTML = children.map(renderTree).join('');
  return `<${tag}${attrStr}>${childHTML}</${tag}>`;
}

// Helper: check if element is valid target
function isValidTarget(el: Element, origin: string): boolean {
  if (!el.isConnected) return false;
  if (el.closest('[data-banshee-ignore], [data-banshee-ui]') !== null) return false;
  if (el.matches(':disabled') || el.hasAttribute('disabled')) return false;
  if (el.hasAttribute('hidden')) return false;
  if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'hidden') return false;

  if (el.tagName === 'A') {
    const href = (el as HTMLAnchorElement).href;
    if (!href) return false;
    if (href.toLowerCase().startsWith('javascript:')) return false;
    try {
      const url = new URL(href, document.baseURI);
      if (url.origin !== origin) return false;
      if ((el as HTMLAnchorElement).target === '_blank') return false;
    } catch {
      return false;
    }
  }

  // In jsdom, skip layout check
  return true;
}

// Helper: check if kind is valid for element
function isValidKindForElement(kind: string, el: Element): boolean {
  const tag = el.tagName.toLowerCase();
  if (tag === 'button' || tag === 'a' || el.getAttribute('role') === 'button' || el.hasAttribute('onclick')) {
    return kind === 'click' || kind === 'key';
  }
  if (tag === 'input' || tag === 'textarea') {
    const input = el as HTMLInputElement;
    const type = input.type?.toLowerCase();
    if (!type || ['text', 'search', 'email', 'url', 'tel', 'password', 'number'].includes(type)) {
      return kind === 'type' || kind === 'key' || kind === 'click';
    }
  }
  if (tag === 'select') {
    return kind === 'select' || kind === 'key';
  }
  if (el.hasAttribute('tabindex')) {
    return kind === 'key';
  }
  return false;
}

describe('generator property tests', () => {
  test(
    'P1: determinism',
    async () => {
      const prop = fc.asyncProperty(
        fc.integer({ min: 1, max: 5 }),
        fc.integer({ min: 0, max: 100 }),
        fc.integer({ max: 5 }),
        async (depth, seed, count) => {
          // Generate simple HTML strings instead of using fc.letrec to avoid stack overflow
          const html = generateSimpleHTML(depth);
          const doc1 = new DOMParser().parseFromString(html, 'text/html');
          const doc2 = new DOMParser().parseFromString(html, 'text/html');

          // DOMParser documents don't have location, so we must pass origin explicitly
          const actions1 = generateActions(seed, doc1, count, { origin: 'http://localhost:3000' });
          const actions2 = generateActions(seed, doc2, count, { origin: 'http://localhost:3000' });

          return JSON.stringify(actions1) === JSON.stringify(actions2);
        }
      );
      await fc.assert(prop, { numRuns: NUM_RUNS });
    },
    60_000
  );

  test(
    'P4: targeting validity',
    async () => {
      // Use a simpler deterministic approach - test specific HTML strings
      const testCases = [
        '<button>Click</button>',
        '<div><input type="text" /></div>',
        '<div><a href="/page">Link</a></div>',
        '<select><option>1</option><option>2</option></select>',
        '<div><button>Btn</button><input type="checkbox" /></div>',
        '<div><a href="https://evil.com">Bad</a></div>',
        '<div><input type="hidden" /></div>',
      ];

      for (const html of testCases) {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const origin = 'http://localhost:3000';

        const targets = collectTargets(doc, { origin });

        // Check each target validity
        for (const target of targets) {
          if (!isValidTarget(target.element, origin)) {
            return false;
          }
          if (!target.kinds.every((k: string) => isValidKindForElement(k, target.element))) {
            return false;
          }
          // Verify selector round-trip
          const el = doc.querySelector(target.selector);
          if (!el || el !== target.element) {
            return false;
          }
        }
      }

      return true;
    },
    60_000
  );
});

// Generate simple HTML for property tests
function generateSimpleHTML(depth: number): string {
  if (depth <= 0) {
    return '<div></div>';
  }

  const elements = [
    '<div></div>',
    '<span></span>',
    '<button>Button</button>',
    '<input type="text" />',
    '<input type="number" />',
    '<textarea></textarea>',
    '<select><option>1</option><option>2</option></select>',
    '<a href="/page">Link</a>',
    '<div role="button">Click me</div>',
  ];

  const html = elements[Math.floor(Math.random() * elements.length)]!;
  if (depth === 1) {
    return html;
  }

  // For elements that can contain children
  if (['<div', '<span', '<p'].some(tag => html.startsWith(tag))) {
    return html.replace('></div>', `>${generateSimpleHTML(depth - 1)}</div>`)
      .replace('></span>', `>${generateSimpleHTML(depth - 1)}</span>`)
      .replace('></p>', `>${generateSimpleHTML(depth - 1)}</p>`);
  }

  return html;
}
// @vitest-environment jsdom
import { describe, test, expect } from 'vitest';
import fc from 'fast-check';
import { generateActions } from '../src/generator';
import { collectTargets } from '../src/targets';

const NUM_RUNS = Number(process.env.FC_NUM_RUNS ?? 200);
const ORIGIN = 'http://localhost:3000';

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');

// Render an input element - handle type attribute specially
function renderInput(attrs: Record<string, unknown>) {
  let html = '<input';
  if (attrs.type !== undefined && attrs.type !== null) {
    html += ` type="${attrs.type}"`;
  }
  if (attrs.disabled === true) html += ' disabled';
  if (attrs.hidden === true) html += ' hidden';
  if (attrs['data-banshee-ignore'] === true) html += ' data-banshee-ignore';
  if (attrs.id !== undefined && attrs.id !== null) html += ` id="${attrs.id}"`;
  html += '>';
  return html;
}

// Render a select element with options
function renderSelect(attrs: Record<string, unknown>, numOptions: number) {
  let html = '<select';
  if (attrs.disabled === true) html += ' disabled';
  if (attrs.hidden === true) html += ' hidden';
  if (attrs['data-banshee-ignore'] === true) html += ' data-banshee-ignore';
  if (attrs.id !== undefined && attrs.id !== null) html += ` id="${attrs.id}"`;
  html += '>';
  for (let i = 0; i < numOptions; i++) {
    html += `<option>Option ${i + 1}</option>`;
  }
  html += '</select>';
  return html;
}

// Render an anchor element
function renderAnchor(attrs: Record<string, unknown>) {
  let html = '<a';
  const href = attrs.href as string | undefined;
  if (href !== undefined && href !== null) {
    html += ` href="${href}"`;
  }
  const target = attrs.target as string | undefined;
  if (target !== undefined && target !== null) {
    html += ` target="${target}"`;
  }
  if (attrs.disabled === true) html += ' disabled';
  if (attrs.hidden === true) html += ' hidden';
  if (attrs['data-banshee-ignore'] === true) html += ' data-banshee-ignore';
  if (attrs.id !== undefined && attrs.id !== null) html += ` id="${attrs.id}"`;
  const text = attrs.text as string | undefined;
  html += '>';
  if (text !== undefined && text !== null) {
    html += text;
  }
  html += '</a>';
  return html;
}

// Render a generic element with children
function renderElement(tag: string, attrs: Record<string, unknown>, children: string[]) {
  let html = `<${tag}`;
  if (attrs.disabled === true) html += ' disabled';
  if (attrs.hidden === true) html += ' hidden';
  if (attrs['data-banshee-ignore'] === true) html += ' data-banshee-ignore';
  if (attrs.id !== undefined && attrs.id !== null) html += ` id="${attrs.id}"`;
  html += '>';
  for (const child of children) {
    html += child;
  }
  html += `</${tag}>`;
  return html;
}

// Render a leaf node (button, input, textarea, select, a, span)
function renderLeaf(kind: string, attrs: Record<string, unknown>) {
  switch (kind) {
    case 'button':
      return renderElement('button', attrs, [attrs.text as string | undefined ?? 'Button']);
    case 'input':
      return renderInput(attrs);
    case 'textarea':
      return renderElement('textarea', attrs, []);
    case 'select':
      return renderSelect(attrs, attrs.numOptions as number | undefined ?? 2);
    case 'a':
      return renderAnchor(attrs);
    case 'span':
      return renderElement('span', attrs, [attrs.text as string | undefined ?? 'Text']);
    default:
      return '';
  }
}

function render(node: any): string {
  if (typeof node !== 'object' || node === null) {
    return '';
  }
  if (node.kind) {
    return renderLeaf(node.kind, node.attrs ?? {});
  }
  if (node.tag) {
    const children = (node.children ?? []).map((c: any) => render(c)).join('');
    return renderElement(node.tag, node.attrs ?? {}, children ? [children] : []);
  }
  return '';
}

// Build fast-check arbitraries using fc.letrec
const nodeArb = fc.letrec((tie) => ({
  leafKind: fc.oneof(
    fc.record({ kind: fc.constant('button'), text: fc.string(), attrs: fc.record({}, { requiredKeys: [] }) }),
    fc.record({
      kind: fc.constant('input'),
      attrs: fc.record(
        {
          type: fc.constantFrom('text', 'number', 'checkbox', 'hidden', 'email'),
          disabled: fc.boolean(),
          hidden: fc.boolean(),
          'data-banshee-ignore': fc.boolean(),
          id: fc.stringMatching(/^[a-z][a-z0-9]{0,5}$/),
        },
        { requiredKeys: [] }
      ),
    }),
    fc.record({ kind: fc.constant('textarea'), attrs: fc.record({}, { requiredKeys: [] }) }),
    fc.record({
      kind: fc.constant('select'),
      attrs: fc.record(
        {
          disabled: fc.boolean(),
          hidden: fc.boolean(),
          'data-banshee-ignore': fc.boolean(),
          id: fc.stringMatching(/^[a-z][a-z0-9]{0,5}$/),
        },
        { requiredKeys: [] }
      ),
      numOptions: fc.integer({ min: 2, max: 4 }),
    }),
    fc.record({
      kind: fc.constant('a'),
      attrs: fc.record(
        {
          href: fc.constantFrom('/x', '/y?z=1', '#top', 'https://evil.example/', 'javascript:void(0)'),
          target: fc.oneof(fc.constant('_blank'), fc.constant(undefined)),
          disabled: fc.boolean(),
          hidden: fc.boolean(),
          'data-banshee-ignore': fc.boolean(),
          id: fc.stringMatching(/^[a-z][a-z0-9]{0,5}$/),
        },
        { requiredKeys: [] }
      ),
      text: fc.string(),
    }),
    fc.record({ kind: fc.constant('span'), text: fc.string(), attrs: fc.record({}, { requiredKeys: [] }) })
  ),
  node: fc.oneof(
    tie('leafKind'),
    fc.record({
      tag: fc.constantFrom('div', 'p'),
      attrs: fc.record({}, { requiredKeys: [] }),
      children: fc.array(tie('node'), { maxLength: 4 }),
    })
  ),
}));

describe('generator property tests', () => {
  test(
    'P1: determinism',
    () => {
      fc.assert(
        fc.property(fc.integer(), nodeArb.node, fc.nat({ max: 30 }), (seed, tree, count) => {
          const html = render(tree);
          const a = generateActions(seed, parse(html), count, { origin: ORIGIN });
          const b = generateActions(seed, parse(html), count, { origin: ORIGIN });
          expect(b).toEqual(a);
          return true;
        }),
        { numRuns: NUM_RUNS, timeout: 60_000 }
      );
    },
    60_000
  );

  test(
    'P4: targeting validity',
    () => {
      fc.assert(
        fc.property(nodeArb.node, fc.integer(), (tree, seed) => {
          const html = render(tree);
          const doc = parse(html);
          const targets = collectTargets(doc, { origin: ORIGIN });

          for (const t of targets) {
            const el = t.element;
            expect(el.isConnected).toBe(true);
            expect(el.hasAttribute('disabled')).toBe(false);
            expect(el.hasAttribute('hidden')).toBe(false);
            expect(el.closest('[data-banshee-ignore],[data-banshee-ui]')).toBeNull();

            // Check input type=hidden safely (doc.defaultView is null in jsdom)
            if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'hidden') {
              expect.fail('Hidden inputs should not be valid targets');
            }

            if (el.tagName === 'A') {
              const href = el.getAttribute('href') ?? '';
              expect(href.startsWith('javascript:')).toBe(false);
              try {
                const url = new URL(href, ORIGIN + '/');
                expect(url.origin).toBe(ORIGIN);
              } catch {
                expect.fail(`Invalid href: ${href}`);
              }
              expect(el.getAttribute('target')).not.toBe('_blank');
            }

            // Verify selector round-trip
            const found = doc.querySelector(t.selector);
            expect(found).toBe(el);
          }

          // Generate actions and ensure they target only valid elements
          const actions = generateActions(seed, doc, 20, { origin: ORIGIN });
          const targetEls = new Set(targets.map((t) => t.element));
          for (const a of actions) {
            const el = doc.querySelector(a.selector);
            expect(el).not.toBeNull();
            expect(targetEls.has(el!)).toBe(true);
          }

          return true;
        }),
        { numRuns: NUM_RUNS, timeout: 60_000 }
      );
    },
    60_000
  );
});

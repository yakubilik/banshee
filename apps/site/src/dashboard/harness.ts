import { collectTargets, createDetector, createPrng, dispatch, generateAction, replay, settle } from '@banshee/core';
import type { Action, Detector, Failure, FailureSource } from '@banshee/core';

export interface Step {
  action: Action;
  label: string;
}

export interface PageInvariant {
  name: string;
  fn: () => boolean;
}

// Invariants are declared by the target page itself: window.bansheeInvariants = [{ name, fn }].
// Entries that do not have a string name and a function are ignored.
export function readPageInvariants(win: Window | null | undefined): PageInvariant[] {
  const raw = (win as (Window & { bansheeInvariants?: unknown }) | null | undefined)?.bansheeInvariants;
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is PageInvariant =>
    typeof x === 'object' && x !== null &&
    typeof (x as PageInvariant).name === 'string' &&
    typeof (x as PageInvariant).fn === 'function');
}

export interface RunOptions {
  url: string;
  pageInvariants: boolean;
  countedSources: ReadonlySet<FailureSource>;
  pace: number;
  onStep?: (index: number, step: Step, el: Element | null) => void | Promise<void>;
}

export interface RunResult {
  steps: Step[];
  failure: Failure | null;
  skipped: number[];
}

function labelFor(el: Element): string | null {
  if (el.id) {
    const label = el.ownerDocument.querySelector(`label[for="${el.id}"]`);
    if (label) {
      return label.textContent?.trim() ?? null;
    }
  }
  return null;
}

export function describeStep(el: Element, action: Action): string {
  const name = (el.getAttribute('aria-label') ?? labelFor(el) ?? el.getAttribute('placeholder') ?? (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40) ?? '').trim();
  const ctx = el.getAttribute('data-product') ? ` (${el.getAttribute('data-product')})` : '';
  const what = name ? `“${name}”${ctx}` : `${el.tagName.toLowerCase()}${ctx}`;

  switch (action.kind) {
    case 'click':
      return `Click ${what}`;
    case 'type': {
      const text = (action.text ?? '').slice(0, 24);
      const displayText = text.length === 24 ? text + '…' : text;
      return `Type "${displayText}" into ${what}`;
    }
    case 'select': {
      const index = action.index;
      const select = el as HTMLSelectElement;
      const optionText = select.options[index]?.text ?? '#' + index;
      return `Select "${optionText}" in ${what}`;
    }
    case 'key': {
      const key = action.key;
      return `Press ${key} on ${what}`;
    }
    default:
      return String(action);
  }
}

export function elementCenter(el: Element, iframe: HTMLIFrameElement): { x: number; y: number } {
  const ir = iframe.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return {
    x: ir.left + Math.min(Math.max(r.left + r.width / 2, 0), ir.width),
    y: ir.top + Math.min(Math.max(r.top + r.height / 2, 0), ir.height),
  };
}

let loadCounter = 0;

function installDetector(win: Window, opts: RunOptions): Detector {
  const d = createDetector(win);
  d.start();
  if (opts.pageInvariants) {
    for (const inv of readPageInvariants(win)) {
      d.invariant(inv.name, () => inv.fn());
    }
  }
  return d;
}

function filtered(d: Detector, counted: ReadonlySet<FailureSource>): Detector {
  return {
    start: d.start.bind(d),
    stop: d.stop.bind(d),
    reset: d.reset.bind(d),
    invariant: d.invariant.bind(d),
    checkInvariants: d.checkInvariants.bind(d),
    setStep: d.setStep.bind(d),
    get failures() {
      return d.failures.filter(f => counted.has(f.source));
    },
  };
}

function firstCounted(d: Detector, counted: ReadonlySet<FailureSource>): Failure | null {
  return d.failures.find(f => counted.has(f.source)) ?? null;
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function createHarness(iframe: HTMLIFrameElement): Harness {
  async function load(url: string): Promise<Window> {
    const sep = url.includes('?') ? '&' : '?';
    iframe.src = url + sep + 'banshee=' + (++loadCounter);
    await new Promise<void>((resolve, reject) => {
      const handler = () => {
        iframe.removeEventListener('load', handler);
        resolve();
      };
      iframe.addEventListener('load', handler, { once: true });
      iframe.addEventListener('error', () => {
        iframe.removeEventListener('error', handler);
        reject(new Error('Failed to load iframe'));
      }, { once: true });
    });
    const win = iframe.contentWindow!;
    await settle(win);
    return win;
  }

  async function haunt(seed: number, budget: number, opts: RunOptions, isAborted: () => boolean): Promise<RunResult> {
    const win = await load(opts.url);
    const doc = win.document;
    const raw = installDetector(win, opts);
    const d = filtered(raw, opts.countedSources);
    const prng = createPrng(seed);
    const steps: Step[] = [];

    for (let i = 0; i < budget && !isAborted(); i++) {
      const targets = collectTargets(doc);
      const action = generateAction(prng, targets);
      if (!action) break;

      const target = targets.find(t => t.selector === action.selector);
      const el = target?.element ?? null;

      const step = {
        action,
        label: el ? describeStep(el, action) : action.selector,
      };
      steps.push(step);

      d.setStep(i);
      el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      await opts.onStep?.(i, step, el);

      if (opts.pace > 0) {
        await sleep(opts.pace);
      }

      await dispatch(action, doc);
      await settle(win);

      const inv = d.checkInvariants(i);
      const f = inv ?? firstCounted(raw, opts.countedSources);
      if (f) {
        return { steps, failure: f, skipped: [] };
      }
    }

    return { steps, failure: null, skipped: [] };
  }

  async function replayVisible(actions: readonly Action[], labels: readonly string[], opts: RunOptions, isAborted: () => boolean): Promise<RunResult> {
    const win = await load(opts.url);
    const doc = win.document;
    const raw = installDetector(win, opts);
    const d = filtered(raw, opts.countedSources);
    const steps: Step[] = [];
    const skipped: number[] = [];

    for (let i = 0; i < actions.length && !isAborted(); i++) {
      const action = actions[i]!;
      d.setStep(i);
      const el = doc.querySelector(action.selector);
      const step = {
        action,
        label: el ? describeStep(el, action) : (labels[i] ?? action.selector),
      };
      steps.push(step);

      if (!el) {
        skipped.push(i);
        continue;
      }

      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      await opts.onStep?.(i, step, el);

      if (opts.pace > 0) {
        await sleep(opts.pace);
      }

      await dispatch(action, doc);
      await settle(win);

      const inv = d.checkInvariants(i);
      const f = inv ?? firstCounted(raw, opts.countedSources);
      if (f) {
        return { steps, failure: f, skipped };
      }
    }

    return { steps, failure: null, skipped };
  }

  async function check(actions: readonly Action[], opts: RunOptions): Promise<Failure | null> {
    const win = await load(opts.url);
    const raw = installDetector(win, opts);
    const d = filtered(raw, opts.countedSources);
    const r = await replay(actions, win.document, d);
    return r.failure;
  }

  return {
    load,
    haunt,
    replayVisible,
    check,
    elementCenter(el: Element) {
      return elementCenter(el, iframe);
    },
  };
}

export interface Harness {
  load(url: string): Promise<Window>;
  haunt(seed: number, budget: number, opts: RunOptions, isAborted: () => boolean): Promise<RunResult>;
  replayVisible(actions: readonly Action[], labels: readonly string[], opts: RunOptions, isAborted: () => boolean): Promise<RunResult>;
  check(actions: readonly Action[], opts: RunOptions): Promise<Failure | null>;
  elementCenter(el: Element): { x: number; y: number };
}
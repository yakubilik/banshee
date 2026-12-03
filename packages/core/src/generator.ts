import type { Action, Trace } from './trace';
import type { Prng } from './prng';
import type { Target } from './targets';
import { createPrng, EVIL_STRINGS, REALISTIC_STRINGS } from './prng';
import { collectTargets, selectorFor } from './targets';

export interface GeneratorOptions {
  evilStringRatio?: number; // default 0.3
}

export function generateAction(
  prng: Prng,
  targets: readonly Target[],
  opts?: GeneratorOptions
): Action | null {
  if (targets.length === 0) {
    return null;
  }

  const target = prng.pick(targets);
  const kind = prng.pick(target.kinds);

  switch (kind) {
    case 'click':
      return { kind: 'click', selector: target.selector };

    case 'key':
      return { kind: 'key', selector: target.selector, key: prng.pick(['Tab', 'Enter', 'Escape']) };

    case 'select': {
      const select = target.element as HTMLSelectElement;
      const maxIndex = Math.max(0, select.options.length - 1);
      return {
        kind: 'select',
        selector: target.selector,
        index: prng.int(0, maxIndex),
      };
    }

    case 'type': {
      const evilRatio = opts?.evilStringRatio ?? 0.3;
      const text =
        prng.float() < evilRatio
          ? prng.pick(EVIL_STRINGS)
          : prng.pick(REALISTIC_STRINGS);
      return { kind: 'type', selector: target.selector, text };
    }

    default:
      // Should never happen
      return null;
  }
}

export function generateActions(
  seed: number,
  doc: Document,
  count: number,
  opts?: GeneratorOptions & { origin?: string }
): Action[] {
  const prng = createPrng(seed);
  const targets = collectTargets(doc, opts);
  const actions: Action[] = [];

  for (let i = 0; i < count; i++) {
    const action = generateAction(prng, targets, opts);
    if (action !== null) {
      actions.push(action);
    }
  }

  return actions;
}

// For Property 2 targeting validation
export function getTargetsList(
  seed: number,
  doc: Document,
  count: number,
  opts?: GeneratorOptions & { origin?: string }
): { targets: Target[]; actions: Action[] } {
  const prng = createPrng(seed);
  const targets = collectTargets(doc, opts);
  const actions: Action[] = [];

  for (let i = 0; i < count; i++) {
    const action = generateAction(prng, targets, opts);
    if (action !== null) {
      actions.push(action);
    }
  }

  return { targets, actions };
}

export type { Trace };
export type Action =
  | { kind: 'click'; selector: string }
  | { kind: 'type'; selector: string; text: string }
  | { kind: 'key'; selector: string; key: 'Tab' | 'Enter' | 'Escape' }
  | { kind: 'select'; selector: string; index: number };

export type FailureSource = 'error' | 'unhandledrejection' | 'console.error' | 'invariant';

export interface Failure {
  source: FailureSource;
  message: string;
  stack?: string;
  name?: string;
  step: number;
}

export interface Trace {
  version: 1;
  seed: number;
  url?: string;
  actions: Action[];
}

export function serializeTrace(trace: Trace): string { return JSON.stringify(trace, null, 2); }

export function parseTrace(json: string): Trace {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new TypeError('trace: invalid JSON');
  }

  function fail(msg: string): never {
    throw new TypeError('trace: ' + msg);
  }

  if (raw === null || typeof raw !== 'object') fail('expected a non-null object');

  const obj = raw as Record<string, unknown>;

  if (obj.version !== 1) fail('version must be 1');
  const seed = obj.seed;
  if (typeof seed !== 'number' || !Number.isInteger(seed)) fail('seed must be an integer');
  const rawActions = obj.actions;
  if (!Array.isArray(rawActions)) fail('actions must be an array');
  const url = obj.url;
  if (url !== undefined && typeof url !== 'string') fail('url must be a string');

  const actions: Action[] = [];
  for (let i = 0; i < rawActions.length; i++) {
    const act = rawActions[i] as Record<string, unknown> | null;
    if (act === null || typeof act !== 'object') fail(`actions[${i}]: expected a non-null object`);
    const selector = act.selector;
    if (typeof selector !== 'string') fail(`actions[${i}]: selector must be a string`);
    if (!('kind' in act)) fail(`actions[${i}]: kind is required`);
    const kind = act.kind as string;
    if (kind !== 'click' && kind !== 'type' && kind !== 'key' && kind !== 'select') fail(`actions[${i}]: kind must be one of 'click','type','key','select'`);

    if (kind === 'type') {
      const text = act.text;
      if (typeof text !== 'string') fail(`actions[${i}]: kind 'type' requires text to be a string`);
      actions.push({ kind: 'type', selector, text });
    } else if (kind === 'select') {
      const index = act.index;
      if (typeof index !== 'number') fail(`actions[${i}]: kind 'select' requires index to be a number`);
      actions.push({ kind: 'select', selector, index });
    } else if (kind === 'key') {
      const key = act.key as string;
      if (key !== 'Tab' && key !== 'Enter' && key !== 'Escape') fail(`actions[${i}]: kind 'key' requires key to be 'Tab','Enter', or 'Escape'`);
      actions.push({ kind: 'key', selector, key });
    } else if (kind === 'click') {
      actions.push({ kind: 'click', selector });
    }
  }

  const trace: Trace = { version: 1, seed, actions };
  if (typeof url === 'string') {
    trace.url = url;
  }
  return trace;
}
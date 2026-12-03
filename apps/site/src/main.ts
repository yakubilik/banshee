import './dashboard.css';
import { VERSION, shrink } from '@banshee/core';
import type { Failure, FailureSource } from '@banshee/core';
import { createHarness, readPageInvariants } from './dashboard/harness';
import type { Step, RunOptions } from './dashboard/harness';
import { decodeRepro, download, formatSeed, parseSeed, reproUrl, toPlaywrightTest } from './dashboard/repro';
import type { Repro } from './dashboard/repro';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

const seedInput = $<HTMLInputElement>('seed');
const budgetInput = $<HTMLInputElement>('budget');
const targetInput = $<HTMLInputElement>('target-url');
const stageUrl = $('stage-url');
const optConsole = $<HTMLInputElement>('opt-console');
const optInvariant = $<HTMLInputElement>('opt-invariant');
const hauntBtn = $<HTMLButtonElement>('haunt');
const shrinkBtn = $<HTMLButtonElement>('shrink');
const replayBtn = $<HTMLButtonElement>('replay');
const stopBtn = $<HTMLButtonElement>('stop');
const status = $('status');
const stepCounter = $('step-counter');
const shrinkCounter = $('shrink-counter');
const stage = $('stage');
const target = $<HTMLIFrameElement>('target');
const failureSection = $('failure');
const failureSource = $('failure-source');
const failureStep = $('failure-step');
const failureMessage = $('failure-message');
const failureStack = $<HTMLPreElement>('failure-stack');
const reproSection = $('repro');
const reproSummary = $('repro-summary');
const stepsList = $<HTMLOListElement>('steps');
const reproSeed = $('repro-seed');
const reproUrlInput = $<HTMLInputElement>('repro-url');
const copyUrlBtn = $<HTMLButtonElement>('copy-url');
const exportPwBtn = $<HTMLButtonElement>('export-pw');
const downloadJsonBtn = $<HTMLButtonElement>('download-json');
const ghost = $('ghost');
const versionSpan = $('version');

const qp = new URLSearchParams(location.search);
const params = {
  seed: qp.get('seed'),
  budget: qp.get('budget'),
  console: qp.get('console'),
  invariant: qp.get('invariant'),
  pace: qp.get('pace'),
  autohaunt: qp.get('autohaunt'),
  target: qp.get('target'),
};

if (params.seed) seedInput.value = params.seed;
if (params.budget) budgetInput.value = params.budget;
if (params.console === '0') optConsole.checked = false;
if (params.invariant === '1') optInvariant.checked = true;
const PACE = params.pace ? Number(params.pace) : 40;

let full: Step[] = [];
let shrunk: Step[] | null = null;
let failure: Failure | null = null;
let seed = 0xACE;
let shrunkFrom: number | undefined;
let aborted = false;
let busy = false;

// import.meta.env.BASE_URL is Vite's base ('/' locally and on Vercel, '/banshee/' on
// GitHub Pages); it always ends with a slash, so every internal URL derives from it.
const BASE = import.meta.env.BASE_URL;
const DEFAULT_TARGET = BASE + 'haunted-house/';
let targetUrl = DEFAULT_TARGET;

// The target runs in a same-origin iframe (the harness reaches into its window to
// dispatch events, read invariants and catch errors), so only same-origin pages can
// be haunted. Relative paths resolve against the dashboard URL (so `haunted-house/`
// works under any base). Returns the path to load, or null after writing the error
// to the status line.
function resolveTarget(raw: string): string | null {
  const text = raw.trim();
  if (text === '') return DEFAULT_TARGET;
  let u: URL;
  try {
    u = new URL(text, location.href);
  } catch {
    setPhase('failed', `Not a URL: ${text}`);
    return null;
  }
  if (u.origin !== location.origin) {
    setPhase('failed', `Banshee can only haunt pages on its own origin (${location.origin}): the target runs in a same-origin iframe. Serve your page from this origin, or run the dashboard from your app's dev server.`);
    return null;
  }
  return u.pathname + u.search;
}

function setTarget(raw: string): boolean {
  const resolved = resolveTarget(raw);
  if (resolved === null) {
    targetInput.value = raw;
    targetInput.setAttribute('aria-invalid', 'true');
    return false;
  }
  targetInput.removeAttribute('aria-invalid');
  targetInput.value = resolved;
  stageUrl.textContent = resolved;
  if (resolved !== targetUrl) {
    targetUrl = resolved;
    target.src = resolved;
  }
  return true;
}

function runOptions(withGhost: boolean): RunOptions {
  const counted = new Set<FailureSource>(['error', 'unhandledrejection', 'invariant']);
  if (optConsole.checked) counted.add('console.error');
  const opts: RunOptions = {
    url: targetUrl,
    pageInvariants: optInvariant.checked,
    countedSources: counted,
    pace: withGhost ? PACE : 0,
  };
  if (withGhost) {
    opts.onStep = onStep;
  }
  return opts;
}

const harness = createHarness(target);

function moveGhost(el: Element | null): void {
  if (el === null) {
    hideGhost();
    return;
  }
  const { x, y } = harness.elementCenter(el);
  ghost.style.transform = `translate(${x}px, ${y}px)`;
  ghost.classList.add('is-visible', 'is-acting');
  setTimeout(() => ghost.classList.remove('is-acting'), 160);

  const ripple = document.createElement('div');
  ripple.className = 'ripple';
  ripple.style.left = `${x}px`;
  ripple.style.top = `${y}px`;
  document.body.appendChild(ripple);
  setTimeout(() => {
    ripple.remove();
  }, 450);
}

function hideGhost(): void {
  ghost.classList.remove('is-visible');
}

function onStep(i: number, step: Step, el: Element | null): void | Promise<void> {
  moveGhost(el);
  stepCounter.textContent = `${i + 1} / ${budgetValue()}`;
}

function setPhase(phase: 'idle' | 'haunting' | 'failed' | 'shrinking' | 'replaying' | 'done', text: string): void {
  status.textContent = text;
  status.dataset.phase = phase;
}

function showFailure(f: Failure | null, stepsTotal: number): void {
  if (f === null) {
    failureSection.hidden = true;
    stage.classList.remove('is-failed');
    return;
  }

  failureSource.textContent = f.source;
  failureStep.textContent = `step ${f.step + 1} of ${stepsTotal}`;
  failureMessage.textContent = `${f.name ? f.name + ': ' : ''}${f.message}`;
  failureStack.textContent = f.stack ?? '(no stack)';
  failureSection.hidden = false;

  stage.classList.remove('is-failed');
  void stage.offsetWidth;
  stage.classList.add('is-failed');
  hideGhost();
}

function budgetValue(): number {
  const v = Number(budgetInput.value);
  return Math.max(1, Number.isFinite(v) ? v : 300);
}

function currentRepro(): Repro {
  const steps = shrunk ?? full;
  const repro: Repro = {
    trace: {
      version: 1,
      seed,
      url: targetUrl,
      actions: steps.map(s => s.action),
    },
    labels: steps.map(s => s.label),
    failure,
    invariants: optInvariant.checked ? readPageInvariants(target.contentWindow).map(i => i.name) : [],
    consoleErrorCounts: optConsole.checked,
  };
  if (shrunkFrom !== undefined) {
    repro.shrunkFrom = shrunkFrom;
  }
  return repro;
}

function renderRepro(): void {
  const steps = shrunk ?? full;
  if (steps.length === 0) {
    reproSection.hidden = true;
    replayBtn.disabled = true;
    return;
  }

  reproSummary.textContent = `${steps.length} step${steps.length === 1 ? '' : 's'}${shrunk ? ' · shrunk from ' + full.length : ''}`;

  stepsList.innerHTML = '';
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i]!;
    const li = document.createElement('li');
    const label = document.createElement('span');
    label.className = 'step__label';
    label.textContent = s.label;
    li.appendChild(label);
    if (s.action.selector.length <= 40) {
      const code = document.createElement('code');
      code.textContent = `${s.action.kind} · ${s.action.selector}`;
      li.appendChild(code);
    } else {
      const details = document.createElement('details');
      details.className = 'step__selector';
      const summary = document.createElement('summary');
      summary.textContent = `${s.action.kind} · selector`;
      details.appendChild(summary);
      const code = document.createElement('code');
      code.textContent = s.action.selector;
      details.appendChild(code);
      li.appendChild(details);
    }
    stepsList.appendChild(li);
  }

  reproSeed.textContent = formatSeed(seed);
  reproUrlInput.value = reproUrl(currentRepro());
  reproSection.hidden = false;
  replayBtn.disabled = false;

  shrinkBtn.disabled = busy || failure === null || shrunk !== null || full.length === 0;
}

function setButtons(): void {
  hauntBtn.disabled = busy;
  shrinkBtn.disabled = busy || failure === null || shrunk !== null || full.length === 0;
  replayBtn.disabled = busy || (shrunk ?? full).length === 0;
  stopBtn.disabled = !busy;
}

function hideReproFlash(): void {
  stage.classList.remove('is-failed');
}

hauntBtn.addEventListener('click', async (): Promise<void> => {
  if (busy) return;
  if (!setTarget(targetInput.value)) return;
  busy = true;
  aborted = false;

  seed = parseSeed(seedInput.value);
  seedInput.value = formatSeed(seed);

  const budget = budgetValue();
  full = [];
  shrunk = null;
  shrunkFrom = undefined;
  failure = null;

  showFailure(null, 0);
  renderRepro();
  shrinkCounter.textContent = '—';
  stage.classList.add('is-haunting');
  setPhase('haunting', `Haunting ${targetUrl} with seed ${formatSeed(seed)}…`);
  setButtons();

  const r = await harness.haunt(seed, budget, runOptions(true), () => aborted);

  stage.classList.remove('is-haunting');
  full = r.steps;
  failure = r.failure;

  if (failure) {
    setPhase('failed', `Scream at step ${failure.step + 1}: ${failure.message}`);
    showFailure(failure, full.length);
  } else {
    setPhase('done', aborted ? `Stopped after ${full.length} steps.` : `${full.length} actions, nothing died. Try another seed or a bigger budget.`);
  }

  hideGhost();
  busy = false;
  renderRepro();
  setButtons();
});

shrinkBtn.addEventListener('click', async (): Promise<void> => {
  if (!failure || full.length === 0) return;
  busy = true;
  aborted = false;

  const original = failure;
  const n = full.length;
  let best = n;
  let tested = 0;

  setPhase('shrinking', `Reproducing ${n} steps, then shrinking…`);
  shrinkCounter.textContent = `${n} → ${n}`;

  const opts = runOptions(false);

  const oracle = async (cand: readonly Step[]): Promise<boolean> => {
    if (aborted) return false;
    const f = await harness.check(cand.map(s => s.action), opts);
    const ok = f !== null && f.source === original.source && f.message === original.message;
    if (ok && cand.length < best) best = cand.length;
    tested++;
    shrinkCounter.textContent = `${n} → ${best}`;
    status.textContent = `Shrinking… ${tested} candidates tested, best ${best} steps`;
    return ok;
  };

  const result = await shrink(full, oracle);

  if (!result.reproduced) {
    setPhase('failed', 'The full trace did not reproduce on replay; nothing to shrink.');
  } else {
    // One confirming replay of the shrunk trace, without the ghost: labels are
    // recomputed from the elements the selectors resolve to on a fresh page
    // (labels recorded during the long run can be stale after shrinking), and
    // the failure's step index becomes relative to the shrunk trace.
    status.textContent = `Confirming ${result.actions.length} steps…`;
    const confirm = await harness.replayVisible(
      result.actions.map(s => s.action),
      result.actions.map(s => s.label),
      opts,
      () => aborted,
    );
    shrunk = result.actions.map((s, i) => ({
      action: s.action,
      label: confirm.steps[i]?.label ?? s.label,
    }));
    shrunkFrom = n;
    if (confirm.failure) {
      failure = confirm.failure;
      showFailure(failure, shrunk.length);
    }
    setPhase('done', `Shrunk ${n} → ${shrunk.length} steps in ${result.oracleCalls + 1} replays.`);
  }

  busy = false;
  renderRepro();
  setButtons();
});

replayBtn.addEventListener('click', async (): Promise<void> => {
  const steps = shrunk ?? full;
  if (steps.length === 0) return;
  busy = true;
  aborted = false;

  showFailure(null, 0);
  stage.classList.add('is-haunting');
  setPhase('replaying', `Replaying ${steps.length} steps…`);
  setButtons();

  const r = await harness.replayVisible(
    steps.map(s => s.action),
    steps.map(s => s.label),
    runOptions(true),
    () => aborted,
  );

  stage.classList.remove('is-haunting');

  const list = shrunk ?? full;
  r.steps.forEach((s, i) => {
    const t = list[i];
    if (t) t.label = s.label;
  });
  failure = r.failure;
  if (r.failure) {
    showFailure(r.failure, steps.length);
    setPhase('failed', `Reproduced at step ${r.failure.step + 1}: ${r.failure.message}`);
  } else {
    setPhase('done', `Replayed ${steps.length} steps, no failure${r.skipped.length ? ` (${r.skipped.length} skipped)` : ''}.`);
  }

  hideGhost();
  busy = false;
  renderRepro();
  setButtons();
});

stopBtn.addEventListener('click', (): void => {
  aborted = true;
});

targetInput.addEventListener('change', (): void => {
  if (setTarget(targetInput.value)) {
    setPhase('idle', `Target ${targetUrl}. Pick a seed and press Haunt.`);
  }
});

copyUrlBtn.addEventListener('click', async (): Promise<void> => {
  const url = reproUrl(currentRepro());
  reproUrlInput.value = url;
  try {
    await navigator.clipboard.writeText(url);
    copyUrlBtn.textContent = 'Copied!';
  } catch {
    reproUrlInput.select();
    copyUrlBtn.textContent = 'Select & copy';
  }
  setTimeout(() => {
    copyUrlBtn.textContent = 'Copy repro URL';
  }, 1500);
});

exportPwBtn.addEventListener('click', (): void => {
  download('banshee-repro.spec.ts', toPlaywrightTest(currentRepro(), location.origin), 'text/typescript');
});

downloadJsonBtn.addEventListener('click', (): void => {
  download('banshee-repro.json', JSON.stringify(currentRepro(), null, 2), 'application/json');
});

versionSpan.textContent = 'v' + VERSION;

// Show the base-aware default target in the field and the stage bar (index.html only
// carries the relative `haunted-house/`, which the iframe already resolved).
setTarget(DEFAULT_TARGET);

const loaded = decodeRepro(location.hash);
if (loaded) {
  seed = loaded.trace.seed;
  seedInput.value = formatSeed(seed);
  setTarget(loaded.trace.url ?? DEFAULT_TARGET);
  full = loaded.trace.actions.map((a, i) => ({
    action: a,
    label: loaded.labels[i] ?? a.selector,
  }));
  shrunk = null;
  shrunkFrom = loaded.shrunkFrom;
  failure = loaded.failure;
  optInvariant.checked = (loaded.invariants ?? []).length > 0;
  if (loaded.consoleErrorCounts !== undefined) optConsole.checked = loaded.consoleErrorCounts;
  renderRepro();
  if (failure) {
    failureSource.textContent = failure.source;
    failureStep.textContent = `step ${failure.step + 1} of ${full.length}`;
    failureMessage.textContent = `${failure.name ? failure.name + ': ' : ''}${failure.message}`;
    failureStack.textContent = failure.stack ?? '(no stack)';
    failureSection.hidden = false;
  }
  setPhase('idle', `Loaded a ${full.length}-step repro from the URL. Press Replay.`);
} else {
  setPhase('idle', 'Idle. Pick a seed and press Haunt.');
  if (params.target !== null) setTarget(params.target);
}

setButtons();

if (params.autohaunt === '1') {
  void (async (): Promise<void> => {
    await new Promise<void>(resolve => {
      if (target.contentWindow?.document.readyState === 'complete') {
        resolve();
      } else {
        target.addEventListener('load', () => resolve(), { once: true });
      }
    });
    hauntBtn.click();
  })();
}

(window as unknown as { banshee: unknown }).banshee = {
  getState: () => ({ full, shrunk, failure, seed }),
};
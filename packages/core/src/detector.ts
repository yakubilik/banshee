import type { Failure, FailureSource } from './trace';

export interface Detector {
  start(): void;
  stop(): void;
  readonly failures: readonly Failure[];
  invariant(name: string, check: () => boolean): void;
  checkInvariants(step: number): Failure | null;
  setStep(step: number): void;
  reset(): void;
}

function isErrorLike(x: unknown): x is { message: string; name?: unknown; stack?: unknown } {
  return typeof x === 'object' && x !== null && typeof (x as { message?: unknown }).message === 'string';
}

export function createDetector(win: Window): Detector {
  const failures: Failure[] = [];
  const invariants: { name: string; check: () => boolean }[] = [];
  let step = 0;
  let started = false;
  let originalConsoleError: ((...args: unknown[]) => void) | null = null;

  const con = (win as Window & typeof globalThis).console;

  function formatArg(a: unknown): string {
    if (isErrorLike(a)) return a.message;
    if (typeof a === 'string') return a;
    try {
      return JSON.stringify(a);
    } catch {
      return String(a);
    }
  }

  function record(source: FailureSource, message: string, step: number, err?: unknown): void {
    const f: Failure = { source, message, step };
    if (isErrorLike(err)) {
      if (typeof err.stack === 'string') f.stack = err.stack;
      if (typeof err.name === 'string') f.name = err.name;
    }
    failures.push(f);
  }

  const onError = (ev: Event): void => {
    const e = ev as ErrorEvent;
    const err: unknown = e.error;
    const message = isErrorLike(err) ? err.message : (typeof e.message === 'string' && e.message) ? e.message : String(err);
    record('error', message, step, err);
  };

  const onRejection = (ev: Event): void => {
    const reason: unknown = (ev as PromiseRejectionEvent).reason;
    const message = isErrorLike(reason) ? reason.message : String(reason);
    record('unhandledrejection', message, step, reason);
  };

  return {
    start(): void {
      if (started) return;
      win.addEventListener('error', onError);
      win.addEventListener('unhandledrejection', onRejection);
      originalConsoleError = con.error;
      con.error = (...args: unknown[]): void => {
        originalConsoleError?.apply(con, args);
        record('console.error', args.map(formatArg).join(' '), step, args.find(isErrorLike));
      };
      started = true;
    },

    stop(): void {
      if (!started) return;
      win.removeEventListener('error', onError);
      win.removeEventListener('unhandledrejection', onRejection);
      if (originalConsoleError) {
        con.error = originalConsoleError;
        originalConsoleError = null;
      }
      started = false;
    },

    get failures(): readonly Failure[] {
      return failures;
    },

    invariant(name: string, check: () => boolean): void {
      invariants.push({ name, check });
    },

    checkInvariants(step: number): Failure | null {
      for (const inv of invariants) {
        try {
          if (!inv.check()) {
            record('invariant', inv.name, step);
            return failures[failures.length - 1]!;
          }
        } catch (e) {
          const msg = isErrorLike(e) ? e.message : String(e);
          record('invariant', msg, step, e);
          return failures[failures.length - 1]!;
        }
      }
      return null;
    },

    setStep(s: number): void {
      step = s;
    },

    reset(): void {
      failures.length = 0;
    },
  };
}
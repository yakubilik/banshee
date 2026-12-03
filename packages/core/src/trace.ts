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
# Detector and Trace Requirements

## Purpose
Implement error detection, invariant checking, trace serialization, and deterministic replay for the Banshee monkey testing system.

## Requirements

### Requirement 1: Global Error Detection
WHEN `detector.start()` is called
THEN it SHALL install `window.onerror`, `window.onunhandledrejection` listeners
AND SHALL patch `console.error` to call through to the original while recording failures
AND SHALL store each failure as a `Failure` object with source, message, stack, name, and current step.

### Requirement 2: Start/Stop Idempotence
WHEN `detector.start()` is called while already started
THEN it SHALL be a no-op
AND SHALL NOT install duplicate listeners.

### Requirement 3: Detector Cleanup
WHEN `detector.stop()` is called
THEN it SHALL remove all installed listeners
AND SHALL restore the original `console.error`
AND SHALL allow restarting with another `detector.start()`.

### Requirement 4: Failure Recording
WHEN a global error, unhandled rejection, or console.error call occurs
THEN the detector SHALL record a `Failure` with:
- source: `'error'`, `'unhandledrejection'`, or `'console.error'`
- message: the error message or logged text
- stack: stack trace if available
- name: error name if available
- step: the current step value (via `setStep`).

### Requirement 5: User Invariants
WHEN `detector.invariant(name, check)` is called
THEN it SHALL register the invariant
AND SHALL store it by name for later evaluation.

### Requirement 6: Invariant Checking
WHEN `detector.checkInvariants(step)` is called
THEN it SHALL evaluate all registered invariants in registration order
AND IF any invariant returns false or throws an error
THEN it SHALL record a failure with source `'invariant'`, message = invariant name (or thrown error message), and the given step
AND SHALL return that failure
ELSE SHALL return `null`.

### Requirement 7: Detector State Management
WHEN `detector.reset()` is called
THEN it SHALL clear all recorded failures
AND SHALL keep all registered invariants
AND SHALL NOT affect the started/stopped state.

### Requirement 8: Step Management
WHEN `detector.setStep(step)` is called
THEN it SHALL update the current step value
AND SHALL use this value for subsequent failure recordings.

### Requirement 9: Trace Serialization
THE `serializeTrace(trace)` function SHALL:
- Accept a `Trace` object
- Return its JSON representation with 2-space indentation
- Validate nothing beyond TypeScript type constraints.

### Requirement 10: Trace Parsing
THE `parseTrace(json)` function SHALL:
- Accept a JSON string
- Validate the parsed object matches the `Trace` shape:
  - `version` must equal `1`
  - `seed` must be an integer
  - `actions` must be an array of well-formed `Action` objects
- For each action, validate the `kind` is one of `'click'`, `'type'`, `'key'`, `'select'`
- For `'type'`: require `text` field as string
- For `'select'`: require `index` field as number
- For `'key'`: require `key` field as `'Tab'`, `'Enter'`, or `'Escape'`
- THROW a `TypeError` for any violation.

### Requirement 11: Deterministic Replay
THE `replay(actions, doc, detector)` function SHALL:
- Walk actions in order (0-indexed)
- For each action at index `i`:
  1. Call `detector.setStep(i)`
  2. Resolve selector via `doc.querySelector` at that moment
  3. If selector resolves to nothing: push `i` to `skipped` array and continue
  4. Else: call `dispatch(action, doc)` from dispatcher module
  5. Wait for DOM to settle via `settle()`
  6. Call `detector.checkInvariants(i)`
- SHALL stop at the first failure (detected by either `checkInvariants` returning non-null OR `detector.failures` array growing)
- SHALL return `{skipped, failure}` where `failure` is the first failure or `null` if none.

### Requirement 12: Trace Independence from Seed
DURING replay
THE SYSTEM SHALL ignore the trace's `seed` field
AND SHALL treat the `actions` array as the sole source of truth
SO THAT a trace with a tampered seed still replays identically.

### Requirement 13: TypeScript Interface
THE SYSTEM SHALL export the following TypeScript interfaces and functions:
```typescript
// src/trace.ts
export type Action =
  | { kind: 'click';  selector: string }
  | { kind: 'type';   selector: string; text: string }
  | { kind: 'key';    selector: string; key: 'Tab' | 'Enter' | 'Escape' }
  | { kind: 'select'; selector: string; index: number };
export interface Trace { version: 1; seed: number; url?: string; actions: Action[] }
export type FailureSource = 'error' | 'unhandledrejection' | 'console.error' | 'invariant';
export interface Failure { source: FailureSource; message: string; stack?: string; name?: string; step: number }
export function serializeTrace(trace: Trace): string;
export function parseTrace(json: string): Trace;   // validates shape, throws TypeError on bad input

// src/detector.ts
export interface Detector { start(): void; stop(): void; readonly failures: readonly Failure[]; invariant(name: string, check: () => boolean): void; checkInvariants(step: number): Failure | null; setStep(step: number): void; reset(): void }
export function createDetector(win: Window): Detector;

// src/replay.ts
export interface ReplayResult { skipped: number[]; failure: Failure | null }
export function replay(actions: readonly Action[], doc: Document, detector: Detector): Promise<ReplayResult>;
```
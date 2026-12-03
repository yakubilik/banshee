/**
 * @banshee/core - Browser-side monkey tester
 * 
 * Exports:
 * - prng: seeded pseudo‑random number generator
 * - generator: produces random DOM actions given a seed and DOM constraints
 * - dispatcher: executes actions on real DOM
 * - detector: hooks into window.onerror, unhandledrejection, console.error and user invariants
 * - trace: serializable action trace (JSON‑compatible)
 * - shrinker: ddmin‑style trace minimizer
 * - harness: the UI overlay (ghost cursor, progress bar, error log)
 */
export { VERSION } from './version';
export { shrink } from './shrinker';
export type { Oracle, ShrinkOptions, ShrinkProgress, ShrinkResult } from './shrinker';

// PRNG
export type { Prng } from './prng';
export { createPrng, EVIL_STRINGS, REALISTIC_STRINGS } from './prng';

// Targets
export type { Target, TargetOptions } from './targets';
export { collectTargets, selectorFor } from './targets';

// Generator
export type { Action, Trace } from './trace';
export type { GeneratorOptions } from './generator';
export { generateAction, generateActions, getTargetsList } from './generator';

// Dispatcher
export type { DispatchOptions } from './dispatcher';
export { dispatch, settle } from './dispatcher';

// Trace
export { serializeTrace, parseTrace } from './trace';
export type { Failure, FailureSource } from './trace';

// Detector
export type { Detector } from './detector';
export { createDetector } from './detector';

// Replay
export type { ReplayResult } from './replay';
export { replay } from './replay';
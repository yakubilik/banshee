/**
 * @banshee/core: browser-side monkey tester with QuickCheck-style shrinking.
 * Zero runtime dependencies. Modules: prng, targets, generator, dispatcher,
 * trace, detector, replay, shrinker. The iframe harness and the ghost cursor
 * live in apps/site, not here.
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
/**
 * @banshee/core - Browser-side monkey tester
 * 
 * Exports (to be implemented):
 * - prng: seeded pseudo‑random number generator
 * - generator: produces random DOM actions given a seed and DOM constraints
 * - dispatcher: executes actions on real DOM
 * - detector: hooks into window.onerror, unhandledrejection, console.error and user invariants
 * - trace: serializable action trace (JSON‑compatible)
 * - shrinker: ddmin‑style trace minimizer
 * - harness: the UI overlay (ghost cursor, progress bar, error log)
 */
export const VERSION = '0.1.0';
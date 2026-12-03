# Generator Requirements

## Purpose
Implement a deterministic action generator that produces realistic DOM interactions with seeded randomness, respecting DOM constraints and safety boundaries.

## Requirements

### Requirement 1: PRNG Implementation
THE SYSTEM SHALL implement xorshift32 PRNG with seed 0 remapped to a fixed non-zero constant
AND SHALL provide methods `nextU32(): number`, `float(): number`, `int(min, max): number`, `pick<T>(items): T`.

### Requirement 2: Deterministic Generation
WHEN `generateActions` is called with the same seed and DOM tree
THEN it SHALL produce identical action arrays across multiple calls
EVEN when called on fresh document instances.

### Requirement 3: Target Collection
WHILE collecting targets from a document
THE SYSTEM SHALL include only elements that are:
- Connected (`isConnected === true`)
- Not disabled (`!el.disabled` for form controls)
- Not inside `[data-banshee-ignore]` or `[data-banshee-ui]` elements
- Visible (non-zero bounding box OR in jsdom: not hidden via style/attribute)
- For anchors: href resolves to same origin as `opts.origin ?? doc.location.origin`
- For anchors: never has `target="_blank"`

### Requirement 4: Element Kind Classification
FOR each valid target element
THE SYSTEM SHALL assign appropriate action kinds:
- Buttons/links/role=button/clickable → `'click'`
- Text-like inputs and textarea → `'type'` and `'key'`
- Select elements → `'select'`
- Any focusable element → `'key'`

### Requirement 5: Selector Generation
THE SYSTEM SHALL implement `selectorFor(el)` that produces a selector preferring:
1. `[data-testid]` attribute
2. `#id` when element has an id
3. CSS path with `:nth-of-type` fallback
AND SHALL ensure `querySelector(selector)` resolves back to the same element.

### Requirement 6: Action Generation
WHEN generating a single action
THE SYSTEM SHALL pick a target uniformly from available targets
AND SHALL pick a kind uniformly from the target's available kinds
AND FOR `'type'` actions SHALL choose:
- Realistic strings (names, numbers, emails, short sentences) with probability `1 - evilStringRatio`
- Evil strings from the dom-dispatch.md list with probability `evilStringRatio` (default 0.3)
AND FOR `'select'` actions SHALL choose a valid index within range.

### Requirement 7: Empty Target Handling
WHEN no valid targets exist in the document
THEN `generateActions` SHALL return an empty array
AND `generateAction` SHALL return `null`.

### Requirement 8: TypeScript Interface
THE SYSTEM SHALL export the following TypeScript interfaces and functions:
```typescript
export interface Prng {
  nextU32(): number;
  float(): number;
  int(minInclusive: number, maxInclusive: number): number;
  pick<T>(items: readonly T[]): T;
}
export function createPrng(seed: number): Prng;

export interface Target {
  element: Element;
  selector: string;
  kinds: Action['kind'][];
}
export interface TargetOptions {
  root?: ParentNode;
  origin?: string;
}
export function collectTargets(doc: Document, opts?: TargetOptions): Target[];
export function selectorFor(el: Element): string;

export interface GeneratorOptions {
  evilStringRatio?: number;  // default 0.3
}
export function generateAction(
  prng: Prng,
  targets: readonly Target[],
  opts?: GeneratorOptions
): Action | null;
export function generateActions(
  seed: number,
  doc: Document,
  count: number,
  opts?: GeneratorOptions & TargetOptions
): Action[];

// Dispatcher module
export function dispatch(action: Action, doc: Document): Promise<boolean>;
export function settle(win?: Window): Promise<void>;
```

### Requirement 9: Dispatcher
THE SYSTEM SHALL export `dispatch(action: Action, doc: Document): Promise<boolean>` returning false when the selector resolves to nothing
AND SHALL export `settle(win?: Window): Promise<void>`
AND SHALL follow the recipes in .kiro/steering/dom-dispatch.md exactly:
- click = pointerdown, mousedown, focus(), pointerup, mouseup, click with bubbles/cancelable/composed
- type = focus, prototype value setter, InputEvent 'input' with inputType insertText, Event 'change'
- select = selectedIndex then input+change
- key = keydown (+keypress for Enter) + keyup KeyboardEvent with key/code
- Enter never submits forms unless an allowSubmit option is set
- settle = requestAnimationFrame then setTimeout 0, falling back to setTimeout alone when rAF is missing.

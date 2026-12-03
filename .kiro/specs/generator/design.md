# Generator Design

## Overview
The generator produces deterministic DOM actions using seeded randomness while respecting DOM constraints. It consists of three main components: PRNG, target collection, and action generation.

## Architecture

### Module Structure
```
src/prng.ts
├── createPrng()           // xorshift32 implementation
└── Prng interface

src/targets.ts
├── collectTargets()       // Find valid DOM targets
├── selectorFor()          // Generate CSS selector
└── Target/TargetOptions interfaces

src/generator.ts
├── generateAction()       // Single action from PRNG + targets
├── generateActions()      // Multiple actions with seed
└── GeneratorOptions interface
```

## Implementation Details

### PRNG (xorshift32)
```typescript
function createPrng(seed: number): Prng {
  // Remap seed 0 to a fixed non-zero constant
  let state = seed === 0 ? 0x9e3779b9 : seed;
  
  return {
    nextU32(): number {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return state >>> 0; // Ensure unsigned
    },
    float(): number {
      return (this.nextU32() >>> 8) / 0xffffff;
    },
    int(min: number, max: number): number {
      const range = max - min + 1;
      return min + Math.floor(this.float() * range);
    },
    pick<T>(items: readonly T[]): T {
      return items[this.int(0, items.length - 1)];
    }
  };
}
```

### Target Collection
```typescript
function collectTargets(doc: Document, opts?: TargetOptions): Target[] {
  const root = opts?.root ?? doc;
  const origin = opts?.origin ?? doc.location?.origin ?? 'http://localhost';
  const targets: Target[] = [];
  
  // Walk DOM tree
  walkElements(root, (el) => {
    if (!isValidTarget(el, origin)) return;
    
    const kinds = determineKinds(el);
    if (kinds.length === 0) return;
    
    const selector = selectorFor(el);
    targets.push({ element: el, selector, kinds });
  });
  
  return targets;
}

function isValidTarget(el: Element, origin: string): boolean {
  // Check all validity requirements from Requirement 3
  // Including jsdom detection for visibility check
}
```

### Selector Generation
```typescript
function selectorFor(el: Element): string {
  // Prefer data-testid
  if (el.hasAttribute('data-testid')) {
    return `[data-testid="${CSS.escape(el.getAttribute('data-testid')!)}"]`;
  }
  
  // Use id if available
  if (el.id) {
    return `#${CSS.escape(el.id)}`;
  }
  
  // Generate CSS path with :nth-of-type
  return generateCssPath(el);
}
```

### Action Generation
```typescript
function generateAction(
  prng: Prng,
  targets: readonly Target[],
  opts?: GeneratorOptions
): Action | null {
  if (targets.length === 0) return null;
  
  const target = prng.pick(targets);
  const kind = prng.pick(target.kinds);
  
  switch (kind) {
    case 'type':
      const evilRatio = opts?.evilStringRatio ?? 0.3;
      const text = prng.float() < evilRatio 
        ? prng.pick(EVIL_STRINGS)
        : generateRealisticString(prng);
      return { kind: 'type', selector: target.selector, text };
      
    case 'select':
      const select = target.element as HTMLSelectElement;
      const index = prng.int(0, select.options.length - 1);
      return { kind: 'select', selector: target.selector, index };
      
    default:
      return { kind, selector: target.selector } as Action;
  }
}
```

## Correctness Properties

### Property 1: Determinism
**Informal**: For any seed and DOM tree, generateActions produces identical results across multiple runs.

**Generator Strategy**:
```typescript
fc.property(
  fc.integer(),
  fc.letrec(tie => ({
    node: fc.oneof(
      { depthFactor: 0.5 },
      fc.record({
        tag: fc.constant('div'),
        children: fc.array(tie('node'), { maxLength: 5 })
      }),
      fc.record({
        tag: fc.constant('button'),
        disabled: fc.boolean(),
        hidden: fc.boolean(),
        'data-banshee-ignore': fc.boolean()
      })
      // ... other element types
    )
  })).node,
  fc.nat({ max: 10 }),
  async (seed, htmlTree, count) => {
    const html = renderTree(htmlTree);
    const doc1 = new JSDOM(html).window.document;
    const doc2 = new JSDOM(html).window.document;
    
    const actions1 = generateActions(seed, doc1, count);
    const actions2 = generateActions(seed, doc2, count);
    
    return arraysEqual(actions1, actions2);
  }
)
```
**Validates**: Requirements 2 (Deterministic generation)

### Property 2: Targeting Validity
**Informal**: Every target from collectTargets satisfies all validity constraints, and every generated action has a selector that resolves to a valid target.

**Generator Strategy**:
```typescript
fc.property(
  fc.letrec(tie => ({
    node: fc.oneof(
      // Generate random DOM trees with various attributes
    )
  })).node,
  async (htmlTree) => {
    const html = renderTree(htmlTree);
    const doc = new JSDOM(html).window.document;
    
    const targets = collectTargets(doc);
    
    // Check each target validity
    for (const target of targets) {
      if (!isValidTarget(target.element, doc.location.origin)) return false;
      if (!target.kinds.every(k => isValidKindForElement(k, target.element))) return false;
    }
    
    // Generate some actions and verify selectors
    const prng = createPrng(42);
    for (let i = 0; i < 10; i++) {
      const action = generateAction(prng, targets);
      if (action) {
        const el = doc.querySelector(action.selector);
        if (!el || !isValidTarget(el, doc.location.origin)) return false;
      }
    }
    
    return true;
  }
)
```
**Validates**: Requirements 3, 4, 5 (Target collection, kind classification, selector generation)

## Testing Strategy
- Unit tests for PRNG (golden values for fixed seeds)
- Unit tests for selectorFor round-trip
- Property tests with fast-check (numRuns >= 200)
- Integration tests with jsdom for dispatcher verification

### Dispatcher
The dispatcher module translates abstract `Action` objects into concrete DOM events following exact recipes. It ensures deterministic replay by faithfully reproducing the same event sequence each time.

**Implementation Details**:
```typescript
export async function dispatch(action: Action, doc: Document): Promise<boolean> {
  const element = doc.querySelector(action.selector);
  if (!element) return false;
  
  const win = doc.defaultView || window;
  const eventOpts = { bubbles: true, cancelable: true, composed: true };
  
  switch (action.kind) {
    case 'click':
      // Follow exact click recipe
      element.dispatchEvent(new PointerEvent('pointerdown', eventOpts));
      element.dispatchEvent(new MouseEvent('mousedown', eventOpts));
      element.focus();
      element.dispatchEvent(new PointerEvent('pointerup', eventOpts));
      element.dispatchEvent(new MouseEvent('mouseup', eventOpts));
      element.dispatchEvent(new MouseEvent('click', eventOpts));
      break;
      
    case 'type':
      element.focus();
      // Use prototype setter for React/Vue compatibility
      const proto = Object.getPrototypeOf(element);
      const desc = Object.getOwnPropertyDescriptor(proto, 'value');
      if (desc?.set) {
        desc.set.call(element, action.text);
      } else {
        element.value = action.text;
      }
      element.dispatchEvent(new InputEvent('input', {
        bubbles: true,
        inputType: 'insertText',
        data: action.text
      }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
      break;
      
    case 'select':
      const select = element as HTMLSelectElement;
      select.selectedIndex = action.index;
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
      break;
      
    case 'key':
      const keyboardOpts = { key: action.key, code: action.key, bubbles: true };
      element.dispatchEvent(new KeyboardEvent('keydown', keyboardOpts));
      if (action.key === 'Enter') {
        element.dispatchEvent(new KeyboardEvent('keypress', keyboardOpts));
      }
      element.dispatchEvent(new KeyboardEvent('keyup', keyboardOpts));
      break;
  }
  
  return true;
}

export function settle(win?: Window): Promise<void> {
  const target = win || window;
  return new Promise(resolve => {
    if (typeof target.requestAnimationFrame === 'function') {
      target.requestAnimationFrame(() => setTimeout(resolve, 0));
    } else {
      setTimeout(resolve, 0);
    }
  });
}
```

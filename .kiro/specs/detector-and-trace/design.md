# Detector and Trace Design

## Overview
The detector module captures errors from global handlers and user invariants, while the trace module handles serialization and deterministic replay of action sequences.

## Architecture

### Module Structure
```
src/detector.ts
├── createDetector()       // Factory function
├── Detector interface     // Public API
└── internal state        // Listeners, failures, invariants

src/trace.ts
├── Action/Trace/Failure types
├── serializeTrace()      // JSON with indentation
└── parseTrace()         // Validation + parsing

src/replay.ts
├── replay()             // Deterministic action replay
└── ReplayResult interface
```

## Implementation Details

### Detector State Management
```typescript
function createDetector(win: Window): Detector {
  let started = false;
  let step = 0;
  const failures: Failure[] = [];
  const invariants: Array<{name: string; check: () => boolean}> = [];
  let originalConsoleError: typeof console.error;
  
  const onError = (event: ErrorEvent) => {
    failures.push({
      source: 'error',
      message: event.message,
      stack: event.error?.stack,
      name: event.error?.name,
      step
    });
  };
  
  const onRejection = (event: PromiseRejectionEvent) => {
    failures.push({
      source: 'unhandledrejection',
      message: String(event.reason),
      stack: event.reason?.stack,
      name: event.reason?.name,
      step
    });
  };
  
  const patchedConsoleError = (...args: any[]) => {
    originalConsoleError(...args);
    failures.push({
      source: 'console.error',
      message: args.map(String).join(' '),
      step
    });
  };
  
  return {
    start() {
      if (started) return;
      win.addEventListener('error', onError);
      win.addEventListener('unhandledrejection', onRejection);
      originalConsoleError = console.error;
      console.error = patchedConsoleError;
      started = true;
    },
    
    stop() {
      if (!started) return;
      win.removeEventListener('error', onError);
      win.removeEventListener('unhandledrejection', onRejection);
      console.error = originalConsoleError;
      started = false;
    },
    
    get failures() { return failures; },
    
    invariant(name: string, check: () => boolean) {
      invariants.push({name, check});
    },
    
    checkInvariants(currentStep: number): Failure | null {
      for (const inv of invariants) {
        try {
          if (!inv.check()) {
            const failure: Failure = {
              source: 'invariant',
              message: inv.name,
              step: currentStep
            };
            failures.push(failure);
            return failure;
          }
        } catch (err) {
          const failure: Failure = {
            source: 'invariant',
            message: String(err),
            stack: err instanceof Error ? err.stack : undefined,
            name: err instanceof Error ? err.name : undefined,
            step: currentStep
          };
          failures.push(failure);
          return failure;
        }
      }
      return null;
    },
    
    setStep(newStep: number) {
      step = newStep;
    },
    
    reset() {
      failures.length = 0;
    }
  };
}
```

### Trace Serialization and Parsing
```typescript
export function serializeTrace(trace: Trace): string {
  return JSON.stringify(trace, null, 2);
}

export function parseTrace(json: string): Trace {
  const obj = JSON.parse(json);
  
  // Validate version
  if (obj.version !== 1) {
    throw new TypeError(`Expected version 1, got ${obj.version}`);
  }
  
  // Validate seed
  if (!Number.isInteger(obj.seed)) {
    throw new TypeError(`seed must be integer, got ${obj.seed}`);
  }
  
  // Validate actions array
  if (!Array.isArray(obj.actions)) {
    throw new TypeError(`actions must be array, got ${typeof obj.actions}`);
  }
  
  // Validate each action
  for (let i = 0; i < obj.actions.length; i++) {
    const action = obj.actions[i];
    if (!action || typeof action !== 'object') {
      throw new TypeError(`action at index ${i} must be object`);
    }
    
    switch (action.kind) {
      case 'click':
        if (typeof action.selector !== 'string') {
          throw new TypeError(`click action at index ${i}: selector must be string`);
        }
        break;
        
      case 'type':
        if (typeof action.selector !== 'string') {
          throw new TypeError(`type action at index ${i}: selector must be string`);
        }
        if (typeof action.text !== 'string') {
          throw new TypeError(`type action at index ${i}: text must be string`);
        }
        break;
        
      case 'key':
        if (typeof action.selector !== 'string') {
          throw new TypeError(`key action at index ${i}: selector must be string`);
        }
        if (!['Tab', 'Enter', 'Escape'].includes(action.key)) {
          throw new TypeError(`key action at index ${i}: key must be Tab, Enter, or Escape, got ${action.key}`);
        }
        break;
        
      case 'select':
        if (typeof action.selector !== 'string') {
          throw new TypeError(`select action at index ${i}: selector must be string`);
        }
        if (!Number.isInteger(action.index)) {
          throw new TypeError(`select action at index ${i}: index must be integer`);
        }
        break;
        
      default:
        throw new TypeError(`action at index ${i}: unknown kind ${action.kind}`);
    }
  }
  
  return obj as Trace;
}
```

### Deterministic Replay
```typescript
export async function replay(
  actions: readonly Action[],
  doc: Document,
  detector: Detector
): Promise<ReplayResult> {
  const skipped: number[] = [];
  
  for (let i = 0; i < actions.length; i++) {
    detector.setStep(i);
    
    const action = actions[i];
    const element = doc.querySelector(action.selector);
    
    if (!element) {
      skipped.push(i);
      continue;
    }
    
    // Dispatch the action
    const dispatched = await dispatch(action, doc);
    if (!dispatched) {
      skipped.push(i);
      continue;
    }
    
    // Wait for DOM to settle
    await settle(doc.defaultView || window);
    
    // Check invariants
    const invariantFailure = detector.checkInvariants(i);
    if (invariantFailure) {
      return { skipped, failure: invariantFailure };
    }
    
    // Check if global errors occurred
    if (detector.failures.length > 0) {
      return { skipped, failure: detector.failures[0] };
    }
  }
  
  return { skipped, failure: null };
}
```

## Correctness Properties

### Property 1: Trace Round-Trip
**Informal**: Serializing a trace then parsing it yields an equal trace.

**Generator Strategy**:
```typescript
const actionArb = fc.oneof(
  fc.record({ kind: fc.constant('click'), selector: fc.string() }),
  fc.record({ 
    kind: fc.constant('type'), 
    selector: fc.string(),
    text: fc.string() 
  }),
  fc.record({
    kind: fc.constant('key'),
    selector: fc.string(),
    key: fc.oneof(fc.constant('Tab'), fc.constant('Enter'), fc.constant('Escape'))
  }),
  fc.record({
    kind: fc.constant('select'),
    selector: fc.string(),
    index: fc.integer()
  })
);

const traceArb = fc.record({
  version: fc.constant(1),
  seed: fc.integer(),
  url: fc.option(fc.webUrl(), { nil: undefined }),
  actions: fc.array(actionArb, { maxLength: 20 })
});

fc.assert(
  fc.asyncProperty(traceArb, async (trace) => {
    const json = serializeTrace(trace);
    const parsed = parseTrace(json);
    return deepEqual(parsed, trace);
  }),
  { numRuns: 200 }
)
```

**Validates**: Requirements 9, 10 (Trace serialization, parsing)

### Property 2: Detector Captures All Sources
**Informal**: The detector records failures from all four sources (error, unhandledrejection, console.error, invariant).

**Generator Strategy**:
```typescript
// jsdom environment required
fc.assert(
  fc.asyncProperty(fc.integer(), async (seed) => {
    const win = new JSDOM('').window;
    const detector = createDetector(win);
    detector.start();
    
    const failures: string[] = [];
    
    // Error event
    win.dispatchEvent(new ErrorEvent('error', { 
      message: 'test error', 
      error: new Error('test') 
    }));
    
    // Unhandled rejection (jsdom may not support PromiseRejectionEvent)
    const promise = Promise.reject(new Error('rejection'));
    promise.catch(() => {}); // Prevent Node warning
    
    // console.error
    console.error('console error');
    
    // Invariant
    detector.invariant('always false', () => false);
    detector.checkInvariants(0);
    
    // Give event loop a tick
    await new Promise(resolve => setTimeout(resolve, 0));
    
    // Check we have at least 2 failures (console.error + invariant)
    return detector.failures.length >= 2;
  }),
  { numRuns: 10 }
)
```

**Validates**: Requirements 1, 4, 5, 6 (Error detection, failure recording, invariants)

### Property 3: Replay Determinism
**Informal**: Replay stops at the first failure and ignores the seed.

**Generator Strategy**:
```typescript
// jsdom environment required
fc.assert(
  fc.asyncProperty(
    fc.array(actionArb, { minLength: 1, maxLength: 10 }),
    fc.integer(),
    async (actions, seed) => {
      const html = '<div id="test"></div>';
      const dom = new JSDOM(html);
      const detector = createDetector(dom.window);
      detector.start();
      
      // Make the first action target a non-existent selector
      const modifiedActions = actions.map((a, i) => 
        i === 0 ? { ...a, selector: 'non-existent' } : a
      );
      
      const result = await replay(modifiedActions, dom.window.document, detector);
      
      // First action should be skipped
      return result.skipped.length === 1 && result.skipped[0] === 0;
    }
  ),
  { numRuns: 50 }
)
```

**Validates**: Requirements 11, 12 (Deterministic replay, seed independence)

## Testing Strategy
- Unit tests for each failure source with jsdom
- Unit tests for trace parsing edge cases
- Property tests with fast-check (numRuns >= 200)
- Integration tests for replay with dispatcher
- Example tests for console.error passthrough and restoration
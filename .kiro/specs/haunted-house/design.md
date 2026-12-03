# Design Document

## Overview

The Haunted House is a standalone vanilla TypeScript web application that serves as the demo target for Banshee, an in-browser monkey tester. It implements a Halloween shop with product catalog, shopping cart, coupon system, and four intentionally planted bugs for demonstrating Banshee's detection and minimization capabilities.

## Architecture

The application follows a simple Model-View-Controller pattern without frameworks:
- **Model**: State management in state.ts with immutable updates
- **View**: Rendering logic in render.ts that updates DOM based on model
- **Controller**: Event handlers in main.ts that process user input and update model

All components are pure TypeScript with zero runtime dependencies. The architecture ensures deterministic behavior by avoiding async operations, random numbers, and timing APIs.

## Components and Interfaces

### Core Components
1. **Catalog Manager** (catalog.ts): Provides product data and types
2. **State Manager** (state.ts): Manages application state and business logic
3. **Renderer** (render.ts): Updates DOM based on state changes
4. **Event Handler** (main.ts): Delegates user interactions to appropriate handlers
5. **Style Manager** (styles.css): Provides visual styling and animations

### External Interfaces
1. **DOM Interface**: Interacts with browser DOM through querySelector and event listeners
2. **Window Interface**: Exposes testing API via window.hauntedHouse
3. **Vite Interface**: Build configuration for multi-page output

### Component Interactions
- Main.ts initializes state and renderer
- Event handlers update state
- State changes trigger re-render
- Renderer reads state and updates DOM

## Data Models

### Product Type
```typescript
interface Product {
  id: string;
  name: string;
  price: number;
  stock: number;
  emoji: string;
}
```

### Cart Line Type
```typescript
interface CartLine {
  productId: string;
  qty: number;
}
```

### Application State
```typescript
interface State {
  cart: CartLine[];
  appliedCoupon: string | null;
  discount: number;
  discountLineIndex: number | null;
  couponBaseline: string[];
  message: string;
  orderPlaced: boolean;
}
```

### Coupon Options
```typescript
type CouponCode = '' | 'BOO10' | 'TOMB20' | 'FREESHIP';
interface CouponOption {
  code: CouponCode;
  label: string;
}
```

## Files

### apps/site/haunted-house/index.html
- Entry point HTML file with dark theme styling
- Includes structure: header, product grid, sticky cart panel
- Links to styles.css and main.ts
- Contains one back-link to "/" with data-banshee-ignore attribute

### apps/site/src/haunted-house/main.ts
- Application entry point
- Initializes state, renders initial view
- Sets up event delegation on product grid and cart panel
- Exposes `window.hauntedHouse` interface for testing

### apps/site/src/haunted-house/catalog.ts
- Defines the product catalog with exactly 6 items:
  1. black-candle: "Black Candle", €12.00, stock 10, 🕯️
  2. love-potion: "Love Potion No. 13", €18.50, stock 10, 🧪
  3. cursed-doll: "Cursed Doll", €66.60, stock 1, 🪆
  4. crystal-skull: "Crystal Skull", €45.00, stock 10, 💀
  5. grimoire: "Pocket Grimoire", €29.99, stock 10, 📖
  6. raven-feather: "Raven Feather Quill", €7.50, stock 10, 🪶
- Exports PRODUCTS array and Product type

### apps/site/src/haunted-house/state.ts
- Defines State interface:
  - cart: {productId: string, qty: number}[]
  - appliedCoupon: string | null
  - discount: number
  - discountLineIndex: number | null
  - couponBaseline: string[]
  - message: string
  - orderPlaced: boolean
- Initial state: cart contains 1 black-candle with qty 1, no coupon
- Functions: cartTotal(), computeDiscount(), resetState()

### apps/site/src/haunted-house/render.ts
- Single render() function that updates DOM based on state
- Full re-render of cart panel (bag, coupon selector, totals, message)
- One-time render of product grid (initial render only)
- Event handlers delegate to container elements
- Inputs re-rendered with value attribute set from state

### apps/site/src/haunted-house/styles.css
- Dark theme: near-black (#0b0a10) background, deep purple/ember accents, acid-green price highlights
- Typography: serif display font (Georgia, 'Iowan Old Style', serif) for headings, clean sans for body
- Layout: 3-column product grid (left 2/3), sticky cart panel (right 1/3)
- Visuals: CSS-only candle-flicker animation on title, soft glow on hover, high contrast text (min 16px)
- Responsive spacing and card design

## State and Data Flow

### State Management
- Single source of truth in state.ts
- All mutations happen through explicit handler functions
- Render function called after every state change
- No React or framework state management - pure vanilla JS/TS

### Event Flow
1. User interacts with UI (click, input change)
2. Event bubbles to delegated container handler
3. Handler calls state mutation function
4. Mutation updates state object
5. render() is called with new state
6. DOM updates synchronously

### Cart Operations
- addToCart(id): increments existing line or pushes new line with qty 1
- removeFromCart(id): splices line from cart array
- updateQuantity(id, value): sets line.qty = Number(value) with no validation
- applyCoupon(): processes coupon application with normalization

## Rendering

### Product Grid
- Rendered once on page load
- Static markup with data-product attributes
- Cards display product info, emoji, price, stock, Add button

### Cart Panel
- Fully re-rendered on every state change
- Includes:
  - Cart lines with name, unit price, quantity input, Remove button, line total
  - Coupon selector with 4 options
  - Totals section (Subtotal, Discount, Shipping, Total)
  - Action buttons (Apply, Checkout, Reset)
  - Message strip showing last status
- Inputs use value attribute to preserve typed values

### Event Delegation
- Single click handler on product grid container
- Single click handler on cart panel container
- Input change handlers attached during render
- Uses data attributes (data-product, data-action) for identification

## Determinism Rules

The application must be completely deterministic for Banshee to reliably reproduce bugs. The following APIs are forbidden in app code:

1. **Randomness**: No Math.random(), crypto.getRandomValues()
2. **Timing**: No setTimeout(), setInterval(), requestAnimationFrame()
3. **Date/Time**: No Date(), performance.now(), new Date()
4. **Async Operations**: No fetch(), XMLHttpRequest(), localStorage, IndexedDB
5. **Navigation**: No form submission, no <a> navigation except the back-link with data-banshee-ignore
6. **External APIs**: No WebSockets, WebRTC, or other network calls

All UI updates happen synchronously inside event handlers via the single render() function.

## Correctness Properties

### Property 1: Cart Quantity Validation
**Description:** After any operation, all cart lines shall have qty >= 1 or be removed
**Type:** Invariant property
**Validates: Requirements 3.3, 9.1**
**Verification:** Check cart array after each state mutation

### Property 2: Subtotal Calculation Consistency
**Description:** The displayed subtotal shall equal the sum of (price × qty) for all lines with qty >= 1
**Type:** Invariant property  
**Validates: Requirements 5.4**
**Verification:** Compare computed subtotal with displayed value after each render

### Property 3: Total Formula Compliance
**Description:** The total shall equal subtotal - discount + shipping (where shipping is €4.90 unless FREESHIP coupon applied)
**Type:** Invariant property
**Validates: Requirements 4.5, 5.4, 9.2**
**Verification:** Validate total calculation formula after each state change

### Property 4: Coupon Effect Isolation
**Description:** Applied coupons shall only affect discount or shipping, never product prices or quantities
**Type:** Invariant property
**Validates: Requirements 4.3, 4.4, 4.5**
**Verification:** Check that coupon application doesn't modify product data or cart quantities

### Property 5: State Reset Completeness
**Description:** The reset() function shall restore exactly the initial state (1 Black Candle, no coupon)
**Type:** Round-trip property
**Validates: Requirements 6.1, 6.2, 6.3**
**Verification:** Call reset() and compare state with initial state definition

### Property 6: Input Value Preservation
**Description:** Changing a quantity input and re-rendering shall preserve the typed value
**Type:** Round-trip property
**Validates: Requirements 3.3, 7.4**
**Verification:** Modify input value, trigger render, verify input value attribute

### Property 7: Coupon Selection Persistence
**Description:** Selecting a coupon and re-rendering shall preserve the selected option
**Type:** Round-trip property
**Validates: Requirements 4.2**
**Verification:** Select coupon, trigger render, verify select element value

### Property 8: State Serialization Integrity
**Description:** getState() shall return a complete snapshot that can be used to restore application state
**Type:** Round-trip property
**Validates: Requirements 8.2**
**Verification:** Serialize state, modify state, restore from serialized data, compare

### Property 9: Invalid Input Graceful Handling
**Description:** The application shall not crash on invalid quantity inputs (non-numeric, negative, empty)
**Type:** Error handling property
**Validates: Requirements 3.3, 9.1**
**Verification:** Enter invalid values in quantity inputs, trigger operations

### Property 10: Empty Cart Checkout Handling
**Description:** Checkout with empty cart shall display appropriate message without crashing
**Type:** Error handling property
**Validates: Requirements 5.2**
**Verification:** Empty cart, click checkout, verify message display

### Property 11: Stock Violation Notification
**Description:** Adding beyond stock shall log error but not crash application
**Type:** Error handling property
**Validates: Requirements 9.4**
**Verification:** Exceed product stock, verify console.error call

## Error Handling

### Input Validation
- Quantity inputs accept any string value; conversion to Number happens without validation
- Invalid numbers (NaN, Infinity) are treated as 0 for subtotal calculation
- Negative quantities are allowed in input but filtered out during coupon normalization

### State Recovery
- No automatic state recovery - users must use Reset button
- Reset restores initial state completely
- No persistence across page reloads

### Exception Boundaries
- No try/catch blocks in application code (exceptions should bubble for Banshee to catch)
- console.error() used for stock violations only
- All other errors are unhandled exceptions

### User Feedback
- Message strip displays last status action
- Negative totals displayed in red
- No modal dialogs or toast notifications

## Testing Strategy

### Unit Testing
- Not applicable for this demo app (intentionally minimal)
- All logic tested through Banshee monkey testing

### Integration Testing
- Manual testing of four bug reproduction paths
- Visual verification of rendering and styling
- Cross-browser testing (modern browsers only)

### Property-Based Testing via Banshee
- Banshee will generate random action sequences
- Detect exceptions, invariant violations, and console errors
- Minimize failing traces to reproducible test cases
- Export to Playwright for regression testing

### Manual Testing Checklist
1. Verify all six products render with correct data
2. Test Add/Remove/Quantity operations with valid inputs
3. Test all four coupon options
4. Verify Reset restores initial state
5. Reproduce all four planted bugs

## Planted Bugs

### Bug (a): Exception via invalid quantity and coupon normalization
**Repro Steps:**
1. Type "-1" (or "" or "abc") in the Black Candle quantity input
2. Click "Apply" button (any coupon, even "No coupon")
3. Click "Checkout" button
4. **Error:** `TypeError: Cannot read properties of undefined (reading 'price')`

**Mechanism:** applyCoupon() normalizes cart by filtering lines with qty >= 1, which removes the -1 quantity line. checkout() tries to access cart[discountLineIndex] where discountLineIndex was computed before normalization, leading to undefined access.

### Bug (b): Invariant violation with negative total
**Repro Steps:**
1. Ensure cart has 1 Black Candle (initial state)
2. Select "TOMB20 — €20 off" coupon
3. Click "Apply" button
4. **Result:** Total = 12.00 - 20 + 4.90 = -3.10 displayed in red

**Mechanism:** computeDiscount() for TOMB20 returns €20 flat with no floor and no check against subtotal. Shipping (€4.90, or €0 with FREESHIP) is always added, resulting in negative total.

### Bug (c): Exception via coupon baseline mismatch
**Repro Steps:**
1. Click "Add" on Love Potion
2. Select "BOO10 — 10% off" coupon
3. Click "Apply" button
4. Click "Remove" on Black Candle
5. Change Love Potion quantity to 2
6. **Error:** `TypeError: Cannot read properties of undefined (reading 'qty')`

**Mechanism:** applyCoupon with non-empty coupon sets appliedCoupon and saves couponBaseline = cart.map(l => l.productId). recomputeDiscount() iterates couponBaseline and reads cart.find(l => l.productId === id)!.qty. After removing Black Candle, the baseline still contains 'black-candle' but cart doesn't, leading to undefined access.

### Bug (d): Console error for stock violation
**Repro Steps:**
1. Click "Add" on Cursed Doll (stock: 1)
2. Click "Add" on Cursed Doll again
3. **Result:** Console shows `Cursed Doll: only 1 in stock, bag has 2`

**Mechanism:** addToCart() increments quantity if line exists without checking stock. After exceeding stock, console.error() is called but line remains.

## Testing Hook

The application exposes a testing interface via `window.hauntedHouse`:

```typescript
declare global {
  interface Window {
    hauntedHouse: {
      cartTotal(): number;
      getState(): State;
      reset(): void;
    }
  }
}
```

This allows Banshee and other testing tools to inspect and manipulate application state programmatically.

## Vite Multi-Page Config

The Vite configuration in `apps/site/vite.config.ts` must be updated:

```typescript
import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        hauntedHouse: 'haunted-house/index.html'
      }
    }
  }
});
```

This configuration ensures:
- Development server serves both `/` and `/haunted-house/`
- Production build outputs haunted-house/index.html in dist/
- Path resolution works correctly with fileURLToPath and __dirname

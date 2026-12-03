# Bug Report: TypeError in checkout when invalid quantity is typed

## Summary

Typing "short" into a product quantity input causes `checkout()` to crash with `Cannot read properties of undefined (reading 'price')` at `state.ts:106:27`. The bug is a stale index bug: `applyCoupon` calculates `discountLineIndex` before filtering out cart lines with invalid quantities, leaving the index pointing to a removed element.

## Steps resolved

| Step | Selector | What it hits | Label mismatch |
|------|----------|--------------|----------------|
| 1 | `html > body > div > aside > div > div > div(2) > input(1)` | Quantity input in first cart line (love-potion product) | Label says "love-potion" but selector is correct for the qty input |
| 2 | `#apply` | Apply button | Matches |
| 3 | `#checkout` | Checkout button | Matches |

**Note**: The selector in step 1 points to an `<input type="number" class="qty">` inside the cart lines container, which is the product quantity input—not the coupon dropdown. The label "Type 'short' into input (love-potion)" correctly identifies the product context but is misleading since this is the quantity field, not a text input.

## Mechanism

1. **Step 1 (type "short")**: `handleBagInput` → `updateQuantity(state, productId, "short")` sets `line.qty = Number("short")` = `NaN` (state.ts:124).
2. **Step 2 (apply)**: `handleBagClick` → `applyCoupon(state, "short")`. Inside `applyCoupon`:
   - `state.discountLineIndex = index` is calculated (e.g., 0 for first cart line)
   - `state.cart = state.cart.filter(l => l.qty >= 1)` filters out the line where `NaN >= 1` is false
   - The cart now has one fewer element, but `state.discountLineIndex` remains 0
3. **Step 3 (checkout)**: `checkout(state)` at state.ts:103–110:
   ```typescript
   const featured = state.cart[state.discountLineIndex];  // undefined if index out of bounds
   const product = PRODUCTS.find(p => p.id === featured?.productId) as Product;  // finds undefined product
   const price = product.price;  // throws: product is undefined
   ```

The root cause: `discountLineIndex` is computed before the cart is filtered, so it references an index that no longer exists after filtering invalid cart lines.

## Patch

```diff
diff --git a/apps/site/src/haunted-house/state.ts b/apps/site/src/haunted-house/state.ts
index xxx..yyy 100644
--- a/apps/site/src/haunted-house/state.ts
+++ b/apps/site/src/haunted-house/state.ts
@@ -64,12 +64,13 @@ export function applyCoupon(state: State, coupon: string): void {
     }
   }
   state.discountLineIndex = index;
 
   state.cart = state.cart.filter(l => l.qty >= 1);
+  if (state.discountLineIndex !== null && state.discountLineIndex >= state.cart.length) {
+    state.discountLineIndex = state.cart.length > 0 ? state.cart.length - 1 : null;
+  }
   state.couponBaseline = state.cart.map(l => l.productId);
   state.appliedCoupon = coupon === '' ? null : coupon;
   state.discount = computeDiscount(subtotalOf(state.cart), coupon);
   state.message = coupon === '' ? 'Coupon removed.' : `Coupon ${coupon} applied.`;
   state.orderPlaced = false;
 }
```

**Why sufficient**: After filtering the cart, adjust `discountLineIndex` to point to a valid element (or `null` if cart is empty). This ensures subsequent code (e.g., `checkout`) can safely access `state.cart[state.discountLineIndex]`.

**Alternative fix**: Compute `discountLineIndex` *after* filtering, not before. This would require recalculating the best line from the filtered cart.

## Regression test

```typescript
// Test: applyCoupon must recalculate discountLineIndex after filtering invalid cart lines
test('applyCoupon adjusts discountLineIndex when cart lines are filtered', () => {
  const state = initialState();
  state.cart = [
    { productId: 'black-candle', qty: NaN },  // will be filtered out
    { productId: 'love-potion', qty: 1 },     // valid
  ];
  applyCoupon(state, 'BOO10');
  expect(state.discountLineIndex).toBe(0); // must point to valid line after filter
  expect(state.cart[state.discountLineIndex!]?.productId).toBe('love-potion');
});
```

The existing Playwright repro must stay green after the fix:

```typescript
// From repro: type "short" then click Apply then Checkout
await page.locator('...input...').fill('short'); // qty input
await page.locator('#apply').click();
await page.locator('#checkout').click(); // must not throw
```

## Confidence

Verified: source files (main.ts, state.ts lines 56–80, checkout line 103–110). Could not verify: exact HTML structure of the page during the original run (no DOM snapshot in repro).
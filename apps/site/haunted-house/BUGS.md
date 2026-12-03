# Planted Bugs

## Bug (a): Exception via invalid quantity and coupon normalization

**Steps:**
1. Type "-1" (or "" or "abc") in the Black Candle quantity input
2. Click "Apply" button (any coupon, even "No coupon")
3. Click "Checkout" button

**Result:** `TypeError: Cannot read properties of undefined (reading 'price')`

**Mechanism:** The `applyCoupon()` function normalizes the cart by filtering lines with `qty >= 1`, which removes the -1 quantity line. The `checkout()` function tries to access `cart[discountLineIndex]` where `discountLineIndex` was computed before normalization, leading to undefined access.

## Bug (b): Invariant violation with negative total

**Steps:**
1. Ensure cart has 1 Black Candle (initial state)
2. Select "TOMB20 — €20 off" coupon
3. Click "Apply" button

**Result:** Total = 12.00 - 20 + 4.90 = -3.10 displayed in red

**Mechanism:** The `computeDiscount()` function for TOMB20 returns €20 flat with no floor and no check against subtotal. Shipping (€4.90, or €0 with FREESHIP) is always added, resulting in negative total.

## Bug (c): Exception via coupon baseline mismatch

**Steps:**
1. Click "Add" on Love Potion
2. Select "BOO10 — 10% off" coupon
3. Click "Apply" button
4. Click "Remove" on Black Candle
5. Change Love Potion quantity to 2

**Result:** `TypeError: Cannot read properties of undefined (reading 'qty')`

**Mechanism:** The `applyCoupon()` function with a non-empty coupon saves `couponBaseline = cart.map(l => l.productId)`. When the coupon is applied and then Black Candle is removed, the baseline still contains 'black-candle' but cart doesn't. When `recomputeDiscount()` iterates couponBaseline and reads `cart.find(l => l.productId === id)!.qty`, it accesses undefined.

## Bug (d): Console error for stock violation

**Steps:**
1. Click "Add" on Cursed Doll (stock: 1)
2. Click "Add" on Cursed Doll again

**Result:** Console shows `Cursed Doll: only 1 in stock, bag has 2`

**Mechanism:** The `addToCart()` function increments quantity if line exists without checking stock. After exceeding stock, `console.error()` is called but the line remains.

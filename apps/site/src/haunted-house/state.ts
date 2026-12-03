import { PRODUCTS, type Product } from './catalog.js';

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export interface CartLine {
  productId: string;
  qty: number;
}

export interface State {
  cart: CartLine[];
  appliedCoupon: string | null;
  discount: number;
  discountLineIndex: number | null;
  couponBaseline: string[];
  message: string;
  orderPlaced: boolean;
}



export function cartTotal(state: State): number {
  const subtotal = state.cart.reduce((sum, line) => {
    const product = PRODUCTS.find(p => p.id === line.productId);
    if (!product) return sum;
    const qty = line.qty < 1 ? 0 : line.qty;
    return sum + product.price * qty;
  }, 0);
  const shipping = state.appliedCoupon === 'FREESHIP' ? 0 : 4.90;
  const total = round2(subtotal - state.discount + shipping);
  return total;
}

export function computeDiscount(subtotal: number, coupon: string): number {
  switch (coupon) {
    case 'BOO10':
      return round2(subtotal * 0.10);
    case 'TOMB20':
      return 20;
    case 'FREESHIP':
      return 0;
    default:
      return 0;
  }
}



export function applyCoupon(state: State, coupon: string): void {
  if (state.cart.length === 0) {
    state.message = 'Your bag is empty.';
    return;
  }

  let best = -Infinity;
  let index = 0;
  for (let i = 0; i < state.cart.length; i++) {
    const line = state.cart[i];
    if (!line) continue;
    const product = PRODUCTS.find(p => p.id === line.productId);
    if (product) {
      const value = line.qty * product.price;
      if (value > best) {
        best = value;
        index = i;
      }
    }
  }
  state.discountLineIndex = index;

  state.cart = state.cart.filter(l => l.qty >= 1);
  state.couponBaseline = state.cart.map(l => l.productId);
  state.appliedCoupon = coupon === '' ? null : coupon;
  state.discount = computeDiscount(subtotalOf(state.cart), coupon);
  state.message = coupon === '' ? 'Coupon removed.' : `Coupon ${coupon} applied.`;
  state.orderPlaced = false;
}

function subtotalOf(cart: CartLine[]): number {
  return cart.reduce((sum, line) => {
    const product = PRODUCTS.find(p => p.id === line.productId);
    if (!product) return sum;
    return sum + line.qty * product.price;
  }, 0);
}

export function recomputeDiscount(state: State): void {
  if (state.appliedCoupon === null) {
    state.discount = 0;
    return;
  }

  let subtotal = 0;
  for (const id of state.couponBaseline) {
    const line = state.cart.find(l => l.productId === id)!;
    const product = PRODUCTS.find(p => p.id === id)!;
    subtotal += line.qty >= 1 ? line.qty * product.price : 0;
  }
  state.discount = computeDiscount(subtotal, state.appliedCoupon);
}

export function addToCart(state: State, productId: string): void {
  const product = PRODUCTS.find(p => p.id === productId);
  if (!product) return;

  const existingLine = state.cart.find(line => line.productId === productId);
  if (existingLine) {
    const newQty = existingLine.qty + 1;
    if (newQty > product.stock) {
      console.error(`${product.name}: only ${product.stock} in stock, bag has ${newQty}`);
    }
    existingLine.qty = newQty;
  } else {
    state.cart.push({ productId, qty: 1 });
  }
  state.orderPlaced = false;
}

export function removeFromCart(state: State, productId: string): void {
  state.cart = state.cart.filter(line => line.productId !== productId);
  state.discountLineIndex = null;
  state.orderPlaced = false;
}

export function updateQuantity(state: State, productId: string, value: string): void {
  const line = state.cart.find(line => line.productId === productId);
  if (!line) return;

  const qty = Number(value);
  line.qty = qty;
  state.orderPlaced = false;
}

export function checkout(state: State): void {
  if (state.discountLineIndex !== null) {
    const featured = state.cart[state.discountLineIndex];
    const product = PRODUCTS.find(p => p.id === featured?.productId) as Product;
    const price = product.price;
    state.message = `Featured: ${product.name} at €${price.toFixed(2)}.`;
  }

  if (state.cart.length === 0) {
    state.message = 'Your bag is empty.';
    return;
  }

  state.orderPlaced = true;
  if (state.message) {
    state.message += ' Order placed!';
  } else {
    state.message = 'Order placed!';
  }
}

export function resetState(state: State): void {
  state.cart = [{ productId: 'black-candle', qty: 1 }];
  state.appliedCoupon = null;
  state.discount = 0;
  state.discountLineIndex = null;
  state.couponBaseline = [];
  state.message = '';
  state.orderPlaced = false;
}

export function initialState(): State {
  return {
    cart: [{ productId: 'black-candle', qty: 1 }],
    appliedCoupon: null,
    discount: 0,
    discountLineIndex: null,
    couponBaseline: [],
    message: '',
    orderPlaced: false,
  };
}

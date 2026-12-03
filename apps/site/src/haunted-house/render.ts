import { type State } from './state.js';
import { type Product, PRODUCTS } from './catalog.js';

function formatPrice(value: number): string {
  return `€${value.toFixed(2)}`;
}

function renderProductCard(product: Product): string {
  return `
    <div class="product-card" data-product="${product.id}">
      <div class="product-emoji">${product.emoji}</div>
      <div class="product-name">${product.name}</div>
      <div class="product-price">${formatPrice(product.price)}</div>
      <div class="product-stock">In stock: ${product.stock}</div>
      <button class="add" data-product="${product.id}">Add to bag</button>
    </div>
  `;
}

export function renderProducts(container: HTMLElement): void {
  container.innerHTML = PRODUCTS.map(renderProductCard).join('');
}

export function renderBag(container: HTMLElement, state: State): void {
  const cartLinesContainer = container.querySelector('.cart-lines');
  if (!cartLinesContainer) return;

  const cartLineHtml = state.cart.map(line => {
    const product = PRODUCTS.find(p => p.id === line.productId);
    if (!product) return '';

    const qtyDisplay = line.qty < 1 || Number.isNaN(line.qty) ? '—' : line.qty.toString();
    const lineTotal = line.qty >= 1 ? product.price * line.qty : 0;

    return `
      <div class="cart-line">
        <div class="cart-line-info">
          <div class="cart-line-name">${product.name}</div>
          <div class="cart-line-price">${formatPrice(product.price)}</div>
        </div>
        <div class="cart-line-controls">
          <input type="number" min="1" class="qty" data-product="${product.id}" value="${line.qty}">
          <button class="remove" data-product="${product.id}">Remove</button>
        </div>
        <div class="cart-line-total">${formatPrice(lineTotal)}</div>
      </div>
    `;
  }).join('');

  if (state.orderPlaced) {
    const subtotal = state.cart.reduce((sum, line) => {
      const product = PRODUCTS.find(p => p.id === line.productId);
      if (!product) return sum;
      const qty = line.qty < 1 ? 0 : line.qty;
      return sum + product.price * qty;
    }, 0);

    cartLinesContainer.innerHTML = `
      <div class="order-placed-card">
        <h3>Order placed</h3>
        <p>Thank you. Your total was €${subtotal.toFixed(2)}</p>
      </div>
      ${cartLineHtml}
    `;
  } else {
    cartLinesContainer.innerHTML = cartLineHtml;
  }

  renderTotals(container, state);
  renderActions(container, state);
}

export function renderTotals(container: HTMLElement, state: State): void {
  const subtotal = state.cart.reduce((sum, line) => {
    const product = PRODUCTS.find(p => p.id === line.productId);
    if (!product) return sum;
    const qty = line.qty < 1 ? 0 : line.qty;
    return sum + product.price * qty;
  }, 0);

  const shipping = state.appliedCoupon === 'FREESHIP' ? 0 : 4.90;
  const total = subtotal - state.discount + shipping;

  container.querySelector('#subtotal')!.textContent = formatPrice(subtotal);
  container.querySelector('#discount')!.textContent = `-${formatPrice(state.discount)}`;
  container.querySelector('#shipping')!.textContent = formatPrice(shipping);

  const totalEl = container.querySelector('#total')!;
  totalEl.textContent = formatPrice(total);

  if (total < 0) {
    totalEl.classList.add('negative');
  } else {
    totalEl.classList.remove('negative');
  }

  container.querySelector('#message')!.textContent = state.message;
  if (state.message) {
    if (state.message === 'Order placed!' || state.message === 'Your bag is empty.') {
      container.querySelector('#message')!.className = state.message === 'Order placed!' ? 'success' : 'error';
    } else {
      container.querySelector('#message')!.className = '';
    }
  }

  const couponSelect = container.querySelector('#coupon') as HTMLSelectElement;
  if (couponSelect && state.appliedCoupon !== null) {
    couponSelect.value = state.appliedCoupon;
  }
}

export function renderActions(container: HTMLElement, state: State): void {
  const actionsContainer = container.querySelector('.actions-section');
  if (!actionsContainer) return;

  actionsContainer.innerHTML = `
    <button id="apply" class="apply">Apply</button>
    <button id="checkout" class="checkout">Checkout</button>
    <button id="reset" data-banshee-ignore>Reset</button>
  `;
}

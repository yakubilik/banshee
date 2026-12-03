import './styles.css';

import { type State, initialState, cartTotal, applyCoupon, addToCart, removeFromCart, updateQuantity, checkout, resetState, recomputeDiscount } from './state.js';
import { renderProducts, renderBag } from './render.js';
import { type Product, PRODUCTS } from './catalog.js';

const state: State = initialState();

function getBagContainer(): HTMLElement {
  return document.querySelector('#bag')!;
}

function getProductsContainer(): HTMLElement {
  return document.querySelector('#products')!;
}

function handleProductClick(event: MouseEvent): void {
  const target = event.target as HTMLElement;
  const button = target.closest('button.add');
  if (!button) return;

  const productId = button.getAttribute('data-product');
  if (!productId) return;

  addToCart(state, productId);
  renderBag(getBagContainer(), state);
}

function handleBagClick(event: MouseEvent): void {
  const target = event.target as HTMLElement;

  if (target.id === 'apply') {
    const select = document.querySelector('#coupon') as HTMLSelectElement;
    applyCoupon(state, select.value);
    renderBag(getBagContainer(), state);
    return;
  }

  if (target.id === 'checkout') {
    checkout(state);
    renderBag(getBagContainer(), state);
    return;
  }

  if (target.id === 'reset') {
    resetState(state);
    renderBag(getBagContainer(), state);
    return;
  }

  const removeButton = target.closest('button.remove');
  if (removeButton) {
    const productId = removeButton.getAttribute('data-product');
    if (!productId) return;
    removeFromCart(state, productId);
    renderBag(getBagContainer(), state);
    return;
  }
}

function handleBagInput(event: Event): void {
  const input = event.target as HTMLInputElement;
  if (input.classList.contains('qty')) {
    const productId = input.dataset.product;
    if (!productId) return;
    updateQuantity(state, productId, input.value);
    if (state.appliedCoupon !== null) {
      recomputeDiscount(state);
    }
    renderBag(getBagContainer(), state);
  }
}

function handleBagChange(event: Event): void {
  const input = event.target as HTMLInputElement;
  if (input.classList.contains('qty')) {
    const productId = input.dataset.product;
    if (!productId) return;
    updateQuantity(state, productId, input.value);
    if (state.appliedCoupon !== null) {
      recomputeDiscount(state);
    }
    renderBag(getBagContainer(), state);
  }
}

function init(): void {
  const productsContainer = getProductsContainer();
  renderProducts(productsContainer);

  const bagContainer = getBagContainer();
  renderBag(bagContainer, state);

  productsContainer.addEventListener('click', handleProductClick);
  bagContainer.addEventListener('click', handleBagClick);
  bagContainer.addEventListener('input', handleBagInput);
  bagContainer.addEventListener('change', handleBagChange);

  window.hauntedHouse = {
    cartTotal: () => cartTotal(state),
    getState: () => state,
    reset: () => resetState(state),
  };

  // Banshee reads page invariants from this array and checks them after every action.
  window.bansheeInvariants = [
    { name: 'cart total ≥ 0', fn: () => cartTotal(state) >= 0 },
  ];
}

init();

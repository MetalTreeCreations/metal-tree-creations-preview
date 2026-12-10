import { products } from './catalog.js';

const siteRoot = new URL('./', import.meta.url);
const siteUrl = path => new URL(path, siteRoot).href;
const key = `metal-tree-preview-cart-v1:${siteRoot.pathname}`;
const currentShopLink = Array.from(document.querySelectorAll('.shop-nav a')).find(link =>
  link.pathname === window.location.pathname);
currentShopLink?.setAttribute('aria-current', 'page');
const productById = new Map(products.map(product => [product.id, product]));
const drawer = document.querySelector('.cart-drawer');
const cartContent = document.querySelector('[data-cart-content]');
const cartFooter = document.querySelector('[data-cart-footer]');
const fullCart = document.querySelector('[data-full-cart]');
const cartCheckout = document.querySelector('[data-cart-checkout]');
const checkoutContent = document.querySelector('[data-checkout-content]');
const announcement = document.querySelector('[data-status]');
const stripeSandbox = document.documentElement.dataset.stripeSandbox;
const stripeButton = document.querySelector('[data-stripe-checkout]');
const maxQuantity = 99;
const previewSubtotal = document.querySelector('[data-preview-subtotal]');
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const previewPrice = cents => usd.format(cents / 100);
let cart = readCart();

function readCart() {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return Object.fromEntries(Object.entries(data ?? {}).filter(([id, quantity]) =>
      productById.has(id) && Number.isInteger(quantity) && quantity > 0 && quantity <= maxQuantity));
  } catch {
    return {};
  }
}

function storeCart() {
  try {
    localStorage.setItem(key, JSON.stringify(cart));
  } catch {
    // The drawer can still be used when storage is unavailable.
  }
  renderCart();
}

function changeQuantity(id, amount) {
  const quantity = Math.min(maxQuantity, (cart[id] ?? 0) + amount);
  if (quantity > 0) cart[id] = quantity;
  else delete cart[id];
  storeCart();
}

function emptyState() {
  return `<div class="empty-state"><p>Your cart is empty.</p><a class="button outline-dark" href="${siteUrl('shop/')}">Browse the collection</a></div>`;
}

function cartLine(id, quantity, editable = true) {
  const product = productById.get(id);
  return `<article class="cart-line"><img src="${siteUrl(`assets/${product.image}.webp`)}" alt="" width="76" height="64"><div><h3><a href="${siteUrl(`shop/${id}/`)}">${product.name}</a></h3><p>${previewPrice(product.previewPriceCents)} each · preview price</p>
    ${editable ? `<div class="line-actions" aria-label="Quantity for ${product.name}">
      <button type="button" data-operation="decrease" data-id="${id}" aria-label="Decrease quantity of ${product.name}">−</button>
      <span aria-label="Quantity ${quantity}">${quantity}</span>
      <button type="button" data-operation="increase" data-id="${id}" aria-label="Increase quantity of ${product.name}" ${quantity === maxQuantity ? 'disabled' : ''}>+</button>
      <button type="button" class="remove" data-operation="remove" data-id="${id}" aria-label="Remove ${product.name}">Remove</button>
    </div>` : `<p>Quantity ${quantity}</p>`}</div></article>`;
}

function renderCart() {
  const items = Object.entries(cart);
  const count = items.reduce((total, [, quantity]) => total + quantity, 0);
  for (const counter of document.querySelectorAll('[data-cart-count]')) counter.textContent = count;
  document.querySelector('[data-open-cart]').setAttribute('aria-label', `Open cart, ${count} ${count === 1 ? 'item' : 'items'}`);
  const summary = items.length ? items.map(([id, quantity]) => cartLine(id, quantity)).join('') : emptyState();
  cartContent.innerHTML = summary;
  cartFooter.hidden = !items.length;
  if (stripeSandbox && stripeButton) stripeButton.hidden = !items.length;
  if (previewSubtotal) {
    const subtotal = items.reduce((total, [id, quantity]) =>
      total + productById.get(id).previewPriceCents * quantity, 0);
    previewSubtotal.hidden = !items.length;
    previewSubtotal.textContent = `Preview subtotal: ${previewPrice(subtotal)}`;
  }
  if (fullCart) fullCart.innerHTML = summary;
  if (cartCheckout) cartCheckout.hidden = !items.length;
  if (checkoutContent) {
    checkoutContent.innerHTML = items.length
      ? items.map(([id, quantity]) => cartLine(id, quantity, false)).join('')
      : emptyState();
  }
}

function openCart() {
  if (!drawer.open) drawer.showModal();
}

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;

  if (button.hasAttribute('data-open-cart')) openCart();
  if (button.hasAttribute('data-close-cart')) drawer.close();

  const id = button.dataset.add ?? button.dataset.buy ?? button.dataset.id;
  if (!productById.has(id)) return;

  const operation = button.dataset.operation;
  if (operation) {
    const parent = button.closest('[data-cart-content], [data-full-cart]');
    if (operation === 'remove') {
      delete cart[id];
      storeCart();
    } else {
      changeQuantity(id, operation === 'increase' ? 1 : -1);
    }
    const sameControl = parent.querySelector(`[data-operation="${operation}"][data-id="${id}"]:not(:disabled)`);
    const replacement = sameControl ?? parent.querySelector('button:not(:disabled), a') ?? drawer.querySelector('[data-close-cart]');
    replacement?.focus();
    announcement.textContent = `${productById.get(id).name}, quantity ${cart[id] ?? 0}.`;
    return;
  }

  if (button.dataset.add) {
    changeQuantity(id, 1);
    announcement.textContent = `${productById.get(id).name}, quantity ${cart[id]} in your cart.`;
    openCart();
  } else {
    if (!cart[id]) changeQuantity(id, 1);
    window.location.assign(siteUrl('shop/checkout/'));
  }
});

drawer.addEventListener('click', event => {
  if (event.target !== drawer) return;
  const { left } = drawer.getBoundingClientRect();
  if (event.clientX < left) drawer.close();
});

const menu = document.querySelector('.menu-trigger');
menu.addEventListener('click', () => {
  const open = document.querySelector('.main-nav').classList.toggle('is-open');
  menu.setAttribute('aria-expanded', String(open));
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    document.querySelector('.main-nav').classList.remove('is-open');
    menu.setAttribute('aria-expanded', 'false');
    menu.focus();
  }
});

window.addEventListener('storage', event => {
  if (event.key === key || event.key === null) {
    cart = readCart();
    renderCart();
  }
});

const inquiry = document.querySelector('[data-inquiry]');
if (inquiry) {
  const type = inquiry.elements.type;
  const service = inquiry.querySelector('[data-service]');
  const messageResult = inquiry.querySelector('[data-message-result]');
  const message = inquiry.querySelector('[data-message]');
  const copyStatus = inquiry.querySelector('[data-copy-status]');
  if (new URLSearchParams(window.location.search).get('intent') === 'quote') type.value = 'Custom project quote';
  service.hidden = type.value !== 'Custom project quote';
  inquiry.addEventListener('input', () => {
    service.hidden = type.value !== 'Custom project quote';
    messageResult.hidden = true;
    copyStatus.textContent = '';
  });
  inquiry.addEventListener('submit', event => {
    event.preventDefault();
    const values = new FormData(inquiry);
    const content = String(values.get('message')).trim();
    const name = String(values.get('name')).trim();
    if (!name || !content) {
      const field = !name ? inquiry.elements.name : inquiry.elements.message;
      field.value = '';
      field.reportValidity();
      return;
    }
    const projectType = service.hidden ? '' : values.get('service');
    message.value = [values.get('type'), projectType, '', content, '', name].filter((line, index) => line || index !== 1).join('\n');
    messageResult.hidden = false;
    message.focus();
  });
  inquiry.querySelector('[data-copy-message]').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(message.value);
      copyStatus.textContent = 'Draft copied.';
    } catch {
      message.focus();
      message.select();
      copyStatus.textContent = 'Copy the selected text to keep your draft.';
    }
  });
}

renderCart();

if (stripeSandbox && stripeButton) {
  const notice = document.querySelector('[data-stripe-notice]');
  const status = document.querySelector('[data-stripe-status]');
  notice.textContent = stripeSandbox === 'tax'
    ? 'Stripe sandbox checkout with test tax calculation. Use test details only.'
    : 'Stripe sandbox checkout. Use test details only. Tax and delivery are excluded from this payment test.';
  if (new URLSearchParams(window.location.search).has('stripe_test')) {
    status.hidden = false;
    status.textContent = 'You returned from Stripe. Check the sandbox dashboard for the test payment status.';
  }

  let previousCart;
  let attempt;
  stripeButton.addEventListener('click', async () => {
    const items = Object.entries(cart).map(([id, quantity]) => ({ id, quantity }));
    const snapshot = JSON.stringify(items);
    if (snapshot !== previousCart) {
      previousCart = snapshot;
      attempt = crypto.randomUUID();
    }
    stripeButton.disabled = true;
    status.hidden = false;
    status.textContent = 'Opening Stripe sandbox checkout…';
    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, attempt }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      window.location.assign(result.url);
    } catch (error) {
      status.textContent = error.message || 'Unable to open Stripe sandbox checkout.';
    } finally {
      stripeButton.disabled = false;
    }
  });
}

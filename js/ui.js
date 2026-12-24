// Safe DOM building, formatting, cards, skeletons and empty/error states.
import { isSaved, toggleSaved } from './store.js';

/** h('a', {class:'x', href:'#/'}, 'text', child). Strings are always inserted as text. */
export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === false || value == null) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.className = value;
    else if (key === 'value') node.value = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter((c) => c !== false && c != null));
  if (tag === 'select' && attrs?.value != null) node.value = attrs.value;
  return node;
}

// Static, trusted SVG paths only.
const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  home: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  land: '<path d="M4 7 17 4l3 13-13 3z"/><circle cx="4" cy="7" r="1.5"/><circle cx="17" cy="4" r="1.5"/><circle cx="20" cy="17" r="1.5"/><circle cx="7" cy="20" r="1.5"/>',
  apartment: '<path d="M5 21V3h14v18M3 21h18"/><path d="M9 7h2m2 0h2M9 11h2m2 0h2M9 15h2m2 0h2"/>',
  shop: '<path d="M4 10v10h16V10"/><path d="M3 10 5 4h14l2 6z"/><path d="M9 20v-6h6v6"/>',
  heart: '<path d="M12 20S4 15 4 9.5C4 6.5 6 5 8 5c2 0 3.300 1.500 4 2.500C12.700 6.500 14 5 16 5s4 1.500 4 4.500C20 15 12 20 12 20z"/>',
  pin: '<path d="M12 21s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  check: '<path d="m5 12 5 5 9-10"/>'
};

export function icon(name) {
  const span = h('span', { class: 'icon', 'aria-hidden': 'true' });
  span.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
  return span;
}

export function formatPrice(value) {
  if (value == null || value === '') return 'Price on request';
  const number = Number(value);
  return Number.isFinite(number) ? `MWK ${number.toLocaleString('en-US')}` : `MWK ${value}`;
}

export function formatDate(value) {
  const date = new Date(value);
  return value && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}

export const listingLabel = (type) => /rent/i.test(type || '') ? 'For rent' : /sale/i.test(type || '') ? 'For sale' : (type || '');

export const placeOf = (p) => [...new Set([p.location, p.area, p.city, p.country].filter(Boolean))].join(', ') || 'Location not stated';

/** Accepts a database array, a JSON string, or comma / line separated text. */
export function toList(value) {
  if (Array.isArray(value)) return value.filter(Boolean).map(String);
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter(Boolean).map(String);
  } catch { /* plain text */ }
  return value.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
}

export const safeUrl = (url) => (typeof url === 'string' && /^https?:\/\//i.test(url.trim()) ? url.trim() : '');

export function imagesOf(p) {
  return [...new Set([p.Image_url, ...toList(p.image_urls)].map(safeUrl).filter(Boolean))];
}

export function fallbackArt() {
  const box = h('div', { class: 'fallback', role: 'img', 'aria-label': 'No photo available' });
  box.append(icon('home'), h('span', {}, 'No photo yet'));
  return box;
}

export function photo(url, alt, lazy = true) {
  if (!url) return fallbackArt();
  const img = h('img', { src: url, alt, loading: lazy ? 'lazy' : 'eager', decoding: 'async' });
  img.addEventListener('error', () => img.replaceWith(fallbackArt()), { once: true });
  return img;
}

export function toast(message) {
  const region = document.getElementById('toasts');
  const item = h('div', { class: 'toast' }, message);
  region.append(item);
  setTimeout(() => item.remove(), 4500);
}

export function favoriteButton(id, onChange) {
  const button = h('button', { type: 'button', class: 'fav' }, icon('heart'));
  const paint = () => {
    const saved = isSaved(id);
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', saved ? 'Remove from saved' : 'Save property');
  };
  button.addEventListener('click', () => {
    const result = toggleSaved(id);
    if (result === null) return toast('This browser is blocking storage, so the property could not be saved.');
    paint();
    toast(result ? 'Saved on this device' : 'Removed from saved');
    onChange?.(result);
  });
  paint();
  return button;
}

export function badges(p) {
  return h('div', { class: 'badges' },
    listingLabel(p.listing_type) && h('span', { class: 'badge' }, listingLabel(p.listing_type)),
    p.verified === true && h('span', { class: 'badge badge-verified' }, icon('check'), 'Verified'),
    p.featured === true && h('span', { class: 'badge badge-featured' }, 'Featured'));
}

export function propertyCard(p, onFavChange) {
  return h('article', { class: 'card' },
    h('div', { class: 'card-media' }, photo(imagesOf(p)[0], p.title || 'Property photo'), badges(p)),
    h('div', { class: 'card-body' },
      h('p', { class: 'price' }, formatPrice(p.Price)),
      h('h3', {}, h('a', { class: 'card-link', href: `#/property/${encodeURIComponent(p.id)}` }, p.title || 'Untitled property')),
      h('p', { class: 'place' }, icon('pin'), placeOf(p)),
      p.category && h('span', { class: 'tag' }, p.category)),
    favoriteButton(p.id, onFavChange));
}

export const grid = (rows, onFavChange) => h('div', { class: 'grid' }, rows.map((p) => propertyCard(p, onFavChange)));

/* ---------- Skeletons: one set of blocks reused everywhere ---------- */
const bone = (cls) => h('div', { class: `bone ${cls}` });
const wrap = (cls, ...kids) => h('div', { class: cls, role: 'status', 'aria-busy': 'true' }, h('span', { class: 'sr-only' }, 'Loading'), ...kids);
const skeletonCard = () => h('div', { class: 'card', 'aria-hidden': 'true' },
  h('div', { class: 'card-media' }, bone('fill')),
  h('div', { class: 'card-body' }, bone('line w40 tall'), bone('line w80'), bone('line w60'), bone('pill')));

export const skeletons = {
  cards: (n = 3) => wrap('grid', ...Array.from({ length: n }, skeletonCard)),
  details: () => wrap('detail',
    h('div', {}, h('div', { class: 'gallery-main' }, bone('fill')), h('div', { class: 'thumbs' }, bone('thumb'), bone('thumb'), bone('thumb'))),
    h('div', {}, bone('line w80 tall'), bone('line w40 tall'), bone('line w60'), bone('pill'), bone('line'), bone('line'), bone('line w60'), bone('block'))),
  dashboard: () => wrap('', h('div', { class: 'stats' }, bone('stat'), bone('stat'), bone('stat'), bone('stat')), bone('row'), bone('row'), bone('row')),
  form: () => wrap('panel', bone('line w40 tall'), bone('row'), bone('row'), bone('block'))
};

/* ---------- Empty and error states ---------- */
export function emptyState(title, text, action) {
  return h('div', { class: 'state' }, icon('home'), h('h3', {}, title), h('p', {}, text), action);
}

export function friendlyError(error) {
  const message = String(error?.message || error || '');
  if (!navigator.onLine || /failed to fetch|networkerror|importing a module|dynamically imported/i.test(message)) {
    return 'We could not reach the server. Check your internet connection and try again.';
  }
  if (error?.code === 'PGRST202' || error?.code === 'PGRST205' || error?.code === '42P01') {
    return 'The database is not fully set up. Run sql/setup.sql in Supabase.';
  }
  return message || 'Something went wrong.';
}

export function errorState(error, retry) {
  return h('div', { class: 'state state-error', role: 'alert' },
    h('h3', {}, 'This could not be loaded'), h('p', {}, friendlyError(error)),
    h('button', { type: 'button', class: 'btn', onclick: retry }, 'Try again'));
}

/** Skeleton → content, empty or error. Retry runs the same steps again. */
export function load(target, { skeleton, fetch, render }) {
  const run = async () => {
    target.replaceChildren(skeleton());
    try {
      const data = await fetch();
      if (!target.isConnected) return;
      target.replaceChildren(...[render(data)].flat().filter(Boolean));
    } catch (error) {
      console.error(error);
      if (target.isConnected) target.replaceChildren(errorState(error, run));
    }
  };
  run();
}

export function field(label, control, hint) {
  return h('label', { class: 'field' }, h('span', {}, label), control, hint && h('small', {}, hint));
}

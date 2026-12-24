/**
 * ui.js - rendering and interactive components.
 *
 * All text is added with textContent / text nodes (never innerHTML), so user input
 * can't inject markup. Each page is a function: page(view, context).
 *   view    - the <main> element to fill
 *   context - { id, query, signal }  (signal aborts when the user leaves the page)
 */
import * as data from './data.js';

/* ========== DOM helpers ========== */

/** Small element builder: h('a', { href: '#/buy', class: 'btn' }, 'Buy') */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value === null || value === undefined) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'value') el.value = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const ICONS = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm5 12 4.5 4.5',
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 21h4',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c1-4 4-6 8-6s7 2 8 6',
  home: 'M3 11l9-7 9 7v9h-6v-6H9v6H3z',
  plus: 'M12 5v14M5 12h14',
  chat: 'M4 5h16v11H9l-5 4z',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.700.300-1 .900-1 1.700M12 17h.010',
  bolt: 'M13 3 5 14h6l-1 7 9-12h-6z',
  heart: 'M12 20S4 15 4 9a4.500 4.500 0 0 1 8-2.800A4.500 4.500 0 0 1 20 9c0 6-8 11-8 11z',
  share: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7',
  close: 'M6 6l12 12M18 6 6 18',
  back: 'M15 5l-7 7 7 7'
};

export function icon(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', ICONS[name] || ICONS.help);
  svg.append(path);
  return svg;
}

export const formatPrice = (p) => `MK ${Number(p.price).toLocaleString('en-US')}${p.listingType === 'rent' ? ' /month' : ''}`;

/* ========== Feedback: toasts, dialogs, states ========== */

export function toast(message, type = 'success') {
  const item = h('div', { class: `toast toast--${type}`, role: type === 'error' ? 'alert' : 'status' },
    h('p', {}, message),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Dismiss message', onclick: () => item.remove() }, icon('close')));
  const box = document.getElementById('toasts');
  box.append(item);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => item.remove(), type === 'success' ? 4000 : 8000);
}

/** Native <dialog>: focus is kept inside and Escape closes it. */
export function openDialog(title, ...content) {
  closeDialogs();
  const opener = document.activeElement;
  const dialog = h('dialog', { class: 'dialog', 'aria-labelledby': 'dialog-title' },
    h('div', { class: 'dialog__head' },
      h('h2', { id: 'dialog-title' }, title),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: () => dialog.close() }, icon('close'))),
    ...content);
  dialog.addEventListener('close', () => { dialog.remove(); opener?.focus?.(); });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); }); // backdrop
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

export const closeDialogs = () => document.querySelectorAll('dialog').forEach((d) => { d.close(); d.remove(); });

export function confirmDialog(title, message, confirmLabel) {
  return new Promise((resolve) => {
    let answer = false;
    const dialog = openDialog(title,
      h('p', {}, message),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn', type: 'button', autofocus: true, onclick: () => dialog.close() }, 'Cancel'),
        h('button', { class: 'btn btn--danger', type: 'button', onclick: () => { answer = true; dialog.close(); } }, confirmLabel)));
    dialog.addEventListener('close', () => resolve(answer));
  });
}

export function emptyState(title, text, action) {
  return h('div', { class: 'empty' }, h('h2', {}, title), h('p', {}, text), action);
}

const linkButton = (href, label, primary = true) => h('a', { class: primary ? 'btn btn--primary' : 'btn', href }, label);
const notice = (text) => h('p', { class: 'notice' }, text);

/* ========== Skeletons ========== */

const bone = (cls) => h('div', { class: `skeleton ${cls}` });

const SKELETONS = {
  cards: () => h('div', { class: 'grid' }, [1, 2, 3, 4].map(() =>
    h('div', { class: 'card' }, bone('sk-media'), h('div', { class: 'card__body' }, bone('sk-line sk-short'), bone('sk-line'), bone('sk-line sk-short'))))),
  details: () => h('div', {}, bone('sk-gallery'), bone('sk-line sk-title'), bone('sk-line sk-short'), bone('sk-line'), bone('sk-line')),
  profile: () => h('div', { class: 'profile-head' }, bone('sk-avatar'), h('div', { class: 'grow' }, bone('sk-line sk-short'), bone('sk-line sk-short'))),
  messages: () => h('div', {}, [1, 2, 3].map(() => h('div', { class: 'convo' }, bone('sk-avatar'), h('div', { class: 'grow' }, bone('sk-line sk-short'), bone('sk-line'))))),
  stats: () => h('div', {}, h('div', { class: 'stats' }, [1, 2, 3, 4].map(() => bone('sk-stat'))), SKELETONS.cards())
};

/**
 * Handles the four states of an async operation: loading, success, empty, error.
 * render(result) returns a node; empty() returns a node for empty results.
 */
async function load(container, { skeleton, fetch, render, empty, signal }) {
  container.setAttribute('aria-busy', 'true');
  container.replaceChildren(SKELETONS[skeleton](), h('span', { class: 'sr-only', role: 'status' }, 'Loading'));
  try {
    const result = await fetch();
    if (signal.aborted) return;
    const isEmpty = !result || (Array.isArray(result) && result.length === 0);
    container.replaceChildren(isEmpty && empty ? empty() : render(result));
  } catch (error) {
    if (signal.aborted) return;
    console.warn(error);
    container.replaceChildren(emptyState('This didn’t load', 'Check your connection, then try again.',
      h('button', { class: 'btn btn--primary', type: 'button', onclick: () => load(container, { skeleton, fetch, render, empty, signal }) }, 'Try again')));
  } finally {
    container.removeAttribute('aria-busy');
  }
}

/* ========== Property artwork and cards ========== */

/** Local illustration used when a listing has no photo. No network requests. */
function illustration(property, variant = 0) {
  const tone = ([...property.id].reduce((n, c) => n + c.charCodeAt(0), 0) + variant) % 4;
  const shapes = {
    Houses: 'M70 190V115l90-55 90 55v75zM140 190v-45h40v45M95 130h28v24H95zM197 130h28v24h-28z',
    Apartments: 'M90 190V45h140v145zM115 70h30v24h-30zM175 70h30v24h-30zM115 112h30v24h-30zM175 112h30v24h-30zM145 190v-36h30v36',
    Shops: 'M60 190V90h200v100zM55 90l15-30h180l15 30zM85 190v-65h60v65M170 125h65v40h-65z',
    Land: 'M30 190l60-55h170l-20 55zM90 135v-20M140 135v-20M190 135v-20M240 135v-20M80 120h175'
  };
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 320 240');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  svg.setAttribute('class', `art art--${tone}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Illustration for ${property.title}. Not a photograph.`);
  const add = (tag, attrs) => {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    svg.append(node);
  };
  add('circle', { class: 'art__sun', cx: 45 + variant * 100, cy: 48, r: 20 });
  add('path', { class: 'art__hill', d: 'M0 175c60-55 120-10 170-35s100-25 150 15v85H0z' });
  add('path', { class: 'art__line', d: shapes[property.category] });
  add('path', { class: 'art__ground', d: 'M0 190h320v50H0z' });
  return svg;
}

function photo(property, index = 0, eager = false) {
  const src = property.images[index];
  if (!src) return illustration(property, index);
  const img = h('img', { src, alt: `${property.title}, photo ${index + 1}`, loading: eager ? 'eager' : 'lazy', decoding: 'async' });
  img.addEventListener('error', () => img.replaceWith(illustration(property, index)), { once: true });
  return img;
}

export function saveButton(property, withText = false) {
  const saved = data.isSaved(property.id);
  return h('button', {
    class: withText ? 'btn save' : 'icon-btn save', type: 'button', 'data-action': 'save', 'data-id': property.id,
    'aria-pressed': String(saved), 'aria-label': `Save ${property.title}`
  }, icon('heart'), withText ? h('span', {}, saved ? 'Saved' : 'Save') : null);
}

const shareButton = (property, withText = false) => h('button', {
  class: withText ? 'btn' : 'icon-btn', type: 'button', 'data-action': 'share', 'data-id': property.id,
  'aria-label': `Share ${property.title}`
}, icon('share'), withText ? 'Share' : null);

const badges = (p) => h('div', { class: 'badges' },
  p.featured && h('span', { class: 'badge badge--featured' }, 'Featured'),
  p.verified && h('span', { class: 'badge badge--verified', title: 'Sample status in demo data' }, 'Verified (demo)'),
  p.isLocal && h('span', { class: 'badge' }, 'Local draft'));

export function propertyCard(p) {
  return h('article', { class: 'card property' },
    h('div', { class: 'card__media' }, photo(p), badges(p)),
    h('div', { class: 'card__body' },
      h('p', { class: 'price' }, formatPrice(p)),
      h('h3', {}, h('a', { class: 'card__link', href: `#/property/${p.id}` }, p.title)),
      h('p', { class: 'muted' }, p.location),
      h('p', { class: 'kind' }, `${p.category}, ${data.LISTING_TYPES[p.listingType].toLowerCase()}`)),
    h('div', { class: 'card__actions' }, saveButton(p), shareButton(p)));
}

const grid = (list) => h('div', { class: 'grid' }, list.map(propertyCard));

/** Shares the real property URL, falling back to the clipboard, then manual copy. */
export async function shareProperty(id) {
  const property = await data.getPropertyById(id);
  if (!property) return toast('That property is no longer available.', 'error');
  if (property.isLocal) return toast('This draft exists only on this device, so its link won’t work for others.', 'warning');
  const url = `${location.origin}${location.pathname}#/property/${id}`;
  if (navigator.share) {
    try { await navigator.share({ title: property.title, url }); return; }
    catch (error) { if (error.name === 'AbortError') return; }
  }
  copyText(url, 'Link copied');
}

async function copyText(text, success) {
  try {
    await navigator.clipboard.writeText(text);
    toast(success);
  } catch {
    openDialog('Copy this text', h('textarea', { class: 'input', readonly: true, rows: 4, 'aria-label': 'Text to copy', value: text }));
  }
}

/* ========== Forms ========== */

/** Label + control + error message, linked for screen readers. */
function field(label, control, hint) {
  const id = control.id || `f-${control.name}`;
  control.id = id;
  control.classList.add('input');
  const error = h('p', { class: 'error', id: `${id}-error` });
  control.setAttribute('aria-describedby', `${id}-error`);
  return h('div', { class: 'field' }, h('label', { for: id }, label), control, hint && h('p', { class: 'hint' }, hint), error);
}

const input = (name, attrs = {}) => h('input', { name, type: 'text', ...attrs });
const select = (name, options, value = '') => {
  const el = h('select', { name }, options.map(([v, text]) => h('option', { value: v }, text)));
  el.value = value;
  return el;
};

/** Validates [data-required], email and minlength rules. Focuses the first problem. */
function validate(form) {
  let first = null;
  form.querySelectorAll('.input').forEach((el) => {
    const value = el.value.trim();
    let message = '';
    if (el.dataset.required !== undefined && !value) message = 'Fill in this field.';
    else if (value && el.dataset.email !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) message = 'Enter an email like name@example.com.';
    else if (value && el.dataset.min && value.length < Number(el.dataset.min)) message = `Use at least ${el.dataset.min} characters.`;
    else if (value && el.dataset.number !== undefined && !(Number(value) > 0)) message = 'Enter an amount above zero.';
    else if (el.dataset.match && el.value !== form.elements[el.dataset.match].value) message = 'Passwords don’t match.';
    const error = document.getElementById(`${el.id}-error`);
    if (error) error.textContent = message;
    el.setAttribute('aria-invalid', String(Boolean(message)));
    if (message && !first) first = el;
  });
  first?.focus();
  return !first;
}

async function withBusy(button, task) {
  const label = button.textContent;
  button.disabled = true;
  button.replaceChildren(h('span', { class: 'spinner', 'aria-hidden': 'true' }), 'Please wait');
  try { return await task(); }
  finally { button.disabled = false; button.textContent = label; }
}

/* ========== Shared page parts ========== */

const pageTitle = (title, text) => h('div', { class: 'page-head' }, h('h1', {}, title), text && h('p', { class: 'muted' }, text));
const section = (title, body, href) => h('section', { class: 'section' },
  h('div', { class: 'section__head' }, h('h2', {}, title), href && h('a', { href }, 'See all')), body);

const VIEWS = [['all', 'All'], ['sale', 'For Sale'], ['rent', 'For Rent'], ['featured', 'Featured'], ['verified', 'Verified'], ['new', 'New']];

/* ========== Home ========== */

export function homePage(view, { signal }) {
  const featured = h('div');
  const verified = h('div');
  const latest = h('div');

  view.append(
    h('section', { class: 'hero' },
      h('h1', {}, 'Find your place in Malawi'),
      h('p', {}, 'Land, houses, apartments and shops, to rent or to buy.'),
      h('form', { class: 'hero__search', role: 'search', onsubmit: (e) => {
        e.preventDefault();
        location.hash = `#/buy?q=${encodeURIComponent(e.target.elements.q.value.trim())}`;
      } },
      h('input', { class: 'input', name: 'q', type: 'search', 'aria-label': 'Search properties', placeholder: 'City, area or property type' }),
      h('button', { class: 'btn btn--primary', type: 'submit' }, 'Search'))),
    h('nav', { class: 'chips', 'aria-label': 'Property categories' },
      VIEWS.map(([key, label]) => h('a', { class: 'chip', href: `#/buy?view=${key}` }, label))),
    notice('Demonstration listings: every property and owner shown is fictional.'),
    section('Featured properties', featured, '#/buy?view=featured'),
    section('Latest properties', latest, '#/buy'),
    section('Verified properties', verified, '#/buy?view=verified'));

  const empty = () => emptyState('No properties yet', 'New listings will appear here.');
  const limited = (fetch, count) => async () => (await fetch()).slice(0, count);
  load(featured, { skeleton: 'cards', fetch: limited(data.getFeaturedProperties, 4), render: grid, empty, signal });
  load(latest, { skeleton: 'cards', fetch: limited(() => data.searchProperties(), 6), render: grid, empty, signal });
  load(verified, { skeleton: 'cards', fetch: limited(data.getVerifiedProperties, 4), render: grid, empty, signal });
}

/* ========== Buy and search ========== */

export function buyPage(view, { query, signal, focusSearch }) {
  const results = h('div');
  const count = h('p', { class: 'muted', role: 'status' });
  const get = (key) => query.get(key) || '';

  const q = input('q', { type: 'search', value: get('q'), placeholder: 'Title, location or category', 'aria-label': 'Search properties', class: 'input', maxlength: 80 });
  const sort = select('sort', [['latest', 'Latest'], ['price-asc', 'Price: low to high'], ['price-desc', 'Price: high to low']], get('sort') || 'latest');
  sort.className = 'input';
  sort.setAttribute('aria-label', 'Sort results');

  let activeView = get('view') || 'all';
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Property categories' }, VIEWS.map(([key, label]) =>
    h('button', { class: 'chip', type: 'button', 'data-view': key, 'aria-pressed': String(key === activeView), onclick: () => {
      activeView = key;
      chips.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.view === key)));
      apply();
    } }, label)));

  const check = (name, label) => h('label', { class: 'check' }, h('input', { type: 'checkbox', name, checked: get(name) === '1' }), label);
  const rangeError = h('p', { class: 'error', role: 'alert' });
  const form = h('form', { class: 'filters__form', novalidate: true },
    field('Minimum price (MK)', input('min', { type: 'number', min: 0, inputmode: 'numeric', value: get('min') })),
    field('Maximum price (MK)', input('max', { type: 'number', min: 0, inputmode: 'numeric', value: get('max') })),
    field('Property type', select('type', [['', 'Any type'], ...data.CATEGORIES.map((c) => [c, c])], get('type'))),
    field('Rent or sale', select('listing', [['', 'Either'], ['rent', 'For Rent'], ['sale', 'For Sale']], get('listing'))),
    check('verified', 'Verified only'),
    check('featured', 'Featured only'),
    h('p', { class: 'hint' }, 'Rent prices are per month. Choose rent or sale before setting a price range.'),
    rangeError,
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn', type: 'button', 'data-testid': 'reset', onclick: reset }, 'Reset filters'),
      h('button', { class: 'btn btn--primary', type: 'submit' }, 'Apply filters')));

  const toggleLabel = h('summary', { class: 'btn' }, 'Filters');
  const filters = h('details', { class: 'filters' }, toggleLabel, form);
  let applied = readForm();

  function readForm() {
    const f = form.elements;
    return {
      min: f.min.value, max: f.max.value, type: f.type.value, listing: f.listing.value,
      verified: f.verified.checked ? '1' : '', featured: f.featured.checked ? '1' : ''
    };
  }

  /** Runs the search and mirrors it in the URL, so back/forward and reload keep it. */
  function apply() {
    const current = { q: q.value.trim(), view: activeView, sort: sort.value, ...applied };
    const params = new URLSearchParams(Object.entries(current).filter(([k, v]) => v && !(k === 'view' && v === 'all') && !(k === 'sort' && v === 'latest')));
    const base = location.hash.split('?')[0] || '#/buy';
    history.replaceState(null, '', params.size ? `${base}?${params}` : base);
    const total = Object.values(applied).filter(Boolean).length;
    toggleLabel.textContent = total ? `Filters (${total})` : 'Filters';
    count.textContent = 'Searching';
    load(results, {
      skeleton: 'cards', signal,
      fetch: async () => {
        const list = await data.searchProperties(current).catch((error) => { count.textContent = ''; throw error; });
        count.textContent = `${list.length} ${list.length === 1 ? 'property' : 'properties'}`;
        return list;
      },
      render: grid,
      empty: () => emptyState('No properties match', 'Try a different place or remove some filters.',
        h('button', { class: 'btn btn--primary', type: 'button', onclick: () => { q.value = ''; reset(); } }, 'Clear search and filters'))
    });
  }

  function reset() {
    form.reset();
    form.querySelectorAll('input[type=number]').forEach((el) => { el.value = ''; });
    form.querySelectorAll('input[type=checkbox]').forEach((el) => { el.checked = false; });
    form.querySelectorAll('select').forEach((el) => { el.value = ''; });
    rangeError.textContent = '';
    applied = readForm();
    activeView = 'all';
    chips.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.view === 'all')));
    apply();
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const next = readForm();
    if (next.min && next.max && Number(next.min) > Number(next.max)) {
      rangeError.textContent = 'Minimum price is higher than maximum price.';
      return;
    }
    rangeError.textContent = '';
    applied = next;
    filters.open = false;
    apply();
  });

  let timer;
  q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(apply, 250); });
  signal.addEventListener('abort', () => clearTimeout(timer));
  sort.addEventListener('change', apply);

  view.append(
    pageTitle(focusSearch ? 'Search properties' : 'Buy or rent'),
    h('div', { class: 'searchbar', role: 'search' }, q,
      h('button', { class: 'btn', type: 'button', onclick: () => { q.value = ''; apply(); q.focus(); } }, 'Clear search')),
    chips, filters,
    h('div', { class: 'toolbar' }, count, sort),
    results);
  apply();
  if (focusSearch) q.focus();
}

/* ========== Property details ========== */

export function propertyPage(view, { id, signal }) {
  const box = h('div');
  view.append(box);
  load(box, {
    skeleton: 'details', signal,
    fetch: () => data.getPropertyById(id),
    empty: () => emptyState('Property not found', 'It may have been removed, or the link is wrong.', linkButton('#/buy', 'Browse properties')),
    render: (p) => {
      data.addRecent(p.id);
      document.title = `${p.title} | Androva Estate`;
      const related = h('div');
      const views = p.images.length || 3;
      const stage = h('div', { class: 'gallery__stage' }, photo(p, 0, true));
      const thumbs = h('div', { class: 'gallery__thumbs' }, Array.from({ length: views }, (_, i) =>
        h('button', { type: 'button', 'aria-label': `Show image ${i + 1} of ${views}`, 'aria-pressed': String(i === 0), onclick: (e) => {
          stage.replaceChildren(photo(p, i, true));
          thumbs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
        } }, photo(p, i))));

      load(related, {
        skeleton: 'cards', signal, fetch: () => data.getRelatedProperties(p), render: grid,
        empty: () => h('p', { class: 'muted' }, 'No related properties yet.')
      });

      return h('article', {},
        h('a', { class: 'back', href: '#/buy' }, icon('back'), 'All properties'),
        p.isLocal && notice('Local demo draft. It is saved on this device only and has not been published.'),
        h('div', { class: 'details' },
          h('div', { class: 'gallery' }, stage, thumbs,
            !p.images.length && h('p', { class: 'hint' }, 'Illustrations only. No photographs for this listing.')),
          h('div', { class: 'details__info' },
            badges(p),
            h('h1', {}, p.title),
            h('p', { class: 'price price--large' }, formatPrice(p)),
            h('p', { class: 'muted' }, `${p.location}, ${p.country}`),
            h('dl', { class: 'facts' },
              h('div', {}, h('dt', {}, 'Category'), h('dd', {}, p.category)),
              h('div', {}, h('dt', {}, 'Listing type'), h('dd', {}, data.LISTING_TYPES[p.listingType])),
              h('div', {}, h('dt', {}, 'Verification'), h('dd', {}, p.verified ? 'Verified (demo status)' : 'Not verified'))),
            h('div', { class: 'btn-row' }, saveButton(p, true), shareButton(p, true)),
            h('button', { class: 'btn btn--primary btn--block', type: 'button', onclick: () => contactDialog(p) }, 'Contact owner'))),
        section('Description', h('p', { class: 'prose' }, p.description)),
        section('Features', p.features.length
          ? h('ul', { class: 'features' }, p.features.map((f) => h('li', {}, f)))
          : h('p', { class: 'muted' }, 'No features listed.')),
        section('Listed by', h('div', { class: 'card owner' },
          h('strong', {}, p.owner.name),
          h('span', { class: 'muted' }, `${p.owner.accountType}${p.isLocal ? '' : ' (fictional)'}`))),
        h('button', { class: 'link link--danger', type: 'button', onclick: () => reportDialog(p) }, 'Report listing'),
        section('Related properties', related));
    }
  });
}

function contactDialog(p) {
  openDialog('Contact owner',
    h('p', {}, `Messaging ${p.owner.name} isn’t available yet because this demo has no backend. Nothing has been sent.`),
    h('p', { class: 'muted' }, 'Owner phone numbers are never shown publicly. Don’t pay any deposit before viewing a property and checking its documents.'),
    linkButton('#/messages', 'Preview messaging'));
}

/** A form that can't be delivered yet: validates, then offers to copy the text. */
function offlineForm({ fields, buttonLabel, explanation, compose }) {
  const result = h('div', { role: 'status' });
  const form = h('form', { novalidate: true, class: 'stack' }, fields,
    h('button', { class: 'btn btn--primary', type: 'submit' }, buttonLabel), result);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validate(form)) return;
    const text = compose(form.elements);
    result.replaceChildren(h('div', { class: 'notice' }, h('p', {}, explanation),
      h('button', { class: 'btn', type: 'button', onclick: () => copyText(text, 'Copied') }, 'Copy text')));
  });
  return form;
}

function reportDialog(p) {
  openDialog('Report listing', offlineForm({
    fields: [
      field('Reason', select('reason', [['', 'Choose a reason'], ['Suspected scam', 'Suspected scam'], ['Wrong information', 'Wrong information'], ['No longer available', 'No longer available'], ['Other', 'Other']])),
      field('Details', h('textarea', { name: 'details', rows: 3, maxlength: 500 }))
    ].map((f, i) => { if (i === 0) f.querySelector('.input').dataset.required = ''; return f; }),
    buttonLabel: 'Prepare report',
    explanation: 'Your report has not been sent: reporting needs a backend. You can copy it and keep it.',
    compose: (f) => `Report for ${p.id} (${p.title})\nReason: ${f.reason.value}\n${f.details.value}`
  }));
}

export function helpDialog() {
  openDialog('Ask Androva',
    h('p', {}, 'Help and safety information. This is a help panel, not a chat assistant.'),
    helpContent(),
    linkButton('#/help', 'Open help and support'));
}

const faq = (q, a) => h('details', { class: 'faq' }, h('summary', {}, q), h('p', {}, a));
const helpContent = () => h('div', {},
  faq('How do I post a property?', 'Choose Sell, then Add listing. In this version it is saved as a draft on your device and is not published.'),
  faq('How do I contact an owner?', 'Live messaging is not connected yet.'),
  faq('How do I avoid scams?', 'View the property in person, check ownership documents, and never pay before you are satisfied.'),
  faq('What does Verified mean?', 'In this demo it is sample data only. No real checks have been carried out.'));

/* ========== Photo uploader ========== */

/** Keeps File objects in memory; preview URLs are revoked on removal and page exit. */
function photoUploader(initialFiles, signal) {
  const items = [];
  const list = h('ul', { class: 'uploads' });
  const errors = h('div', { class: 'error', role: 'alert' });
  const picker = h('input', { type: 'file', id: 'photos', class: 'sr-only', multiple: true, accept: data.IMAGE_TYPES.join(',') });
  let pending = Promise.resolve();

  const add = (file) => items.push({ file, url: URL.createObjectURL(file) });

  function draw() {
    list.replaceChildren(...items.map((item, i) => h('li', {},
      h('img', { src: item.url, alt: `Selected photo: ${item.file.name}` }),
      i === 0
        ? h('span', { class: 'badge badge--featured' }, 'Primary photo')
        : h('button', { class: 'link', type: 'button', 'aria-label': `Make ${item.file.name} the primary photo`, onclick: () => { items.unshift(...items.splice(i, 1)); draw(); } }, 'Make primary'),
      h('button', { class: 'link link--danger', type: 'button', 'aria-label': `Remove ${item.file.name}`, onclick: () => { URL.revokeObjectURL(item.url); items.splice(i, 1); draw(); } }, 'Remove'))));
  }

  picker.addEventListener('change', () => {
    const chosen = [...picker.files];
    picker.value = ''; // lets the same file be picked again
    pending = pending.then(async () => {
      const problems = [];
      for (const file of chosen) {
        const problem = await data.validateImage(file);
        if (signal.aborted) return;
        if (problem) problems.push(problem);
        else add(file);
      }
      errors.replaceChildren(...problems.map((text) => h('p', {}, text)));
      draw();
    });
  });
  signal.addEventListener('abort', () => items.forEach((item) => URL.revokeObjectURL(item.url)));

  initialFiles.forEach(add);
  draw();

  const element = h('div', {},
    notice('Photos stay in this browser tab only and disappear when you reload. Permanent image hosting needs a backend.'),
    picker,
    h('label', { class: 'dropzone', for: 'photos' }, icon('plus'), h('strong', {}, 'Add photos'), h('span', { class: 'muted' }, 'JPEG, PNG or WebP, up to 2 MB each')),
    errors, list);
  return { element, getFiles: async () => { await pending; return items.map((i) => i.file); } };
}

/* ========== Sell dashboard ========== */

export function sellPage(view, { signal }) {
  const box = h('div');
  view.append(pageTitle('My listings', 'Demo drafts saved on this device. Nothing here is published.'),
    linkButton('#/sell/new', 'Add listing'), box);

  const reload = () => load(box, {
    skeleton: 'stats', signal, fetch: data.getMyListings,
    empty: () => h('div', {}, stats([]), emptyState('No listings yet', 'Add your first property to see how it will look.', linkButton('#/sell/new', 'Add listing'))),
    render: (list) => h('div', {}, stats(list), h('div', { class: 'listing-list' }, list.map(row)))
  });

  function stats(list) {
    const stat = (value, label) => h('div', { class: 'card stat' }, h('strong', {}, String(value)), h('span', { class: 'muted' }, label));
    const saved = data.getSavedIds();
    return h('section', { class: 'section', 'aria-label': 'Property statistics' },
      h('div', { class: 'stats' },
        stat(list.length, 'Listings'),
        stat(list.filter((p) => p.status === 'draft').length, 'Drafts'),
        stat(list.filter((p) => p.status === 'ready').length, 'Ready to publish'),
        stat(list.filter((p) => saved.includes(p.id)).length, 'Saved on this device')),
      h('p', { class: 'hint' }, 'Views and enquiries from other people will need a backend.'));
  }

  function row(p) {
    const status = select('status', Object.entries(data.LISTING_STATUSES), p.status);
    status.className = 'input';
    status.setAttribute('aria-label', `Status of ${p.title}`);
    status.addEventListener('change', async () => {
      try { await data.setListingStatus(p.id, status.value); toast('Status updated on this device'); reload(); }
      catch (error) { toast(error.message, 'error'); }
    });
    return h('article', { class: 'card listing' },
      h('a', { class: 'listing__media', href: `#/property/${p.id}`, tabindex: '-1', 'aria-hidden': 'true' }, photo(p)),
      h('div', { class: 'listing__body' },
        h('h2', {}, h('a', { href: `#/property/${p.id}` }, p.title)),
        h('p', { class: 'price' }, formatPrice(p)),
        h('p', { class: 'muted' }, p.location)),
      h('div', { class: 'listing__actions' }, status,
        linkButton(`#/sell/edit/${p.id}`, 'Edit', false),
        h('button', { class: 'btn btn--danger-text', type: 'button', onclick: async () => {
          if (!await confirmDialog('Delete listing?', `“${p.title}” will be removed from this device. This can’t be undone.`, 'Delete listing')) return;
          try { await data.deleteListing(p.id); toast('Listing deleted'); reload(); }
          catch (error) { toast(error.message, 'error'); }
        } }, 'Delete')));
  }
  reload();
}

/* ========== Add / edit listing ========== */

export function listingFormPage(view, { id, signal }) {
  const box = h('div');
  view.append(pageTitle(id ? 'Edit listing' : 'Add a property', 'Saved as a demo draft on this device. It will not be published.'), box);
  load(box, {
    skeleton: 'details', signal,
    fetch: async () => (id ? (await data.getMyListings()).find((p) => p.id === id) : {}),
    empty: () => emptyState('Listing not found', 'Only listings created on this device can be edited.', linkButton('#/sell', 'My listings')),
    render: (p) => listingForm(p, id, signal)
  });
}

function listingForm(p, id, signal) {
  const required = (control) => { control.dataset.required = ''; return control; };
  const text = (name, value, max, attrs = {}) => required(input(name, { value: value || '', maxlength: max, ...attrs }));
  const price = text('price', p.price, 15, { type: 'number', min: 1, inputmode: 'numeric' });
  price.dataset.number = '';
  const uploader = photoUploader(id ? data.getListingPhotoFiles(id) : [], signal);
  const group = (title, ...children) => h('fieldset', { class: 'card form-section' }, h('legend', {}, title), ...children);
  const submit = h('button', { class: 'btn btn--primary', type: 'submit' }, id ? 'Save changes' : 'Save draft');

  const form = h('form', { class: 'listing-form', novalidate: true },
    group('About the property',
      field('Title', text('title', p.title, 90)),
      field('Description', required(h('textarea', { name: 'description', rows: 5, maxlength: 2000, value: p.description || '' }))),
      field('Property category', required(select('category', [['', 'Choose a category'], ...data.CATEGORIES.map((c) => [c, c])], p.category || ''))),
      field('Listing type', required(select('listingType', [['', 'Choose rent or sale'], ...Object.entries(data.LISTING_TYPES)], p.listingType || ''))),
      field('Price in Malawian Kwacha (MWK)', price, 'For rentals, enter the monthly rent.')),
    group('Location',
      field('Country', text('country', p.country || 'Malawi', 60)),
      field('City', text('city', p.city, 60)),
      field('Area', text('area', p.area, 80))),
    group('Features',
      field('Property features', h('textarea', { name: 'features', rows: 3, maxlength: 600, value: (p.features || []).join(', ') }), 'Separate with commas, for example: 3 bedrooms, Borehole, Fence')),
    group('Contact',
      field('Owner or agent name', text('ownerName', p.owner?.name, 80)),
      field('Contact information', text('contact', id ? data.getListingContact(id) : '', 100), 'Never shown publicly, and kept only until you reload.')),
    group('Photographs', uploader.element),
    h('div', { class: 'btn-row' }, h('a', { class: 'btn', href: '#/sell' }, 'Cancel'), submit));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submit.disabled || !validate(form)) return;
    const values = Object.fromEntries([...new FormData(form)].filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, v.trim()]));
    values.features = values.features.split(',').map((f) => f.trim()).filter(Boolean);
    try {
      await withBusy(submit, async () => data.saveListing(values, await uploader.getFiles(), id));
      if (signal.aborted) return;
      toast(id ? 'Changes saved on this device' : 'Draft saved on this device');
      location.hash = '#/sell';
    } catch (error) {
      toast(error.message, 'error');
    }
  });
  return form;
}

/* ========== Request a property ========== */

export function requestPage(view) {
  const need = (control) => { control.dataset.required = ''; return control; };
  view.append(pageTitle('Request a property', 'Describe what you are looking for.'), h('div', { class: 'narrow' }, offlineForm({
    fields: [
      field('Property category', need(select('category', [['', 'Choose a category'], ...data.CATEGORIES.map((c) => [c, c])]))),
      field('Preferred location', need(input('location', { maxlength: 80 }))),
      field('Budget (MK)', input('budget', { type: 'number', min: 1, inputmode: 'numeric' })),
      field('Details', need(h('textarea', { name: 'details', rows: 4, maxlength: 600 })))
    ],
    buttonLabel: 'Prepare request',
    explanation: 'Your request has not been sent: requests need a backend. You can copy it and share it yourself.',
    compose: (f) => `Looking for: ${f.category.value}\nLocation: ${f.location.value}\nBudget: ${f.budget.value ? `MK ${f.budget.value}` : 'Not set'}\n${f.details.value}`
  })));
}

/* ========== Saved and recently viewed ========== */

function idListPage(view, signal, { title, getIds, emptyTitle, emptyText, onClear }) {
  const box = h('div');
  const reload = () => load(box, {
    skeleton: 'cards', signal, fetch: () => data.getPropertiesByIds(getIds()), render: grid,
    empty: () => emptyState(emptyTitle, emptyText, linkButton('#/buy', 'Browse properties'))
  });
  view.append(pageTitle(title, 'Kept on this device.'));
  if (onClear) view.append(h('button', { class: 'btn', type: 'button', onclick: () => { onClear(); reload(); } }, 'Clear list'));
  view.append(box);
  reload();
  return reload;
}

export function savedPage(view, { signal }) {
  const reload = idListPage(view, signal, { title: 'Saved properties', getIds: data.getSavedIds, emptyTitle: 'Nothing saved yet', emptyText: 'Tap the heart on a property to keep it here.' });
  window.addEventListener('androva:saved', reload, { signal });
}

export const recentPage = (view, { signal }) => idListPage(view, signal, {
  title: 'Recently viewed', getIds: data.getRecentIds, onClear: data.clearRecent,
  emptyTitle: 'No recent properties', emptyText: 'Properties you open will appear here.'
});

/* ========== Profile and settings ========== */

const menu = (links) => h('ul', { class: 'card menu' }, links.map(([href, label]) => h('li', {}, h('a', { href }, label))));

export function profilePage(view, { signal }) {
  const head = h('div');
  view.append(h('h1', { class: 'sr-only' }, 'Profile'), head,
    notice('Demo account. You are not signed in.'),
    h('div', { class: 'btn-row narrow' }, linkButton('#/login', 'Log in'), linkButton('#/account', 'Sign up', false)),
    section('Your properties', menu([['#/saved', 'Saved properties'], ['#/sell', 'My listings'], ['#/recent', 'Recently viewed']])),
    section('Settings', menu([['#/settings', 'Account settings'], ['#/notification-settings', 'Notification settings']])),
    section('About', menu([['#/privacy', 'Privacy policy'], ['#/terms', 'Terms and conditions'], ['#/help', 'Help and support']])),
    h('button', { class: 'btn', type: 'button', onclick: () => openDialog('Log out', h('p', {}, 'No one is signed in, so there is no session to end.')) }, 'Log out'));
  load(head, {
    skeleton: 'profile', signal, fetch: data.getProfile,
    render: (user) => h('div', { class: 'profile-head' }, h('span', { class: 'avatar' }, icon('user')),
      h('div', {}, h('h2', {}, user.name), h('p', { class: 'muted' }, `${user.accountType} (demo)`)))
  });
}

export function settingsPage(view) {
  const type = select('accountType', data.ACCOUNT_TYPES.map((t) => [t, t]), data.getAccountType());
  type.addEventListener('change', () => (data.setAccountType(type.value) ? toast('Account type saved on this device') : toast('This browser blocked saving.', 'error')));
  view.append(pageTitle('Account settings', 'Name, email and password settings arrive with live accounts.'),
    h('div', { class: 'narrow' }, field('Demo account type', type)));
}

export function notificationSettingsPage(view) {
  const prefs = data.getNotificationPrefs();
  const toggle = (key, label) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: prefs[key], onchange: (e) => {
    prefs[key] = e.target.checked;
    if (data.setNotificationPrefs(prefs)) toast('Preference saved');
    else toast('This browser blocked saving.', 'error');
  } }), label);
  view.append(pageTitle('Notification settings', 'Your choices are saved, but no notifications are sent yet.'),
    h('div', { class: 'card form-section narrow' }, toggle('newListings', 'New listings'), toggle('priceChanges', 'Price changes'), toggle('messages', 'Messages')));
}

/* ========== Authentication ========== */

function passwordField(name, label, attrs = {}) {
  const control = input(name, { type: 'password', autocomplete: attrs.autocomplete });
  Object.assign(control.dataset, { required: '', ...attrs.data });
  const wrapper = field(label, control);
  const toggle = h('button', { class: 'link', type: 'button', 'aria-pressed': 'false', 'aria-controls': control.id, onclick: () => {
    const show = control.type === 'password';
    control.type = show ? 'text' : 'password';
    toggle.setAttribute('aria-pressed', String(show));
    toggle.textContent = show ? 'Hide password' : 'Show password';
  } }, 'Show password');
  wrapper.append(toggle);
  return wrapper;
}

function authForm(view, { title, fields, submitLabel, action, links }) {
  const message = h('p', { class: 'notice notice--error', role: 'alert', hidden: true });
  const button = h('button', { class: 'btn btn--primary btn--block', type: 'submit' }, submitLabel);
  const form = h('form', { class: 'stack', novalidate: true }, fields, message, button);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    message.hidden = true;
    if (!validate(form)) return;
    try {
      await withBusy(button, () => action()); // no credentials leave the form
    } catch (error) {
      message.textContent = error.message;
      message.hidden = false;
    }
  });
  view.append(h('div', { class: 'auth' }, h('h1', {}, title),
    notice('Live accounts aren’t connected yet. Please don’t enter a real password.'),
    form,
    h('p', { class: 'auth__links' }, links.map(([href, text]) => h('a', { href }, text)))));
}

const emailField = () => {
  const control = input('email', { type: 'email', autocomplete: 'email' });
  Object.assign(control.dataset, { required: '', email: '' });
  return field('Email', control);
};

export const loginPage = (view) => authForm(view, {
  title: 'Log in', submitLabel: 'Log in', action: data.signIn,
  fields: [emailField(), passwordField('password', 'Password', { autocomplete: 'current-password' })],
  links: [['#/forgot', 'Forgot password?'], ['#/account', 'Create an account']]
});

export function signupPage(view) {
  const name = input('fullName', { autocomplete: 'name', maxlength: 80 });
  name.dataset.required = '';
  const type = select('accountType', data.ACCOUNT_TYPES.map((t) => [t, t]), data.getAccountType());
  type.addEventListener('change', () => data.setAccountType(type.value));
  authForm(view, {
    title: 'Sign up', submitLabel: 'Create account', action: data.signUp,
    fields: [field('Account type', type), field('Full name', name), emailField(),
      passwordField('password', 'Password', { autocomplete: 'new-password', data: { min: '8' } }),
      passwordField('confirm', 'Confirm password', { autocomplete: 'new-password', data: { match: 'password' } })],
    links: [['#/login', 'I already have an account']]
  });
}

export const forgotPage = (view) => authForm(view, {
  title: 'Reset password', submitLabel: 'Send reset link', action: data.resetPassword,
  fields: [emailField()], links: [['#/login', 'Back to log in']]
});

export function accountPage(view) {
  const descriptions = {
    'Property Seeker': 'I want to rent or buy.',
    Landlord: 'I let or sell my own property.',
    Agent: 'I list property for clients.',
    Business: 'I need or manage commercial property.'
  };
  const current = data.getAccountType();
  view.append(h('div', { class: 'auth' }, h('h1', {}, 'Choose an account type'),
    h('form', { class: 'stack', onsubmit: (e) => {
      e.preventDefault();
      data.setAccountType(e.target.elements.type.value);
      location.hash = '#/signup';
    } },
    h('fieldset', { class: 'choices' }, h('legend', { class: 'sr-only' }, 'Account type'), data.ACCOUNT_TYPES.map((t) =>
      h('label', { class: 'card choice' }, h('input', { type: 'radio', name: 'type', value: undefined, checked: t === current }),
        h('span', {}, h('strong', {}, t), h('span', { class: 'muted' }, descriptions[t]))))),
    h('button', { class: 'btn btn--primary btn--block', type: 'submit' }, 'Continue'))));
  view.querySelectorAll('input[name=type]').forEach((radio, i) => { radio.value = data.ACCOUNT_TYPES[i]; });
}

/* ========== Messages ========== */

export function messagesPage(view, { id, signal }) {
  const box = h('div');
  view.append(h('h1', { class: id ? 'sr-only' : '' }, 'Messages'),
    notice('Sample conversations. Live messaging needs a backend, so nothing is sent.'), box);
  load(box, {
    skeleton: 'messages', signal, fetch: data.getConversations,
    empty: () => emptyState('No conversations', 'Messages about properties will appear here.'),
    render: (list) => {
      const active = list.find((c) => c.id === id);
      return h('div', { class: `chat${id ? ' chat--open' : ''}` },
        h('ul', { class: 'card chat__list', 'aria-label': 'Conversations' }, list.map((c) =>
          h('li', {}, h('a', { class: 'convo', href: `#/messages/${c.id}`, 'aria-current': c.id === id ? 'page' : false },
            h('span', { class: 'avatar' }, c.name[0]),
            h('span', { class: 'grow' }, h('strong', {}, c.name), h('span', { class: 'muted clamp' }, c.messages[c.messages.length - 1]?.text || 'No messages yet')))))),
        active ? thread(active) : h('div', { class: 'card chat__thread' }, emptyState(id ? 'Conversation not found' : 'Select a conversation', 'Choose one from the list to read it.', id && linkButton('#/messages', 'All conversations'))));
    }
  });
}

function thread(c) {
  const text = h('input', { class: 'input', name: 'message', 'aria-label': 'Message', placeholder: 'Write a message', maxlength: 500, autocomplete: 'off' });
  const send = h('button', { class: 'btn btn--primary', type: 'submit' }, 'Send');
  const form = h('form', { class: 'chat__form' }, text, send);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!text.value.trim()) return text.focus();
    try { await withBusy(send, () => data.sendMessage(c.id, text.value)); }
    catch (error) { toast(error.message, 'warning'); }
  });
  return h('section', { class: 'card chat__thread', 'aria-label': `Conversation with ${c.name}` },
    h('div', { class: 'chat__head' },
      h('a', { class: 'icon-btn chat__back', href: '#/messages', 'aria-label': 'Back to conversations' }, icon('back')),
      h('div', {}, h('h2', {}, c.name), h('a', { href: `#/property/${c.propertyId}` }, 'View property'))),
    h('div', { class: 'chat__messages' }, c.messages.length
      ? c.messages.map((m) => h('p', { class: `bubble${m.mine ? ' bubble--mine' : ''}` }, h('span', { class: 'sr-only' }, m.mine ? 'You: ' : `${c.name}: `), m.text, h('small', {}, m.time)))
      : emptyState('No messages yet', 'This conversation is empty.')),
    form);
}

/* ========== Information pages and 404 ========== */

const textPage = (view, title, sections) => view.append(h('div', { class: 'prose' }, h('h1', {}, title),
  notice('Draft for demonstration. It needs legal review before launch.'),
  sections.map(([heading, body]) => h('section', {}, h('h2', {}, heading), h('p', {}, body)))));

export const privacyPage = (view) => textPage(view, 'Privacy policy', [
  ['What is stored', 'This demo keeps saved properties, recently viewed properties, preferences and draft listing text in your browser.'],
  ['What is not stored', 'Passwords, login tokens, contact details and photographs are not saved. Contact details and photos stay in memory until you reload.'],
  ['What is sent', 'This app does not send your information to any server. The company hosting the pages may keep ordinary access logs.'],
  ['Removing your data', 'Clear this site’s data in your browser settings.']
]);

export const termsPage = (view) => textPage(view, 'Terms and conditions', [
  ['Demonstration only', 'Listings, people and prices are fictional. No offer, sale or rental is made through this app.'],
  ['Listings', 'Drafts you create are not published. Only list property you have the right to advertise.'],
  ['Safety', 'Check ownership documents and view property in person before paying anyone.'],
  ['Verification and payments', 'No real verification is performed and no payments are processed.']
]);

export const helpPage = (view) => view.append(pageTitle('Help and support', 'A support contact will be added before launch.'), h('div', { class: 'prose' }, helpContent()));

export const notFoundPage = (view) => view.append(emptyState('Page not found', 'That address doesn’t match any page.', linkButton('#/home', 'Go to home')));

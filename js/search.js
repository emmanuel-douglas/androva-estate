// Search and filtering. Filters live in the URL so results can be shared.
import { searchProperties, PAGE_SIZE } from './data.js';
import { h, field, grid, skeletons, emptyState, errorState } from './ui.js';

const KEYS = ['q', 'category', 'type', 'location', 'city', 'min', 'max', 'sort', 'featured', 'verified'];
const TITLES = { Land: 'Land', Apartment: 'Apartments', Shop: 'Shops', House: 'Houses' };

export function searchHref(values) {
  const params = new URLSearchParams();
  for (const key of KEYS) {
    const value = String(values[key] ?? '').trim();
    if (value && !(key === 'sort' && value === 'latest')) params.set(key, value);
  }
  return `#/search${params.size ? `?${params}` : ''}`;
}

const select = (name, value, options) => h('select', { name, value }, options.map(([v, t]) => h('option', { value: v }, t)));
const input = (name, value, attrs = {}) => h('input', { name, value, ...attrs });

export function searchView(root, params) {
  const filters = Object.fromEntries(KEYS.map((k) => [k, params.get(k) || '']));
  filters.sort ||= 'latest';

  const checkbox = (name, label) => h('label', { class: 'check' },
    h('input', { type: 'checkbox', name, value: '1', checked: filters[name] === '1' }), label);

  const extra = ['location', 'city', 'min', 'max', 'featured', 'verified'].some((k) => filters[k]);
  const form = h('form', { class: 'filters', role: 'search' },
    h('div', { class: 'filters-main' },
      field('Keywords', input('q', filters.q, { type: 'search', placeholder: 'Title, area or feature' })),
      field('Category', select('category', filters.category, [['', 'All'], ['Land', 'Land'], ['Apartment', 'Apartments'], ['Shop', 'Shops'], ['House', 'Houses']])),
      field('Rent or sale', select('type', filters.type, [['', 'Both'], ['rent', 'For rent'], ['sale', 'For sale']])),
      field('Sort by', select('sort', filters.sort, [['latest', 'Latest'], ['price-asc', 'Lowest price'], ['price-desc', 'Highest price']]))),
    h('details', { open: extra },
      h('summary', {}, 'More filters'),
      h('div', { class: 'filters-main' },
        field('Location', input('location', filters.location, { placeholder: 'e.g. Area 47' })),
        field('City', input('city', filters.city, { placeholder: 'e.g. Lilongwe' })),
        field('Minimum price (MWK)', input('min', filters.min, { type: 'number', min: 0, inputmode: 'numeric' })),
        field('Maximum price (MWK)', input('max', filters.max, { type: 'number', min: 0, inputmode: 'numeric' }))),
      h('div', { class: 'checks' }, checkbox('featured', 'Featured only'), checkbox('verified', 'Verified only'))),
    h('div', { class: 'actions' },
      h('button', { type: 'submit', class: 'btn' }, 'Search'),
      h('a', { class: 'btn btn-ghost', href: '#/search' }, 'Clear filters')));

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const href = searchHref(Object.fromEntries(new FormData(form)));
    if (location.hash === href) run(); else location.hash = href;
  });

  const summary = h('p', { class: 'summary', 'aria-live': 'polite' });
  const results = h('div');
  const more = h('div', { class: 'more' });
  root.replaceChildren(h('h1', {}, TITLES[filters.category] || 'Search properties'), form, summary, results, more);

  let request = 0;
  async function run() {
    const mine = ++request;
    summary.textContent = '';
    more.replaceChildren();
    results.replaceChildren(skeletons.cards(6));
    if (filters.min && filters.max && Number(filters.min) > Number(filters.max)) {
      results.replaceChildren(emptyState('Check your price range', 'The minimum price is higher than the maximum.'));
      return;
    }
    try {
      const { rows, count } = await searchProperties(filters, 0);
      if (mine !== request || !results.isConnected) return;
      if (!rows.length) {
        const filtered = KEYS.some((k) => k !== 'sort' && filters[k]);
        results.replaceChildren(filtered
          ? emptyState('No properties match', 'Try removing a filter or using a different word.', h('a', { class: 'btn', href: '#/search' }, 'Clear filters'))
          : emptyState('No properties available yet', 'New listings will appear here once owners publish them.'));
        return;
      }
      summary.textContent = `${count} ${count === 1 ? 'property' : 'properties'}`;
      const list = grid(rows);
      results.replaceChildren(list);
      paginate(list, rows.length, count, 1);
    } catch (error) {
      console.error(error);
      if (mine === request && results.isConnected) results.replaceChildren(errorState(error, run));
    }
  }

  function paginate(list, shown, count, page) {
    more.replaceChildren();
    if (shown >= count) return;
    const button = h('button', { type: 'button', class: 'btn btn-ghost' }, `Show ${Math.min(PAGE_SIZE, count - shown)} more`);
    button.addEventListener('click', async () => {
      const mine = request;
      const loading = skeletons.cards(3);
      button.remove();
      more.replaceChildren(loading);
      try {
        const { rows } = await searchProperties(filters, page);
        if (mine !== request || !list.isConnected) return;
        list.append(...grid(rows).children);
        paginate(list, shown + rows.length, rows.length ? count : shown, page + 1);
      } catch (error) {
        console.error(error);
        if (mine === request) more.replaceChildren(errorState(error, () => paginate(list, shown, count, page)));
      }
    });
    more.replaceChildren(button);
  }

  run();
}

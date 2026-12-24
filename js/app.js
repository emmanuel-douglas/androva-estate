// Router and one-time startup. Hash routes work on GitHub Pages without server rules.
import { homeView, detailsView, savedView, recentView, formView } from './properties.js';
import { searchView, searchHref } from './search.js';
import { signInView, signUpView, resetView, ready, onAuth } from './auth.js';
import { dashboardView, profileView } from './dashboard.js';
import { privacyView, termsView, contactView, notFoundView } from './pages.js';
import { toast } from './ui.js';

const ROUTES = {
  '': [homeView, 'Home'], search: [searchView, 'Search'], saved: [savedView, 'Saved'], recent: [recentView, 'Recently viewed'],
  signin: [signInView, 'Sign in'], signup: [signUpView, 'Create account'], reset: [resetView, 'Password'],
  profile: [profileView, 'Profile'], dashboard: [dashboardView, 'Dashboard'], add: [formView, 'Add property'],
  privacy: [privacyView, 'Privacy'], terms: [termsView, 'Terms'], contact: [contactView, 'Contact']
};
const WITH_ID = { property: [detailsView, 'Property'], edit: [formView, 'Edit property'] };
const PRIVATE = ['profile', 'dashboard', 'add', 'edit'];

const main = document.getElementById('main');
const current = () => {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [name = '', rawId, ...rest] = path.split('/');
  let id = rawId;
  try { id = rawId && decodeURIComponent(rawId); } catch { /* keep as typed */ }
  return { name, id, rest, params: new URLSearchParams(query) };
};

function render() {
  const { name, id, rest, params } = current();
  const table = id ? WITH_ID : ROUTES;
  const route = !rest.length && Object.hasOwn(table, name) ? table[name] : [notFoundView, 'Not found'];
  // A fresh container per navigation: late responses write into a detached node.
  const root = document.createElement('div');
  main.replaceChildren(root);
  document.title = `${route[1]} | Androva Estate`;
  route[0](root, params, id);

  const category = name === 'search' ? params.get('category') || '' : null;
  const key = name === '' ? 'home' : category ? category : ['profile', 'dashboard', 'signin'].includes(name) ? 'profile' : '';
  document.querySelectorAll('[data-nav]').forEach((a) => {
    if (a.dataset.nav === key) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  window.scrollTo(0, 0);
}

document.getElementById('header-search').addEventListener('submit', (event) => {
  event.preventDefault();
  location.hash = searchHref({ q: new FormData(event.target).get('q') });
  event.target.reset();
});
document.getElementById('skip').addEventListener('click', (event) => { event.preventDefault(); main.focus(); });
window.addEventListener('hashchange', render);

onAuth((event, changed) => {
  if (event === 'SIGNED_OUT' && changed && PRIVATE.includes(current().name)) location.hash = '#/';
});

// Handle returns from Supabase email links (confirmation and password reset).
async function start() {
  const query = new URLSearchParams(location.search);
  const failure = query.get('error_description') || new URLSearchParams(location.hash.slice(1)).get('error_description');
  const returning = query.has('code') || failure;
  if (returning) {
    try { await ready(); } catch (error) { console.error(error); }
    if (failure) toast(failure);
    const target = query.get('flow') === 'recovery' ? '#/reset' : '#/';
    history.replaceState(null, '', location.pathname + target);
  }
  render();
  if (!returning) ready().catch(() => { /* each view shows its own error */ });
}
start();

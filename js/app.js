import { configured, isSecretKey, connect, db, state, h, note, button } from './core.js';
import { SUPABASE_KEY } from './config.js';
import { home, explore, detail, listingForm, myListings, saved } from './properties.js';
import { community, messages, notifications } from './social.js';
import { login, profile, admin, applyTheme } from './account.js';

const view = document.getElementById('view');
const routes = {
  '': home, explore, property: detail, new: () => listingForm(), edit: listingForm, listings: myListings, saved,
  community, messages, notifications, profile, admin,
  login: () => login('in'), register: () => login('up'), reset: () => login('reset')
};

applyTheme(localStorage.getItem('theme'));

let latest = 0;
async function render() {
  const turn = ++latest;
  const [, name = '', arg] = location.hash.split('/');
  for (const a of document.querySelectorAll('nav a'))
    a.toggleAttribute('aria-current', a.getAttribute('href') === '#/' + name);
  view.replaceChildren(note('Loading…'));
  try {
    const content = await (routes[name] || home)(arg);
    if (turn === latest) view.replaceChildren(...content);
    updateBell();
  } catch (e) {
    console.error(e);
    if (turn === latest) view.replaceChildren(h('p', {}, navigator.onLine ? e.message : 'You are offline.'), button('Try again', render));
  }
}

async function updateBell() {
  const bell = document.getElementById('bell');
  if (!state.user) return void (bell.textContent = 'Alerts');
  const { count } = await db.from('notifications').select('id', { count: 'exact', head: true }).eq('is_read', false);
  bell.textContent = count ? `Alerts (${count})` : 'Alerts';
}

async function start() {
  if (!configured || isSecretKey(SUPABASE_KEY)) {
    view.replaceChildren(h('h1', {}, 'Finish setup'), note(configured
      ? 'config.js holds a secret key. Replace it with the publishable key, then rotate the secret key in Supabase.'
      : 'Add your Supabase URL and publishable key to config.js.'));
    return;
  }
  await connect();
  state.user = (await db.auth.getSession()).data.session?.user || null;
  db.auth.onAuthStateChange((event, session) => {
    const before = state.user?.id;
    state.user = session?.user || null;
    if (before !== state.user?.id && event === 'SIGNED_OUT') setTimeout(render);
  });
  addEventListener('hashchange', render);
  render();
}

start().catch(e => { console.error(e); view.replaceChildren(note('Could not connect. Check your internet and reload.')); });

if ('serviceWorker' in navigator) {
  const hadWorker = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch(console.error);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadWorker) document.getElementById('toast').replaceChildren(h('button', { onclick: () => location.reload() }, 'Update ready. Tap to reload'));
  });
}

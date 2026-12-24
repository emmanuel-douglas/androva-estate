/**
 * app.js - starts the app, maps routes to pages and wires the persistent shell
 * (header, notifications, quick menu). Global listeners are added only once here.
 */
import { startRouter } from './router.js';
import * as data from './data.js';
import * as ui from './ui.js';

// nav: which tab to highlight. quick: false hides the floating button on forms.
const routes = [
  { pattern: 'home', page: ui.homePage, title: 'Home', nav: 'home' },
  { pattern: 'buy', page: ui.buyPage, title: 'Buy or rent', nav: 'buy' },
  { pattern: 'search', page: (view, ctx) => ui.buyPage(view, { ...ctx, focusSearch: true }), title: 'Search', nav: 'buy' },
  { pattern: 'property/:id', page: ui.propertyPage, title: 'Property', nav: 'buy' },
  { pattern: 'sell', page: ui.sellPage, title: 'My listings', nav: 'sell' },
  { pattern: 'sell/new', page: ui.listingFormPage, title: 'Add a property', nav: 'sell', quick: false },
  { pattern: 'sell/edit/:id', page: ui.listingFormPage, title: 'Edit listing', nav: 'sell', quick: false },
  { pattern: 'request', page: ui.requestPage, title: 'Request a property', nav: 'buy', quick: false },
  { pattern: 'messages', page: ui.messagesPage, title: 'Messages', nav: 'messages', quick: false },
  { pattern: 'messages/:id', page: ui.messagesPage, title: 'Conversation', nav: 'messages', quick: false },
  { pattern: 'profile', page: ui.profilePage, title: 'Profile', nav: 'profile' },
  { pattern: 'saved', page: ui.savedPage, title: 'Saved properties', nav: 'profile' },
  { pattern: 'recent', page: ui.recentPage, title: 'Recently viewed', nav: 'profile' },
  { pattern: 'settings', page: ui.settingsPage, title: 'Account settings', nav: 'profile' },
  { pattern: 'notification-settings', page: ui.notificationSettingsPage, title: 'Notification settings', nav: 'profile' },
  { pattern: 'login', page: ui.loginPage, title: 'Log in', nav: 'profile', quick: false },
  { pattern: 'signup', page: ui.signupPage, title: 'Sign up', nav: 'profile', quick: false },
  { pattern: 'forgot', page: ui.forgotPage, title: 'Reset password', nav: 'profile', quick: false },
  { pattern: 'account', page: ui.accountPage, title: 'Account type', nav: 'profile', quick: false },
  { pattern: 'privacy', page: ui.privacyPage, title: 'Privacy policy', nav: 'profile' },
  { pattern: 'terms', page: ui.termsPage, title: 'Terms and conditions', nav: 'profile' },
  { pattern: 'help', page: ui.helpPage, title: 'Help and support', nav: 'profile' }
];
const notFound = { page: ui.notFoundPage, title: 'Page not found' };

const $ = (selector) => document.querySelector(selector);
const main = $('#main');
const header = $('#header');
const quick = $('#quick');
const quickButton = $('#quick-button');
const quickMenu = $('#quick-menu');

/* ---------- Header panels and quick menu ---------- */

const panels = [
  { button: $('#btn-search'), panel: $('#search-panel') },
  { button: $('#btn-notify'), panel: $('#notify-panel') }
];

function setOpen({ button, panel }, open) {
  panel.hidden = !open;
  button.setAttribute('aria-expanded', String(open));
}
const closePanels = () => panels.forEach((p) => setOpen(p, false));
const setQuick = (open) => setOpen({ button: quickButton, panel: quickMenu }, open);

function drawNotices() {
  const notices = data.getNotices();
  $('#notify-dot').hidden = notices.length === 0;
  $('#notify-panel').replaceChildren(
    ui.h('h2', {}, 'Notifications'),
    ...(notices.length
      ? notices.map((n) => ui.h('div', { class: 'note' },
        ui.h('div', {}, ui.h('strong', {}, n.title), ui.h('p', { class: 'muted' }, n.body)),
        ui.h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Dismiss ${n.title}`, onclick: (e) => {
          e.stopPropagation();
          data.dismissNotice(n.id);
          drawNotices();
          $('#btn-notify').focus();
        } }, ui.icon('close'))))
      : [ui.h('p', { class: 'muted' }, 'You’re all caught up.')]));
}

function initShell() {
  document.querySelectorAll('[data-icon]').forEach((el) => el.prepend(ui.icon(el.dataset.icon)));
  drawNotices();

  panels.forEach((item) => item.button.addEventListener('click', () => {
    const open = item.panel.hidden;
    closePanels();
    setOpen(item, open);
    if (open) item.panel.querySelector('input, button')?.focus();
  }));

  $('#search-panel').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = e.target.elements.q.value.trim();
    closePanels();
    location.hash = `#/search?q=${encodeURIComponent(q)}`;
  });

  quickButton.addEventListener('click', () => {
    const open = quickMenu.hidden;
    closePanels();
    setQuick(open);
    if (open) quickMenu.querySelector('[role=menuitem]').focus();
  });

  quickMenu.addEventListener('keydown', (e) => {
    const items = [...quickMenu.querySelectorAll('[role=menuitem]')];
    const move = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (move) {
      e.preventDefault();
      items[(items.indexOf(document.activeElement) + move + items.length) % items.length].focus();
    }
    if (e.key === 'Tab') setQuick(false);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!quickMenu.hidden) { setQuick(false); quickButton.focus(); }
    panels.filter((p) => !p.panel.hidden).forEach((p) => { setOpen(p, false); p.button.focus(); });
  });

  document.addEventListener('click', (e) => {
    if (!quick.contains(e.target)) setQuick(false);
    if (!header.contains(e.target)) closePanels();

    const target = e.target.closest('[data-action]');
    if (!target) return;
    const { action, id } = target.dataset;
    if (action === 'skip') { e.preventDefault(); main.focus(); }
    if (action === 'ask') { setQuick(false); ui.helpDialog(); }
    if (action === 'share') ui.shareProperty(id);
    if (action === 'save') toggleSave(id);
  });

  // Close the quick menu when one of its links is chosen.
  quickMenu.addEventListener('click', (e) => { if (e.target.closest('a')) setQuick(false); });

  // Compact header once the page is scrolled.
  window.addEventListener('scroll', () => header.classList.toggle('header--compact', window.scrollY > 24), { passive: true });
}

/** Updates every save button for this property without redrawing the page. */
function toggleSave(id) {
  try {
    const saved = data.toggleSaved(id);
    document.querySelectorAll('[data-action="save"]').forEach((button) => {
      if (button.dataset.id !== id) return;
      button.setAttribute('aria-pressed', String(saved));
      const label = button.querySelector('span');
      if (label) label.textContent = saved ? 'Saved' : 'Save';
    });
    ui.toast(saved ? 'Property saved' : 'Removed from saved');
    window.dispatchEvent(new Event('androva:saved'));
  } catch (error) {
    ui.toast(error.message, 'error');
  }
}

/* ---------- Routing ---------- */

function showRoute({ route, params, query, signal, isFirst }) {
  ui.closeDialogs();
  closePanels();
  setQuick(false);
  quick.hidden = route.quick === false;
  document.title = `${route.title} | Androva Estate`;
  document.querySelectorAll('[data-nav]').forEach((link) => {
    if (link.dataset.nav === route.nav) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  main.replaceChildren();
  window.scrollTo(0, 0);
  try {
    route.page(main, { id: params.id || '', query, signal });
  } catch (error) {
    console.error(error);
    main.replaceChildren(ui.emptyState('Something went wrong', 'Reload the page to try again.',
      ui.h('button', { class: 'btn btn--primary', type: 'button', onclick: () => location.reload() }, 'Reload')));
  }
  if (!isFirst) main.focus({ preventScroll: true });
}

initShell();
startRouter({ routes, notFound, onChange: showRoute });

// Landlord dashboard and profile. All numbers are counted from the user's own rows.
import { fetchMyProperties, setStatus, deleteProperty, removeImages } from './data.js';
import { requireUser, signOut, updateAccount, getUser } from './auth.js';
import { getSaved } from './store.js';
import { h, field, load, skeletons, emptyState, friendlyError, formatPrice, formatDate, imagesOf, photo, toast } from './ui.js';

const statusOf = (p) => {
  const s = String(p.status || '').toLowerCase();
  if (s === 'draft' || s === 'closed') return s;
  return ['', 'active', 'available', 'published'].includes(s) ? 'active' : s;
};

function row(p, reload) {
  const status = statusOf(p);
  const select = h('select', { value: status, 'aria-label': `Status of ${p.title}` },
    [...new Set(['active', 'draft', 'closed', status])].map((s) => h('option', { value: s }, s[0].toUpperCase() + s.slice(1))));
  select.addEventListener('change', async () => {
    select.disabled = true;
    try { await setStatus(p.id, select.value); toast('Status updated'); reload(); }
    catch (error) { toast(friendlyError(error)); select.value = status; select.disabled = false; }
  });
  const remove = h('button', { type: 'button', class: 'text-btn danger' }, 'Delete');
  remove.addEventListener('click', async () => {
    if (!confirm(`Delete "${p.title}" permanently?`)) return;
    remove.disabled = true;
    try { await deleteProperty(p.id); await removeImages(imagesOf(p)); toast('Property deleted'); reload(); }
    catch (error) { toast(friendlyError(error)); remove.disabled = false; }
  });
  const href = encodeURIComponent(p.id);
  return h('li', { class: 'row' },
    h('div', { class: 'row-photo' }, photo(imagesOf(p)[0], '')),
    h('div', { class: 'row-info' },
      h('a', { href: `#/property/${href}` }, h('strong', {}, p.title || 'Untitled property')),
      h('span', {}, formatPrice(p.Price)),
      h('span', { class: 'fine' }, [p.featured === true ? 'Featured' : 'Not featured', p.verified === true ? 'Verified' : 'Not verified'].join(', '))),
    h('div', { class: 'row-actions' }, select, h('a', { href: `#/edit/${href}` }, 'Edit'), remove));
}

export function dashboardView(root) {
  requireUser(root, (user) => {
    const body = h('div');
    root.replaceChildren(
      h('div', { class: 'section-head' }, h('h1', {}, 'Dashboard'), h('a', { class: 'btn', href: '#/add' }, 'Add property')),
      h('p', { class: 'fine' }, `Signed in as ${user.user_metadata?.full_name || user.email}. `, h('a', { href: '#/profile' }, 'Edit profile')),
      body);
    const reload = () => load(body, {
      skeleton: skeletons.dashboard,
      fetch: fetchMyProperties,
      render: (rows) => {
        const count = (s) => rows.filter((p) => statusOf(p) === s).length;
        const stat = (label, n) => h('div', { class: 'stat' }, h('strong', {}, String(n)), h('span', {}, label));
        const stats = h('div', { class: 'stats' }, stat('Total listings', rows.length), stat('Active', count('active')), stat('Drafts', count('draft')), stat('Closed', count('closed')));
        if (!rows.length) return [stats, emptyState('You have no listings', 'Add your first property to see it here.', h('a', { class: 'btn', href: '#/add' }, 'Add property'))];
        return [
          stats,
          h('h2', {}, 'Recent activity'),
          h('ul', { class: 'activity' }, rows.slice(0, 5).map((p) => h('li', {},
            `${p.title || 'Untitled property'}: ${p.updated_at && p.updated_at !== p.created_at ? 'updated' : 'added'} ${formatDate(p.updated_at || p.created_at)}`))),
          h('h2', {}, 'My properties'),
          h('ul', { class: 'rows' }, rows.map((p) => row(p, reload)))
        ];
      }
    });
    reload();
  });
}

export function profileView(root) {
  requireUser(root, () => {
    const user = getUser();
    const meta = user.user_metadata || {};
    const message = h('p', { class: 'form-message', role: 'status' });
    const save = h('button', { type: 'submit', class: 'btn' }, 'Save profile');
    const form = h('form', { class: 'panel' },
      h('h2', {}, 'Settings'),
      field('Full name', h('input', { name: 'full_name', value: meta.full_name || '', required: true, maxlength: 80 })),
      field('Phone', h('input', { name: 'phone', type: 'tel', value: meta.phone || '', maxlength: 20 })),
      field('Account type', h('select', { name: 'account_type', value: meta.account_type || 'seeker' },
        h('option', { value: 'seeker' }, 'Property seeker'), h('option', { value: 'landlord' }, 'Landlord'), h('option', { value: 'agent' }, 'Agent'))),
      save, message, h('p', {}, h('a', { href: '#/reset' }, 'Change password')));
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      save.disabled = true;
      try {
        await updateAccount(Object.fromEntries(new FormData(form)));
        message.textContent = 'Profile saved';
        message.className = 'form-message ok';
      } catch (error) {
        message.textContent = friendlyError(error);
        message.className = 'form-message bad';
      }
      save.disabled = false;
    });

    const listings = h('strong');
    load(listings, {
      skeleton: () => h('span', { class: 'bone inline', role: 'status', 'aria-label': 'Loading' }),
      fetch: fetchMyProperties,
      render: (rows) => document.createTextNode(String(rows.length))
    });
    const out = h('button', { type: 'button', class: 'btn btn-ghost' }, 'Sign out');
    out.addEventListener('click', async () => {
      try { await signOut(); location.hash = '#/'; toast('Signed out'); }
      catch (error) { toast(friendlyError(error)); }
    });

    root.replaceChildren(
      h('h1', {}, meta.full_name || 'Your profile'),
      h('p', { class: 'fine' }, user.email),
      h('ul', { class: 'menu' },
        h('li', {}, h('a', { href: '#/dashboard' }, 'My listings'), listings),
        h('li', {}, h('a', { href: '#/saved' }, 'Saved properties'), h('strong', {}, String(getSaved().length))),
        h('li', {}, h('a', { href: '#/recent' }, 'Recently viewed')),
        h('li', {}, h('a', { href: '#/add' }, 'Add property'))),
      form, out);
  });
}

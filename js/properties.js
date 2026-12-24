// Home, property details, saved, recently viewed, and the add/edit form.
import * as data from './data.js';
import { getUser, requireUser } from './auth.js';
import { searchHref } from './search.js';
import { getSaved, removeSaved, getRecent, addRecent, clearRecent } from './store.js';
import {
  h, icon, field, grid, load, skeletons, emptyState, errorState, friendlyError, toast, photo, badges,
  favoriteButton, formatPrice, formatDate, placeOf, imagesOf, toList
} from './ui.js';

const CATEGORIES = [['Land', 'Land', 'land'], ['Apartment', 'Apartments', 'apartment'], ['Shop', 'Shops', 'shop'], ['House', 'Houses', 'home']];

/* ---------- Home ---------- */
export function homeView(root) {
  const q = h('input', { name: 'q', type: 'search', placeholder: 'Area, city or keyword', 'aria-label': 'Area, city or keyword' });
  const choice = (value, label, checked) => h('label', {}, h('input', { type: 'radio', name: 'type', value, checked }), h('span', {}, label));
  const form = h('form', { class: 'hero-search', role: 'search' },
    h('div', { class: 'segment' }, choice('', 'All', true), choice('rent', 'Rent', false), choice('sale', 'Buy', false)),
    h('div', { class: 'hero-row' }, q, h('button', { type: 'submit', class: 'btn btn-gold' }, icon('search'), 'Search')));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    location.hash = searchHref(Object.fromEntries(new FormData(form)));
  });

  const section = (title, kind, emptyTitle, emptyText, href) => {
    const body = h('div');
    load(body, {
      skeleton: () => skeletons.cards(3),
      fetch: () => data.fetchHomeList(kind),
      render: (rows) => rows.length ? grid(rows) : emptyState(emptyTitle, emptyText)
    });
    return h('section', {}, h('div', { class: 'section-head' }, h('h2', {}, title), h('a', { href }, 'See all')), body);
  };

  root.replaceChildren(
    h('div', { class: 'hero' },
      h('h1', {}, 'Find a Place to Call Home.'),
      h('p', {}, 'Discover houses, apartments, land and commercial properties across Malawi.'),
      form),
    h('nav', { class: 'categories', 'aria-label': 'Property categories' },
      CATEGORIES.map(([value, label, glyph]) => h('a', { href: searchHref({ category: value }) }, icon(glyph), label))),
    section('Featured properties', 'featured', 'No featured properties', 'There are no featured listings right now.', searchHref({ featured: '1' })),
    section('Latest properties', 'latest', 'No properties available yet', 'New listings will appear here once owners publish them.', '#/search'),
    section('Verified properties', 'verified', 'No verified properties', 'No listing has been verified by Androva yet.', searchHref({ verified: '1' })));
}

/* ---------- Details ---------- */
function gallery(images, title) {
  const main = h('div', { class: 'gallery-main' }, photo(images[0], title, false));
  const thumbs = images.length > 1 && h('div', { class: 'thumbs' }, images.map((url, i) => {
    const button = h('button', { type: 'button', class: 'thumb', 'aria-label': `Show photo ${i + 1}`, 'aria-current': String(i === 0) }, photo(url, ''));
    button.addEventListener('click', () => {
      main.replaceChildren(photo(url, title, false));
      thumbs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', String(b === button)));
    });
    return button;
  }));
  return h('div', {}, main, thumbs);
}

function contactLinks(contact, title) {
  if (!contact || !(contact.phone || contact.whatsapp || contact.email)) {
    return h('p', {}, 'The owner has not added contact details for this listing.');
  }
  let wa = (contact.whatsapp || '').replace(/\D/g, '');
  if (wa.startsWith('0')) wa = `265${wa.slice(1)}`;
  return h('div', { class: 'actions' },
    contact.phone && h('a', { class: 'btn', href: `tel:${contact.phone.replace(/[^\d+]/g, '')}` }, `Call ${contact.phone}`),
    wa && h('a', { class: 'btn btn-gold', target: '_blank', rel: 'noopener noreferrer', href: `https://wa.me/${wa}?text=${encodeURIComponent(`Hello, I am interested in "${title}" on Androva Estate.`)}` }, 'WhatsApp'),
    contact.email && h('a', { class: 'btn btn-ghost', href: `mailto:${encodeURIComponent(contact.email).replace('%40', '@')}?subject=${encodeURIComponent(title)}` }, 'Email'));
}

export function detailsView(root, params, id) {
  load(root, {
    skeleton: skeletons.details,
    fetch: () => data.fetchProperty(id),
    render: (p) => {
      if (!p) return emptyState('Property not available', 'It may have been removed or is no longer published.', h('a', { class: 'btn', href: '#/search' }, 'Browse properties'));
      addRecent(p.id);
      const title = p.title || 'Untitled property';
      document.title = `${title} | Androva Estate`;
      const features = toList(p.features);
      const contact = h('div');
      load(contact, {
        skeleton: skeletons.form,
        fetch: () => data.fetchContact(p.id),
        render: (row) => contactLinks(row, title)
      });
      const status = String(p.status || '').toLowerCase();
      const hidden = status === 'draft' || status === 'closed';
      return h('article', {},
        hidden && h('p', { class: 'notice' }, `This listing is ${status}. Only you can see it.`),
        h('div', { class: 'detail' },
          gallery(imagesOf(p), title),
          h('div', {},
            badges(p),
            h('h1', {}, title),
            h('p', { class: 'price price-big' }, formatPrice(p.Price)),
            h('p', { class: 'place' }, icon('pin'), placeOf(p)),
            h('p', { class: 'fine' }, [p.category, formatDate(p.created_at) && `Listed ${formatDate(p.created_at)}`].filter(Boolean).join(', ')),
            h('div', { class: 'save-row' }, favoriteButton(p.id), h('span', {}, 'Save')),
            h('h2', {}, 'Description'),
            h('p', { class: 'prose' }, p.description || 'No description provided.'),
            features.length > 0 && [h('h2', {}, 'Features'), h('ul', { class: 'features' }, features.map((f) => h('li', {}, icon('check'), f)))],
            h('div', { class: 'panel' },
              h('h2', {}, 'Owner'),
              h('p', {}, h('strong', {}, p.owner_name || 'Name not provided'), p.owner_type ? ` (${p.owner_type})` : ''),
              h('p', { class: 'fine' }, p.verified === true
                ? 'Androva has marked this listing as verified.'
                : 'This listing is not verified. View the property and check ownership documents before paying anyone.'),
              contact))));
    }
  });
}

/* ---------- Saved and recently viewed ---------- */
function idListView(root, { title, note, getIds, emptyTitle, emptyText, isSavedList }) {
  const body = h('div');
  root.replaceChildren(h('h1', {}, title), h('p', { class: 'fine' }, note), body);
  const show = () => load(body, {
    skeleton: () => skeletons.cards(3),
    fetch: async () => {
      const ids = getIds();
      const rows = await data.fetchByIds(ids);
      const found = new Set(rows.map((r) => String(r.id)));
      return { rows, missing: ids.filter((i) => !found.has(i)) };
    },
    render: ({ rows, missing }) => {
      const gone = missing.length > 0 && h('p', { class: 'notice' },
        `${missing.length} ${missing.length === 1 ? 'property is' : 'properties are'} no longer available. `,
        isSavedList && h('button', { type: 'button', class: 'text-btn', onclick: () => { removeSaved(missing); show(); } }, 'Remove from saved'));
      if (!rows.length) return [gone, emptyState(emptyTitle, emptyText, h('a', { class: 'btn', href: '#/search' }, 'Browse properties'))];
      return [
        gone,
        grid(rows, isSavedList ? (saved) => { if (!saved) show(); } : undefined),
        !isSavedList && h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => { clearRecent(); show(); } }, 'Clear history')
      ];
    }
  });
  show();
}

export const savedView = (root) => idListView(root, {
  title: 'Saved properties', note: 'Saved on this device only.', getIds: getSaved, isSavedList: true,
  emptyTitle: 'Nothing saved yet', emptyText: 'Tap the heart on a property to keep it here.'
});

export const recentView = (root) => idListView(root, {
  title: 'Recently viewed', note: 'Kept on this device only.', getIds: getRecent, isSavedList: false,
  emptyTitle: 'Nothing viewed yet', emptyText: 'Properties you open will be listed here.'
});

/* ---------- Add and edit ---------- */
export function formView(root, params, id) {
  requireUser(root, (user) => {
    if (!id) return buildForm(root, user, null, null);
    load(root, {
      skeleton: skeletons.form,
      fetch: async () => {
        const mine = await data.fetchMyProperties();
        const property = mine.find((p) => String(p.id) === id);
        return property ? { property, contact: await data.fetchContact(property.id) } : null;
      },
      render: (found) => {
        if (!found) return emptyState('You cannot edit this property', 'It does not exist or belongs to another account.', h('a', { class: 'btn', href: '#/dashboard' }, 'Back to dashboard'));
        const holder = h('div');
        buildForm(holder, user, found.property, found.contact);
        return holder;
      }
    });
  });
}

function buildForm(root, user, property, contact) {
  const p = property || {};
  const meta = user.user_metadata || {};
  const original = property ? imagesOf(property) : [];
  let images = original.map((url) => ({ url, preview: url }));

  const text = (name, value, attrs = {}) => h('input', { name, value: value ?? '', maxlength: 120, ...attrs });
  const pick = (name, value, options) => {
    // Keep an existing database value that is not one of the standard options.
    if (value && !options.some(([v]) => v === value)) options = [[value, value], ...options];
    return h('select', { name, value: value || options[0][0], required: true }, options.map(([v, t]) => h('option', { value: v }, t)));
  };

  const previews = h('div', { class: 'previews' });
  const paint = () => previews.replaceChildren(...images.map((item, i) => h('figure', {},
    h('img', { src: item.preview, alt: `Photo ${i + 1}` }),
    h('figcaption', {},
      i === 0 ? h('span', {}, 'Main photo') : h('button', { type: 'button', class: 'text-btn', onclick: () => { images.splice(i, 1); images.unshift(item); paint(); } }, 'Make main'),
      h('button', { type: 'button', class: 'text-btn danger', onclick: () => { if (item.file) URL.revokeObjectURL(item.preview); images.splice(i, 1); paint(); } }, 'Remove')))));

  const picker = h('input', { type: 'file', accept: Object.keys(data.IMAGE_TYPES).join(','), multiple: true });
  picker.addEventListener('change', () => {
    const problems = [];
    for (const file of picker.files) {
      const problem = data.validateImage(file) || (images.length >= data.MAX_IMAGES ? `You can add up to ${data.MAX_IMAGES} photos.` : '');
      if (problem) problems.push(problem);
      else images.push({ file, preview: URL.createObjectURL(file) });
    }
    picker.value = '';
    message.textContent = [...new Set(problems)].join(' ');
    message.className = 'form-message bad';
    paint();
  });

  const progress = h('progress', { max: 1, value: 0, hidden: true });
  const message = h('p', { class: 'form-message', role: 'status' });
  const publish = h('button', { type: 'submit', class: 'btn', value: 'save' }, property ? 'Save changes' : 'Publish property');
  const draft = !property && h('button', { type: 'submit', class: 'btn btn-ghost', value: 'draft' }, 'Save as draft');

  const form = h('form', { class: 'panel' },
    h('h1', {}, property ? 'Edit property' : 'Add property'),
    field('Property title', text('title', p.title, { required: true, minlength: 5 })),
    field('Description', h('textarea', { name: 'description', rows: 5, required: true, minlength: 20, maxlength: 4000, value: p.description || '' })),
    h('div', { class: 'two' },
      field('Category', pick('category', p.category, [['House', 'House'], ['Apartment', 'Apartment'], ['Land', 'Land'], ['Shop', 'Shop']])),
      field('Listing type', pick('listing_type', p.listing_type, [['rent', 'For rent'], ['sale', 'For sale']])),
      field('Price (MWK)', text('price', p.Price, { type: 'number', min: 1, step: 1, required: true, inputmode: 'numeric' }), 'For rentals, enter the monthly rent'),
      field('Country', text('country', p.country || 'Malawi', { required: true })),
      field('City', text('city', p.city, { required: true })),
      field('Area', text('area', p.area, { required: true }))),
    field('Location', text('location', p.location, { required: true }), 'Street or landmark, e.g. near the trading centre'),
    field('Features', h('textarea', { name: 'features', rows: 4, maxlength: 1000, value: toList(p.features).join('\n') }), 'One per line, e.g. Borehole water'),
    h('h2', {}, 'Photos'),
    field('Add photos', picker, `Up to ${data.MAX_IMAGES} JPG, PNG or WebP files, 5 MB each`),
    previews,
    h('h2', {}, 'Owner and contact'),
    h('p', { class: 'fine' }, 'These details are shown publicly on the listing.'),
    h('div', { class: 'two' },
      field('Owner name', text('owner_name', p.owner_name || meta.full_name, { required: true, maxlength: 80 })),
      field('Owner type', pick('owner_type', p.owner_type || (meta.account_type === 'agent' ? 'Agent' : 'Owner'), [['Owner', 'Owner'], ['Agent', 'Agent'], ['Company', 'Company']])),
      field('Phone', text('phone', contact?.phone ?? meta.phone, { type: 'tel', maxlength: 20 })),
      field('WhatsApp', text('whatsapp', contact?.whatsapp, { type: 'tel', maxlength: 20 })),
      field('Email', text('email', contact?.email, { type: 'email' }))),
    progress, message,
    h('div', { class: 'actions' }, publish, draft));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const v = Object.fromEntries([...new FormData(form)].map(([k, x]) => [k, typeof x === 'string' ? x.trim() : x]));
    const asDraft = event.submitter?.value === 'draft';
    const fail = (t) => { message.textContent = t; message.className = 'form-message bad'; };
    if (!v.phone && !v.whatsapp && !v.email) return fail('Add at least one way to contact you: phone, WhatsApp or email.');
    if (!(Number(v.price) > 0)) return fail('Enter a price above zero.');
    if (['title', 'description', 'city', 'area', 'location', 'owner_name'].some((k) => !v[k])) return fail('Fill in all required fields. Spaces alone do not count.');

    const buttons = [publish, draft].filter(Boolean);
    buttons.forEach((b) => { b.disabled = true; });
    message.className = 'form-message';
    progress.hidden = false;
    let uploaded = [];
    try {
      const fresh = images.filter((i) => i.file);
      uploaded = await data.uploadImages(fresh.map((i) => i.file), (done, total) => {
        progress.value = total ? done / total : 1;
        message.textContent = done < total ? `Uploading photo ${done + 1} of ${total}` : 'Saving property';
      });
      let next = 0;
      const urls = images.map((i) => i.url || uploaded[next++]);
      const payload = {
        title: v.title, description: v.description, Price: Number(v.price), category: v.category,
        listing_type: v.listing_type, country: v.country, city: v.city, area: v.area, location: v.location,
        features: toList(v.features.replace(/\r/g, '')), owner_name: v.owner_name, owner_type: v.owner_type,
        Image_url: urls[0] || null, image_urls: urls,
        status: property ? property.status : (asDraft ? 'draft' : 'active')
      };
      const contactRow = { phone: v.phone, whatsapp: v.whatsapp, email: v.email };
      if (property) await data.updateProperty(property.id, payload, contactRow);
      else await data.createProperty(payload, contactRow);
      await data.removeImages(original.filter((u) => !urls.includes(u)));
      toast(property ? 'Changes saved' : asDraft ? 'Draft saved' : 'Property published');
      location.hash = '#/dashboard';
    } catch (error) {
      console.error(error);
      // Only delete uploads when the server definitely rejected the save.
      if (error?.code) await data.removeImages(uploaded);
      fail(error?.code ? friendlyError(error) : `${friendlyError(error)} Check your dashboard before trying again.`);
      buttons.forEach((b) => { b.disabled = false; });
      progress.hidden = true;
    }
  });

  paint();
  root.replaceChildren(form);
}

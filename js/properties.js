import { db, state, h, run, button, form, field, choose, note, money, toast, needLogin } from './core.js';

export const CATEGORIES = ['Houses', 'Apartments', 'Land', 'Shops'];
const SELECT = '*, property_images(storage_path, position)';
const place = p => `${p.area}, ${p.district}`;

async function photoUrls(p) {
  if (!state.user) return [];
  const paths = [...(p.property_images || [])].sort((a, b) => a.position - b.position).map(i => i.storage_path);
  const urls = await Promise.all(paths.map(async path => (await db.storage.from('property-images').createSignedUrl(path, 3600)).data?.signedUrl));
  return urls.filter(Boolean);
}

export function card(p) {
  const photo = h('div', { class: 'photo', role: 'img', 'aria-label': 'No photo' });
  photoUrls(p).then(([url]) => url && photo.replaceWith(h('img', { class: 'photo', src: url, alt: p.title, loading: 'lazy' })));
  return h('article', { class: 'card property' }, photo, h('div', { class: 'info' },
    h('span', { class: 'price' }, money(p.price) + (p.listing_type === 'rent' ? ' rent' : '')),
    h('h3', {}, h('a', { href: '#/property/' + p.id }, p.title)),
    h('div', { class: 'meta' }, place(p)),
    h('div', { class: 'meta' }, `${p.category} for ${p.listing_type}` + (p.is_verified ? ', verified' : '')),
    h('div', { class: 'row' }, button('Save', () => save(p.id)))));
}

async function save(id) {
  if (needLogin()) return;
  const { error } = await db.from('saved_properties').insert({ user_id: state.user.id, property_id: id });
  if (error && error.code !== '23505') throw error;
  toast(error ? 'Already saved' : 'Saved');
}

const grid = (rows, empty) => rows.length ? h('div', { class: 'grid' }, rows.map(card)) : note(empty);

export async function home() {
  const rows = await run(db.from('properties').select(SELECT).eq('status', 'active').order('created_at', { ascending: false }).limit(12));
  return [h('section', { class: 'hero' }, h('h1', {}, 'Find your place in Malawi'), h('p', {}, 'Houses, apartments, land and shops to rent or buy.'),
    h('div', { class: 'row' }, CATEGORIES.map(c => h('a', { class: 'btn', href: '#/explore/' + c }, c)))),
    h('h2', {}, 'Newest listings'), grid(rows, 'No listings are live yet.')];
}

export async function explore(category = '') {
  const results = h('div');
  const search = async f => {
    let q = db.from('properties').select(SELECT).eq('status', 'active');
    const text = (f.q || '').replace(/[,()%*\\"]/g, ' ').trim();
    if (text) q = q.or(['title', 'district', 'area'].map(c => `${c}.ilike.%${text}%`).join(','));
    if (f.category) q = q.eq('category', f.category);
    if (f.type) q = q.eq('listing_type', f.type);
    if (f.min) q = q.gte('price', Number(f.min));
    if (f.max) q = q.lte('price', Number(f.max));
    const [col, asc] = (f.sort || 'created_at:0').split(':');
    results.replaceChildren(grid(await run(q.order(col, { ascending: asc === '1' }).limit(60)), 'No properties match. Try fewer filters.'));
  };
  const filters = form([
    field('Location or title', 'q', { placeholder: 'Area 47, Blantyre…' }),
    h('div', { class: 'row' },
      choose('Category', 'category', [['', 'All'], ...CATEGORIES.map(c => [c, c])], category),
      choose('Rent or sale', 'type', [['', 'Both'], ['rent', 'Rent'], ['sale', 'Sale']]),
      field('Min MWK', 'min', { type: 'number', min: 0 }), field('Max MWK', 'max', { type: 'number', min: 0 }),
      choose('Sort', 'sort', [['created_at:0', 'Newest'], ['price:1', 'Lowest price'], ['price:0', 'Highest price']]))
  ], 'Search', search);
  await search({ category });
  return [h('h1', {}, 'Explore'), filters, h('h2', {}, 'Results'), results];
}

export async function detail(id) {
  const p = await run(db.from('properties').select(SELECT).eq('id', id).maybeSingle());
  if (!p) return [note('This listing is not available.')];
  const urls = await photoUrls(p);
  const own = state.user?.id === p.owner_id;
  const facts = [['Category', p.category], ['For', p.listing_type], ['Bedrooms', p.bedrooms], ['Bathrooms', p.bathrooms]].filter(x => x[1] != null);
  return [h('div', { class: 'narrow' },
    urls.length ? urls.map(u => h('img', { class: 'photo', src: u, alt: p.title })) : note(state.user ? 'No photos for this listing.' : 'Log in to see photos.'),
    h('h1', {}, p.title), h('span', { class: 'price' }, money(p.price)), note(place(p)),
    h('p', { class: 'body' }, p.description),
    h('div', { class: 'card' }, facts.map(([k, v]) => h('div', {}, `${k}: ${v}`)), (p.features || []).map(f => h('div', {}, String(f)))),
    own ? note('This is your listing.') : [
      h('div', { class: 'row' }, button('Contact landlord', async () => {
        if (needLogin()) return;
        const cid = await run(db.rpc('androva_start_conversation', { p_property_id: p.id }));
        location.hash = '#/messages/' + cid;
      }, 'primary'), button('Save property', () => save(p.id))),
      h('details', {}, h('summary', {}, 'Report listing'), form([
        choose('Reason', 'reason', [['scam_fraud', 'Scam or fraud'], ['incorrect_information', 'Incorrect information'], ['unavailable', 'No longer available'], ['duplicate', 'Duplicate'], ['misleading_photos', 'Misleading photos'], ['other', 'Other']]),
        field('Details', 'explanation', { type: 'textarea', maxlength: 1000 })
      ], 'Send report', async (f, el) => {
        if (needLogin()) return;
        await run(db.from('property_reports').insert({ reporter_id: state.user.id, property_id: p.id, ...f }));
        el.reset(); toast('Report sent');
      }))
    ])];
}

const listingFields = p => [
  field('Title', 'title', { required: true, maxlength: 120, value: p.title }),
  field('Description', 'description', { type: 'textarea', required: true, maxlength: 4000, value: p.description }),
  choose('Category', 'category', CATEGORIES.map(c => [c, c]), p.category),
  choose('Rent or sale', 'listing_type', [['rent', 'Rent'], ['sale', 'Sale']], p.listing_type),
  field('Price (MWK)', 'price', { type: 'number', required: true, min: 1, value: p.price }),
  field('District', 'district', { required: true, value: p.district }),
  field('Area', 'area', { required: true, value: p.area }),
  field('Bedrooms (optional)', 'bedrooms', { type: 'number', min: 0, step: 1, value: p.bedrooms }),
  field('Bathrooms (optional)', 'bathrooms', { type: 'number', min: 0, step: 1, value: p.bathrooms })
];
const clean = f => {
  for (const k of ['title', 'description', 'district', 'area']) if (!(f[k] = f[k].trim())) throw new Error('Fill in the ' + k);
  return { ...f, price: Number(f.price), bedrooms: f.bedrooms === '' ? null : Number(f.bedrooms), bathrooms: f.bathrooms === '' ? null : Number(f.bathrooms) };
};

export async function listingForm(id) {
  if (needLogin()) return [];
  const p = id ? await run(db.from('properties').select('*').eq('id', id).eq('owner_id', state.user.id).maybeSingle()) : {};
  if (!p) return [note('You can only edit your own listings.')];
  return [h('div', { class: 'narrow' }, h('h1', {}, id ? 'Edit listing' : 'New listing'),
    note(id ? '' : 'Your listing is saved as a draft. It is not visible to others yet, and photo upload is not available yet.'),
    form(listingFields(p), id ? 'Save changes' : 'Save draft', async f => {
      const row = clean(f);
      await run(id ? db.from('properties').update(row).eq('id', id) : db.from('properties').insert({ ...row, owner_id: state.user.id }));
      toast(id ? 'Changes saved' : 'Draft saved'); location.hash = '#/listings';
    }))];
}

export async function myListings() {
  if (needLogin()) return [];
  const rows = await run(db.from('properties').select('*').eq('owner_id', state.user.id).order('created_at', { ascending: false }));
  return [h('div', { class: 'narrow' }, h('h1', {}, 'My listings'), h('a', { class: 'btn primary', href: '#/new' }, 'New listing'),
    rows.length ? rows.map(p => h('div', { class: 'card' }, h('h3', {}, p.title), h('div', {}, money(p.price)), note(`${place(p)}. Status: ${p.status}`),
      h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/property/' + p.id }, 'View'), h('a', { class: 'btn', href: '#/edit/' + p.id }, 'Edit')))) : note('You have no listings yet.'))];
}

export async function saved() {
  if (needLogin()) return [];
  const rows = await run(db.from('saved_properties').select(`property_id, properties(${SELECT})`).eq('user_id', state.user.id));
  return [h('h1', {}, 'Saved properties'), rows.length ? h('div', { class: 'grid' }, rows.map(r => h('div', {},
    r.properties ? card(r.properties) : note('This listing is no longer available.'),
    button('Remove', async e => {
      const item = e.currentTarget.parentElement;
      await run(db.from('saved_properties').delete().eq('user_id', state.user.id).eq('property_id', r.property_id));
      item.remove(); toast('Removed');
    })))) : note('Nothing saved yet. Tap Save on a listing.')];
}

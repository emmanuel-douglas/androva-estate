/**
 * data.js - demo data and the data-access layer.
 *
 * The UI only talks to the functions exported here. They are all async, so each
 * body can later be swapped for a Supabase query without changing ui.js.
 * Every property, owner, agent and conversation below is fictional.
 */

import { supabase } from './supabase.js';

// Temporary connection test. Remove it once real queries are in place.
supabase.from('Properties')
  .select('id')
  .limit(1)
  .then(({ data, error }) => {
    if (error) {
      console.error('Androva connection failed:', error);
    } else {
      console.log('Androva connected:', data);
    }
  });

export const CATEGORIES = ['Land', 'Houses', 'Apartments', 'Shops'];
export const LISTING_TYPES = { rent: 'For Rent', sale: 'For Sale' };
export const ACCOUNT_TYPES = ['Property Seeker', 'Landlord', 'Agent', 'Business'];
export const LISTING_STATUSES = { draft: 'Draft', ready: 'Ready to publish', closed: 'Rented or sold' };
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/* ---------- Demo dataset ---------- */

// [title, price, area, city, category, type, featured, verified, date, ownerName, ownerType, features, description]
const SEED = [
  ['Modern Three-Bedroom House', 450000, 'Area 49', 'Lilongwe', 'Houses', 'rent', true, true, '2026-12-18', 'Thoko Demo', 'Landlord', ['3 bedrooms', '2 bathrooms', 'Fenced yard', 'Water tank'], 'A bright family house with a fitted kitchen and a walled garden.'],
  ['Two-Bedroom Apartment near City Centre', 320000, 'Area 3', 'Lilongwe', 'Apartments', 'rent', false, true, '2026-12-15', 'Sample Homes Agency', 'Agent', ['2 bedrooms', '1 bathroom', 'Parking', 'Prepaid power'], 'First-floor apartment a short drive from offices and shops.'],
  ['Family Home with Large Garden', 185000000, 'Nyambadwe', 'Blantyre', 'Houses', 'sale', true, false, '2026-12-20', 'Chikondi Demo', 'Landlord', ['4 bedrooms', '2 bathrooms', 'Garage', 'Fruit trees'], 'A spacious home on a generous plot in a quiet neighbourhood.'],
  ['Corner Shop on Busy Road', 600000, 'Limbe', 'Blantyre', 'Shops', 'rent', false, true, '2026-11-28', 'Demo Retail Properties', 'Business', ['60 square metres', 'Storeroom', 'Roller shutter'], 'Street-facing retail space with steady foot traffic.'],
  ['Serviced Residential Plot', 14500000, 'Area 47', 'Lilongwe', 'Land', 'sale', true, false, '2026-12-10', 'Sample Land Agency', 'Agent', ['900 square metres', 'Road access', 'Power nearby'], 'Level plot ready for building. Confirm title documents before any payment.'],
  ['One-Bedroom Flat for Students', 95000, 'Luwinga', 'Mzuzu', 'Apartments', 'rent', false, false, '2026-12-05', 'Mphatso Demo', 'Landlord', ['1 bedroom', 'Shared parking', 'Borehole water'], 'Simple, secure flat close to the university area.'],
  ['Hillside House with Views', 98000000, 'Katoto', 'Mzuzu', 'Houses', 'sale', false, true, '2026-11-12', 'Northern Demo Estates', 'Agent', ['3 bedrooms', 'Veranda', 'Servant quarters'], 'Brick house with a wide veranda looking over the valley.'],
  ['Farmland beside the Main Road', 22000000, 'Chamama Road', 'Kasungu', 'Land', 'sale', false, false, '2026-12-21', 'Yamikani Demo', 'Landlord', ['4 hectares', 'Seasonal stream', 'Road frontage'], 'Open agricultural land suited to maize or soya.'],
  ['Affordable Two-Bedroom House', 120000, 'Chilanga', 'Kasungu', 'Houses', 'rent', false, false, '2026-10-30', 'Tamanda Demo', 'Landlord', ['2 bedrooms', 'Outdoor kitchen', 'Fenced'], 'A tidy starter home within walking distance of the market.'],
  ['Garden Apartment near the Plateau', 210000, 'Chikanda', 'Zomba', 'Apartments', 'rent', true, true, '2026-12-12', 'Plateau Sample Agency', 'Agent', ['2 bedrooms', 'Small garden', 'Parking'], 'Cool, leafy ground-floor apartment near Zomba Plateau.'],
  ['Trading Centre Shop Unit', 28000000, 'Matawale', 'Zomba', 'Shops', 'sale', false, false, '2026-11-20', 'Demo Traders Ltd', 'Business', ['45 square metres', 'Two entrances'], 'Compact shop unit in a growing trading centre.'],
  ['Lakeside Road Building Plot', 9800000, 'Area 25', 'Lilongwe', 'Land', 'sale', false, true, '2026-12-22', 'Sample Land Agency', 'Agent', ['600 square metres', 'Water point nearby'], 'An affordable plot in a fast-growing residential area.']
];

const DEMO_PROPERTIES = SEED.map((row, i) => {
  const [title, price, area, city, category, listingType, featured, verified, createdAt, name, accountType, features, description] = row;
  return Object.freeze({
    id: `property-${String(i + 1).padStart(3, '0')}`,
    title, price, currency: 'MWK', area, city, country: 'Malawi',
    location: `${area}, ${city}`,
    category, listingType, featured, verified, images: [],
    description: `${description} Fictional demonstration property.`,
    features, owner: { name, accountType }, createdAt, isLocal: false
  });
});

const DEMO_CONVERSATIONS = [
  { id: 'c1', name: 'Thoko Demo', propertyId: 'property-001', messages: [
    { mine: true, text: 'Hello, is the house in Area 49 still available?', time: '09:12' },
    { mine: false, text: 'Yes, it is. When would you like to view it?', time: '09:30' }] },
  { id: 'c2', name: 'Sample Land Agency', propertyId: 'property-005', messages: [
    { mine: false, text: 'We can share the plot map at a viewing.', time: 'Mon' }] },
  { id: 'c3', name: 'Plateau Sample Agency', propertyId: 'property-010', messages: [] }
];

const DEMO_NOTICES = [
  { id: 'n1', title: 'Welcome to Androva Estate', body: 'This is a demonstration. Properties and people shown are fictional.' },
  { id: 'n2', title: 'Stay safe', body: 'Never pay a deposit before viewing a property and checking its documents.' }
];

/* ---------- Safe LocalStorage (non-sensitive data only) ---------- */

const PREFIX = 'androva:';

function read(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(PREFIX + key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

/** Returns false when the browser refuses to save (private mode, full storage). */
function write(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const readList = (key) => {
  const list = read(key, []);
  return Array.isArray(list) ? list : [];
};

/* ---------- Session-only data (lost on reload, by design) ---------- */

const sessionPhotos = new Map();   // listing id -> File[] (first file is primary)
const sessionPhotoUrls = new Map(); // listing id -> object URL[]
const sessionContacts = new Map(); // listing id -> contact string (personal data: never stored)

function releaseUrls(id) {
  (sessionPhotoUrls.get(id) || []).forEach((url) => URL.revokeObjectURL(url));
  sessionPhotoUrls.delete(id);
}

/** Supabase Storage goes here later: upload each file and return public URLs. */
function storePhotos(id, files) {
  releaseUrls(id);
  sessionPhotos.set(id, [...files]);
  sessionPhotoUrls.set(id, files.map((file) => URL.createObjectURL(file)));
}

export const getListingPhotoFiles = (id) => [...(sessionPhotos.get(id) || [])];
export const getListingContact = (id) => sessionContacts.get(id) || '';

/** Checks the file's first bytes, so a renamed file is not accepted as a photo. */
export async function validateImage(file) {
  if (!IMAGE_TYPES.includes(file.type)) return `${file.name}: use a JPEG, PNG or WebP image.`;
  if (file.size > MAX_IMAGE_BYTES) return `${file.name}: larger than 2 MB. Choose a smaller photo.`;
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const text = String.fromCharCode(...b);
  const isJpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const isPng = b[0] === 0x89 && text.slice(1, 4) === 'PNG';
  const isWebp = text.startsWith('RIFF') && text.slice(8, 12) === 'WEBP';
  return isJpeg || isPng || isWebp ? '' : `${file.name}: this file is not a valid image.`;
}

/* ---------- Properties ---------- */

/** Demo listings created on this device. Trust flags are always forced off. */
function localListings() {
  return readList('listings')
    .filter((p) => p && typeof p.id === 'string' && CATEGORIES.includes(p.category))
    .map((p) => ({
      ...p,
      features: Array.isArray(p.features) ? p.features : [],
      images: sessionPhotoUrls.get(p.id) || [],
      verified: false, featured: false, isLocal: true
    }));
}

/** Public marketplace results. Local drafts are not published, so are excluded. */
export async function getProperties() {
  return [...DEMO_PROPERTIES];
}

export async function getPropertyById(id) {
  return [...DEMO_PROPERTIES, ...localListings()].find((p) => p.id === id) || null;
}

export async function getPropertiesByIds(ids) {
  const all = [...DEMO_PROPERTIES, ...localListings()];
  return ids.map((id) => all.find((p) => p.id === id)).filter(Boolean);
}

/** "New" means listed within 14 days of the most recent listing. */
function isNew(property) {
  const newest = Math.max(...DEMO_PROPERTIES.map((p) => Date.parse(p.createdAt)));
  return newest - Date.parse(property.createdAt) <= 14 * 86400000;
}

export async function searchProperties(filters = {}) {
  const { q = '', view = 'all', type = '', listing = '', min = '', max = '', verified = '', featured = '', sort = 'latest' } = filters;
  const words = q.toLowerCase().split(/\s+/).filter((w) => w && !['in', 'for', 'a', 'the'].includes(w));
  const views = {
    sale: (p) => p.listingType === 'sale',
    rent: (p) => p.listingType === 'rent',
    featured: (p) => p.featured,
    verified: (p) => p.verified,
    new: isNew
  };
  const results = (await getProperties()).filter((p) => {
    const haystack = `${p.title} ${p.location} ${p.country} ${p.category} ${LISTING_TYPES[p.listingType]}`.toLowerCase();
    return words.every((w) => haystack.includes(w))
      && (!views[view] || views[view](p))
      && (!type || p.category === type)
      && (!listing || p.listingType === listing)
      && (min === '' || p.price >= Number(min))
      && (max === '' || p.price <= Number(max))
      && (!verified || p.verified)
      && (!featured || p.featured);
  });
  const sorters = {
    latest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price
  };
  return results.sort(sorters[sort] || sorters.latest);
}

export const getFeaturedProperties = () => searchProperties({ view: 'featured' });
export const getVerifiedProperties = () => searchProperties({ view: 'verified' });

export async function getRelatedProperties(property) {
  const all = await getProperties();
  const score = (p) => (p.city === property.city ? 2 : 0) + (p.category === property.category ? 1 : 0);
  return all.filter((p) => p.id !== property.id && score(p) > 0)
    .sort((a, b) => score(b) - score(a)).slice(0, 4);
}

/* ---------- Demo listing management ---------- */

export async function getMyListings() {
  return localListings().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Creates (no id) or updates a demo listing. Contact and photos stay in memory. */
export async function saveListing(input, files, id = '') {
  const list = readList('listings');
  const existing = id ? list.find((p) => p.id === id) : null;
  if (id && !existing) throw new Error('That listing no longer exists.');

  const now = new Date().toISOString();
  const listingId = existing ? existing.id : `local-${Date.now().toString(36)}`;
  const record = {
    id: listingId,
    title: input.title, description: input.description,
    category: input.category, listingType: input.listingType,
    price: Number(input.price), currency: 'MWK',
    country: input.country, city: input.city, area: input.area,
    location: `${input.area}, ${input.city}`,
    features: input.features,
    owner: { name: input.ownerName, accountType: 'Demo account' },
    status: existing?.status || 'draft',
    createdAt: existing?.createdAt || now.slice(0, 10),
    updatedAt: now
  };
  const next = existing ? list.map((p) => (p.id === listingId ? record : p)) : [...list, record];
  if (!write('listings', next)) throw new Error('This browser blocked saving. Turn off private browsing and try again.');

  sessionContacts.set(listingId, input.contact);
  storePhotos(listingId, files);
  return record;
}

export async function setListingStatus(id, status) {
  if (!LISTING_STATUSES[status]) throw new Error('Unknown status.');
  const next = readList('listings').map((p) => (p.id === id ? { ...p, status } : p));
  if (!write('listings', next)) throw new Error('This browser blocked saving.');
}

export async function deleteListing(id) {
  if (!write('listings', readList('listings').filter((p) => p.id !== id))) {
    throw new Error('This browser blocked saving.');
  }
  releaseUrls(id);
  sessionPhotos.delete(id);
  sessionContacts.delete(id);
  write('saved', readList('saved').filter((x) => x !== id));
  write('recent', readList('recent').filter((x) => x !== id));
}

/* ---------- Saved, recently viewed, preferences ---------- */

export const getSavedIds = () => readList('saved');
export const isSaved = (id) => getSavedIds().includes(id);

/** Returns the new saved state. */
export function toggleSaved(id) {
  const saved = getSavedIds();
  const next = saved.includes(id) ? saved.filter((x) => x !== id) : [id, ...saved];
  if (!write('saved', next)) throw new Error('This browser blocked saving.');
  return next.includes(id);
}

export const getRecentIds = () => readList('recent');
export const addRecent = (id) => write('recent', [id, ...getRecentIds().filter((x) => x !== id)].slice(0, 8));
export const clearRecent = () => write('recent', []);

export const getAccountType = () => {
  const type = read('accountType', '');
  return ACCOUNT_TYPES.includes(type) ? type : ACCOUNT_TYPES[0];
};
export const setAccountType = (type) => write('accountType', type);

export const getNotificationPrefs = () => ({ newListings: true, priceChanges: true, messages: true, ...read('notifyPrefs', {}) });
export const setNotificationPrefs = (prefs) => write('notifyPrefs', prefs);

export const getNotices = () => DEMO_NOTICES.filter((n) => !readList('dismissed').includes(n.id));
export const dismissNotice = (id) => write('dismissed', [...readList('dismissed'), id]);

/* ---------- Services that need a backend ---------- */

export async function getProfile() {
  return { name: 'Demo Visitor', accountType: getAccountType() };
}

export async function getConversations() {
  return DEMO_CONVERSATIONS;
}

const unavailable = (message) => async () => { throw new Error(message); };

export const signIn = unavailable('Live authentication is unavailable in this version. You have not been signed in.');
export const signUp = unavailable('Live authentication is unavailable in this version. No account was created.');
export const resetPassword = unavailable('Password reset is unavailable in this version. No email was sent.');
export const sendMessage = unavailable('Not sent. Live messaging needs a backend, which is not connected yet.');

/**
 * data.js - the data-access layer.
 *
 * Public listings are read from the Supabase table "Properties".
 * Drafts, saved items, recently viewed and preferences stay on this device.
 * Accounts, publishing and messaging are NOT connected to Supabase yet.
 */

import { supabase } from './supabase.js';

export const CATEGORIES = ['Land', 'Houses', 'Apartments', 'Shops'];
export const LISTING_TYPES = { rent: 'For Rent', sale: 'For Sale' };
export const ACCOUNT_TYPES = ['Property Seeker', 'Landlord', 'Agent', 'Business'];
export const LISTING_STATUSES = { draft: 'Draft', ready: 'Ready to publish', closed: 'Rented or sold' };
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/* ---------- Sample content (messaging and notices have no backend yet) ---------- */

const DEMO_CONVERSATIONS = [
  { id: 'c1', name: 'Thoko Demo', propertyId: 'property-001', messages: [
    { mine: true, text: 'Hello, is the house in Area 49 still available?', time: '09:12' },
    { mine: false, text: 'Yes, it is. When would you like to view it?', time: '09:30' }] },
  { id: 'c2', name: 'Sample Land Agency', propertyId: 'property-005', messages: [
    { mine: false, text: 'We can share the plot map at a viewing.', time: 'Mon' }] },
  { id: 'c3', name: 'Plateau Sample Agency', propertyId: 'property-010', messages: [] }
];

const DEMO_NOTICES = [
  { id: 'n1', title: 'Welcome to Androva Estate', body: 'Listings are being added. Messaging and accounts are not available yet.' },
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

/** A list of ID strings. Corrupted or unexpected values are ignored. */
const readList = (key) => {
  const list = read(key, []);
  return Array.isArray(list) ? [...new Set(list.filter((x) => typeof x === 'string'))] : [];
};

/** Raw draft records saved on this device. */
const readDrafts = () => {
  const list = read('listings', []);
  return Array.isArray(list) ? list.filter((p) => p && typeof p.id === 'string') : [];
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

/* ---------- Database row -> frontend property ---------- */

const text = (value) => (typeof value === 'string' ? value.trim() : '');

/** Accepts a jsonb array (or a JSON string of one) and returns clean strings. */
function textList(value) {
  let list = value;
  if (typeof list === 'string') {
    try { list = JSON.parse(list); } catch { return []; }
  }
  return Array.isArray(list) ? list.map(text).filter(Boolean) : [];
}

/** "house", "Houses" and "HOUSES" all become "Houses". Unknown values are kept. */
function normalizeCategory(value) {
  const clean = text(value);
  const singular = (word) => word.toLowerCase().replace(/s$/, '');
  return CATEGORIES.find((c) => singular(c) === singular(clean)) || clean;
}

function mapProperty(row) {
  const city = text(row.city);
  const area = text(row.area);
  const price = Number(row.Price);
  // Only web addresses are used as photos. No photo means ui.js draws an illustration.
  const images = [...new Set([...textList(row.image_urls), text(row.Image_url)])]
    .filter((url) => /^https?:\/\//i.test(url));
  const createdAt = text(row.created_at);

  return {
    id: String(row.id),
    title: text(row.title) || 'Untitled property',
    description: text(row.description) || 'No description provided.',
    price: Number.isFinite(price) && price > 0 ? price : 0, // 0 means "not given"
    currency: 'MWK',
    location: text(row.location) || [area, city].filter(Boolean).join(', ') || 'Location not given',
    category: normalizeCategory(row.category),
    listingType: /sale|sell/i.test(text(row.listing_type)) ? 'sale' : 'rent',
    city,
    area,
    country: text(row.country) || 'Malawi',
    features: textList(row.features),
    featured: row.featured === true,
    verified: row.verified === true,
    images,
    owner: {
      name: text(row.owner_name) || 'Owner not specified',
      accountType: text(row.owner_type) || 'Not specified'
    },
    createdAt,
    updatedAt: text(row.updated_at) || createdAt,
    status: text(row.status),
    isLocal: false
  };
}

/* ---------- Supabase requests ---------- */

const REQUEST_TIMEOUT_MS = 15000;
const CACHE_MS = 30000; // the public list is reused for 30 seconds
let cache = null;       // { time, promise }

/** A query for publicly visible rows only. */
const readyRows = () => supabase.from('Properties').select('*').eq('status', 'ready');

/** Runs a query, gives up after 15 seconds and returns mapped properties. */
async function run(query) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const { data, error } = await query.abortSignal(controller.signal);
    if (error) throw new Error(error.message || 'Unknown database error');
    return (data || []).map(mapProperty);
  } catch (error) {
    console.error('Androva could not load properties:', error.message);
    throw error; // ui.js shows its "Try again" state
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- Properties ---------- */

/** Drafts created on this device. Trust flags are always forced off. */
function localListings() {
  return readDrafts()
    .filter((p) => CATEGORIES.includes(p.category))
    .map((p) => ({
      ...p,
      features: Array.isArray(p.features) ? p.features : [],
      owner: {
        name: p.owner?.name || 'Owner not specified',
        accountType: p.owner?.accountType || 'Not specified'
      },
      images: sessionPhotoUrls.get(p.id) || [],
      verified: false, featured: false, isLocal: true
    }));
}

/**
 * All published properties, newest first. Homepage sections and search share
 * one request. A failed request is not cached, so "Try again" really retries.
 * Supabase returns at most 1000 rows by default.
 */
export async function getProperties() {
  if (!cache || Date.now() - cache.time > CACHE_MS) {
    const entry = { time: Date.now() };
    entry.promise = run(readyRows().order('created_at', { ascending: false }))
      .catch((error) => {
        if (cache === entry) cache = null;
        throw error;
      });
    cache = entry;
  }
  return [...(await cache.promise)];
}

/** Database IDs are positive whole numbers. */
const isDatabaseId = (id) => /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));

export async function getPropertyById(id) {
  const key = String(id);
  const local = localListings().find((p) => p.id === key);
  if (local) return local;
  if (!isDatabaseId(key)) return null;
  const rows = await run(readyRows().eq('id', Number(key)));
  return rows[0] || null;
}

/** Used by Saved and Recently viewed. Keeps the order of the IDs given. */
export async function getPropertiesByIds(ids) {
  const keys = (Array.isArray(ids) ? ids : []).map(String);
  if (!keys.length) return [];
  const numbers = keys.filter(isDatabaseId).map(Number);
  const remote = numbers.length ? await run(readyRows().in('id', numbers)) : [];
  const all = [...remote, ...localListings()];
  return keys.map((key) => all.find((p) => p.id === key)).filter(Boolean);
}

/** "New" means created in the past 14 days (5 minutes allowed for phone clocks). */
function isNew(property) {
  const age = Date.now() - Date.parse(property.createdAt);
  return age >= -5 * 60000 && age <= 14 * 86400000; // an invalid date gives false
}

const time = (p) => Date.parse(p.createdAt) || 0;

export async function searchProperties(filters = {}) {
  const { q = '', view = 'all', type = '', listing = '', min = '', max = '', verified = '', featured = '', sort = 'latest' } = filters;
  const words = String(q).toLowerCase().split(/\s+/).filter((w) => w && !['in', 'for', 'a', 'the'].includes(w));
  const views = {
    sale: (p) => p.listingType === 'sale',
    rent: (p) => p.listingType === 'rent',
    featured: (p) => p.featured,
    verified: (p) => p.verified,
    new: isNew
  };
  const results = (await getProperties()).filter((p) => {
    const haystack = `${p.title} ${p.location} ${p.area} ${p.city} ${p.country} ${p.category} ${LISTING_TYPES[p.listingType]}`.toLowerCase();
    return words.every((w) => haystack.includes(w))
      && (!views[view] || views[view](p))
      && (!type || p.category === type)
      && (!listing || p.listingType === listing)
      && (min === '' || (p.price > 0 && p.price >= Number(min)))
      && (max === '' || (p.price > 0 && p.price <= Number(max)))
      && (!verified || p.verified)
      && (!featured || p.featured);
  });
  // Properties without a price go last when sorting by price.
  const sorters = {
    latest: (a, b) => time(b) - time(a),
    'price-asc': (a, b) => (a.price || Infinity) - (b.price || Infinity),
    'price-desc': (a, b) => b.price - a.price
  };
  return results.sort(sorters[sort] || sorters.latest);
}

export const getFeaturedProperties = () => searchProperties({ view: 'featured' });
export const getVerifiedProperties = () => searchProperties({ view: 'verified' });

export async function getRelatedProperties(property) {
  const all = await getProperties();
  const score = (p) => (property.city && p.city === property.city ? 2 : 0) + (p.category === property.category ? 1 : 0);
  return all.filter((p) => p.id !== property.id && score(p) > 0)
    .sort((a, b) => score(b) - score(a)).slice(0, 4);
}

/* ---------- Local drafts (saved on this device, NOT published to Supabase) ---------- */

export async function getMyListings() {
  return localListings().sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

/** Creates (no id) or updates a local draft. Contact and photos stay in memory. */
export async function saveListing(input, files, id = '') {
  const list = readDrafts();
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
  const next = readDrafts().map((p) => (p.id === id ? { ...p, status } : p));
  if (!write('listings', next)) throw new Error('This browser blocked saving.');
}

export async function deleteListing(id) {
  if (!write('listings', readDrafts().filter((p) => p.id !== id))) {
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

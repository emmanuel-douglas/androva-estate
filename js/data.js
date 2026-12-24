// Every database and storage operation. Nothing here ever returns sample data.
import { getClient, AppError } from './supabase.js';
import { STORAGE_BUCKET } from './config.js';

const TABLE = 'Properties';
export const PAGE_SIZE = 12;
export const MAX_IMAGES = 8;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

// Must match the "published" rule in sql/setup.sql.
const PUBLIC_STATUS = 'status.is.null,status.ilike.active,status.ilike.available,status.ilike.published';

function unwrap({ data, error }) {
  if (error) throw error;
  return data;
}

const publicQuery = (db, columns = '*', options) => db.from(TABLE).select(columns, options).or(PUBLIC_STATUS);

export async function fetchHomeList(kind) {
  const db = await getClient();
  let query = publicQuery(db).order('created_at', { ascending: false }).limit(6);
  if (kind === 'featured') query = query.eq('featured', true);
  if (kind === 'verified') query = query.eq('verified', true);
  return unwrap(await query);
}

// Removes characters that have a special meaning inside PostgREST filters.
const clean = (text) => String(text || '').replace(/[,()"\\%*:]/g, ' ').trim().slice(0, 80);

export async function searchProperties(filters, page = 0) {
  const db = await getClient();
  let query = publicQuery(db, '*', { count: 'exact' });
  const q = clean(filters.q);
  if (q) query = query.or(['title', 'description', 'location', 'city', 'area'].map((c) => `${c}.ilike.%${q}%`).join(','));
  const place = clean(filters.location);
  if (place) query = query.or(`location.ilike.%${place}%,area.ilike.%${place}%`);
  const city = clean(filters.city);
  if (city) query = query.ilike('city', `%${city}%`);
  const category = clean(filters.category);
  if (category) query = query.ilike('category', `${category}%`);
  if (filters.type === 'rent') query = query.ilike('listing_type', '%rent%');
  if (filters.type === 'sale') query = query.ilike('listing_type', '%sale%');
  if (filters.min !== '' && filters.min != null && Number(filters.min) >= 0) query = query.gte('Price', Number(filters.min));
  if (filters.max !== '' && filters.max != null && Number(filters.max) >= 0) query = query.lte('Price', Number(filters.max));
  if (filters.featured === '1') query = query.eq('featured', true);
  if (filters.verified === '1') query = query.eq('verified', true);

  if (filters.sort === 'price-asc') query = query.order('Price', { ascending: true, nullsFirst: false });
  else if (filters.sort === 'price-desc') query = query.order('Price', { ascending: false, nullsFirst: false });
  else query = query.order('created_at', { ascending: false });
  query = query.order('id', { ascending: true }).range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

  const { data, error, count } = await query;
  if (error) throw error;
  return { rows: data, count };
}

const BAD_ID = '22P02'; // Postgres: text is not a valid id of this type

export async function fetchProperty(id) {
  const db = await getClient();
  const { data, error } = await db.from(TABLE).select('*').eq('id', id).maybeSingle();
  if (error) {
    if (error.code === BAD_ID) return null;
    throw error;
  }
  return data;
}

/** Published properties for a list of IDs, returned in the same order as the IDs. */
export async function fetchByIds(ids) {
  if (!ids.length) return [];
  const db = await getClient();
  const rows = unwrap(await publicQuery(db).in('id', ids));
  const byId = new Map(rows.map((row) => [String(row.id), row]));
  return ids.map((id) => byId.get(String(id))).filter(Boolean);
}

export async function fetchContact(id) {
  const db = await getClient();
  return unwrap(await db.from('property_contacts').select('phone,whatsapp,email').eq('property_id', id).maybeSingle());
}

export async function fetchMyProperties() {
  const db = await getClient();
  const { session } = unwrap(await db.auth.getSession());
  if (!session) throw new AppError('Sign in to see your listings.');
  const links = unwrap(await db.from('property_owners').select('property_id').eq('user_id', session.user.id));
  if (!links.length) return [];
  return unwrap(await db.from(TABLE).select('*')
    .in('id', links.map((l) => l.property_id))
    .order('updated_at', { ascending: false, nullsFirst: false }));
}

export async function createProperty(payload, contact) {
  const db = await getClient();
  return unwrap(await db.rpc('create_property', { payload, contact }));
}

export async function updateProperty(id, payload, contact) {
  const db = await getClient();
  return unwrap(await db.rpc('update_property', { p_id: String(id), payload, contact }));
}

export async function setStatus(id, status) {
  const db = await getClient();
  return unwrap(await db.rpc('set_property_status', { p_id: String(id), p_status: status }));
}

export async function deleteProperty(id) {
  const db = await getClient();
  return unwrap(await db.rpc('delete_property', { p_id: String(id) }));
}

export function validateImage(file) {
  if (!IMAGE_TYPES[file.type]) return `${file.name} is not a JPG, PNG or WebP image.`;
  if (file.size > MAX_IMAGE_BYTES) return `${file.name} is larger than 5 MB.`;
  return '';
}

/** Uploads one file at a time. If any upload fails, the earlier ones are removed. */
export async function uploadImages(files, onProgress) {
  const db = await getClient();
  const { session } = unwrap(await db.auth.getSession());
  if (!session) throw new AppError('Your session ended. Sign in again.');
  const bucket = db.storage.from(STORAGE_BUCKET);
  const urls = [];
  try {
    for (const [index, file] of files.entries()) {
      onProgress(index, files.length);
      const path = `${session.user.id}/${crypto.randomUUID()}.${IMAGE_TYPES[file.type]}`;
      unwrap(await bucket.upload(path, file, { contentType: file.type, upsert: false }));
      urls.push(bucket.getPublicUrl(path).data.publicUrl);
    }
    onProgress(files.length, files.length);
    return urls;
  } catch (error) {
    await removeImages(urls);
    throw error;
  }
}

/** Best-effort cleanup. Storage policies only allow removing your own files. */
export async function removeImages(urls) {
  const marker = `/storage/v1/object/public/${STORAGE_BUCKET}/`;
  const paths = urls.filter((u) => u.includes(marker)).map((u) => decodeURIComponent(u.split(marker)[1]));
  if (!paths.length) return;
  try {
    const db = await getClient();
    await db.storage.from(STORAGE_BUCKET).remove(paths);
  } catch { /* an orphaned file is harmless */ }
}

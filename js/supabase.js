// Creates the single Supabase client used by the whole app.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const LIBRARY = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
let clientPromise = null;

export class AppError extends Error {}

function isPrivateKey(key) {
  if (key.startsWith('sb_secret_')) return true;
  try {
    const body = key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(body)).role === 'service_role';
  } catch { return false; }
}

export function getClient() {
  if (!clientPromise) {
    clientPromise = (async () => {
      if (!SUPABASE_URL || !SUPABASE_KEY) {
        throw new AppError('Supabase is not connected yet. Add the project URL and publishable key to js/config.js.');
      }
      if (isPrivateKey(SUPABASE_KEY)) {
        throw new AppError('js/config.js contains a secret key. Replace it with the publishable key and rotate the secret key now.');
      }
      const { createClient } = await import(LIBRARY);
      return createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true }
      });
    })();
    clientPromise.catch(() => { clientPromise = null; });
  }
  return clientPromise;
}

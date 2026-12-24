// Saved and recently viewed property IDs, kept on this device only.
const SAVED = 'androva.saved';
const RECENT = 'androva.recent';

function read(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value.map(String) : [];
  } catch { return []; }
}

function write(key, ids) {
  try { localStorage.setItem(key, JSON.stringify(ids)); return true; }
  catch { return false; }
}

export const getSaved = () => read(SAVED);
export const isSaved = (id) => read(SAVED).includes(String(id));
export const removeSaved = (ids) => write(SAVED, read(SAVED).filter((x) => !ids.includes(x)));

/** Returns the new saved state, or null if this browser blocks storage. */
export function toggleSaved(id) {
  const key = String(id);
  const list = read(SAVED);
  const saved = !list.includes(key);
  const next = saved ? [key, ...list] : list.filter((x) => x !== key);
  return write(SAVED, next) ? saved : null;
}

export const getRecent = () => read(RECENT);
export const addRecent = (id) => write(RECENT, [String(id), ...read(RECENT).filter((x) => x !== String(id))].slice(0, 20));
export const clearRecent = () => write(RECENT, []);

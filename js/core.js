import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const configured = SUPABASE_URL.startsWith('https://') && !SUPABASE_KEY.startsWith('PASTE');

// Refuse to run with a secret key.
export function isSecretKey(key) {
  if (key.startsWith('sb_secret_')) return true;
  try { return JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; }
  catch { return false; }
}

export let db = null;
export const state = { user: null };
export async function connect() {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  db = createClient(SUPABASE_URL, SUPABASE_KEY);
}

// DOM builder: user content only ever goes in as text, never as HTML.
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.dataset.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter(k => k != null && k !== false));
  if (el.dataset.value !== undefined) el.value = el.dataset.value;
  return el;
}

export function toast(message) {
  const box = document.getElementById('toast');
  box.replaceChildren(h('span', {}, message));
  clearTimeout(toast.t);
  toast.t = setTimeout(() => box.replaceChildren(), 4500);
}

// Unwraps a Supabase result, throwing on error.
export async function run(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

// Runs a button or form action once, with a visible error if it fails.
export async function act(button, fn) {
  if (button) button.disabled = true;
  try { await fn(); }
  catch (e) { console.error(e); toast(e.message || 'That did not work. Try again.'); }
  finally { if (button) button.disabled = false; }
}

export const button = (label, fn, cls) =>
  h('button', { type: 'button', class: cls, onclick: e => act(e.currentTarget, () => fn(e)) }, label);

export function form(fields, submit, onSubmit) {
  const btn = h('button', { class: 'primary' }, submit);
  return h('form', { onsubmit: e => {
    e.preventDefault();
    const el = e.currentTarget;
    act(btn, () => onSubmit(Object.fromEntries(new FormData(el)), el));
  } }, fields, btn);
}

export const field = (label, name, attrs = {}) =>
  h('label', {}, label, h(attrs.type === 'textarea' ? 'textarea' : 'input', { name, ...attrs, type: attrs.type === 'textarea' ? null : attrs.type }));

export const choose = (label, name, options, value) =>
  h('label', {}, label, h('select', { name, value }, options.map(([v, t]) => h('option', { value: v }, t))));

export const note = text => h('p', { class: 'note' }, text);
export const when = d => new Date(d).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
export const money = n => 'MWK ' + Number(n).toLocaleString('en-US');

export function needLogin() {
  if (state.user) return false;
  location.hash = '#/login';
  return true;
}

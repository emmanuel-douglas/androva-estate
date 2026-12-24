// Real Supabase Authentication: session state and the account screens.
import { getClient } from './supabase.js';
import { h, field, friendlyError, skeletons, errorState, toast } from './ui.js';

let session = null;
let startPromise = null;
const listeners = new Set();

export const onAuth = (fn) => listeners.add(fn);
export const getUser = () => session?.user || null;
const baseUrl = () => location.origin + location.pathname;

/** Restores the saved session once. Rejects (and can be retried) if Supabase is unreachable. */
export function ready() {
  if (!startPromise) {
    startPromise = (async () => {
      const db = await getClient();
      const { data, error } = await db.auth.getSession();
      if (error) throw error;
      session = data.session;
      db.auth.onAuthStateChange((event, next) => {
        const changed = next?.user?.id !== session?.user?.id;
        session = next;
        // Deferred: Supabase calls must not run inside this callback.
        setTimeout(() => {
          if (event === 'PASSWORD_RECOVERY') location.hash = '#/reset';
          listeners.forEach((fn) => fn(event, changed));
        }, 0);
      });
      return session;
    })();
    startPromise.catch(() => { startPromise = null; });
  }
  return startPromise;
}

export async function signOut() {
  const db = await getClient();
  const { error } = await db.auth.signOut();
  if (error) throw error;
  session = null;
  listeners.forEach((fn) => fn('SIGNED_OUT', true));
}

export async function updateAccount(data) {
  const db = await getClient();
  const result = await db.auth.updateUser({ data });
  if (result.error) throw result.error;
  session = { ...session, user: result.data.user };
}

/** Runs render() for signed-in users, otherwise sends them to sign in. */
export async function requireUser(root, render) {
  root.replaceChildren(skeletons.form());
  try {
    await ready();
  } catch (error) {
    if (root.isConnected) root.replaceChildren(errorState(error, () => requireUser(root, render)));
    return;
  }
  if (!root.isConnected) return;
  if (!getUser()) {
    location.replace(`#/signin?next=${encodeURIComponent(location.hash.slice(1))}`);
    return;
  }
  render(getUser());
}

function authForm(root, { title, intro, fields, button, submit, links }) {
  const message = h('p', { class: 'form-message', role: 'status' });
  const action = h('button', { type: 'submit', class: 'btn btn-block' }, button);
  const form = h('form', { class: 'panel narrow' }, h('h1', {}, title), intro && h('p', {}, intro), fields, action, message, links);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    action.disabled = true;
    action.textContent = 'Please wait';
    message.textContent = '';
    message.className = 'form-message';
    try {
      const note = await submit(Object.fromEntries(new FormData(form)), await getClient());
      if (note) { message.textContent = note; message.classList.add('ok'); }
    } catch (error) {
      message.textContent = friendlyError(error);
      message.classList.add('bad');
    } finally {
      action.disabled = false;
      action.textContent = button;
    }
  });
  root.replaceChildren(form);
}

const email = () => field('Email', h('input', { type: 'email', name: 'email', required: true, autocomplete: 'email' }));
const password = (label, auto) => field(label, h('input', { type: 'password', name: 'password', required: true, minlength: 8, autocomplete: auto }), auto === 'new-password' && 'At least 8 characters');
const link = (href, text) => h('p', {}, h('a', { href }, text));

export function signInView(root, params) {
  const next = params.get('next');
  const target = next && next.startsWith('/') ? `#${next}` : '#/profile';
  ready().then(() => { if (root.isConnected && getUser()) location.replace(target); }).catch(() => {});
  authForm(root, {
    title: 'Sign in',
    fields: [email(), password('Password', 'current-password')],
    button: 'Sign in',
    links: [link('#/reset', 'Forgot your password?'), link('#/signup', 'Create an account')],
    submit: async (values, db) => {
      await ready();
      const { data, error } = await db.auth.signInWithPassword({ email: values.email, password: values.password });
      if (error) throw error;
      session = data.session;
      location.hash = target;
    }
  });
}

export function signUpView(root) {
  authForm(root, {
    title: 'Create an account',
    fields: [
      field('Full name', h('input', { name: 'full_name', required: true, maxlength: 80, autocomplete: 'name' })),
      email(), password('Password', 'new-password'),
      field('I want to', h('select', { name: 'account_type' },
        h('option', { value: 'seeker' }, 'Find a property'),
        h('option', { value: 'landlord' }, 'List my property'),
        h('option', { value: 'agent' }, 'List properties as an agent'))),
      h('p', { class: 'fine' }, 'By creating an account you agree to the ', h('a', { href: '#/terms' }, 'terms'), ' and ', h('a', { href: '#/privacy' }, 'privacy policy'), '.')
    ],
    button: 'Create account',
    links: link('#/signin', 'I already have an account'),
    submit: async (values, db) => {
      await ready();
      const { data, error } = await db.auth.signUp({
        email: values.email,
        password: values.password,
        options: { emailRedirectTo: baseUrl(), data: { full_name: values.full_name.trim(), account_type: values.account_type } }
      });
      if (error) throw error;
      if (data.session) { session = data.session; location.hash = '#/profile'; return ''; }
      return 'Check your email for a confirmation link. If this address already has an account, sign in instead.';
    }
  });
}

export async function resetView(root) {
  root.replaceChildren(skeletons.form());
  try { await ready(); }
  catch (error) {
    if (root.isConnected) root.replaceChildren(errorState(error, () => resetView(root)));
    return;
  }
  if (!root.isConnected) return;
  if (getUser()) {
    authForm(root, {
      title: 'Set a new password',
      fields: password('New password', 'new-password'),
      button: 'Save password',
      submit: async (values, db) => {
        const { error } = await db.auth.updateUser({ password: values.password });
        if (error) throw error;
        toast('Password saved');
        location.hash = '#/profile';
      }
    });
    return;
  }
  authForm(root, {
    title: 'Reset your password',
    intro: 'We will email you a reset link. Open it in this same browser.',
    fields: email(),
    button: 'Send reset link',
    links: link('#/signin', 'Back to sign in'),
    submit: async (values, db) => {
      const { error } = await db.auth.resetPasswordForEmail(values.email, { redirectTo: `${baseUrl()}?flow=recovery` });
      if (error) throw error;
      return 'If that address has an account, a reset link is on its way.';
    }
  });
}

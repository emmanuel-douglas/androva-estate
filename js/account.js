import { db, state, h, run, button, form, field, choose, note, when, toast, needLogin } from './core.js';

export const applyTheme = t => {
  const dark = t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
};

export function login(mode = 'in') {
  const box = h('div', { class: 'narrow' });
  const email = field('Email', 'email', { type: 'email', required: true, autocomplete: 'email' });
  const password = (label = 'Password') => field(label, 'password', { type: 'password', required: true, minlength: 8, autocomplete: mode === 'in' ? 'current-password' : 'new-password' });
  const code = () => field('Code from your email', 'token', { required: true, inputmode: 'numeric', autocomplete: 'one-time-code' });
  const show = (title, ...content) => box.replaceChildren(h('h1', {}, title), ...content);
  const done = () => { location.hash = '#/profile'; };

  const verify = address => show('Check your email', note(`Enter the code sent to ${address}, or tap the link in the email.`),
    form([code()], 'Verify email', async f => {
      await run(db.auth.verifyOtp({ email: address, token: f.token.trim(), type: 'email' })); done();
    }),
    button('Send a new code', async () => { await run(db.auth.resend({ type: 'signup', email: address })); toast('Code sent'); }));

  if (mode === 'up') show('Create account', form([email, password()], 'Register', async f => {
    const data = await run(db.auth.signUp({ email: f.email, password: f.password, options: { emailRedirectTo: location.origin + location.pathname } }));
    data.session ? done() : verify(f.email);
  }), h('p', {}, h('a', { href: '#/login' }, 'I already have an account')));
  else if (mode === 'reset') show('Reset password', form([email], 'Send code', async f => {
    await run(db.auth.resetPasswordForEmail(f.email));
    show('Choose a new password', form([code(), password('New password')], 'Change password', async g => {
      await run(db.auth.verifyOtp({ email: f.email, token: g.token.trim(), type: 'recovery' }));
      await run(db.auth.updateUser({ password: g.password }));
      toast('Password changed'); done();
    }));
  }));
  else show('Log in', form([email, password()], 'Log in', async f => {
    const { error } = await db.auth.signInWithPassword(f);
    if (error?.code === 'email_not_confirmed') return verify(f.email);
    if (error) throw error;
    done();
  }), h('p', {}, h('a', { href: '#/register' }, 'Create account')), h('p', {}, h('a', { href: '#/reset' }, 'Forgot password?')));
  return [box];
}

export async function profile() {
  if (needLogin()) return [];
  const id = state.user.id;
  const [p, s, moderator] = await Promise.all([
    run(db.from('profiles').select('*').eq('id', id).single()),
    run(db.from('user_settings').select('theme').eq('user_id', id).maybeSingle()),
    db.rpc('androva_is_moderator').then(r => r.data === true)
  ]);
  const links = [['My listings', '#/listings'], ['New listing', '#/new'], ['Saved properties', '#/saved'], ['Community posts', '#/community'], ['Notifications', '#/notifications']];
  if (moderator) links.push(['Moderation', '#/admin']);
  return [h('div', { class: 'narrow' }, h('h1', {}, 'Androva Studio'), note(state.user.email),
    h('div', { class: 'row' }, links.map(([t, href]) => h('a', { class: 'btn', href }, t))),
    h('h2', {}, 'Profile'),
    form([
      field('First name', 'first_name', { maxlength: 60, value: p.first_name }), field('Last name', 'last_name', { maxlength: 60, value: p.last_name }),
      field('Location', 'location', { maxlength: 80, value: p.location }), field('Bio', 'bio', { type: 'textarea', maxlength: 500, value: p.bio })
    ], 'Save profile', async f => { await run(db.from('profiles').update(f).eq('id', id)); toast('Profile saved'); }),
    h('h2', {}, 'Settings'),
    form([choose('Theme', 'theme', [['system', 'Match my phone'], ['light', 'Light'], ['dark', 'Dark']], s?.theme || 'system')], 'Save theme', async f => {
      await run(db.from('user_settings').update(f).eq('user_id', id));
      localStorage.setItem('theme', f.theme); applyTheme(f.theme); toast('Theme saved');
    }),
    h('p', {}, `Your account is ${p.is_private ? 'private' : 'public'}.`),
    button(p.is_private ? 'Make account public' : 'Make account private', async () => {
      await run(db.rpc('androva_set_profile_private', { p_private: !p.is_private }));
      dispatchEvent(new Event('hashchange'));
    }),
    h('div', { class: 'row' }, button('Log out', async () => { await run(db.auth.signOut()); location.hash = '#/'; })))];
}

// The database checks moderator access itself; this screen only displays it.
export async function admin() {
  if (needLogin()) return [];
  const reports = await run(db.rpc('androva_moderation_queue'));
  return [h('div', { class: 'narrow' }, h('h1', {}, 'Community reports'),
    reports.length ? reports.map(r => h('div', { class: 'card' }, h('strong', {}, r.reason), note(`${when(r.created_at)}. Status: ${r.status}`),
      form([
        choose('Decision', 'decision', [['needs_review', 'Needs review'], ['dismissed', 'Dismissed'], ['action_taken', 'Action taken']]),
        field('Note', 'note', { required: true, maxlength: 1000 })
      ], 'Record decision', async (f, el) => {
        await run(db.rpc('androva_record_report_decision', { p_report_id: r.id, p_decision: f.decision, p_note: f.note }));
        el.reset(); toast('Decision recorded');
      }))) : note('No reports.'))];
}

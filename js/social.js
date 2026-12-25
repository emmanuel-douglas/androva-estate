import { db, state, h, run, button, form, field, note, when, toast, needLogin } from './core.js';

const who = id => id === state.user.id ? 'You' : 'Member ' + id.slice(0, 4);
const reload = () => dispatchEvent(new Event('hashchange'));

export async function community() {
  if (needLogin()) return [];
  const me = state.user.id;
  const [posts, follows, saves, requests] = await Promise.all([
    run(db.from('community_posts').select('*, community_likes(user_id), community_comments(id, author_id, body, created_at)').order('created_at', { ascending: false }).limit(30)),
    run(db.from('community_follows').select('following_id').eq('follower_id', me)),
    run(db.from('community_saved_posts').select('post_id').eq('user_id', me)),
    run(db.from('community_follow_requests').select('requester_id').eq('recipient_id', me).eq('status', 'pending'))
  ]);
  const following = new Set(follows.map(f => f.following_id));
  const savedIds = new Set(saves.map(s => s.post_id));

  const post = p => {
    const liked = p.community_likes.some(l => l.user_id === me);
    const mine = p.author_id === me;
    return h('article', { class: 'card' },
      h('strong', {}, who(p.author_id)), h('div', { class: 'meta' }, when(p.created_at)),
      h('p', { class: 'body' }, p.body),
      h('div', { class: 'row' },
        button(`${liked ? 'Liked' : 'Like'} (${p.community_likes.length})`, async () => {
          const t = db.from('community_likes');
          await run(liked ? t.delete().eq('post_id', p.id).eq('user_id', me) : t.insert({ post_id: p.id, user_id: me }));
          reload();
        }),
        button(savedIds.has(p.id) ? 'Unsave' : 'Save', async () => {
          const t = db.from('community_saved_posts');
          await run(savedIds.has(p.id) ? t.delete().eq('post_id', p.id).eq('user_id', me) : t.insert({ post_id: p.id, user_id: me }));
          reload();
        }),
        button('Share', async () => {
          if (navigator.share) await navigator.share({ text: p.body }).catch(() => {});
          else { await navigator.clipboard.writeText(p.body); toast('Copied'); }
        }),
        mine ? button('Delete', async () => {
          if (!confirm('Delete this post?')) return;
          await run(db.from('community_posts').delete().eq('id', p.id)); reload();
        }) : button(following.has(p.author_id) ? 'Unfollow' : 'Follow', async () => {
          if (following.has(p.author_id)) await run(db.rpc('androva_unfollow_user', { p_user: p.author_id }));
          else if (await run(db.rpc('androva_follow_user', { p_user: p.author_id })) === 'requested') return toast('Follow request sent');
          reload();
        })),
      h('details', {}, h('summary', {}, `Comments (${p.community_comments.length})`),
        p.community_comments.sort((a, b) => a.created_at.localeCompare(b.created_at)).map(c => h('p', { class: 'body' }, h('strong', {}, who(c.author_id) + ': '), c.body)),
        form([field('Add a comment', 'body', { required: true, maxlength: 2000 })], 'Comment', async f => {
          await run(db.from('community_comments').insert({ post_id: p.id, author_id: me, body: f.body.trim() })); reload();
        })));
  };

  return [h('div', { class: 'narrow' }, h('h1', {}, 'Community'),
    requests.map(r => h('div', { class: 'card' }, who(r.requester_id) + ' wants to follow you', h('div', { class: 'row' },
      [['Accept', true], ['Decline', false]].map(([label, yes]) => button(label, async () => {
        await run(db.rpc('androva_respond_follow', { p_requester: r.requester_id, p_accept: yes })); reload();
      }))))),
    form([field('New post', 'body', { type: 'textarea', required: true, maxlength: 4000 })], 'Post', async f => {
      await run(db.from('community_posts').insert({ author_id: me, body: f.body.trim() })); reload();
    }),
    h('h2', {}, 'Feed'), posts.length ? posts.map(post) : note('No posts yet. Write the first one.'))];
}

export async function messages(id) {
  if (needLogin()) return [];
  if (id) return chat(id);
  const rows = await run(db.from('conversations').select('id, created_at, properties(title)').order('created_at', { ascending: false }));
  return [h('div', { class: 'narrow' }, h('h1', {}, 'Messages'),
    rows.length ? rows.map(c => h('div', { class: 'card' }, h('a', { href: '#/messages/' + c.id }, c.properties?.title || 'Conversation'), h('div', { class: 'meta' }, 'Started ' + when(c.created_at))))
      : note('No conversations yet. Open a listing and tap Contact landlord.'))];
}

async function chat(id) {
  const log = h('div');
  let shown = '';
  const load = async () => {
    const rows = (await run(db.from('messages').select('*').eq('conversation_id', id).order('created_at', { ascending: false }).limit(200))).reverse();
    const key = rows.map(r => r.id).join();
    if (key === shown && log.childNodes.length) return;
    shown = key;
    log.replaceChildren(...(rows.length ? rows.map(m => h('div', { class: 'bubble' + (m.sender_id === state.user.id ? ' mine' : '') }, m.body, h('div', { class: 'meta' }, when(m.created_at)))) : [note('No messages yet. Say hello.')]));
    log.lastChild.scrollIntoView?.({ block: 'end' });
  };
  await load();
  const here = location.hash;
  const timer = setInterval(() => {
    if (location.hash !== here || !state.user) return clearInterval(timer);
    if (!document.hidden) load().catch(console.error);
  }, 5000);
  return [h('div', { class: 'narrow' }, h('a', { href: '#/messages' }, 'All conversations'), log,
    form([field('Message', 'body', { required: true, maxlength: 4000, autocomplete: 'off' })], 'Send', async (f, el) => {
      if (!f.body.trim()) return;
      await run(db.from('messages').insert({ conversation_id: id, sender_id: state.user.id, body: f.body.trim() }));
      el.reset(); await load();
    }))];
}

export async function notifications() {
  if (needLogin()) return [];
  const rows = await run(db.from('notifications').select('*').order('created_at', { ascending: false }).limit(50));
  return [h('div', { class: 'narrow' }, h('h1', {}, 'Notifications'),
    rows.some(n => !n.is_read) && button('Mark all as read', async () => { await run(db.rpc('androva_mark_notifications_read')); reload(); }),
    rows.length ? rows.map(n => h('div', { class: 'card' + (n.is_read ? '' : ' unread') },
      h('strong', {}, n.title), h('div', {}, n.body || ''), h('div', { class: 'meta' }, when(n.created_at)),
      h('div', { class: 'row' }, n.link?.startsWith('#/') && h('a', { class: 'btn', href: n.link }, 'Open'),
        button(n.is_read ? 'Mark unread' : 'Mark read', async () => {
          await run(db.rpc('androva_set_notification_read', { p_notification_id: n.id, p_is_read: !n.is_read })); reload();
        })))) : note('You have no notifications.'))];
}

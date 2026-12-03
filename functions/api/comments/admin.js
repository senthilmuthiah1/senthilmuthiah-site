// Moderation page: https://senthilmuthiah.com/api/comments/admin
// Log in with any username and the ADMIN_PASSWORD you set in Cloudflare.
import { ensureSchema, escapeHtml } from '../../_lib/comments.js';

async function sha(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function authorised(request, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const h = request.headers.get('Authorization') || '';
  if (!h.startsWith('Basic ')) return false;
  let decoded = '';
  try {
    decoded = atob(h.slice(6));
  } catch {
    return false;
  }
  const password = decoded.slice(decoded.indexOf(':') + 1);
  return (await sha(password)) === (await sha(env.ADMIN_PASSWORD));
}

function askLogin() {
  return new Response('Login required.', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="Blog comments", charset="UTF-8"', 'Cache-Control': 'no-store' },
  });
}

function card(c, titles) {
  const post = escapeHtml(c.post);
  const reply = c.is_author ? '' : `
    <details><summary>Reply as author</summary>
      <form method="post">
        <input type="hidden" name="action" value="reply"><input type="hidden" name="id" value="${c.id}">
        <textarea name="body" rows="4" required placeholder="Your reply (also approves this comment)"></textarea>
        <button>Post reply</button>
      </form>
    </details>`;
  return `<article class="c ${c.approved ? '' : 'pending'}">
    <div class="meta"><strong>${escapeHtml(c.name)}</strong>${c.is_author ? ' <span class="badge">you</span>' : ''}
      ${c.email ? ` · <a href="mailto:${escapeHtml(c.email)}">${escapeHtml(c.email)}</a>` : ''}
      · ${escapeHtml(c.created_at.replace('T', ' ').replace('Z', ' UTC'))}
      · <a href="/blog/${post}/#comments" target="_blank">${escapeHtml(titles[c.post] || c.post)}</a></div>
    <p class="body">${escapeHtml(c.body)}</p>
    <div class="actions">
      ${c.approved ? '' : `<form method="post"><input type="hidden" name="action" value="approve"><input type="hidden" name="id" value="${c.id}"><button class="ok">Approve</button></form>`}
      <form method="post" onsubmit="return confirm('Delete this comment permanently?')"><input type="hidden" name="action" value="delete"><input type="hidden" name="id" value="${c.id}"><button class="del">Delete</button></form>
    </div>
    ${reply}
  </article>`;
}

export async function onRequestGet({ request, env }) {
  if (!(await authorised(request, env))) return askLogin();
  if (!env.DB) return new Response('D1 database binding "DB" is missing.', { status: 500 });
  await ensureSchema(env.DB);
  const pending = (await env.DB.prepare('SELECT * FROM comments WHERE approved = 0 ORDER BY created_at DESC LIMIT 200').all()).results;
  const recent = (await env.DB.prepare('SELECT * FROM comments WHERE approved = 1 ORDER BY created_at DESC LIMIT 30').all()).results;
  const titles = {};
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Comments (${pending.length} pending)</title>
<style>
body{font:16px/1.5 system-ui,sans-serif;max-width:46rem;margin:0 auto;padding:16px;background:#F5F7FA;color:#12202E}
h1{font-size:22px}h2{font-size:18px;margin-top:32px}
.c{background:#fff;border:1px solid #DCE2E9;border-radius:12px;padding:14px 16px;margin:12px 0}
.c.pending{border-left:4px solid #E0A100}.meta{font-size:14px;color:#4A5B6B}.body{white-space:pre-line;margin:8px 0}
.actions{display:flex;gap:8px}button{padding:8px 14px;border-radius:8px;border:1px solid #1F5FBF;background:#fff;color:#1F5FBF;font-weight:600;cursor:pointer}
button.ok{background:#1F5FBF;color:#fff}button.del{border-color:#B3261E;color:#B3261E}
textarea{width:100%;box-sizing:border-box;margin:8px 0;padding:8px;border-radius:8px;border:1px solid #DCE2E9;font:inherit}
.badge{background:#1F5FBF;color:#fff;border-radius:999px;padding:1px 8px;font-size:12px}summary{cursor:pointer;color:#1F5FBF;margin-top:8px}
</style></head><body>
<h1>Blog comments</h1>
<h2>Waiting for approval (${pending.length})</h2>
${pending.length ? pending.map((c) => card(c, titles)).join('') : '<p>Nothing waiting. 👍</p>'}
<h2>Recently published</h2>
${recent.map((c) => card(c, titles)).join('') || '<p>No comments yet.</p>'}
</body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export async function onRequestPost({ request, env }) {
  if (!(await authorised(request, env))) return askLogin();
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  if (origin !== url.origin) return new Response('Not allowed.', { status: 403 });
  await ensureSchema(env.DB);

  const form = await request.formData();
  const action = form.get('action');
  const id = Number(form.get('id'));
  if (!Number.isInteger(id) || id <= 0) return new Response('Bad id.', { status: 400 });

  if (action === 'approve') {
    await env.DB.prepare('UPDATE comments SET approved = 1 WHERE id = ?').bind(id).run();
  } else if (action === 'delete') {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM comments WHERE parent_id = ?').bind(id),
      env.DB.prepare('DELETE FROM comments WHERE id = ?').bind(id),
    ]);
  } else if (action === 'reply') {
    const body = String(form.get('body') || '').trim().slice(0, 5000);
    const parent = await env.DB.prepare('SELECT post FROM comments WHERE id = ?').bind(id).first();
    if (body && parent) {
      await env.DB.batch([
        env.DB.prepare('UPDATE comments SET approved = 1 WHERE id = ?').bind(id),
        env.DB.prepare('INSERT INTO comments (post, parent_id, name, body, approved, is_author) VALUES (?, ?, ?, ?, 1, 1)')
          .bind(parent.post, id, env.AUTHOR_NAME || 'Senthil Muthiah', body),
      ]);
    }
  }
  return Response.redirect(`${url.origin}/api/comments/admin`, 303);
}

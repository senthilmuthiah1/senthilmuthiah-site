// Public comments API.
//   GET  /api/comments?post=<slug>  → approved comments for a post
//   POST /api/comments              → new comment (saved as pending until you approve it)
import { ensureSchema, json, hashIp, notify, SLUG_RE } from '../../_lib/comments.js';

const LIMITS = { name: 60, email: 120, body: 3000, linksMax: 2, perHour: 5 };

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'Comments are not set up yet.' }, 503);
  const post = new URL(request.url).searchParams.get('post') || '';
  if (!SLUG_RE.test(post)) return json({ error: 'Invalid post.' }, 400);
  await ensureSchema(env.DB);
  const { results } = await env.DB
    .prepare(`SELECT id, parent_id, name, body, is_author, created_at
              FROM comments WHERE post = ? AND approved = 1
              ORDER BY created_at ASC, id ASC LIMIT 500`)
    .bind(post)
    .all();
  return json({ comments: results }, 200, { 'Cache-Control': 'public, max-age=30' });
}

export async function onRequestPost({ request, env, waitUntil }) {
  if (!env.DB) return json({ error: 'Comments are not set up yet.' }, 503);

  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return json({ error: 'Not allowed.' }, 403);

  let data;
  try {
    data = await request.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }

  const post = String(data.post || '');
  const name = String(data.name || '').trim();
  const email = String(data.email || '').trim();
  const body = String(data.body || '').trim();
  const title = String(data.title || '').slice(0, 200);

  // Spam traps: hidden field must stay empty, and the form must have been open a few seconds.
  if (data.website) return json({ ok: true, pending: true });
  if (Number(data.elapsed) < 3000) return json({ error: 'Please take a moment before posting.' }, 400);

  if (!SLUG_RE.test(post)) return json({ error: 'Invalid post.' }, 400);
  if (!name || name.length > LIMITS.name) return json({ error: 'Please enter your name (up to 60 characters).' }, 400);
  if (email && (email.length > LIMITS.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return json({ error: 'That email address does not look right.' }, 400);
  }
  if (body.length < 3 || body.length > LIMITS.body) return json({ error: 'Comment must be 3 to 3000 characters.' }, 400);
  if ((body.match(/https?:\/\//gi) || []).length > LIMITS.linksMax) {
    return json({ error: 'Please include no more than 2 links.' }, 400);
  }

  await ensureSchema(env.DB);
  const ipHash = await hashIp(request, env);
  const recent = await env.DB
    .prepare(`SELECT COUNT(*) AS n FROM comments
              WHERE ip_hash = ? AND created_at > strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 hour')`)
    .bind(ipHash)
    .first();
  if (recent && recent.n >= LIMITS.perHour) {
    return json({ error: 'Too many comments from your connection. Please try again later.' }, 429);
  }

  await env.DB
    .prepare('INSERT INTO comments (post, name, email, body, ip_hash) VALUES (?, ?, ?, ?, ?)')
    .bind(post, name, email || null, body, ipHash)
    .run();

  const site = new URL(request.url).origin;
  waitUntil(
    notify(
      env,
      `New blog comment: ${title || post}`,
      `${name}${email ? ` <${email}>` : ''} commented on ${site}/blog/${post}/\n\n${body}\n\nApprove or delete: ${site}/api/comments/admin`,
    ),
  );

  return json({ ok: true, pending: true });
}

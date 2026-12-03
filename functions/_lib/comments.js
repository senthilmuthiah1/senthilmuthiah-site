// Shared helpers for blog comments (Cloudflare D1 database bound as "DB").

let schemaReady = false;

export async function ensureSchema(db) {
  if (schemaReady) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post TEXT NOT NULL,
      parent_id INTEGER,
      name TEXT NOT NULL,
      email TEXT,
      body TEXT NOT NULL,
      approved INTEGER NOT NULL DEFAULT 0,
      is_author INTEGER NOT NULL DEFAULT 0,
      ip_hash TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
    )`),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_comments_post ON comments (post, approved)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_comments_ip ON comments (ip_hash, created_at)'),
  ]);
  schemaReady = true;
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
  });
}

export async function hashIp(request, env) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const salt = env.ADMIN_PASSWORD || 'comments';
  const data = new TextEncoder().encode(`${salt}:${ip}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Email alert through Resend (free). Skipped quietly if RESEND_API_KEY or NOTIFY_EMAIL is not set.
export async function notify(env, subject, text) {
  if (!env.RESEND_API_KEY || !env.NOTIFY_EMAIL) return;
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.NOTIFY_FROM || 'Blog comments <onboarding@resend.dev>',
        to: [env.NOTIFY_EMAIL],
        subject,
        text,
      }),
    });
  } catch (e) {
    console.log('notify failed', e);
  }
}

export const SLUG_RE = /^[a-z0-9][a-z0-9\-\/]{0,199}$/;

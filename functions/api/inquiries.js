const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });

const REPO = 'DMH563/demahe-crankshaft';
const ID_PATTERN = /^\d{10,16}-[a-z0-9]{4,12}$/;

async function isAdmin(request) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.replace(/^Bearer\s+/i, '').trim();
  if (!token) return false;
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'demahe-admin'
      }
    });
    if (!res.ok) return false;
    const data = await res.json();
    return !!(data.permissions && data.permissions.push);
  } catch (e) {
    return false;
  }
}

async function listKeys(store, prefix) {
  const keys = [];
  let cursor;
  for (let page = 0; page < 20; page++) {
    const listed = await store.list({ prefix, cursor, limit: 1000 });
    (listed.keys || []).forEach((k) => keys.push(k.name));
    if (listed.list_complete !== false || !listed.cursor) break;
    cursor = listed.cursor;
  }
  return keys;
}

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(request))) return json({ error: 'unauthorized' }, 401);

  const store = env.HOT_STATS;
  if (!store) return json({ error: 'KV not configured' }, 500);

  const url = new URL(request.url);
  const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || '200', 10) || 200, 1), 500);

  let keys = [];
  let readKeys = [];
  let repliedKeys = [];
  try {
    [keys, readKeys, repliedKeys] = await Promise.all([
      listKeys(store, 'inquiry/'),
      listKeys(store, 'read/'),
      listKeys(store, 'replied/')
    ]);
  } catch (e) {
    return json({ error: 'read failed' }, 500);
  }

  const readSet = new Set(readKeys.map((k) => k.replace(/^read\//, '')));
  const repliedSet = new Set(repliedKeys.map((k) => k.replace(/^replied\//, '')));

  const items = (await Promise.all(
    keys.map(async (key) => {
      try {
        const rec = await store.get(key, { type: 'json' });
        if (!rec) return null;
        const id = key.replace(/^inquiry\//, '');
        return { id, ...rec, read: readSet.has(id), replied: repliedSet.has(id) };
      } catch (e) {
        return null;
      }
    })
  )).filter(Boolean);

  items.sort((a, b) => String(b.received_at || '').localeCompare(String(a.received_at || '')));

  const unread = items.filter((it) => !it.read).length;
  const replied = items.filter((it) => it.replied).length;
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const monthIso = monthStart.toISOString();
  const thisMonth = items.filter((it) => String(it.received_at || '') >= monthIso).length;

  return json({
    updated: new Date().toISOString(),
    total: items.length,
    unread,
    replied,
    thisMonth,
    items: items.slice(0, limit)
  });
}

export async function onRequestPost({ request, env }) {
  if (!(await isAdmin(request))) return json({ error: 'unauthorized' }, 401);

  const store = env.HOT_STATS;
  if (!store) return json({ error: 'KV not configured' }, 500);

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'Invalid JSON' }, 400);
  }

  const action = String(body.action || '');
  const ids = (Array.isArray(body.ids) ? body.ids : [body.id]).filter((id) => ID_PATTERN.test(String(id || '')));
  if (ids.length === 0) return json({ error: 'Invalid id' }, 400);
  if (ids.length > 100) return json({ error: 'Too many ids' }, 400);

  for (const id of ids) {
    if (action === 'read') {
      await store.put(`read/${id}`, '1');
    } else if (action === 'unread') {
      await store.delete(`read/${id}`);
    } else if (action === 'replied') {
      await store.put(`replied/${id}`, '1');
      await store.put(`read/${id}`, '1');
    } else if (action === 'unreplied') {
      await store.delete(`replied/${id}`);
    } else if (action === 'delete') {
      await store.delete(`inquiry/${id}`);
      await store.delete(`read/${id}`);
      await store.delete(`replied/${id}`);
    } else {
      return json({ error: 'Unknown action' }, 400);
    }
  }

  return json({ ok: true, affected: ids.length });
}

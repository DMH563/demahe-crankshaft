import { getStore } from '@netlify/blobs';

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });

const today = () => new Date().toISOString().slice(0, 10);

function trimDaily(daily) {
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  Object.keys(daily).forEach((day) => {
    if (day < cutoff) delete daily[day];
  });
}

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let body;
  try {
    body = await req.json();
  } catch (e) {
    return json({ error: 'Invalid JSON' }, 400);
  }

  const slug = String(body.slug || '').trim().slice(0, 120);
  if (!slug) return json({ error: 'Missing product slug' }, 400);

  const type = body.type === 'quote' ? 'quotes' : 'views';
  const store = getStore('hot-products');
  const key = `stats/${slug}`;

  let stats = null;
  try {
    stats = await store.get(key, { type: 'json' });
  } catch (e) {
    stats = null;
  }

  if (!stats) stats = { views: 0, quotes: 0, daily: {} };
  if (!stats.daily) stats.daily = {};

  stats[type] = (stats[type] || 0) + 1;

  const day = today();
  if (!stats.daily[day]) stats.daily[day] = { views: 0, quotes: 0 };
  stats.daily[day][type] = (stats.daily[day][type] || 0) + 1;

  if (body.name) stats.name = String(body.name).slice(0, 160);
  if (body.brand) stats.brand = String(body.brand).slice(0, 60);
  stats.updated = new Date().toISOString();

  trimDaily(stats.daily);

  await store.setJSON(key, stats);

  return json({ ok: true });
};

export const config = { path: '/api/track' };

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });

const dayKey = (offsetDays) =>
  new Date(Date.now() - offsetDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

function sumRange(daily, fromOffset, toOffset, field) {
  let total = 0;
  for (let i = fromOffset; i <= toOffset; i++) {
    const entry = daily[dayKey(i)];
    if (entry) total += entry[field] || 0;
  }
  return total;
}

function trendOf(daily) {
  const recent = sumRange(daily, 0, 2, 'views') + sumRange(daily, 0, 2, 'quotes') * 3;
  const previous = sumRange(daily, 3, 5, 'views') + sumRange(daily, 3, 5, 'quotes') * 3;
  if (previous === 0 && recent === 0) return 0;
  if (previous === 0) return 100;
  return Math.round(((recent - previous) / previous) * 100);
}

async function listAllKeys(store, prefix) {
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
  const url = new URL(request.url);
  const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || '6', 10) || 6, 1), 50);

  const store = env.HOT_STATS;
  if (!store) return json({ updated: new Date().toISOString(), total: 0, items: [] });

  let keys = [];
  try {
    keys = await listAllKeys(store, 'stats/');
  } catch (e) {
    return json({ updated: new Date().toISOString(), total: 0, items: [] });
  }

  const items = (await Promise.all(
    keys.map(async (key) => {
      try {
        const stats = await store.get(key, { type: 'json' });
        if (!stats) return null;
        return {
          slug: key.replace(/^stats\//, ''),
          name: stats.name || '',
          brand: stats.brand || '',
          views: stats.views || 0,
          quotes: stats.quotes || 0,
          daily: stats.daily || {}
        };
      } catch (e) {
        return null;
      }
    })
  )).filter(Boolean).filter((it) => it.views + it.quotes > 0);

  if (items.length === 0) {
    return json({ updated: new Date().toISOString(), total: 0, items: [] });
  }

  const maxViews = Math.max(1, ...items.map((it) => it.views));
  const maxQuotes = Math.max(1, ...items.map((it) => it.quotes));

  items.forEach((it) => {
    const score = 0.35 * (it.views / maxViews) + 0.65 * (it.quotes / maxQuotes);
    it.heat = Math.max(1, Math.round(score * 100));
    it.trend = trendOf(it.daily);
    it.level = it.heat >= 85 ? 'super' : it.heat >= 60 ? 'hot' : it.heat >= 30 ? 'potential' : 'normal';
    delete it.daily;
  });

  items.sort((a, b) => b.heat - a.heat || b.quotes - a.quotes || b.views - a.views);

  return json({
    updated: new Date().toISOString(),
    total: items.length,
    items: items.slice(0, limit)
  });
}

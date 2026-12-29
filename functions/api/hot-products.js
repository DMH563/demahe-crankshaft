const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });

const REPO = 'DMH563/demahe-crankshaft';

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

const DAY_MS = 24 * 60 * 60 * 1000;

const dayKey = (offsetDays) => new Date(Date.now() - offsetDays * DAY_MS).toISOString().slice(0, 10);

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

const monthStartMs = () => {
  const d = new Date();
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
};

const lastMonthStartMs = () => {
  const d = new Date();
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1);
};

export async function onRequestPost({ request, env }) {
  if (!(await isAdmin(request))) return json({ error: 'unauthorized' }, 401);

  const store = env.HOT_STATS;
  if (!store) return json({ error: 'KV not configured' }, 500);

  let body = {};
  try {
    body = await request.json();
  } catch (e) {
    body = {};
  }

  if (String(body.action || '') !== 'reset') return json({ error: 'Unknown action' }, 400);

  let keys = [];
  try {
    keys = await listAllKeys(store, 'stats/');
  } catch (e) {
    return json({ error: 'KV read failed' }, 500);
  }

  for (const key of keys) {
    await store.delete(key);
  }

  return json({ ok: true, removed: keys.length });
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || '50', 10) || 50, 1), 200);
  const days = Math.min(Math.max(parseInt(url.searchParams.get('days') || '90', 10) || 90, 7), 90);

  const empty = {
    updated: new Date().toISOString(),
    total: 0,
    totals: { products: 0, views: 0, quotes: 0, inquiries: 0, inquiriesMonth: 0, inquiriesLastMonth: 0, conversion: 0, conversionDelta: 0 },
    counts: { all: 0, super: 0, hot: 0, potential: 0, normal: 0 },
    series: [],
    items: []
  };

  const store = env.HOT_STATS;
  if (!store) return json(empty);

  let keys = [];
  let inquiryKeys = [];
  try {
    [keys, inquiryKeys] = await Promise.all([
      listAllKeys(store, 'stats/'),
      listAllKeys(store, 'inquiry/')
    ]);
  } catch (e) {
    return json(empty);
  }

  const monthStart = monthStartMs();
  const lastMonthStart = lastMonthStartMs();
  let inquiriesMonth = 0;
  let inquiriesLastMonth = 0;
  inquiryKeys.forEach((key) => {
    const ms = parseInt(key.replace(/^inquiry\//, '').split('-')[0], 10);
    if (!Number.isFinite(ms)) return;
    if (ms >= monthStart) inquiriesMonth++;
    else if (ms >= lastMonthStart) inquiriesLastMonth++;
  });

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
    return json({ ...empty, totals: { ...empty.totals, inquiries: inquiryKeys.length, inquiriesMonth, inquiriesLastMonth } });
  }

  const maxViews = Math.max(1, ...items.map((it) => it.views));
  const maxQuotes = Math.max(1, ...items.map((it) => it.quotes));

  items.forEach((it) => {
    const score = 0.35 * (it.views / maxViews) + 0.65 * (it.quotes / maxQuotes);
    it.heat = Math.max(1, Math.round(score * 100));
    it.trend = trendOf(it.daily);
    it.conversion = it.views > 0 ? Math.round((it.quotes / it.views) * 100) : 0;
    it.level = it.heat >= 85 ? 'super' : it.heat >= 60 ? 'hot' : it.heat >= 30 ? 'potential' : 'normal';
  });

  const counts = { all: items.length, super: 0, hot: 0, potential: 0, normal: 0 };
  items.forEach((it) => { counts[it.level] = (counts[it.level] || 0) + 1; });

  const totalViews = items.reduce((s, it) => s + it.views, 0);
  const totalQuotes = items.reduce((s, it) => s + it.quotes, 0);

  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = dayKey(i);
    let views = 0;
    let quotes = 0;
    items.forEach((it) => {
      const entry = it.daily[key];
      if (entry) {
        views += entry.views || 0;
        quotes += entry.quotes || 0;
      }
    });
    series.push({ date: key, views, quotes });
  }

  const monthKey = new Date(monthStart).toISOString().slice(0, 7);
  const lastMonthKey = new Date(lastMonthStart).toISOString().slice(0, 7);
  const quotesMonth = series.reduce((s, d) => (d.date.startsWith(monthKey) ? s + d.quotes : s), 0);
  const quotesLastMonth = series.reduce((s, d) => (d.date.startsWith(lastMonthKey) ? s + d.quotes : s), 0);
  const conversion = quotesMonth > 0 ? Math.round((inquiriesMonth / quotesMonth) * 100) : 0;
  const lastConversion = quotesLastMonth > 0 ? Math.round((inquiriesLastMonth / quotesLastMonth) * 100) : 0;

  items.sort((a, b) => b.heat - a.heat || b.quotes - a.quotes || b.views - a.views);

  return json({
    updated: new Date().toISOString(),
    total: items.length,
    totals: {
      products: items.length,
      views: totalViews,
      quotes: totalQuotes,
      inquiries: inquiryKeys.length,
      inquiriesMonth,
      inquiriesLastMonth,
      conversion,
      conversionDelta: conversion - lastConversion
    },
    counts,
    series,
    items: items.slice(0, limit).map((it) => {
      const { daily, ...rest } = it;
      return rest;
    })
  });
}

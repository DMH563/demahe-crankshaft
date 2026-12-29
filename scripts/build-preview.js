// Generates admin/preview.html — the same admin UI with embedded demo data.
// Used as a local design draft: open the file directly in a browser, no login needed.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const contentDir = path.join(root, 'content');
const adminDir = path.join(root, 'admin');

const readJSON = (p, fallback) => {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (e) {
    return fallback;
  }
};

const listJSON = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => f.endsWith('.json') && !f.startsWith('_')).sort()
    : [];

const products = listJSON(path.join(contentDir, 'products')).map((file) => {
  const data = readJSON(path.join(contentDir, 'products', file), {});
  return Object.assign({ slug: file.replace(/\.json$/, '') }, data);
});

const brands = listJSON(path.join(contentDir, 'brands')).map((file) => {
  const data = readJSON(path.join(contentDir, 'brands', file), {});
  return Object.assign({ slug: file.replace(/\.json$/, '') }, data);
});

const pages = {};
['home', 'about', 'contact', 'products'].forEach((slug) => {
  const data = readJSON(path.join(contentDir, 'pages', slug + '.json'), null);
  if (data) pages[slug] = data;
});

const settings = readJSON(path.join(contentDir, 'settings', 'global.json'), {});

/* ---------- 演示询盘 ---------- */
const now = Date.now();
const hoursAgo = (h) => new Date(now - h * 3600 * 1000).toISOString();
const inquiries = {
  updated: new Date(now).toISOString(),
  total: 7,
  unread: 3,
  replied: 2,
  thisMonth: 5,
  items: [
    {
      id: '1798530000000-a1b2c3d4', name: 'Ahmed Hassan', company: 'Al Noor Auto Parts',
      email: 'ahmed@alnoor-parts.com', phone: '+20 100 234 5678', country: 'Egypt',
      brand: 'Toyota', model: '2L / 2L-T', quantity: '50 pcs', message: 'Please quote 50 pcs of 2L crankshaft for Toyota Hilux. Need OEM number confirmation and lead time to Alexandria port.',
      received_at: hoursAgo(3), country_code: 'EG', read: false, replied: false
    },
    {
      id: '1798520000000-b2c3d4e5', name: 'Carlos Mendes', company: 'Mendes Diesel Ltda',
      email: 'carlos@mendesdiesel.com.br', phone: '+55 11 98877 6655', country: 'Brazil',
      brand: 'Mercedes-Benz', model: 'OM651', quantity: '120 pcs', message: 'We need OM651 crankshafts for Sprinter engines. Please send price for 120 units and confirm if you can supply forged version.',
      received_at: hoursAgo(9), country_code: 'BR', read: false, replied: false
    },
    {
      id: '1798510000000-c3d4e5f6', name: 'Sergey Ivanov', company: 'AutoTrade LLC',
      email: 's.ivanov@autotrade.ru', phone: '+7 916 123 4567', country: 'Russia',
      brand: 'Isuzu', model: '4JB1', quantity: '80 pcs', message: 'Looking for 4JB1 crankshafts, need 80 pcs per month on regular basis. Please quote FOB and CIF Moscow.',
      received_at: hoursAgo(26), country_code: 'RU', read: false, replied: false
    },
    {
      id: '1798490000000-d4e5f6a7', name: 'Mohammed Al Farsi', company: 'Gulf Spare Parts',
      email: 'm.alfarsi@gulfspare.ae', phone: '+971 50 123 4567', country: 'UAE',
      brand: 'Nissan', model: 'ZD30', quantity: '30 pcs', message: 'Please quote ZD30 crankshaft, 30 pcs. Need to know if it fits Patrol Y61 2005.',
      received_at: hoursAgo(30), country_code: 'AE', read: true, replied: true
    },
    {
      id: '1798460000000-e5f6a7b8', name: 'John Miller', company: 'Miller Engine Supply',
      email: 'john@millerengine.com', phone: '+1 312 555 0188', country: 'United States',
      brand: 'Ford', model: '4BT', quantity: '25 pcs', message: 'Need 25 pcs 4BT crankshaft for Cummins swap projects. Please advise core charge and shipping to Chicago.',
      received_at: hoursAgo(52), country_code: 'US', read: true, replied: false
    },
    {
      id: '1798400000000-f6a7b8c9', name: 'Rajesh Kumar', company: 'Kumar Motors',
      email: 'rajesh@kumarmotors.in', phone: '+91 98765 43210', country: 'India',
      brand: 'Mitsubishi', model: '4D56', quantity: '200 pcs', message: 'We are distributor in India, need 200 pcs 4D56 crankshafts. Please share bulk price and OEM certificate.',
      received_at: hoursAgo(74), country_code: 'IN', read: true, replied: true
    },
    {
      id: '1798300000000-a7b8c9d0', name: 'Hans Weber', company: 'Weber Motorenteile GmbH',
      email: 'h.weber@weber-motorenteile.de', phone: '+49 171 234 5678', country: 'Germany',
      brand: 'BMW', model: 'M57D30', quantity: '15 pcs', message: 'Please send technical drawing of M57D30 crankshaft and price for 15 pcs. We need material certificate EN-GJS-600.',
      received_at: hoursAgo(96), country_code: 'DE', read: true, replied: false
    }
  ]
};

/* ---------- 演示爆款数据 ---------- */
const levelOf = (heat) => (heat >= 85 ? 'super' : heat >= 60 ? 'hot' : heat >= 30 ? 'potential' : 'normal');

const ranked = products.slice(0, 18).map((p, i) => {
  const base = 1200 - i * 58;
  const views = Math.max(12, base + ((i * 37) % 90));
  const quotes = Math.max(1, Math.round(views * (0.09 - i * 0.003)));
  return { slug: p.slug, name: p.name, brand: p.brand, views, quotes };
});

const maxViews = Math.max(...ranked.map((r) => r.views), 1);
const maxQuotes = Math.max(...ranked.map((r) => r.quotes), 1);

const items = ranked.map((r, i) => {
  const score = 0.35 * (r.views / maxViews) + 0.65 * (r.quotes / maxQuotes);
  const heat = Math.max(1, Math.round(score * 100));
  const trend = i < 3 ? 18 + i * 6 : i < 8 ? 4 - i : -3 - (i % 5);
  return {
    slug: r.slug, name: r.name, brand: r.brand, views: r.views, quotes: r.quotes,
    heat, trend, conversion: Math.round((r.quotes / r.views) * 100), level: levelOf(heat)
  };
}).sort((a, b) => b.heat - a.heat);

const counts = { all: items.length, super: 0, hot: 0, potential: 0, normal: 0 };
items.forEach((it) => { counts[it.level] += 1; });

const series = [];
for (let i = 89; i >= 0; i--) {
  const d = new Date(now - i * 86400000).toISOString().slice(0, 10);
  const wave = 40 + 26 * Math.sin((89 - i) / 6) + 14 * Math.cos((89 - i) / 2.7);
  const boost = i < 7 ? 18 : 0;
  const views = Math.max(6, Math.round(wave + boost + ((i * 13) % 17)));
  series.push({ date: d, views, quotes: Math.max(0, Math.round(views * 0.11)) });
}

const hot = {
  updated: new Date(now).toISOString(),
  total: items.length,
  totals: {
    products: items.length,
    views: items.reduce((s, it) => s + it.views, 0),
    quotes: items.reduce((s, it) => s + it.quotes, 0),
    inquiries: 7,
    inquiriesMonth: 5,
    inquiriesLastMonth: 4,
    conversion: 62,
    conversionDelta: 8
  },
  counts,
  series,
  items
};

const demo = {
  data: { products, brands, pages, settings },
  inquiries,
  hot
};

const shell = fs.readFileSync(path.join(adminDir, 'index.html'), 'utf8');
const payload =
  '<script>window.DEMAHE_PREVIEW = true;window.DEMAHE_DEMO = ' +
  JSON.stringify(demo).replace(/</g, '\\u003c') +
  ';</script>';

const out = shell
  .replace('<!-- PREVIEW_DATA -->', payload)
  .replace('<title>内容管理后台 | Demahe</title>', '<title>后台设计稿预览 | Demahe</title>');

fs.writeFileSync(path.join(adminDir, 'preview.html'), out, 'utf8');
console.log('preview.html generated: ' + products.length + ' products, ' + brands.length + ' brands, ' + items.length + ' hot items');

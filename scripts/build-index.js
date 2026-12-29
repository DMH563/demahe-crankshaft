// Regenerates content/products/_index.json after every CMS commit.
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'content', 'products');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && !f.startsWith('_'));

const products = files.map((file) => {
  const data = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  return {
    slug: file.replace(/\.json$/, ''),
    brand: data.brand || '',
    name: data.name || ''
  };
});

products.sort(
  (a, b) =>
    a.brand.localeCompare(b.brand) ||
    a.name.localeCompare(b.name) ||
    a.slug.localeCompare(b.slug)
);

fs.writeFileSync(
  path.join(dir, '_index.json'),
  JSON.stringify({ products: products.map((p) => p.slug) }, null, 2),
  'utf8'
);

console.log(`Built product index with ${products.length} items.`);

// ============================================
// 生成中文 / 阿拉伯语页面与内容文件
// 用法：NODE_PATH=<jsdom所在目录> node scripts/build-i18n.js [SITE_URL]
// 输入：英文 HTML + scripts/i18n/{lang}.json + scripts/i18n/products.{lang}.json
// 输出：zh/*.html、ar/*.html、content/pages/*.{lang}.json、产品 JSON 的多语言字段
// ============================================

const fs = require('fs');
const path = require('path');

let JSDOM;
try {
    ({ JSDOM } = require('jsdom'));
} catch (e) {
    console.error('缺少 jsdom：请执行 npm i jsdom，或设置 NODE_PATH 指向已安装目录');
    process.exit(1);
}

const ROOT = path.join(__dirname, '..');
const SITE_URL = (process.argv[2] || process.env.SITE_URL || 'https://demahe-crankshaft.pages.dev').replace(/\/$/, '');
const LANGS = ['zh', 'ar'];
const PAGES = ['index.html', 'products.html', 'about.html', 'contact.html'];
const JSON_PAGES = ['home', 'about', 'contact', 'products'];

const missing = new Set();
const isEnglish = (s) => /^[\x20-\x7E]*[A-Za-z]{3}[\x20-\x7E]*$/.test(s);
const look = (dict, key) => {
    if (dict[key] != null) return dict[key];
    if (isEnglish(key)) missing.add(key);
    return null;
};

function translateHtml(html, lang, dict, page) {
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    const { NodeFilter } = dom.window;

    doc.documentElement.setAttribute('lang', lang === 'zh' ? 'zh-CN' : 'ar');
    doc.documentElement.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');

    const title = doc.title.trim();
    if (dict[title]) doc.title = dict[title];

    ['description', 'keywords'].forEach((name) => {
        const tag = doc.querySelector('meta[name="' + name + '"]');
        if (!tag) return;
        const v = (tag.getAttribute('content') || '').trim();
        if (dict[v]) tag.setAttribute('content', dict[v]);
    });

    // 含嵌套标签的整段文案
    doc.querySelectorAll('h1,h2,h3,h4,p,li,div.section-title,button,a.btn').forEach((el) => {
        const key = 'html::' + el.innerHTML.replace(/\s+/g, ' ').trim();
        if (dict[key] != null) el.innerHTML = dict[key];
    });

    // 纯文本节点
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach((node) => {
        const parent = node.parentNode ? node.parentNode.nodeName : '';
        if (parent === 'SCRIPT' || parent === 'STYLE' || parent === 'NOSCRIPT') return;
        const raw = node.textContent;
        const trimmed = raw.replace(/\s+/g, ' ').trim();
        if (!trimmed) return;
        const hit = look(dict, trimmed);
        if (hit == null) return;
        const lead = (raw.match(/^\s*/) || [''])[0];
        const tail = (raw.match(/\s*$/) || [''])[0];
        node.textContent = lead + hit + tail;
    });

    // 属性文案
    doc.querySelectorAll('[placeholder],[title],[alt]').forEach((el) => {
        ['placeholder', 'title', 'alt'].forEach((attr) => {
            const v = el.getAttribute(attr);
            if (!v) return;
            const hit = dict['attr::' + v.trim()];
            if (hit != null) el.setAttribute(attr, hit);
        });
    });

    // 子目录下的相对资源路径
    doc.querySelectorAll('[src],[href]').forEach((el) => {
        ['src', 'href'].forEach((attr) => {
            const v = el.getAttribute(attr);
            if (!v) return;
            if (/^(css|js|images|data)\//.test(v)) el.setAttribute(attr, '../' + v);
        });
    });

    // RTL 样式
    if (lang === 'ar') {
        const link = doc.createElement('link');
        link.rel = 'stylesheet';
        link.href = '../css/rtl.css';
        doc.head.appendChild(link);
    }

    // hreflang + canonical
    const urlFor = (l) => SITE_URL + (l === 'en' ? '/' : '/' + l + '/') + (page === 'index.html' ? '' : page);
    [['en', urlFor('en')], ['zh', urlFor('zh')], ['ar', urlFor('ar')], ['x-default', urlFor('en')]].forEach(([code, href]) => {
        const link = doc.createElement('link');
        link.rel = 'alternate';
        link.hreflang = code;
        link.href = href;
        doc.head.appendChild(link);
    });
    const canonical = doc.createElement('link');
    canonical.rel = 'canonical';
    canonical.href = urlFor(lang);
    doc.head.appendChild(canonical);

    return dom.serialize();
}

function translateValue(value, dict, bag) {
    if (typeof value === 'string') {
        return value
            .split(/(\n\s*\n|\n)/)
            .map((part) => {
                if (!part.trim()) return part;
                const hit = dict[part.trim()];
                if (hit == null) {
                    if (/[A-Za-z]{3,}/.test(part) && !/^(https?:|\/|images\/|tel:|mailto:|fas |fab |[a-z0-9-]+\.html$)/.test(part.trim())) {
                        bag.add(part.trim());
                    }
                    return part;
                }
                return part.replace(part.trim(), hit);
            })
            .join('');
    }
    if (Array.isArray(value)) return value.map((v) => translateValue(v, dict, bag));
    if (value && typeof value === 'object') {
        const out = {};
        Object.keys(value).forEach((k) => { out[k] = translateValue(value[k], dict, bag); });
        return out;
    }
    return value;
}

function buildPages(lang, dict) {
    const outDir = path.join(ROOT, lang);
    fs.mkdirSync(outDir, { recursive: true });
    PAGES.forEach((page) => {
        const src = fs.readFileSync(path.join(ROOT, page), 'utf8');
        fs.writeFileSync(path.join(outDir, page), translateHtml(src, lang, dict, page), 'utf8');
    });
    console.log(`  ${lang}: 已生成 ${PAGES.length} 个页面`);
}

function buildContentJson(lang, dict) {
    const bag = new Set();
    JSON_PAGES.forEach((slug) => {
        const src = path.join(ROOT, 'content', 'pages', slug + '.json');
        const data = JSON.parse(fs.readFileSync(src, 'utf8'));
        const out = translateValue(data, dict, bag);
        fs.writeFileSync(path.join(ROOT, 'content', 'pages', `${slug}.${lang}.json`), JSON.stringify(out, null, 2) + '\n', 'utf8');
    });
    console.log(`  ${lang}: 已生成 ${JSON_PAGES.length} 个内容 JSON`);
    if (bag.size) {
        console.log(`  ${lang}: 内容 JSON 未翻译 ${bag.size} 条`);
        Array.from(bag).slice(0, 12).forEach((s) => console.log('    - ' + s.slice(0, 90)));
    }
}

function buildProducts(lang) {
    const map = JSON.parse(fs.readFileSync(path.join(__dirname, 'i18n', `products.${lang}.json`), 'utf8'));
    const dir = path.join(ROOT, 'content', 'products');
    let count = 0;
    let miss = 0;
    fs.readdirSync(dir).filter((f) => f.endsWith('.json') && !f.startsWith('_')).forEach((f) => {
        const file = path.join(dir, f);
        const slug = f.replace(/\.json$/, '');
        const p = JSON.parse(fs.readFileSync(file, 'utf8'));
        const excerpt = map[slug];
        if (!excerpt) { miss++; return; }
        const base = String(p.name || '').replace(/\s*Crankshaft\s*/i, '').trim();
        p['name_' + lang] = lang === 'zh' ? `${base} 曲轴` : `عمود مرفق ${base}`;
        p['excerpt_' + lang] = excerpt;
        p['description_' + lang] = excerpt;
        fs.writeFileSync(file, JSON.stringify(p, null, 2) + '\n', 'utf8');
        count++;
    });
    console.log(`  ${lang}: 已写入 ${count} 款产品翻译${miss ? `，缺 ${miss} 条` : ''}`);
}

LANGS.forEach((lang) => {
    const dict = JSON.parse(fs.readFileSync(path.join(__dirname, 'i18n', `${lang}.json`), 'utf8'));
    console.log(`\n[${lang}]`);
    buildPages(lang, dict);
    buildContentJson(lang, dict);
    buildProducts(lang);
});

if (missing.size) {
    console.log(`\n页面中未翻译文案 ${missing.size} 条：`);
    Array.from(missing).sort().slice(0, 40).forEach((s) => console.log('  - ' + s.slice(0, 100)));
} else {
    console.log('\n页面文案已全部命中词典。');
}

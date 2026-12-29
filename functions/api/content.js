const REPO = 'DMH563/demahe-crankshaft';
const BRANCH = 'main';
const API = 'https://api.github.com';

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,90}$/;
const PAGE_SLUGS = ['home', 'about', 'contact', 'products'];
const LANGS = ['en', 'zh', 'ar'];
const IMAGE_EXT = /\.(jpe?g|png|webp|gif|svg|avif)$/i;
const MAX_JSON_BYTES = 300 * 1024;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

function tokenOf(request) {
  return (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
}

async function gh(token, path, init = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'demahe-admin',
      'Content-Type': 'application/json',
      ...(init.headers || {})
    }
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (e) {
    data = null;
  }
  return { ok: res.ok, status: res.status, data, text };
}

async function authorize(request) {
  const token = tokenOf(request);
  if (!token) return { error: json({ error: 'unauthorized' }, 401) };
  const { ok, data } = await gh(token, `/repos/${REPO}`);
  if (!ok || !data) return { error: json({ error: 'unauthorized' }, 401) };
  if (!data.permissions || !data.permissions.push) {
    return { error: json({ error: 'forbidden', message: '该 GitHub 账号没有仓库写入权限' }, 403) };
  }
  return { token, repo: data };
}

function encodeBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function resolvePath(type, slug, lang) {
  const l = LANGS.includes(lang) ? lang : 'en';
  if (type === 'product') return SLUG_PATTERN.test(slug) ? `content/products/${slug}.json` : null;
  if (type === 'brand') return SLUG_PATTERN.test(slug) ? `content/brands/${slug}.json` : null;
  if (type === 'page') {
    if (!PAGE_SLUGS.includes(slug)) return null;
    return `content/pages/${slug}${l === 'en' ? '' : '.' + l}.json`;
  }
  if (type === 'settings') {
    const s = String(slug || 'global');
    if (!/^[a-z0-9-]{2,30}$/.test(s)) return null;
    return `content/settings/${s}.json`;
  }
  return null;
}

async function fileSha(token, path) {
  const { ok, data } = await gh(token, `/repos/${REPO}/contents/${path}?ref=${BRANCH}`);
  if (!ok || !data || Array.isArray(data)) return null;
  return data.sha || null;
}

async function putFile(token, path, contentBase64, message, sha) {
  const body = { message, content: contentBase64, branch: BRANCH };
  if (sha) body.sha = sha;
  return gh(token, `/repos/${REPO}/contents/${path}`, { method: 'PUT', body: JSON.stringify(body) });
}

async function saveJson(token, path, data, message) {
  const text = JSON.stringify(data, null, 2) + '\n';
  if (new TextEncoder().encode(text).length > MAX_JSON_BYTES) {
    return { ok: false, status: 413, error: '内容过大，请精简后再保存' };
  }

  const content = encodeBase64(text);
  let sha = await fileSha(token, path);
  let res = await putFile(token, path, content, message, sha);

  // 409: another commit touched the file between read and write, retry once with a fresh sha
  if (!res.ok && res.status === 409) {
    sha = await fileSha(token, path);
    res = await putFile(token, path, content, message, sha);
  }

  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: (res.data && res.data.message) || `GitHub 写入失败 (${res.status})`
    };
  }
  return { ok: true, path, sha: res.data && res.data.content ? res.data.content.sha : null };
}

async function handleIndex(token) {
  const { ok, data } = await gh(token, `/repos/${REPO}/git/trees/${BRANCH}?recursive=1`);
  if (!ok || !data) return json({ error: '无法读取仓库目录' }, 502);

  const result = { products: [], brands: [], pages: [], settings: false, images: [] };

  (data.tree || []).forEach((node) => {
    if (node.type !== 'blob') return;
    const path = node.path;
    let m;
    if ((m = path.match(/^content\/products\/([a-z0-9][a-z0-9-]*)\.json$/))) {
      if (m[1] !== '_index') result.products.push(m[1]);
    } else if ((m = path.match(/^content\/brands\/([a-z0-9][a-z0-9-]*)\.json$/))) {
      result.brands.push(m[1]);
    } else if ((m = path.match(/^content\/pages\/([a-z0-9][a-z0-9-]*)\.json$/))) {
      result.pages.push(m[1]);
    } else if (path === 'content/settings/global.json') {
      result.settings = true;
    } else if (path.startsWith('images/uploads/')) {
      result.images.push(path.replace('images/uploads/', ''));
    }
  });

  result.products.sort();
  result.brands.sort();
  result.pages.sort();
  result.images = result.images.sort().slice(-60).reverse();

  return json(result);
}

async function handleUpload(token, body) {
  const filename = String(body.filename || '').toLowerCase();
  if (!IMAGE_EXT.test(filename)) return json({ error: '仅支持 jpg / png / webp / gif / svg / avif 图片' }, 400);

  const base64 = String(body.content || '').replace(/^data:[^,]+,/, '');
  if (!base64) return json({ error: '缺少图片内容' }, 400);
  if (base64.length * 0.75 > MAX_IMAGE_BYTES) return json({ error: '图片不能超过 4MB' }, 413);

  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const safe = filename
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'image';
  const ext = filename.match(IMAGE_EXT)[0];
  const name = `${stamp}-${safe}-${Math.random().toString(36).slice(2, 6)}${ext}`;
  const path = `images/uploads/${name}`;

  const res = await putFile(token, path, base64, `admin: 上传图片 ${name}`);
  if (!res.ok) {
    return json({ error: (res.data && res.data.message) || `上传失败 (${res.status})` }, res.status === 422 ? 413 : 502);
  }

  return json({ ok: true, path: `/images/uploads/${name}`, url: `https://demahe-crankshaft.pages.dev/images/uploads/${name}` });
}

export async function onRequestGet({ request }) {
  const auth = await authorize(request);
  if (auth.error) return auth.error;

  const url = new URL(request.url);
  const action = url.searchParams.get('action') || 'me';

  if (action === 'me') {
    return json({
      login: auth.repo.owner ? auth.repo.owner.login : '',
      name: auth.repo.full_name,
      repo: REPO
    });
  }
  if (action === 'index') return handleIndex(auth.token);

  return json({ error: 'Unknown action' }, 400);
}

export async function onRequestPost({ request }) {
  const auth = await authorize(request);
  if (auth.error) return auth.error;

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'Invalid JSON' }, 400);
  }

  const action = String(body.action || '');

  if (action === 'upload') {
    return handleUpload(auth.token, body);
  }

  if (action === 'save') {
    const type = String(body.type || '');
    const slug = String(body.slug || '');
    const lang = String(body.lang || 'en');
    const path = resolvePath(type, slug, lang);
    if (!path) return json({ error: 'Invalid target' }, 400);
    if (!body.data || typeof body.data !== 'object' || Array.isArray(body.data)) {
      return json({ error: 'Invalid data' }, 400);
    }

    const label = body.label ? String(body.label).slice(0, 60) : slug;
    const langLabel = type === 'page' && lang !== 'en' ? ` (${lang})` : '';
    const res = await saveJson(auth.token, path, body.data, `admin: 更新${typeLabel(type)} ${label}${langLabel}`);
    if (!res.ok) return json({ error: res.error }, res.status >= 400 && res.status < 600 ? res.status : 502);
    return json({ ok: true, path: res.path });
  }

  if (action === 'delete') {
    const type = String(body.type || '');
    const slug = String(body.slug || '');
    const lang = String(body.lang || 'en');
    const path = resolvePath(type, slug, lang);
    if (!path) return json({ error: 'Invalid target' }, 400);

    const sha = await fileSha(auth.token, path);
    if (!sha) return json({ error: '文件不存在' }, 404);

    const res = await gh(auth.token, `/repos/${REPO}/contents/${path}`, {
      method: 'DELETE',
      body: JSON.stringify({
        message: `admin: 删除${typeLabel(type)} ${slug}`,
        sha,
        branch: BRANCH
      })
    });
    if (!res.ok) {
      return json({ error: (res.data && res.data.message) || `删除失败 (${res.status})` }, 502);
    }
    return json({ ok: true });
  }

  return json({ error: 'Unknown action' }, 400);
}

function typeLabel(type) {
  return { product: '产品', brand: '品牌', page: '页面', settings: '设置' }[type] || '内容';
}

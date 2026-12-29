/* ==========================================================
   Demahe Admin · 统一后台应用
   ========================================================== */
(function () {
  'use strict';

  var REPO = 'DMH563/demahe-crankshaft';
  var RAW = 'https://raw.githubusercontent.com/' + REPO + '/main/';
  var TOKEN_KEY = 'demahe_admin_token';
  var PREVIEW = window.DEMAHE_PREVIEW === true;
  var DEMO = window.DEMAHE_DEMO || null;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC_MAP[c]; });
  }
  function num(n) { return (Number(n) || 0).toLocaleString('en-US'); }
  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function stripTags(s) { return String(s == null ? '' : s).replace(/<[^>]+>/g, ''); }
  function truncate(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n) + '…' : s; }

  function fmtTime(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    var p = function (v) { return v < 10 ? '0' + v : String(v); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function fromNow(iso) {
    var d = new Date(iso).getTime();
    if (!d) return '—';
    var diff = Date.now() - d;
    var min = Math.floor(diff / 60000);
    if (min < 1) return '刚刚';
    if (min < 60) return min + ' 分钟前';
    var h = Math.floor(min / 60);
    if (h < 24) return h + ' 小时前';
    var day = Math.floor(h / 24);
    if (day < 30) return day + ' 天前';
    return fmtTime(iso).slice(0, 10);
  }

  var ASSET = PREVIEW ? '../' : '/';
  function imgSrc(src) {
    if (!src) return '';
    if (/^(https?:|data:|blob:)/i.test(src) || src.indexOf('//') === 0 || src.charAt(0) === '/') return src;
    return ASSET + src.replace(/^\.?\//, '');
  }

  function getPath(obj, path) {
    return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj);
  }
  function setPath(obj, path, value) {
    var keys = path.split('.');
    var cur = obj;
    for (var i = 0; i < keys.length - 1; i++) {
      var k = keys[i];
      if (cur[k] == null || typeof cur[k] !== 'object') {
        cur[k] = /^\d+$/.test(keys[i + 1]) ? [] : {};
      }
      cur = cur[k];
    }
    cur[keys[keys.length - 1]] = value;
  }

  function slugify(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);
  }

  /* ================= 全局状态 ================= */
  var S = {
    token: '',
    user: null,
    view: '',
    index: null,
    data: { products: [], brands: [], pages: {}, pagesI18n: {}, settings: {} },
    loaded: false,
    inquiries: null,
    hot: null,
    hotDays: 7,
    invFilter: 'all',
    invQuery: '',
    prodQuery: '',
    prodBrand: 'all',
    prodStatus: 'all',
    selected: {},
    pageSlug: 'home',
    pageLang: 'en',
    pageDraft: null,
    pageDirty: false,
    pageOpen: {},
    settingsDraft: null,
    settingsDirty: false,
    brandQuery: ''
  };

  /* ================= 通用 UI ================= */
  function toast(msg, type) {
    var box = $('#toasts');
    var el = document.createElement('div');
    el.className = 'toast' + (type ? ' ' + type : '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transition = 'opacity .2s';
      setTimeout(function () { el.remove(); }, 220);
    }, 2600);
  }

  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      var mask = document.createElement('div');
      mask.className = 'modal-mask';
      mask.innerHTML =
        '<div class="modal">' +
          '<h3>' + esc(opts.title || '确认操作') + '</h3>' +
          '<p>' + esc(opts.text || '') + '</p>' +
          '<div class="foot">' +
            '<button class="btn" data-no>取消</button>' +
            '<button class="btn ' + (opts.danger ? 'danger' : 'primary') + '" data-yes>' + esc(opts.okText || '确定') + '</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(mask);
      var close = function (v) { mask.remove(); resolve(v); };
      mask.querySelector('[data-no]').onclick = function () { close(false); };
      mask.querySelector('[data-yes]').onclick = function () { close(true); };
      mask.onclick = function (e) { if (e.target === mask) close(false); };
    });
  }

  var drawerEl, maskEl;
  function openDrawer(opts) {
    drawerEl = drawerEl || $('#drawer');
    maskEl = maskEl || $('#drawer-mask');
    drawerEl.innerHTML =
      '<div class="drawer-head">' +
        '<div><h3>' + esc(opts.title) + '</h3>' + (opts.sub ? '<div class="sub">' + esc(opts.sub) + '</div>' : '') + '</div>' +
        '<button class="x" data-drawer-close>✕</button>' +
      '</div>' +
      '<div class="drawer-body" id="drawer-body">' + (opts.body || '') + '</div>' +
      (opts.foot ? '<div class="drawer-foot">' + opts.foot + '</div>' : '');
    drawerEl.querySelector('[data-drawer-close]').onclick = closeDrawer;
    maskEl.classList.add('on');
    drawerEl.classList.add('on');
    if (opts.onMount) opts.onMount(drawerEl);
    return drawerEl;
  }
  function setDrawerBody(html) {
    var body = $('#drawer-body');
    if (body) body.innerHTML = html;
  }
  function closeDrawer() {
    if (drawerEl) drawerEl.classList.remove('on');
    if (maskEl) maskEl.classList.remove('on');
  }

  function downloadCSV(filename, head, rows) {
    var csv = '\uFEFF' + [head].concat(rows).map(function (r) {
      return r.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(',');
    }).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = filename;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  /* ================= API ================= */
  function api(path, opts) {
    opts = opts || {};
    var headers = opts.headers || {};
    if (S.token) headers.Authorization = 'Bearer ' + S.token;
    if (opts.body) headers['Content-Type'] = 'application/json';
    return fetch(path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store'
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var err = new Error(data.error || data.message || ('HTTP ' + res.status));
          err.status = res.status;
          throw err;
        }
        return data;
      });
    });
  }

  function rawJSON(path) {
    return fetch(RAW + path + '?v=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (d) {
        if (d) return d;
        return fetch('/' + path, { cache: 'no-store' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .catch(function () { return null; });
      });
  }

  // 样式配置优先读站点自身文件（后台保存后部署最快生效），失败再回退 GitHub 原始文件
  function settingsJSON(path) {
    return fetch('/' + path + '?v=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (d) { return d || rawJSON(path); });
  }

  function loadContent() {
    return api('/api/content?action=index').then(function (idx) {
      S.index = idx;
      var pageSlugs = (idx.pages && idx.pages.length) ? idx.pages : ['home', 'about', 'contact', 'products'];
      return Promise.all([
        Promise.all(idx.products.map(function (slug) {
          return rawJSON('content/products/' + slug + '.json').then(function (d) {
            return d ? Object.assign({ slug: slug }, d) : null;
          });
        })),
        Promise.all(idx.brands.map(function (slug) {
          return rawJSON('content/brands/' + slug + '.json').then(function (d) {
            return d ? Object.assign({ slug: slug }, d) : null;
          });
        })),
        Promise.all(pageSlugs.map(function (slug) {
          return Promise.all(['en', 'zh', 'ar'].map(function (lang) {
            var file = 'content/pages/' + slug + (lang === 'en' ? '' : '.' + lang) + '.json';
            return rawJSON(file).then(function (d) { return { slug: slug, lang: lang, data: d }; });
          }));
        })),
        rawJSON('content/settings/global.json')
      ]);
    }).then(function (res) {
      S.data.products = res[0].filter(Boolean).sort(function (a, b) {
        return String(a.brand).localeCompare(String(b.brand)) || String(a.name).localeCompare(String(b.name));
      });
      S.data.brands = res[1].filter(Boolean).sort(function (a, b) {
        return String(a.name).localeCompare(String(b.name));
      });
      S.data.pages = {};
      S.data.pagesI18n = {};
      res[2].forEach(function (group) {
        group.forEach(function (p) {
          if (!p.data) return;
          if (p.lang === 'en') S.data.pages[p.slug] = p.data;
          S.data.pagesI18n[p.slug + '.' + p.lang] = p.data;
        });
      });
      S.data.settings = res[3] || {};
      S.loaded = true;
      updateCounts();
    });
  }

  function loadInquiries() {
    return api('/api/inquiries?limit=300').then(function (d) {
      S.inquiries = d;
      updateCounts();
    });
  }

  function loadHot() {
    return fetch('/api/hot-products?limit=200&days=90', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { S.hot = d; })
      .catch(function () { S.hot = null; });
  }

  function updateCounts() {
    var unread = S.inquiries ? S.inquiries.unread : 0;
    var b = $('#cnt-inquiries');
    if (b) {
      b.textContent = unread;
      b.className = 'cnt' + (unread > 0 ? ' alert' : '');
      b.style.display = unread > 0 ? '' : 'none';
    }
    var p = $('#cnt-products'); if (p) p.textContent = S.data.products.length;
    var br = $('#cnt-brands'); if (br) br.textContent = S.data.brands.length;
    var pg = $('#cnt-pages'); if (pg) pg.textContent = Object.keys(S.data.pages).length || 4;
  }

  /* ================= 表单渲染 ================= */
  function fieldHTML(f, value, path) {
    var id = 'f_' + path.replace(/[^\w]/g, '_');
    var label = '<label for="' + id + '">' + esc(f.label) +
      (f.req ? ' <span class="req">*</span>' : '') +
      (f.tip ? ' <span class="tip">' + esc(f.tip) + '</span>' : '') + '</label>';
    var v = value == null ? '' : value;

    if (f.type === 'textarea') {
      return '<div class="f">' + label +
        '<textarea id="' + id + '" data-path="' + path + '" rows="' + (f.rows || 4) + '">' + esc(v) + '</textarea>' +
        (f.help ? '<div class="help">' + esc(f.help) + '</div>' : '') + '</div>';
    }
    if (f.type === 'number') {
      return '<div class="f">' + label + '<input type="number" id="' + id + '" data-path="' + path + '" value="' + esc(v) + '">' +
        (f.help ? '<div class="help">' + esc(f.help) + '</div>' : '') + '</div>';
    }
    if (f.type === 'bool') {
      return '<div class="f inline"><div class="txt"><b>' + esc(f.label) + '</b>' +
        (f.desc ? '<span>' + esc(f.desc) + '</span>' : '') + '</div>' +
        '<label class="switch"><input type="checkbox" data-path="' + path + '"' + (value ? ' checked' : '') + '><i></i></label></div>';
    }
    if (f.type === 'select') {
      var opts = typeof f.options === 'function' ? f.options() : (f.options || []);
      var list = opts.map(function (o) {
        var val = typeof o === 'string' ? o : o.value;
        var text = typeof o === 'string' ? o : o.label;
        return '<option value="' + esc(val) + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(text) + '</option>';
      }).join('');
      return '<div class="f">' + label + '<select id="' + id + '" data-path="' + path + '">' + list + '</select>' +
        (f.help ? '<div class="help">' + esc(f.help) + '</div>' : '') + '</div>';
    }
    if (f.type === 'datetime') {
      var dv = v ? String(v).slice(0, 16) : '';
      return '<div class="f">' + label + '<input type="datetime-local" id="' + id + '" data-path="' + path + '" value="' + esc(dv) + '"></div>';
    }
    if (f.type === 'image') {
      var src = imgSrc(v);
      return '<div class="f">' + label +
        '<div class="imgf" data-imgf="' + path + '">' +
          '<div class="preview' + (src ? ' has' : '') + '"' + (src ? ' style="background-image:url(\'' + esc(src) + '\')"' : '') + '>' + (src ? '' : '🖼') + '</div>' +
          '<div class="meta">' +
            '<input type="text" data-path="' + path + '" value="' + esc(v) + '" placeholder="图片路径，例如 images/crankshaft-1.jpg">' +
            '<div class="btns">' +
              '<label class="btn sm up">上传图片<input type="file" accept="image/*" data-upload="' + path + '"></label>' +
              '<button type="button" class="btn sm ghost" data-img-clear="' + path + '">清空</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        (f.help ? '<div class="help">' + esc(f.help) + '</div>' : '') + '</div>';
    }
    return '<div class="f">' + label + '<input type="text" id="' + id + '" data-path="' + path + '" value="' + esc(v) + '">' +
      (f.help ? '<div class="help">' + esc(f.help) + '</div>' : '') + '</div>';
  }

  var SHORT_TYPES = { text: 1, number: 1, select: 1, datetime: 1 };

  function fieldsHTML(fields, obj, base) {
    var out = '';
    var buf = [];
    var flush = function () {
      if (!buf.length) return;
      var cls = buf.length === 1 ? ' one' : (buf.length === 3 ? ' three' : '');
      out += '<div class="field-row' + cls + '">' + buf.join('') + '</div>';
      buf = [];
    };
    (fields || []).forEach(function (f) {
      var p = base ? base + '.' + f.k : f.k;
      var val = getPath(obj, f.k);
      if (SHORT_TYPES[f.type || 'text']) {
        buf.push(fieldHTML(f, val, p));
        if (buf.length === 2) flush();
      } else {
        flush();
        out += '<div class="field-row one">' + fieldHTML(f, val, p) + '</div>';
      }
    });
    flush();
    return out;
  }

  function listHTML(section, arr, path) {
    var items = Array.isArray(arr) ? arr : [];
    var itemFields = section.item || [];
    var body = items.map(function (it, i) {
      var summary = '';
      if (section.summaryKey) summary = stripTags(getPath(it, section.summaryKey) || '');
      else summary = stripTags(itemFields.map(function (f) { return getPath(it, f.k) || ''; }).join(' · '));
      return '<div class="list-item">' +
        '<div class="list-item-head">' +
          '<span class="idx">' + (i + 1) + '</span>' +
          '<span class="ttl">' + esc(truncate(summary, 60) || '（未填写）') + '</span>' +
          '<span class="ops">' +
            '<button type="button" data-move="up" data-path="' + path + '" data-index="' + i + '" title="上移">↑</button>' +
            '<button type="button" data-move="down" data-path="' + path + '" data-index="' + i + '" title="下移">↓</button>' +
            '<button type="button" class="del" data-del-item="' + path + '" data-index="' + i + '" title="删除">✕</button>' +
          '</span>' +
        '</div>' +
        '<div class="list-item-body">' + fieldsHTML(itemFields, it, path + '.' + i) + '</div>' +
      '</div>';
    }).join('');

    return '<div class="f">' +
      (section.title ? '<label>' + esc(section.title) +
        (section.tip ? ' <span class="tip">' + esc(section.tip) + '</span>' : '') + '</label>' : '') +
      '<div class="list-editor">' +
        (body || '<div class="list-empty">暂无内容，点击下方按钮添加</div>') +
        '<div class="list-add"><button type="button" class="btn sm" data-add-item="' + path + '">＋ 添加一项</button></div>' +
      '</div></div>';
  }

  function emptyItem(fields) {
    var o = {};
    (fields || []).forEach(function (f) {
      o[f.k] = f.type === 'number' ? 0 : (f.type === 'bool' ? false : '');
    });
    return o;
  }

  /* 表单通用事件绑定：data 为可写对象，rerender 在结构变化时重建界面 */
  function bindForm(container, data, onDirty, rerender) {
    container.addEventListener('input', function (e) {
      var t = e.target;
      var path = t.getAttribute('data-path');
      if (!path || t.type === 'file') return;
      var val;
      if (t.type === 'checkbox') val = t.checked;
      else if (t.type === 'number') val = t.value === '' ? '' : Number(t.value);
      else val = t.value;
      setPath(data, path, val);
      if (onDirty) onDirty();
    });
    container.addEventListener('change', function (e) {
      var t = e.target;
      if (t.type === 'file' && t.getAttribute('data-upload')) {
        handleUpload(t, data, onDirty);
        return;
      }
      if (t.tagName === 'SELECT') {
        var path = t.getAttribute('data-path');
        if (path) { setPath(data, path, t.value); if (onDirty) onDirty(); }
      }
    });
    container.addEventListener('click', function (e) {
      var add = e.target.closest('[data-add-item]');
      if (add) {
        var p = add.getAttribute('data-add-item');
        var arr = getPath(data, p);
        if (!Array.isArray(arr)) { arr = []; setPath(data, p, arr); }
        var section = currentListSection(p);
        arr.push(emptyItem(section ? section.item : []));
        if (onDirty) onDirty();
        if (rerender) rerender(p);
        return;
      }
      var del = e.target.closest('[data-del-item]');
      if (del) {
        var dp = del.getAttribute('data-del-item');
        var di = parseInt(del.getAttribute('data-index'), 10);
        var darr = getPath(data, dp);
        if (Array.isArray(darr)) darr.splice(di, 1);
        if (onDirty) onDirty();
        if (rerender) rerender(dp);
        return;
      }
      var mv = e.target.closest('[data-move]');
      if (mv) {
        var mp = mv.getAttribute('data-path');
        var mi = parseInt(mv.getAttribute('data-index'), 10);
        var dir = mv.getAttribute('data-move');
        var marr = getPath(data, mp);
        if (Array.isArray(marr)) {
          var to = dir === 'up' ? mi - 1 : mi + 1;
          if (to >= 0 && to < marr.length) {
            var tmp = marr[mi]; marr[mi] = marr[to]; marr[to] = tmp;
            if (onDirty) onDirty();
            if (rerender) rerender(mp);
          }
        }
        return;
      }
      var clr = e.target.closest('[data-img-clear]');
      if (clr) {
        var cp = clr.getAttribute('data-img-clear');
        setPath(data, cp, '');
        if (onDirty) onDirty();
        var wrap = clr.closest('.imgf');
        if (wrap) {
          var pv = wrap.querySelector('.preview');
          pv.classList.remove('has');
          pv.style.backgroundImage = '';
          pv.textContent = '🖼';
          var inp = wrap.querySelector('input[type="text"]');
          if (inp) inp.value = '';
        }
      }
    });
  }

  var listSectionRegistry = {};
  function currentListSection(path) {
    return listSectionRegistry[path] || null;
  }

  function handleUpload(input, data, onDirty) {
    var file = input.files && input.files[0];
    if (!file) return;
    var path = input.getAttribute('data-upload');
    var wrap = input.closest('.imgf');
    var preview = wrap ? wrap.querySelector('.preview') : null;
    var textInput = wrap ? wrap.querySelector('input[type="text"]') : null;

    var reader = new FileReader();
    reader.onload = function () {
      var dataUrl = String(reader.result);
      var apply = function (src) {
        setPath(data, path, src);
        if (onDirty) onDirty();
        if (preview) {
          preview.style.backgroundImage = 'url("' + imgSrc(src) + '")';
          preview.classList.add('has');
          preview.textContent = '';
        }
        if (textInput) textInput.value = src;
      };

      if (PREVIEW) { apply(dataUrl); toast('预览模式：图片未上传，仅本地展示'); return; }

      if (preview) { preview.textContent = '…'; preview.classList.add('has'); }
      api('/api/content', {
        method: 'POST',
        body: { action: 'upload', filename: file.name, content: dataUrl }
      }).then(function (res) {
        apply(res.path);
        toast('图片已上传', 'ok');
      }).catch(function (err) {
        if (preview) { preview.textContent = '🖼'; preview.classList.remove('has'); }
        toast('上传失败：' + err.message, 'err');
      });
    };
    reader.readAsDataURL(file);
  }

  /* ================= 页面结构定义 ================= */
  var SEO_FIELDS = [
    { k: 'title', label: '页面标题', type: 'text' },
    { k: 'description', label: '页面描述', type: 'textarea', rows: 3 },
    { k: 'keywords', label: '关键词', type: 'text' }
  ];

  var PAGE_SCHEMAS = {
    home: [
      { key: 'seo', title: 'SEO 设置', fields: SEO_FIELDS },
      { key: 'hero', title: '首屏 Banner', fields: [
        { k: 'title', label: '主标题', type: 'text', tip: '支持 HTML' },
        { k: 'subtitle', label: '副标题', type: 'textarea', rows: 3 },
        { k: 'primary_text', label: '主按钮文字', type: 'text' },
        { k: 'primary_link', label: '主按钮链接', type: 'text' },
        { k: 'secondary_text', label: '次按钮文字', type: 'text' },
        { k: 'secondary_link', label: '次按钮链接', type: 'text' },
        { k: 'image', label: '首屏图片', type: 'image' }
      ] },
      { key: 'stats', title: '数据指标', kind: 'list', summaryKey: 'label', item: [
        { k: 'number', label: '数字', type: 'text' },
        { k: 'suffix', label: '后缀', type: 'text' },
        { k: 'label', label: '说明文字', type: 'text' }
      ] },
      { key: 'featured', title: '推荐产品区', fields: [
        { k: 'title', label: '区块标题', type: 'text' },
        { k: 'subtitle', label: '区块副标题', type: 'textarea', rows: 2 },
        { k: 'count', label: '显示数量', type: 'number', help: '取自产品管理中勾选「首页推荐」的产品' }
      ] },
      { key: 'features', title: '特色优势', fields: [
        { k: 'title', label: '区块标题', type: 'text' },
        { k: 'subtitle', label: '区块副标题', type: 'textarea', rows: 2 }
      ], extra: { key: 'items', title: '优势卡片', summaryKey: 'title', item: [
        { k: 'icon', label: '图标类名', type: 'text', tip: '如 fas fa-industry' },
        { k: 'title', label: '标题', type: 'text' },
        { k: 'description', label: '描述', type: 'textarea', rows: 3 }
      ] } },
      { key: 'about', title: '公司简介', fields: [
        { k: 'title', label: '标题', type: 'text' },
        { k: 'paragraphs', label: '正文段落', type: 'textarea', rows: 5, help: '段落之间空一行' },
        { k: 'bullets', label: '要点列表', type: 'textarea', rows: 4, help: '每行一条' },
        { k: 'image', label: '图片', type: 'image' },
        { k: 'badge_number', label: '角标数字', type: 'text' },
        { k: 'badge_label', label: '角标文字', type: 'text' },
        { k: 'button_text', label: '按钮文字', type: 'text' },
        { k: 'button_link', label: '按钮链接', type: 'text' }
      ] },
      { key: 'cta', title: '底部转化区', fields: [
        { k: 'title', label: '标题', type: 'text' },
        { k: 'subtitle', label: '副标题', type: 'textarea', rows: 2 },
        { k: 'button_text', label: '按钮文字', type: 'text' },
        { k: 'button_link', label: '按钮链接', type: 'text' }
      ] }
    ],

    about: [
      { key: 'seo', title: 'SEO 设置', fields: SEO_FIELDS },
      { key: 'banner', title: '页面横幅', fields: [
        { k: 'title', label: '标题', type: 'text' },
        { k: 'subtitle', label: '副标题', type: 'textarea', rows: 2 }
      ] },
      { key: 'overview', title: '公司概况', fields: [
        { k: 'title', label: '标题', type: 'text' },
        { k: 'paragraphs', label: '正文段落', type: 'textarea', rows: 5, help: '段落之间空一行' },
        { k: 'image', label: '配图', type: 'image' }
      ] },
      { key: 'stats', title: '数据指标', kind: 'list', summaryKey: 'label', item: [
        { k: 'number', label: '数字', type: 'text' },
        { k: 'suffix', label: '后缀', type: 'text' },
        { k: 'label', label: '说明文字', type: 'text' }
      ] },
      { key: 'core', title: '核心业务', fields: [
        { k: 'title', label: '区块标题', type: 'text' },
        { k: 'subtitle', label: '区块副标题', type: 'textarea', rows: 2 },
        { k: 'heading', label: '小标题', type: 'text' },
        { k: 'paragraphs', label: '正文段落', type: 'textarea', rows: 4 },
        { k: 'bullets', label: '要点列表', type: 'textarea', rows: 4, help: '每行一条' },
        { k: 'image', label: '配图', type: 'image' }
      ] },
      { key: 'factory', title: '工厂能力', fields: [
        { k: 'title', label: '区块标题', type: 'text' },
        { k: 'subtitle', label: '区块副标题', type: 'textarea', rows: 2 }
      ], extra: { key: 'items', title: '能力卡片', summaryKey: 'title', item: [
        { k: 'icon', label: '图标类名', type: 'text' },
        { k: 'title', label: '标题', type: 'text' },
        { k: 'description', label: '描述', type: 'textarea', rows: 3 }
      ] } },
      { key: 'engineering', title: '工程技术', fields: [
        { k: 'title', label: '区块标题', type: 'text' },
        { k: 'subtitle', label: '区块副标题', type: 'textarea', rows: 2 }
      ], extra: { key: 'items', title: '技术卡片', summaryKey: 'title', item: [
        { k: 'icon', label: '图标类名', type: 'text' },
        { k: 'title', label: '标题', type: 'text' },
        { k: 'description', label: '描述', type: 'textarea', rows: 3 }
      ] } },
      { key: 'quality', title: '质量管控', fields: [
        { k: 'title', label: '区块标题', type: 'text' },
        { k: 'subtitle', label: '区块副标题', type: 'textarea', rows: 2 }
      ], extra: { key: 'items', title: '质检步骤', summaryKey: 'title', item: [
        { k: 'title', label: '标题', type: 'text' },
        { k: 'description', label: '描述', type: 'textarea', rows: 3 }
      ] } },
      { key: 'cta', title: '底部转化区', fields: [
        { k: 'title', label: '标题', type: 'text' },
        { k: 'subtitle', label: '副标题', type: 'textarea', rows: 2 },
        { k: 'button_text', label: '按钮文字', type: 'text' },
        { k: 'button_link', label: '按钮链接', type: 'text' }
      ] }
    ],

    contact: [
      { key: 'seo', title: 'SEO 设置', fields: SEO_FIELDS },
      { key: 'banner', title: '页面横幅', fields: [
        { k: 'title', label: '标题', type: 'text' },
        { k: 'subtitle', label: '副标题', type: 'textarea', rows: 2 }
      ] },
      { key: 'info', title: '联系方式', fields: [
        { k: 'title', label: '区块标题', type: 'text' }
      ], extra: { key: 'items', title: '联系条目', summaryKey: 'label', item: [
        { k: 'icon', label: '图标类名', type: 'text' },
        { k: 'label', label: '标题', type: 'text' },
        { k: 'text', label: '内容', type: 'textarea', rows: 3 },
        { k: 'link_text', label: '链接文字', type: 'text' },
        { k: 'link_url', label: '链接地址', type: 'text' }
      ] } },
      { key: 'form', title: '询盘表单', fields: [
        { k: 'title', label: '标题', type: 'text' },
        { k: 'subtitle', label: '副标题', type: 'textarea', rows: 2 },
        { k: 'success_title', label: '提交成功标题', type: 'text' },
        { k: 'success_text', label: '提交成功说明', type: 'textarea', rows: 2 }
      ] },
      { key: 'process', title: '合作流程', fields: [
        { k: 'title', label: '区块标题', type: 'text' }
      ], extra: { key: 'items', title: '流程步骤', summaryKey: 'title', item: [
        { k: 'icon', label: '图标类名', type: 'text' },
        { k: 'title', label: '标题', type: 'text' },
        { k: 'description', label: '描述', type: 'textarea', rows: 3 }
      ] } }
    ],

    products: [
      { key: 'seo', title: 'SEO 设置', fields: SEO_FIELDS },
      { key: 'banner', title: '页面横幅', fields: [
        { k: 'title', label: '标题', type: 'text' },
        { k: 'subtitle', label: '副标题', type: 'textarea', rows: 2 }
      ] },
      { key: 'hot', title: '爆款热销榜', fields: [
        { k: 'enabled', label: '显示该版块', type: 'bool', desc: '数据来自自动统计，无需手动录入' },
        { k: 'title', label: '区块标题', type: 'text' },
        { k: 'subtitle', label: '区块副标题', type: 'textarea', rows: 2 },
        { k: 'count', label: '显示数量', type: 'number' }
      ] },
      { key: 'cta', title: '底部转化区', fields: [
        { k: 'title', label: '标题', type: 'text' },
        { k: 'subtitle', label: '副标题', type: 'textarea', rows: 2 },
        { k: 'button_text', label: '按钮文字', type: 'text' },
        { k: 'button_link', label: '按钮链接', type: 'text' }
      ] }
    ]
  };

  var PAGE_META = [
    { slug: 'home', label: '首页', icon: '🏠' },
    { slug: 'about', label: '关于页', icon: '🏢' },
    { slug: 'contact', label: '联系页', icon: '✉️' },
    { slug: 'products', label: '产品页', icon: '📦' }
  ];

  var DEFAULT_BRANDS = ['Toyota', 'BMW', 'Nissan', 'Ford', 'Isuzu', 'Mitsubishi', 'Mercedes-Benz', 'Volkswagen', 'Mazda', 'Hyundai', 'Kia', 'Land Rover', 'Audi', 'GM', 'Buick', 'Chevrolet'];
  var CATEGORIES = ['Crankshaft', 'Connecting Rod', 'Engine Parts', 'Other'];

  function brandOptions() {
    var set = {};
    DEFAULT_BRANDS.forEach(function (b) { set[b] = 1; });
    S.data.brands.forEach(function (b) { if (b.name) set[b.name] = 1; });
    S.data.products.forEach(function (p) { if (p.brand) set[p.brand] = 1; });
    return Object.keys(set).sort();
  }

  var PRODUCT_GROUPS = [
    { title: '基本信息', fields: [
      { k: 'name', label: '产品名称', type: 'text', req: true, tip: '例如 M57 Crankshaft' },
      { k: 'brand', label: '品牌', type: 'select', options: brandOptions },
      { k: 'model', label: '型号', type: 'text', req: true },
      { k: 'oem', label: 'OEM 号', type: 'text' },
      { k: 'engine', label: '发动机', type: 'text' },
      { k: 'fits', label: '适配车型', type: 'text' },
      { k: 'category', label: '分类', type: 'select', options: CATEGORIES }
    ] },
    { title: '状态与展示', fields: [
      { k: 'published', label: '上架', type: 'bool', desc: '关闭后产品不在前台展示' },
      { k: 'featured', label: '首页推荐', type: 'bool', desc: '勾选后出现在首页推荐区' },
      { k: 'date', label: '上架日期', type: 'datetime' }
    ] },
    { title: '产品图片', fields: [
      { k: 'image', label: '产品主图', type: 'image', help: '建议 800×800，jpg/png/webp' }
    ], list: { key: 'gallery', title: '产品图集', summaryKey: 'image', item: [
      { k: 'image', label: '图片', type: 'image' }
    ] } },
    { title: '技术参数', fields: [
      { k: 'material', label: '材质', type: 'text' },
      { k: 'process', label: '工艺', type: 'text' },
      { k: 'surface', label: '表面处理', type: 'text' }
    ] },
    { title: '文案与 SEO', fields: [
      { k: 'excerpt', label: '简短描述', type: 'textarea', rows: 3, help: '用于产品卡片' },
      { k: 'description', label: '详细介绍', type: 'textarea', rows: 5 },
      { k: 'seo_title', label: 'SEO 标题', type: 'text' },
      { k: 'seo_description', label: 'SEO 描述', type: 'textarea', rows: 3 }
    ] },
    { title: '多语言文案（中文 / 阿拉伯语）', fields: [
      { k: 'name_zh', label: '中文产品名称', type: 'text', help: '留空则前台显示英文名称' },
      { k: 'excerpt_zh', label: '中文简短描述', type: 'textarea', rows: 2 },
      { k: 'description_zh', label: '中文详细介绍', type: 'textarea', rows: 3 },
      { k: 'name_ar', label: '阿拉伯语产品名称', type: 'text', help: '留空则前台显示英文名称' },
      { k: 'excerpt_ar', label: '阿拉伯语简短描述', type: 'textarea', rows: 2 },
      { k: 'description_ar', label: '阿拉伯语详细介绍', type: 'textarea', rows: 3 }
    ] }
  ];

  var UI_TEXT_LANGS = [
    { code: 'en', label: 'English' },
    { code: 'zh', label: '中文' },
    { code: 'ar', label: 'العربية' }
  ];

  function uiTextGroup(lang) {
    return { title: '界面文案 · ' + lang.label, fields: [
      { k: 'i18n.' + lang.code + '.nav.home', label: '导航 · 首页', type: 'text' },
      { k: 'i18n.' + lang.code + '.nav.products', label: '导航 · 产品中心', type: 'text' },
      { k: 'i18n.' + lang.code + '.nav.about', label: '导航 · 关于我们', type: 'text' },
      { k: 'i18n.' + lang.code + '.nav.contact', label: '导航 · 联系我们', type: 'text' },
      { k: 'i18n.' + lang.code + '.nav.quote', label: '导航按钮 · 获取报价', type: 'text', help: '页头右侧按钮，也用于产品卡片询价' },
      { k: 'i18n.' + lang.code + '.footer.quick', label: '页脚 · 快速导航', type: 'text' },
      { k: 'i18n.' + lang.code + '.footer.brands', label: '页脚 · 合作品牌', type: 'text' },
      { k: 'i18n.' + lang.code + '.footer.contact', label: '页脚 · 联系方式', type: 'text' }
    ] };
  }

  var SETTINGS_GROUPS = [
    { title: '网站信息', fields: [
      { k: 'site_name', label: '网站名称', type: 'text' },
      { k: 'site_description', label: '网站描述', type: 'textarea', rows: 3 },
      { k: 'logo', label: 'Logo', type: 'image' }
    ] },
    { title: '联系方式', fields: [
      { k: 'contact.email', label: '邮箱', type: 'text' },
      { k: 'contact.phone', label: '电话', type: 'text' },
      { k: 'contact.whatsapp', label: 'WhatsApp', type: 'text' },
      { k: 'contact.working_hours', label: '工作时间', type: 'text' },
      { k: 'contact.address', label: '地址', type: 'textarea', rows: 3 }
    ] },
    { title: '社交媒体', fields: [
      { k: 'social.facebook', label: 'Facebook', type: 'text' },
      { k: 'social.linkedin', label: 'LinkedIn', type: 'text' },
      { k: 'social.twitter', label: 'Twitter / X', type: 'text' },
      { k: 'social.youtube', label: 'YouTube', type: 'text' },
      { k: 'social.instagram', label: 'Instagram', type: 'text' }
    ] },
    { title: 'SEO', fields: [
      { k: 'seo.home_title', label: '首页标题', type: 'text' },
      { k: 'seo.home_description', label: '首页描述', type: 'textarea', rows: 3 },
      { k: 'seo.keywords', label: '关键词', type: 'textarea', rows: 2 }
    ] },
    { title: '统计与广告', fields: [
      { k: 'analytics.ga_id', label: 'Google Analytics ID', type: 'text', tip: 'G-XXXXXXX' },
      { k: 'analytics.ads_id', label: 'Google Ads ID', type: 'text', tip: 'AW-XXXXXXX' },
      { k: 'analytics.fb_pixel', label: 'Facebook Pixel ID', type: 'text' }
    ] }
  ];

  UI_TEXT_LANGS.forEach(function (l) { SETTINGS_GROUPS.push(uiTextGroup(l)); });

  /* ================= 视图：询盘管理 ================= */
  var INQ_LABELS = {
    name: '客户姓名', company: '公司名称', email: '邮箱', phone: '电话',
    country: '国家 / 地区', brand: '产品品牌', model: '产品型号', oem: 'OEM 号',
    product: '咨询产品', quantity: '采购数量', message: '需求描述'
  };
  var INQ_ORDER = ['name', 'company', 'email', 'phone', 'country', 'brand', 'model', 'oem', 'product', 'quantity', 'message'];

  function inquiriesView() {
    var d = S.inquiries;
    if (!d) {
      loadInquiries().then(function () { if (S.view === 'inquiries') renderView('inquiries'); })
        .catch(function () { toast('询盘数据加载失败', 'err'); });
      return '<div class="loading"><div class="spinner"></div>正在加载询盘…</div>';
    }

    var items = d.items || [];
    var filtered = items.filter(function (it) {
      if (S.invFilter === 'unread' && it.read) return false;
      if (S.invFilter === 'replied' && !it.replied) return false;
      if (S.invQuery) {
        var q = S.invQuery.toLowerCase();
        var hay = [it.name, it.email, it.company, it.brand, it.model, it.product, it.country].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    var rows = filtered.map(function (it) {
      var status = it.replied ? '<span class="tag green">已回复</span>'
        : it.read ? '<span class="tag gray">已读</span>'
        : '<span class="tag amber"><span class="dot"></span>未读</span>';
      return '<tr class="' + (it.read ? '' : 'unread') + '" data-inq="' + esc(it.id) + '">' +
        '<td><div class="cell-prod"><div class="thumb">' + esc((it.name || '?').slice(0, 1).toUpperCase()) + '</div>' +
          '<div><div class="nm">' + esc(it.name || '未留姓名') + '</div><div class="sub">' + esc(it.company || '—') + '</div></div></div></td>' +
        '<td><div class="muted">' + esc(it.email || '—') + '</div><div class="sub" style="font-size:11.5px;color:var(--soft)">' + esc(it.phone || '') + '</div></td>' +
        '<td>' + (it.brand || it.model ? '<span class="tag blue">' + esc(it.brand || '') + '</span> <span class="muted">' + esc(it.model || '') + '</span>' : '<span class="muted">—</span>') + '</td>' +
        '<td class="num">' + esc(it.quantity || '—') + '</td>' +
        '<td><span title="' + esc(fmtTime(it.received_at)) + '">' + esc(fromNow(it.received_at)) + '</span></td>' +
        '<td>' + status + '</td>' +
        '<td class="actions"><button class="btn sm ghost" data-open-inq="' + esc(it.id) + '">查看</button></td>' +
      '</tr>';
    }).join('');

    return '' +
      '<div class="page-head">' +
        '<div><h1>📥 询盘管理 <span class="en">Inquiries</span></h1>' +
        '<div class="desc">客户通过网站表单提交的询价，点击行可查看完整需求并标记回复状态。</div></div>' +
        '<div class="head-actions">' +
          '<button class="btn" id="inv-refresh">刷新</button>' +
          '<button class="btn" id="inv-export">导出 CSV</button>' +
        '</div>' +
      '</div>' +
      '<div class="stats">' +
        '<div class="stat"><div class="ico a">📨</div><div class="body"><div class="v">' + num(d.total) + '</div><div class="l">全部询盘</div><div class="s muted">累计收到</div></div></div>' +
        '<div class="stat"><div class="ico b">🔔</div><div class="body"><div class="v">' + num(d.unread) + '</div><div class="l">未读询盘</div><div class="s ' + (d.unread ? 'neg' : 'muted') + '">' + (d.unread ? '需要尽快处理' : '全部已读') + '</div></div></div>' +
        '<div class="stat"><div class="ico c">📅</div><div class="body"><div class="v">' + num(d.thisMonth) + '</div><div class="l">本月新增</div><div class="s muted">按提交时间统计</div></div></div>' +
        '<div class="stat"><div class="ico d">✅</div><div class="body"><div class="v">' + num(d.replied || 0) + '</div><div class="l">已回复</div><div class="s muted">已跟进的询盘</div></div></div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="toolbar">' +
          '<div class="seg" id="inv-tabs">' +
            '<button data-f="all" class="' + (S.invFilter === 'all' ? 'on' : '') + '">全部 ' + d.total + '</button>' +
            '<button data-f="unread" class="' + (S.invFilter === 'unread' ? 'on' : '') + '">未读 ' + d.unread + '</button>' +
            '<button data-f="replied" class="' + (S.invFilter === 'replied' ? 'on' : '') + '">已回复 ' + (d.replied || 0) + '</button>' +
          '</div>' +
          '<div class="search"><span class="mag">🔍</span><input id="inv-search" placeholder="搜索姓名 / 邮箱 / 公司 / 产品" value="' + esc(S.invQuery) + '"></div>' +
          '<span class="hint" style="margin-left:auto;font-size:12px;color:var(--soft)">共 ' + filtered.length + ' 条</span>' +
        '</div>' +
        (filtered.length
          ? '<div class="table-wrap"><table class="grid"><thead><tr>' +
              '<th>客户</th><th>联系方式</th><th>咨询产品</th><th>数量</th><th>提交时间</th><th>状态</th><th></th>' +
            '</tr></thead><tbody>' + rows + '</tbody></table></div>'
          : '<div class="empty"><strong>暂无询盘</strong>客户在联系页提交表单后，这里会自动出现记录。</div>') +
      '</div>';
  }

  function bindInquiries(root) {
    var refresh = $('#inv-refresh', root);
    if (refresh) refresh.onclick = function () {
      S.inquiries = null;
      renderView('inquiries');
    };
    var exp = $('#inv-export', root);
    if (exp) exp.onclick = function () {
      var items = (S.inquiries && S.inquiries.items) || [];
      if (!items.length) { toast('暂无可导出的询盘'); return; }
      downloadCSV('inquiries-' + new Date().toISOString().slice(0, 10) + '.csv',
        ['客户', '公司', '邮箱', '电话', '国家', '品牌', '型号', '数量', '需求', '提交时间', '状态'],
        items.map(function (it) {
          return [it.name, it.company, it.email, it.phone, it.country, it.brand, it.model, it.quantity, it.message,
            fmtTime(it.received_at), it.replied ? '已回复' : (it.read ? '已读' : '未读')];
        }));
    };
    var tabs = $('#inv-tabs', root);
    if (tabs) tabs.onclick = function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      S.invFilter = b.getAttribute('data-f');
      renderView('inquiries');
    };
    var search = $('#inv-search', root);
    if (search) search.oninput = function () {
      S.invQuery = this.value.trim();
      var tbody = $('tbody', root);
      renderView('inquiries');
      var s2 = $('#inv-search');
      if (s2) { s2.focus(); s2.setSelectionRange(s2.value.length, s2.value.length); }
    };
    root.addEventListener('click', function (e) {
      var row = e.target.closest('[data-inq]');
      if (!row) return;
      var id = row.getAttribute('data-inq');
      openInquiry(id);
    });
  }

  function openInquiry(id) {
    var it = ((S.inquiries && S.inquiries.items) || []).filter(function (x) { return x.id === id; })[0];
    if (!it) return;

    if (!it.read) {
      it.read = true;
      if (S.inquiries.unread > 0) S.inquiries.unread--;
      updateCounts();
      if (!PREVIEW) {
        api('/api/inquiries', { method: 'POST', body: { action: 'read', id: id } }).catch(function () {});
      }
      if (S.invFilter === 'unread') {
        renderView('inquiries');
      } else {
        var row = document.querySelector('[data-inq="' + id + '"]');
        if (row) row.classList.remove('unread');
      }
    }

    var known = {};
    INQ_ORDER.forEach(function (k) { known[k] = 1; });
    var extras = Object.keys(it).filter(function (k) {
      return !known[k] && ['id', 'read', 'replied', 'received_at', 'country_code'].indexOf(k) === -1 && it[k];
    });

    var grid = INQ_ORDER.filter(function (k) { return k !== 'message' && it[k]; }).map(function (k) {
      var val = it[k];
      if (k === 'email') val = '<a href="mailto:' + esc(it.email) + '">' + esc(it.email) + '</a>';
      else val = esc(val);
      return '<div class="detail-item"><div class="k">' + esc(INQ_LABELS[k] || k) + '</div><div class="v">' + val + '</div></div>';
    }).join('');

    var extraHTML = extras.map(function (k) {
      return '<div class="detail-item"><div class="k">' + esc(k) + '</div><div class="v">' + esc(it[k]) + '</div></div>';
    }).join('');

    openDrawer({
      title: '询盘详情',
      sub: (it.name || '客户') + ' · ' + fmtTime(it.received_at),
      body:
        '<div class="detail-grid">' +
          '<div class="detail-item"><div class="k">提交时间</div><div class="v">' + esc(fmtTime(it.received_at)) + '（' + esc(fromNow(it.received_at)) + '）</div></div>' +
          '<div class="detail-item"><div class="k">来源国家</div><div class="v">' + esc(it.country_code || '未知') + '</div></div>' +
          grid + extraHTML +
          '<div class="detail-item full"><div class="k">需求描述</div><div class="msg-box">' + esc(it.message || '（客户未填写需求描述）') + '</div></div>' +
        '</div>',
      foot:
        '<button class="btn danger left" data-inq-del>删除询盘</button>' +
        '<a class="btn" href="mailto:' + esc(it.email || '') + '?subject=' + encodeURIComponent('Re: Your inquiry' + (it.model ? ' - ' + it.model : '')) + '">邮件回复</a>' +
        '<button class="btn ' + (it.replied ? '' : 'primary') + '" data-inq-reply>' + (it.replied ? '取消已回复' : '标记已回复') + '</button>',
      onMount: function (el) {
        el.querySelector('[data-inq-reply]').onclick = function () {
          var next = !it.replied;
          it.replied = next;
          if (!PREVIEW) {
            api('/api/inquiries', { method: 'POST', body: { action: next ? 'replied' : 'unreplied', id: it.id } })
              .then(function () { toast(next ? '已标记为已回复' : '已取消回复标记', 'ok'); })
              .catch(function (e) { toast('操作失败：' + e.message, 'err'); });
          }
          if (S.inquiries) {
            S.inquiries.replied = (S.inquiries.replied || 0) + (next ? 1 : -1);
            if (S.inquiries.replied < 0) S.inquiries.replied = 0;
          }
          closeDrawer();
          renderView('inquiries');
        };
        el.querySelector('[data-inq-del]').onclick = function () {
          confirmDialog({ title: '删除这条询盘？', text: '删除后无法恢复，建议先导出备份。', okText: '删除', danger: true })
            .then(function (ok) {
              if (!ok) return;
              if (!PREVIEW) {
                api('/api/inquiries', { method: 'POST', body: { action: 'delete', id: it.id } })
                  .catch(function (e) { toast('删除失败：' + e.message, 'err'); });
              }
              if (S.inquiries) {
                S.inquiries.items = S.inquiries.items.filter(function (x) { return x.id !== it.id; });
                S.inquiries.total = Math.max(0, S.inquiries.total - 1);
              }
              closeDrawer();
              renderView('inquiries');
              toast('已删除', 'ok');
            });
        };
      }
    });
  }

  /* ================= 视图：爆款产品 ================= */
  function hotView() {
    if (!S.hot) {
      loadHot().then(function () { if (S.view === 'hot') renderView('hot'); });
      return '<div class="loading"><div class="spinner"></div>正在统计数据…</div>';
    }
    var d = S.hot;
    var t = d.totals || {};
    var conv = t.conversion || 0;
    var delta = t.conversionDelta || 0;
    var internal = false;
    try { internal = localStorage.getItem('demahe_internal') === '1'; } catch (e) {}

    return '' +
      '<div class="page-head">' +
        '<div><h1>🔥 爆款产品 <span class="en">Hot Products</span></h1>' +
        '<div class="desc">全部数据由前台浏览与询价点击自动统计生成，无需人工维护。热度分 = 浏览 35% + 询价 65%。' +
          (internal ? ' 本设备已标记为内部访问，你的浏览与点击不计入统计。' : '') + '</div></div>' +
        '<div class="head-actions">' +
          '<button class="btn" id="hot-refresh">刷新数据</button>' +
          '<button class="btn" id="hot-export">导出 CSV</button>' +
          '<button class="btn danger" id="hot-reset">重置统计</button>' +
        '</div>' +
      '</div>' +
      '<div class="stats">' +
        '<div class="stat"><div class="ico a">📦</div><div class="body"><div class="v">' + num(t.products) + '</div><div class="l">有数据的产品</div><div class="s muted">产生过浏览或询价</div></div></div>' +
        '<div class="stat"><div class="ico b">👁</div><div class="body"><div class="v">' + num(t.views) + '</div><div class="l">产品浏览量</div><div class="s muted">累计详情页浏览</div></div></div>' +
        '<div class="stat"><div class="ico c">💬</div><div class="body"><div class="v">' + num(t.quotes) + '</div><div class="l">询价点击</div><div class="s muted">点击「获取报价」次数</div></div></div>' +
        '<div class="stat"><div class="ico d">📈</div><div class="body"><div class="v">' + conv + '%</div><div class="l">本月转化率</div><div class="s ' + (delta < 0 ? 'neg' : (delta > 0 ? '' : 'muted')) + '">' +
          (delta === 0 ? '本月询盘 / 询价点击' : (delta > 0 ? '↑ 较上月 +' + delta + '%' : '↓ 较上月 ' + delta + '%')) + '</div></div></div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="card-head"><h2>📈 热度趋势</h2><span class="hint">柱高 = 浏览 + 询价 × 3</span>' +
          '<div class="spacer"></div>' +
          '<div class="seg" id="hot-range">' +
            '<button data-days="7" class="' + (S.hotDays === 7 ? 'on' : '') + '">近 7 天</button>' +
            '<button data-days="30" class="' + (S.hotDays === 30 ? 'on' : '') + '">近 30 天</button>' +
            '<button data-days="90" class="' + (S.hotDays === 90 ? 'on' : '') + '">近 90 天</button>' +
          '</div>' +
        '</div>' +
        '<div class="chart"><div class="bars" id="hot-bars"></div></div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="toolbar">' +
          '<div class="seg" id="hot-tabs">' +
            '<button data-level="all" class="on">全部 ' + (d.counts.all || 0) + '</button>' +
            '<button data-level="super">超级爆款 ' + (d.counts.super || 0) + '</button>' +
            '<button data-level="hot">热销 ' + (d.counts.hot || 0) + '</button>' +
            '<button data-level="potential">潜力 ' + (d.counts.potential || 0) + '</button>' +
          '</div>' +
          '<div class="search"><span class="mag">🔍</span><input id="hot-search" placeholder="搜索产品 / 品牌"></div>' +
          '<span class="hint" id="hot-count" style="margin-left:auto;font-size:12px;color:var(--soft)"></span>' +
        '</div>' +
        '<div id="hot-table"></div>' +
      '</div>';
  }

  var hotState = { level: 'all', keyword: '' };

  function hotChart() {
    var box = $('#hot-bars');
    if (!box || !S.hot) return;
    var series = (S.hot.series || []).slice(-S.hotDays);
    if (!series.length) {
      box.innerHTML = '<div class="empty" style="width:100%">暂无趋势数据</div>';
      return;
    }
    var values = series.map(function (s) { return (s.views || 0) + (s.quotes || 0) * 3; });
    var max = Math.max.apply(null, values.concat([1]));
    var peak = values.indexOf(Math.max.apply(null, values));
    var dense = series.length > 10;
    var step = series.length <= 7 ? 1 : (series.length <= 30 ? 5 : 15);
    box.className = 'bars' + (dense ? ' dense' : '');
    box.innerHTML = series.map(function (s, i) {
      var v = values[i];
      var h = Math.max(2, Math.round((v / max) * 100));
      var dt = new Date(s.date + 'T00:00:00Z');
      var label = series.length <= 7
        ? '周' + '日一二三四五六'[dt.getUTCDay()]
        : s.date.slice(5).replace('-', '/');
      var show = series.length <= 7 || i % step === 0 || i === series.length - 1;
      return '<div class="bar-col">' +
        '<div class="bar-val">' + (v || '') + '</div>' +
        '<div class="bar' + (i === peak && v > 0 ? ' peak' : '') + '" style="height:' + h + '%"></div>' +
        '<div class="bar-x">' + (show ? label : '') + '</div>' +
      '</div>';
    }).join('');
  }

  var LEVELS = {
    super: { label: '超级爆款', cls: 'red' },
    hot: { label: '热销', cls: 'amber' },
    potential: { label: '潜力', cls: 'blue' },
    normal: { label: '普通', cls: 'gray' }
  };

  function hotTable() {
    var wrap = $('#hot-table');
    if (!wrap || !S.hot) return;
    var all = S.hot.items || [];
    var rows = all;
    if (hotState.level !== 'all') rows = rows.filter(function (it) { return it.level === hotState.level; });
    if (hotState.keyword) {
      var kw = hotState.keyword.toLowerCase();
      rows = rows.filter(function (it) {
        return [it.name, it.slug, it.brand].join(' ').toLowerCase().indexOf(kw) !== -1;
      });
    }
    var countEl = $('#hot-count');
    if (countEl) countEl.textContent = rows.length + ' 个产品 · 更新于 ' + fmtTime(S.hot.updated);

    if (!all.length) {
      wrap.innerHTML = '<div class="empty"><strong>暂无统计数据</strong>前台还没有产生浏览或询价记录。有客户打开产品详情或点击询价按钮后，这里会自动出现排行。</div>';
      return;
    }
    if (!rows.length) {
      wrap.innerHTML = '<div class="empty">没有符合条件的产品</div>';
      return;
    }

    var html = rows.map(function (it, i) {
      var lv = LEVELS[it.level] || LEVELS.normal;
      var trend = it.trend > 0 ? '<span style="color:var(--green)">↑ ' + it.trend + '%</span>'
        : it.trend < 0 ? '<span style="color:var(--red)">↓ ' + Math.abs(it.trend) + '%</span>'
        : '<span class="muted">—</span>';
      return '<tr>' +
        '<td><div class="rank' + (i < 3 && hotState.level === 'all' && !hotState.keyword ? ' top' : '') + '">' + (i + 1) + '</div></td>' +
        '<td><div class="cell-prod"><div><div class="nm">' + esc(it.name || it.slug) + '</div><div class="sub">' + esc(it.brand || '') + '</div></div></div></td>' +
        '<td><div class="heat"><span class="heat-num">' + it.heat + '</span><div class="heat-track"><div class="heat-fill" style="width:' + it.heat + '%"></div></div></div></td>' +
        '<td class="num">' + num(it.views) + '</td>' +
        '<td class="num">' + num(it.quotes) + '</td>' +
        '<td class="num">' + (it.conversion || 0) + '%</td>' +
        '<td>' + trend + '</td>' +
        '<td><span class="tag ' + lv.cls + '">' + lv.label + '</span></td>' +
      '</tr>';
    }).join('');

    wrap.innerHTML = '<div class="table-wrap"><table class="grid"><thead><tr>' +
      '<th style="width:54px">排名</th><th>产品</th><th>热度分</th><th>浏览</th><th>询价</th><th>转化率</th><th>近 3 日趋势</th><th>等级</th>' +
      '</tr></thead><tbody>' + html + '</tbody></table></div>';
  }

  function bindHot(root) {
    var refresh = $('#hot-refresh', root);
    if (refresh) refresh.onclick = function () { S.hot = null; renderView('hot'); };
    var exp = $('#hot-export', root);
    if (exp) exp.onclick = function () {
      var items = (S.hot && S.hot.items) || [];
      if (!items.length) { toast('暂无可导出的数据'); return; }
      downloadCSV('hot-products-' + new Date().toISOString().slice(0, 10) + '.csv',
        ['排名', '产品', '品牌', '热度分', '浏览', '询价', '转化率', '等级'],
        items.map(function (it, i) {
          return [i + 1, it.name, it.brand, it.heat, it.views, it.quotes, (it.conversion || 0) + '%', it.level];
        }));
    };
    var reset = $('#hot-reset', root);
    if (reset) reset.onclick = function () {
      if (!confirm('确定清空全部浏览与询价点击统计？清空后无法恢复，仅用于删除测试数据。')) return;
      reset.disabled = true;
      api('/api/hot-products', { method: 'POST', body: { action: 'reset' } }).then(function (r) {
        toast('已清空 ' + (r.removed || 0) + ' 个产品的统计数据');
        S.hot = null;
        renderView('hot');
      }).catch(function (e) {
        reset.disabled = false;
        toast('重置失败：' + e.message);
      });
    };
    var range = $('#hot-range', root);
    if (range) range.onclick = function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      S.hotDays = parseInt(b.getAttribute('data-days'), 10);
      $$('button', range).forEach(function (x) { x.classList.toggle('on', x === b); });
      hotChart();
    };
    var tabs = $('#hot-tabs', root);
    if (tabs) tabs.onclick = function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      hotState.level = b.getAttribute('data-level');
      $$('button', tabs).forEach(function (x) { x.classList.toggle('on', x === b); });
      hotTable();
    };
    var search = $('#hot-search', root);
    if (search) search.oninput = function () {
      hotState.keyword = this.value.trim();
      hotTable();
    };
    hotChart();
    hotTable();
  }

  /* ================= 视图：产品管理 ================= */
  function productsView() {
    var list = S.data.products;
    var brands = {};
    list.forEach(function (p) { if (p.brand) brands[p.brand] = (brands[p.brand] || 0) + 1; });

    var filtered = list.filter(function (p) {
      if (S.prodBrand !== 'all' && p.brand !== S.prodBrand) return false;
      if (S.prodStatus === 'on' && p.published === false) return false;
      if (S.prodStatus === 'off' && p.published !== false) return false;
      if (S.prodStatus === 'featured' && !p.featured) return false;
      if (S.prodQuery) {
        var q = S.prodQuery.toLowerCase();
        var hay = [p.name, p.model, p.oem, p.engine, p.fits, p.brand, p.name_zh, p.name_ar].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    var selCount = Object.keys(S.selected).length;

    var rows = filtered.map(function (p) {
      var on = p.published !== false;
      return '<tr data-slug="' + esc(p.slug) + '">' +
        '<td><input type="checkbox" class="check" data-sel="' + esc(p.slug) + '"' + (S.selected[p.slug] ? ' checked' : '') + '></td>' +
        '<td><div class="cell-prod">' +
          '<div class="thumb">' + (p.image ? '<img src="' + esc(imgSrc(p.image)) + '" alt="" loading="lazy">' : '📦') + '</div>' +
          '<div><div class="nm">' + esc(p.name || p.slug) + '</div><div class="sub">' + esc(p.model || '') + (p.oem ? ' · OEM ' + esc(p.oem) : '') + '</div></div>' +
        '</div></td>' +
        '<td><span class="tag blue">' + esc(p.brand || '—') + '</span></td>' +
        '<td class="muted">' + esc(truncate(p.engine || '—', 18)) + '</td>' +
        '<td class="muted">' + esc(truncate(p.fits || '—', 26)) + '</td>' +
        '<td><label class="switch"><input type="checkbox" data-pub="' + esc(p.slug) + '"' + (on ? ' checked' : '') + '><i></i></label></td>' +
        '<td><button class="btn sm ghost" data-feat="' + esc(p.slug) + '" title="首页推荐" style="font-size:15px;color:' + (p.featured ? '#c9a227' : '#c3cfdc') + '">' + (p.featured ? '★' : '☆') + '</button></td>' +
        '<td class="actions">' +
          '<button class="btn sm" data-edit="' + esc(p.slug) + '">编辑</button> ' +
          '<button class="btn sm ghost" data-del="' + esc(p.slug) + '" style="color:var(--red)">删除</button>' +
        '</td>' +
      '</tr>';
    }).join('');

    var brandOpts = '<option value="all">全部品牌</option>' + Object.keys(brands).sort().map(function (b) {
      return '<option value="' + esc(b) + '"' + (S.prodBrand === b ? ' selected' : '') + '>' + esc(b) + ' (' + brands[b] + ')</option>';
    }).join('');

    return '' +
      '<div class="page-head">' +
        '<div><h1>📦 产品管理 <span class="en">Products</span></h1>' +
        '<div class="desc">共 ' + list.length + ' 款产品 · ' + Object.keys(brands).length + ' 个品牌。上下架、改图、改参数后自动同步到前台。</div></div>' +
        '<div class="head-actions"><button class="btn primary" id="prod-new">＋ 新增产品</button></div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="toolbar">' +
          '<div class="search"><span class="mag">🔍</span><input id="prod-search" placeholder="搜索名称 / 型号 / OEM / 发动机 / 适配车型" value="' + esc(S.prodQuery) + '"></div>' +
          '<select class="field" id="prod-brand">' + brandOpts + '</select>' +
          '<div class="seg" id="prod-status">' +
            '<button data-s="all" class="' + (S.prodStatus === 'all' ? 'on' : '') + '">全部</button>' +
            '<button data-s="on" class="' + (S.prodStatus === 'on' ? 'on' : '') + '">已上架</button>' +
            '<button data-s="off" class="' + (S.prodStatus === 'off' ? 'on' : '') + '">已下架</button>' +
            '<button data-s="featured" class="' + (S.prodStatus === 'featured' ? 'on' : '') + '">推荐</button>' +
          '</div>' +
          '<span style="margin-left:auto;font-size:12px;color:var(--soft)">' + filtered.length + ' 条结果</span>' +
        '</div>' +
        (selCount ? '<div class="toolbar" style="background:#f7fbff">' +
          '<span style="font-size:12.5px;color:var(--brand)">已选择 ' + selCount + ' 项</span>' +
          '<button class="btn sm" data-bulk="on">批量上架</button>' +
          '<button class="btn sm" data-bulk="off">批量下架</button>' +
          '<button class="btn sm danger" data-bulk="delete">批量删除</button>' +
          '<button class="btn sm ghost" data-bulk="clear" style="margin-left:auto">取消选择</button>' +
        '</div>' : '') +
        (filtered.length
          ? '<div class="table-wrap"><table class="grid"><thead><tr>' +
              '<th style="width:34px"><input type="checkbox" class="check" id="prod-all"></th>' +
              '<th>产品</th><th>品牌</th><th>发动机</th><th>适配车型</th><th style="width:64px">上架</th><th style="width:52px">推荐</th><th></th>' +
            '</tr></thead><tbody>' + rows + '</tbody></table></div>'
          : '<div class="empty"><strong>没有匹配的产品</strong>调整搜索或筛选条件，或新增一款产品。</div>') +
      '</div>';
  }

  function bindProducts(root) {
    var search = $('#prod-search', root);
    if (search) search.oninput = function () {
      S.prodQuery = this.value.trim();
      renderView('products');
      var s = $('#prod-search');
      if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
    };
    var brand = $('#prod-brand', root);
    if (brand) brand.onchange = function () { S.prodBrand = this.value; renderView('products'); };
    var status = $('#prod-status', root);
    if (status) status.onclick = function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      S.prodStatus = b.getAttribute('data-s');
      renderView('products');
    };
    var addBtn = $('#prod-new', root);
    if (addBtn) addBtn.onclick = function () { openProductDrawer(null); };
    var all = $('#prod-all', root);
    if (all) all.onchange = function () {
      S.selected = {};
      if (this.checked) {
        var filtered = currentProductRows();
        filtered.forEach(function (p) { S.selected[p.slug] = true; });
      }
      renderView('products');
    };

    root.addEventListener('click', function (e) {
      var edit = e.target.closest('[data-edit]');
      if (edit) {
        var slug = edit.getAttribute('data-edit');
        var p = S.data.products.filter(function (x) { return x.slug === slug; })[0];
        if (p) openProductDrawer(p);
        return;
      }
      var del = e.target.closest('[data-del]');
      if (del) {
        var dslug = del.getAttribute('data-del');
        var prod = S.data.products.filter(function (x) { return x.slug === dslug; })[0];
        if (!prod) return;
        confirmDialog({
          title: '删除产品「' + (prod.name || dslug) + '」？',
          text: '文件将从仓库中删除，前台约 1 分钟后更新。此操作不可撤销。',
          okText: '删除',
          danger: true
        }).then(function (ok) {
          if (!ok) return;
          if (PREVIEW) {
            S.data.products = S.data.products.filter(function (x) { return x.slug !== dslug; });
            renderView('products');
            toast('预览模式：已从列表移除');
            return;
          }
          api('/api/content', { method: 'POST', body: { action: 'delete', type: 'product', slug: dslug } })
            .then(function () {
              S.data.products = S.data.products.filter(function (x) { return x.slug !== dslug; });
              delete S.selected[dslug];
              renderView('products');
              updateCounts();
              toast('已删除，约 1 分钟后前台生效', 'ok');
            })
            .catch(function (err) { toast('删除失败：' + err.message, 'err'); });
        });
        return;
      }
      var feat = e.target.closest('[data-feat]');
      if (feat) {
        var fslug = feat.getAttribute('data-feat');
        var fp = S.data.products.filter(function (x) { return x.slug === fslug; })[0];
        if (!fp) return;
        fp.featured = !fp.featured;
        saveProductSilent(fp, '推荐状态已更新');
        return;
      }
      var bulk = e.target.closest('[data-bulk]');
      if (bulk) {
        var mode = bulk.getAttribute('data-bulk');
        if (mode === 'clear') { S.selected = {}; renderView('products'); return; }
        runBulk(mode);
      }
    });

    root.addEventListener('change', function (e) {
      var sel = e.target.closest('[data-sel]');
      if (sel) {
        var s = sel.getAttribute('data-sel');
        if (sel.checked) S.selected[s] = true; else delete S.selected[s];
        renderView('products');
        return;
      }
      var pub = e.target.closest('[data-pub]');
      if (pub) {
        var slug = pub.getAttribute('data-pub');
        var p = S.data.products.filter(function (x) { return x.slug === slug; })[0];
        if (!p) return;
        p.published = pub.checked;
        saveProductSilent(p, pub.checked ? '已上架' : '已下架');
      }
    });
  }

  function currentProductRows() {
    return S.data.products.filter(function (p) {
      if (S.prodBrand !== 'all' && p.brand !== S.prodBrand) return false;
      if (S.prodStatus === 'on' && p.published === false) return false;
      if (S.prodStatus === 'off' && p.published !== false) return false;
      if (S.prodStatus === 'featured' && !p.featured) return false;
      if (S.prodQuery) {
        var q = S.prodQuery.toLowerCase();
        var hay = [p.name, p.model, p.oem, p.engine, p.fits, p.brand, p.name_zh, p.name_ar].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function productPayload(p) {
    var out = {};
    ['name', 'brand', 'model', 'oem', 'engine', 'fits', 'category', 'material', 'process', 'surface',
      'excerpt', 'description', 'seo_title', 'seo_description', 'image',
      'name_zh', 'excerpt_zh', 'description_zh', 'name_ar', 'excerpt_ar', 'description_ar'].forEach(function (k) {
      out[k] = p[k] == null ? '' : p[k];
    });
    out.published = p.published !== false;
    out.featured = !!p.featured;
    out.gallery = Array.isArray(p.gallery) ? p.gallery.filter(function (g) { return g && g.image; }) : [];
    out.date = p.date ? (String(p.date).length <= 16 ? p.date + ':00.000Z' : p.date) : new Date().toISOString();
    return out;
  }

  function saveProductSilent(p, msg) {
    if (PREVIEW) { toast('预览模式：' + msg); renderView('products'); return; }
    api('/api/content', {
      method: 'POST',
      body: { action: 'save', type: 'product', slug: p.slug, data: productPayload(p), label: p.name }
    }).then(function () {
      toast(msg + '，约 1 分钟后前台生效', 'ok');
      renderView('products');
    }).catch(function (err) {
      toast('保存失败：' + err.message, 'err');
      renderView('products');
    });
  }

  function runBulk(mode) {
    var slugs = Object.keys(S.selected);
    if (!slugs.length) return;
    var targets = S.data.products.filter(function (p) { return S.selected[p.slug]; });

    if (mode === 'delete') {
      confirmDialog({ title: '批量删除 ' + slugs.length + ' 款产品？', text: '删除后无法恢复，请确认。', okText: '删除', danger: true })
        .then(function (ok) {
          if (!ok) return;
          if (PREVIEW) {
            S.data.products = S.data.products.filter(function (p) { return !S.selected[p.slug]; });
            S.selected = {};
            renderView('products');
            return;
          }
          Promise.all(slugs.map(function (slug) {
            return api('/api/content', { method: 'POST', body: { action: 'delete', type: 'product', slug: slug } });
          })).then(function () {
            S.data.products = S.data.products.filter(function (p) { return !S.selected[p.slug]; });
            S.selected = {};
            renderView('products');
            updateCounts();
            toast('已删除 ' + slugs.length + ' 款产品', 'ok');
          }).catch(function (err) { toast('批量删除失败：' + err.message, 'err'); });
        });
      return;
    }

    var published = mode === 'on';
    if (PREVIEW) {
      targets.forEach(function (p) { p.published = published; });
      S.selected = {};
      renderView('products');
      toast('预览模式：已' + (published ? '上架' : '下架') + ' ' + slugs.length + ' 款');
      return;
    }
    Promise.all(targets.map(function (p) {
      p.published = published;
      return api('/api/content', {
        method: 'POST',
        body: { action: 'save', type: 'product', slug: p.slug, data: productPayload(p), label: p.name }
      });
    })).then(function () {
      S.selected = {};
      renderView('products');
      toast('已' + (published ? '上架' : '下架') + ' ' + slugs.length + ' 款产品', 'ok');
    }).catch(function (err) { toast('批量操作失败：' + err.message, 'err'); });
  }

  function openProductDrawer(product) {
    var isNew = !product;
    var draft = isNew ? {
      name: '', brand: 'Toyota', model: '', oem: '', engine: '', fits: '', category: 'Crankshaft',
      published: true, featured: false, image: '', gallery: [], material: '', process: '', surface: '',
      excerpt: '', description: '', seo_title: '', seo_description: '', date: new Date().toISOString(),
      name_zh: '', excerpt_zh: '', description_zh: '', name_ar: '', excerpt_ar: '', description_ar: ''
    } : clone(product);

    var renderBody = function () {
      return PRODUCT_GROUPS.map(function (g) {
        var html = '<div class="form-group"><h4>' + esc(g.title) + '</h4>' + fieldsHTML(g.fields, draft, '') + '</div>';
        if (g.list) {
          html += '<div class="form-group">' + listHTML(g.list, draft[g.list.key], g.list.key) + '</div>';
          listSectionRegistry[g.list.key] = g.list;
        }
        return html;
      }).join('');
    };

    var el = openDrawer({
      title: isNew ? '新增产品' : '编辑产品',
      sub: isNew ? '填写基本信息后保存，产品将立即出现在后台列表中' : (product.name || product.slug) + ' · ' + (product.brand || ''),
      body: renderBody(),
      foot: '<button class="btn" data-cancel>取消</button><button class="btn primary" data-save>保存产品</button>',
      onMount: function (root) {
        var bodyEl = $('#drawer-body', root);
        bindForm(bodyEl, draft, null, function () {
          setDrawerBody(renderBody());
        });
        $('#drawer-x', root) && ($('#drawer-x', root).onclick = closeDrawer);

        var cancel = root.querySelector('[data-cancel]');
        if (cancel) cancel.onclick = closeDrawer;

        var save = root.querySelector('[data-save]');
        save.onclick = function () {
          if (!String(draft.name || '').trim()) { toast('请填写产品名称', 'err'); return; }
          if (!String(draft.model || '').trim()) { toast('请填写型号', 'err'); return; }

          var slug = isNew ? slugify(draft.brand + '-' + draft.model) : product.slug;
          if (!slug) slug = 'product-' + Date.now();

          if (isNew) {
            var exists = S.data.products.some(function (p) { return p.slug === slug; });
            if (exists) {
              var n = 2;
              while (S.data.products.some(function (p) { return p.slug === slug + '-' + n; })) n++;
              slug = slug + '-' + n;
            }
          }

          var payload = productPayload(draft);
          if (PREVIEW) {
            var idx = S.data.products.findIndex(function (p) { return p.slug === slug; });
            var rec = Object.assign({ slug: slug }, payload);
            if (idx >= 0) S.data.products[idx] = rec; else S.data.products.push(rec);
            closeDrawer();
            renderView('products');
            updateCounts();
            toast('预览模式：已保存到本地列表');
            return;
          }

          save.disabled = true;
          save.textContent = '保存中…';
          api('/api/content', {
            method: 'POST',
            body: { action: 'save', type: 'product', slug: slug, data: payload, label: payload.name }
          }).then(function () {
            var rec2 = Object.assign({ slug: slug }, payload);
            var i = S.data.products.findIndex(function (p) { return p.slug === slug; });
            if (i >= 0) S.data.products[i] = rec2; else S.data.products.push(rec2);
            S.data.products.sort(function (a, b) {
              return String(a.brand).localeCompare(String(b.brand)) || String(a.name).localeCompare(String(b.name));
            });
            closeDrawer();
            renderView('products');
            updateCounts();
            toast('产品已保存，约 1 分钟后前台生效', 'ok');
          }).catch(function (err) {
            save.disabled = false;
            save.textContent = '保存产品';
            toast('保存失败：' + err.message, 'err');
          });
        };
      }
    });
    return el;
  }

  /* ================= 视图：品牌管理 ================= */
  function brandsView() {
    var list = S.data.brands;
    var counts = {};
    S.data.products.forEach(function (p) { if (p.brand) counts[p.brand] = (counts[p.brand] || 0) + 1; });

    var q = S.brandQuery.toLowerCase();
    var filtered = list.filter(function (b) {
      return !q || String(b.name || '').toLowerCase().indexOf(q) !== -1 || String(b.slug || '').indexOf(q) !== -1;
    });

    var cards = filtered.map(function (b) {
      var cnt = counts[b.name] || 0;
      return '<div class="brand-card">' +
        '<div class="top">' +
          '<div class="logo">' + (b.logo ? '<img src="' + esc(imgSrc(b.logo)) + '" alt="">' : esc((b.name || '?').slice(0, 2))) + '</div>' +
          '<div><div class="nm">' + esc(b.name || b.slug) + '</div><div class="sl">' + esc(b.slug || '') + '</div></div>' +
        '</div>' +
        '<div class="desc">' + esc(truncate(b.description || '暂无品牌介绍', 70)) + '</div>' +
        '<div class="foot">' +
          '<span class="cnt">' + cnt + ' 款产品</span>' +
          '<button class="btn sm" data-edit-brand="' + esc(b.slug) + '">编辑</button>' +
          '<button class="btn sm ghost" data-del-brand="' + esc(b.slug) + '" style="color:var(--red)">删除</button>' +
        '</div>' +
      '</div>';
    }).join('');

    return '' +
      '<div class="page-head">' +
        '<div><h1>🏷️ 品牌管理 <span class="en">Brands</span></h1>' +
        '<div class="desc">维护品牌名称、Logo 与介绍。品牌同时作为产品筛选下拉选项。</div></div>' +
        '<div class="head-actions"><button class="btn primary" id="brand-new">＋ 新增品牌</button></div>' +
      '</div>' +
      '<div class="card" style="margin-bottom:16px">' +
        '<div class="toolbar" style="border-bottom:0">' +
          '<div class="search"><span class="mag">🔍</span><input id="brand-search" placeholder="搜索品牌名称 / 标识" value="' + esc(S.brandQuery) + '"></div>' +
          '<span style="margin-left:auto;font-size:12px;color:var(--soft)">' + list.length + ' 个品牌</span>' +
        '</div>' +
      '</div>' +
      (filtered.length ? '<div class="brand-grid">' + cards + '</div>'
        : '<div class="card"><div class="empty"><strong>暂无品牌</strong>点击右上角新增品牌。</div></div>');
  }

  function bindBrands(root) {
    var search = $('#brand-search', root);
    if (search) search.oninput = function () {
      S.brandQuery = this.value.trim();
      renderView('brands');
      var s = $('#brand-search');
      if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
    };
    var add = $('#brand-new', root);
    if (add) add.onclick = function () { openBrandDrawer(null); };

    root.addEventListener('click', function (e) {
      var edit = e.target.closest('[data-edit-brand]');
      if (edit) {
        var slug = edit.getAttribute('data-edit-brand');
        var b = S.data.brands.filter(function (x) { return x.slug === slug; })[0];
        if (b) openBrandDrawer(b);
        return;
      }
      var del = e.target.closest('[data-del-brand]');
      if (del) {
        var dslug = del.getAttribute('data-del-brand');
        var brand = S.data.brands.filter(function (x) { return x.slug === dslug; })[0];
        var used = S.data.products.filter(function (p) { return p.brand === (brand && brand.name); }).length;
        confirmDialog({
          title: '删除品牌「' + (brand ? brand.name : dslug) + '」？',
          text: used ? '该品牌下还有 ' + used + ' 款产品，删除品牌不会删除产品，但产品列表中的品牌筛选会保留。' : '删除后不可恢复。',
          okText: '删除',
          danger: true
        }).then(function (ok) {
          if (!ok) return;
          if (PREVIEW) {
            S.data.brands = S.data.brands.filter(function (x) { return x.slug !== dslug; });
            renderView('brands');
            return;
          }
          api('/api/content', { method: 'POST', body: { action: 'delete', type: 'brand', slug: dslug } })
            .then(function () {
              S.data.brands = S.data.brands.filter(function (x) { return x.slug !== dslug; });
              renderView('brands');
              updateCounts();
              toast('品牌已删除', 'ok');
            })
            .catch(function (err) { toast('删除失败：' + err.message, 'err'); });
        });
      }
    });
  }

  function openBrandDrawer(brand) {
    var isNew = !brand;
    var draft = isNew ? { name: '', slug: '', logo: '', description: '' } : clone(brand);

    var renderBody = function () {
      return '<div class="form-group"><h4>品牌信息</h4>' +
        fieldsHTML([
          { k: 'name', label: '品牌名称', type: 'text', req: true },
          { k: 'slug', label: '标识 Slug', type: 'text', tip: '小写英文，例如 toyota' },
          { k: 'logo', label: '品牌 Logo', type: 'image' },
          { k: 'description', label: '品牌介绍', type: 'textarea', rows: 4 }
        ], draft, '') + '</div>';
    };

    openDrawer({
      title: isNew ? '新增品牌' : '编辑品牌',
      sub: isNew ? '标识用于生成文件名，建议使用品牌英文小写' : (brand.name || brand.slug),
      body: renderBody(),
      foot: '<button class="btn" data-cancel>取消</button><button class="btn primary" data-save>保存品牌</button>',
      onMount: function (root) {
        var bodyEl = $('#drawer-body', root);
        bindForm(bodyEl, draft, function () {
          if (isNew) {
            var slugInput = bodyEl.querySelector('[data-path="slug"]');
            if (slugInput && !slugInput.dataset.touched) {
              var auto = slugify(draft.name);
              slugInput.value = auto;
              draft.slug = auto;
            }
          }
        }, function () { setDrawerBody(renderBody()); });

        var slugField = bodyEl.querySelector('[data-path="slug"]');
        if (slugField) slugField.addEventListener('input', function () { slugField.dataset.touched = '1'; });

        root.querySelector('[data-cancel]').onclick = closeDrawer;
        var save = root.querySelector('[data-save]');
        save.onclick = function () {
          var name = String(draft.name || '').trim();
          if (!name) { toast('请填写品牌名称', 'err'); return; }
          var slug = slugify(draft.slug || name);
          if (!slug) { toast('标识 Slug 不合法', 'err'); return; }

          var payload = { name: name, slug: slug, logo: draft.logo || '', description: draft.description || '' };

          if (PREVIEW) {
            var i = S.data.brands.findIndex(function (b) { return b.slug === slug; });
            var rec = Object.assign({ slug: slug }, payload);
            if (i >= 0) S.data.brands[i] = rec; else S.data.brands.push(rec);
            closeDrawer(); renderView('brands'); updateCounts();
            toast('预览模式：已保存到本地列表');
            return;
          }

          save.disabled = true; save.textContent = '保存中…';
          api('/api/content', { method: 'POST', body: { action: 'save', type: 'brand', slug: slug, data: payload, label: name } })
            .then(function () {
              var i2 = S.data.brands.findIndex(function (b) { return b.slug === slug; });
              var rec2 = Object.assign({ slug: slug }, payload);
              if (i2 >= 0) S.data.brands[i2] = rec2; else S.data.brands.push(rec2);
              closeDrawer(); renderView('brands'); updateCounts();
              toast('品牌已保存', 'ok');
            })
            .catch(function (err) {
              save.disabled = false; save.textContent = '保存品牌';
              toast('保存失败：' + err.message, 'err');
            });
        };
      }
    });
  }

  /* ================= 视图：页面管理 ================= */
  var PAGE_LANGS = [
    { code: 'en', label: 'English', sub: '英文' },
    { code: 'zh', label: '中文', sub: '简体中文' },
    { code: 'ar', label: 'العربية', sub: '阿拉伯语' }
  ];

  function pageSource(slug, lang) {
    var key = slug + '.' + lang;
    if (S.data.pagesI18n[key]) return S.data.pagesI18n[key];
    // 译文尚未建立时以英文内容作为底稿，便于直接在原文上翻译
    return lang === 'en' ? {} : (S.data.pages[slug] || {});
  }

  function pagesView() {
    var schema = PAGE_SCHEMAS[S.pageSlug] || [];
    if (!S.pageDraft || S.pageDraft.__slug !== S.pageSlug || S.pageDraft.__lang !== S.pageLang) {
      S.pageDraft = clone(pageSource(S.pageSlug, S.pageLang));
      S.pageDraft.__slug = S.pageSlug;
      S.pageDraft.__lang = S.pageLang;
      S.pageDirty = false;
      S.pageOpen = { [S.pageSlug + '.' + S.pageLang]: { [schema[0] ? schema[0].key : '']: true } };
    }
    var openSet = S.pageOpen[S.pageSlug + '.' + S.pageLang] || {};
    var sections = schema.map(function (s, i) { return Object.assign({}, s, { no: i + 1 }); });
    S.sections = sections;

    sections.forEach(function (s) {
      if (s.kind === 'list') listSectionRegistry[s.key] = s;
      if (s.extra) listSectionRegistry[s.key + '.' + s.extra.key] = Object.assign({ title: s.extra.title }, s.extra);
    });

    var tabs = PAGE_META.map(function (m) {
      return '<button data-page="' + m.slug + '" class="' + (S.pageSlug === m.slug ? 'on' : '') + '">' + m.icon + ' ' + m.label + '</button>';
    }).join('');

    var langTabs = PAGE_LANGS.map(function (l) {
      return '<button data-lang="' + l.code + '" class="' + (S.pageLang === l.code ? 'on' : '') + '">' + l.label + '</button>';
    }).join('');

    var body = sections.map(function (s) {
      return pageSectionHTML(s, S.pageDraft, !!openSet[s.key]);
    }).join('');

    var curPage = (PAGE_META.filter(function (m) { return m.slug === S.pageSlug; })[0] || {}).label || '';
    var curLang = (PAGE_LANGS.filter(function (l) { return l.code === S.pageLang; })[0] || {}).sub || '';
    var langHint = S.pageLang === 'en'
      ? '保存后写入 content/pages/' + S.pageSlug + '.json，英文站点立即生效。'
      : '保存后写入 content/pages/' + S.pageSlug + '.' + S.pageLang + '.json，' + (S.pageLang === 'zh' ? '/zh/' : '/ar/') + ' 站点立即生效。';
    var missing = S.pageLang !== 'en' && !S.data.pagesI18n[S.pageSlug + '.' + S.pageLang];

    return '' +
      '<div class="page-head">' +
        '<div><h1>📄 页面管理 <span class="en">Pages</span></h1>' +
        '<div class="desc">按前台版块逐块修改文案与图片，保存后自动发布。当前：' + esc(curPage) + ' · ' + esc(curLang) + '</div></div>' +
      '</div>' +
      '<div class="seg" id="page-tabs" style="margin-bottom:10px">' + tabs + '</div>' +
      '<div class="langbar">' +
        '<span class="lb-label">编辑语言</span>' +
        '<div class="seg" id="page-lang-tabs">' + langTabs + '</div>' +
        '<span class="lb-hint">' + esc(langHint) + '</span>' +
      '</div>' +
      (missing ? '<div class="notice">该页面还没有 ' + esc(curLang) + ' 内容，已载入英文原文作为底稿，翻译后保存即可生成对应语言文件。</div>' : '') +
      '<div id="page-form">' + body + '</div>' +
      '<div class="savebar">' +
        '<span class="state' + (S.pageDirty ? ' dirty' : '') + '">' + (S.pageDirty ? '有未保存的修改' : '所有修改已保存') + '</span>' +
        '<div class="right">' +
          '<button class="btn" id="page-reset">放弃修改</button>' +
          '<button class="btn primary" id="page-save">保存并发布</button>' +
        '</div>' +
      '</div>';
  }

  function pageSectionHTML(section, data, open) {
    var val = data[section.key];
    var summary = '';
    var inner = '';

    if (section.kind === 'list') {
      summary = (Array.isArray(val) ? val.length : 0) + ' 项';
      inner = listHTML({ item: section.item, summaryKey: section.summaryKey }, val, section.key);
    } else {
      if (section.fields && section.fields.length) {
        summary = truncate(stripTags(getPath(data, section.key + '.' + section.fields[0].k) || ''), 30);
      }
      inner = fieldsHTML(section.fields, data[section.key] || {}, section.key);
      if (section.extra) {
        inner += listHTML({
          title: section.extra.title,
          item: section.extra.item,
          summaryKey: section.extra.summaryKey
        }, data[section.key] ? data[section.key][section.extra.key] : [], section.key + '.' + section.extra.key);
      }
    }

    return '<div class="acc' + (open ? ' open' : '') + '" data-acc="' + section.key + '">' +
      '<div class="acc-head">' +
        '<span class="no">' + (section.no || '') + '</span>' +
        '<span class="ttl">' + esc(section.title) + '</span>' +
        '<span class="badge">' + esc(summary) + '</span>' +
        '<span class="chev">▼</span>' +
      '</div>' +
      '<div class="acc-body">' + inner + '</div>' +
    '</div>';
  }

  function refreshSection(key) {
    var el = document.querySelector('[data-acc="' + key + '"]');
    if (!el) return;
    var sections = S.sections || [];
    var section = sections.filter(function (s) { return s.key === key; })[0];
    if (!section) return;
    var open = el.classList.contains('open');
    var wrap = document.createElement('div');
    wrap.innerHTML = pageSectionHTML(section, S.pageDraft, open);
    el.replaceWith(wrap.firstElementChild);
  }

  function bindPages(root) {
    var tabs = $('#page-tabs', root);
    if (tabs) tabs.onclick = function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      var slug = b.getAttribute('data-page');
      if (slug === S.pageSlug) return;
      var go = function () {
        S.pageSlug = slug;
        S.pageDraft = null;
        renderView('pages');
      };
      if (S.pageDirty) {
        confirmDialog({ title: '放弃未保存的修改？', text: '切换页面后，当前页面尚未保存的修改将丢失。', okText: '放弃并切换', danger: true })
          .then(function (ok) { if (ok) go(); });
      } else go();
    };

    var langTabs = $('#page-lang-tabs', root);
    if (langTabs) langTabs.onclick = function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      var lang = b.getAttribute('data-lang');
      if (lang === S.pageLang) return;
      var go = function () {
        S.pageLang = lang;
        S.pageDraft = null;
        renderView('pages');
      };
      if (S.pageDirty) {
        confirmDialog({ title: '放弃未保存的修改？', text: '切换编辑语言后，当前语言尚未保存的修改将丢失。', okText: '放弃并切换', danger: true })
          .then(function (ok) { if (ok) go(); });
      } else go();
    };

    var form = $('#page-form', root);
    if (form) {
      bindForm(form, S.pageDraft, function () {
        if (!S.pageDirty) {
          S.pageDirty = true;
          var st = document.querySelector('.savebar .state');
          if (st) { st.classList.add('dirty'); st.textContent = '有未保存的修改'; }
        }
      }, refreshSection);

      form.addEventListener('click', function (e) {
        var head = e.target.closest('.acc-head');
        if (head) {
          var acc = head.parentElement;
          acc.classList.toggle('open');
          var key = acc.getAttribute('data-acc');
          var store = S.pageSlug + '.' + S.pageLang;
          if (!S.pageOpen[store]) S.pageOpen[store] = {};
          S.pageOpen[store][key] = acc.classList.contains('open');
        }
      });
    }

    var save = $('#page-save', root);
    if (save) save.onclick = function () {
      var data = clone(S.pageDraft);
      delete data.__slug;
      delete data.__lang;
      var storeKey = S.pageSlug + '.' + S.pageLang;
      if (PREVIEW) {
        if (S.pageLang === 'en') S.data.pages[S.pageSlug] = data;
        S.data.pagesI18n[storeKey] = data;
        S.pageDirty = false;
        renderView('pages');
        toast('预览模式：已保存到本地');
        return;
      }
      save.disabled = true;
      save.textContent = '保存中…';
      api('/api/content', {
        method: 'POST',
        body: { action: 'save', type: 'page', slug: S.pageSlug, lang: S.pageLang, data: data, label: S.pageSlug }
      }).then(function () {
        if (S.pageLang === 'en') S.data.pages[S.pageSlug] = data;
        S.data.pagesI18n[storeKey] = data;
        S.pageDirty = false;
        renderView('pages');
        toast('页面已保存，约 1 分钟后前台生效', 'ok');
      }).catch(function (err) {
        save.disabled = false;
        save.textContent = '保存并发布';
        toast('保存失败：' + err.message, 'err');
      });
    };

    var reset = $('#page-reset', root);
    if (reset) reset.onclick = function () {
      if (!S.pageDirty) { toast('没有需要放弃的修改'); return; }
      confirmDialog({ title: '放弃当前页面的修改？', text: '将恢复到上次保存的内容。', okText: '放弃', danger: true })
        .then(function (ok) {
          if (!ok) return;
          S.pageDraft = null;
          renderView('pages');
          toast('已恢复');
        });
    };
  }

  /* ================= 视图：全局设置 ================= */
  function settingsView() {
    if (!S.settingsDraft) S.settingsDraft = clone(S.data.settings || {});
    var body = SETTINGS_GROUPS.map(function (g) {
      return '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>' + esc(g.title) + '</h2></div>' +
        '<div class="card-body">' + fieldsHTML(g.fields, S.settingsDraft, '') + '</div></div>';
    }).join('');

    return '' +
      '<div class="page-head">' +
        '<div><h1>⚙️ 全局设置 <span class="en">Settings</span></h1>' +
        '<div class="desc">网站名称、联系方式、社交账号、SEO 与统计代码，以及页头导航/页脚三语界面文案。保存后全站生效。</div></div>' +
      '</div>' +
      '<div id="settings-form">' + body + '</div>' +
      '<div class="savebar">' +
        '<span class="state' + (S.settingsDirty ? ' dirty' : '') + '">' + (S.settingsDirty ? '有未保存的修改' : '所有修改已保存') + '</span>' +
        '<div class="right"><button class="btn primary" id="settings-save">保存设置</button></div>' +
      '</div>';
  }

  function bindSettings(root) {
    var form = $('#settings-form', root);
    if (form) {
      bindForm(form, S.settingsDraft, function () {
        if (!S.settingsDirty) {
          S.settingsDirty = true;
          var st = document.querySelector('.savebar .state');
          if (st) { st.classList.add('dirty'); st.textContent = '有未保存的修改'; }
        }
      }, null);
    }
    var save = $('#settings-save', root);
    if (save) save.onclick = function () {
      if (PREVIEW) {
        S.data.settings = clone(S.settingsDraft);
        S.settingsDirty = false;
        renderView('settings');
        toast('预览模式：已保存到本地');
        return;
      }
      save.disabled = true; save.textContent = '保存中…';
      api('/api/content', { method: 'POST', body: { action: 'save', type: 'settings', slug: 'global', data: S.settingsDraft, label: 'global' } })
        .then(function () {
          S.data.settings = clone(S.settingsDraft);
          S.settingsDirty = false;
          renderView('settings');
          toast('设置已保存', 'ok');
        })
        .catch(function (err) {
          save.disabled = false; save.textContent = '保存设置';
          toast('保存失败：' + err.message, 'err');
        });
    };
  }

  /* ================= 路由 ================= */
  /* ================= 图片管理 ================= */
  var IMG_BG_SLOTS = [
    { k: 'hero_bg', label: '首页首屏背景', note: '首页顶部 Hero 大图，建议 1920×900' },
    { k: 'banner_products', label: '产品页横幅背景', note: '产品中心页顶部横幅' },
    { k: 'banner_about', label: '关于页横幅背景', note: '关于我们页顶部横幅' },
    { k: 'banner_contact', label: '联系页横幅背景', note: '联系我们页顶部横幅' },
    { k: 'cta_bg', label: '底部转化区背景', note: '全站底部「获取报价」区块' }
  ];

  var IMG_PHOTO_SLOTS = [
    { slug: 'home', path: 'hero.image', label: '首页 · 首屏产品图', note: '首屏右侧曲轴图' },
    { slug: 'home', path: 'about.image', label: '首页 · 公司简介配图', note: '首页中段工厂图' },
    { slug: 'about', path: 'overview.image', label: '关于页 · 公司概况配图', note: '' },
    { slug: 'about', path: 'core.image', label: '关于页 · 核心业务配图', note: '' }
  ];

  function ensureImages() {
    if (S.data.images) return Promise.resolve(S.data.images);
    return rawJSON('content/settings/images.json').then(function (d) {
      S.data.images = d || {};
      return S.data.images;
    });
  }

  function uploadImageFile(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        if (PREVIEW) { resolve(String(reader.result)); return; }
        api('/api/content', {
          method: 'POST',
          body: { action: 'upload', filename: file.name, content: String(reader.result) }
        }).then(function (r) { resolve(r.path); }).catch(reject);
      };
      reader.onerror = function () { reject(new Error('读取图片失败')); };
      reader.readAsDataURL(file);
    });
  }

  function saveImagesFile(patch) {
    S.data.images = Object.assign({}, S.data.images || {}, patch);
    if (PREVIEW) { toast('预览模式：未保存'); renderView('images'); return Promise.resolve(); }
    return api('/api/content', {
      method: 'POST',
      body: { action: 'save', type: 'settings', slug: 'images', data: S.data.images, label: 'images' }
    }).then(function () {
      toast('背景图已保存，约 1 分钟生效', 'ok');
      renderView('images');
    }).catch(function (e) { toast('保存失败：' + e.message, 'err'); });
  }

  function savePageImage(slug, path, src) {
    var jobs = ['en', 'zh', 'ar'].map(function (lang) {
      var data = S.data.pagesI18n[slug + '.' + lang];
      if (!data) return Promise.resolve();
      setPath(data, path, src);
      if (PREVIEW) return Promise.resolve();
      return api('/api/content', {
        method: 'POST',
        body: { action: 'save', type: 'page', slug: slug, lang: lang, data: data, label: slug }
      });
    });
    return Promise.all(jobs).then(function () {
      toast('已保存，三种语言同步更新', 'ok');
      renderView('images');
    }).catch(function (e) { toast('保存失败：' + e.message, 'err'); });
  }

  function saveLogoImage(src) {
    S.data.settings = S.data.settings || {};
    S.data.settings.logo = src;
    if (S.settingsDraft) S.settingsDraft.logo = src;
    if (PREVIEW) { toast('预览模式：未保存'); renderView('images'); return Promise.resolve(); }
    return api('/api/content', {
      method: 'POST',
      body: { action: 'save', type: 'settings', slug: 'global', data: S.data.settings, label: 'global' }
    }).then(function () {
      toast('Logo 已保存，约 1 分钟生效', 'ok');
      renderView('images');
    }).catch(function (e) { toast('保存失败：' + e.message, 'err'); });
  }

  function applyMedia(target, src) {
    if (!target) return Promise.resolve();
    if (target.indexOf('bg:') === 0) {
      var patch = {};
      patch[target.slice(3)] = src;
      return saveImagesFile(patch);
    }
    if (target.indexOf('photo:') === 0) {
      var rest = target.slice(6);
      var i = rest.indexOf(':');
      return savePageImage(rest.slice(0, i), rest.slice(i + 1), src);
    }
    if (target === 'logo') return saveLogoImage(src);
    return Promise.resolve();
  }

  function mediaTile(opts) {
    var src = imgSrc(opts.src);
    return '<div class="media">' +
      '<div class="media-thumb"' + (src ? ' style="background-image:url(\'' + esc(src) + '\')"' : '') + '>' + (src ? '' : '未设置') + '</div>' +
      '<div class="media-info"><b>' + esc(opts.label) + '</b>' + (opts.note ? '<span>' + esc(opts.note) + '</span>' : '') + '</div>' +
      '<div class="media-actions">' +
        '<label class="btn sm up">更换<input type="file" accept="image/*" data-media="' + esc(opts.target) + '"></label>' +
        (src ? '<button class="btn sm ghost" data-media-clear="' + esc(opts.target) + '">恢复默认</button>' : '') +
      '</div>' +
    '</div>';
  }

  function imagesView() {
    if (!S.data.images) {
      ensureImages().then(function () { if (S.view === 'images') renderView('images'); });
      return '<div class="loading"><div class="spinner"></div>正在读取图片配置…</div>';
    }
    var imgs = S.data.images || {};
    var logo = (S.data.settings && S.data.settings.logo) || '';
    var photos = S.data.pagesI18n || {};

    var bgTiles = IMG_BG_SLOTS.map(function (s) {
      return mediaTile({ src: imgs[s.k], label: s.label, note: s.note, target: 'bg:' + s.k });
    }).join('');

    var photoTiles = IMG_PHOTO_SLOTS.map(function (s) {
      var page = photos[s.slug + '.en'] || {};
      return mediaTile({ src: getPath(page, s.path), label: s.label, note: s.note, target: 'photo:' + s.slug + ':' + s.path });
    }).join('');

    return '' +
      '<div class="page-head"><div><h1>🖼️ 图片管理 <span class="en">Media</span></h1>' +
        '<div class="desc">集中替换前台所有照片与背景图。背景图和页面配图对三种语言同时生效，保存后约 1 分钟上线。</div></div></div>' +

      '<div class="card"><div class="card-head"><h2>背景图</h2><span class="hint">已自动叠加深色蒙层，保证文字清晰</span></div>' +
        '<div class="media-list" style="padding:14px">' + bgTiles + '</div></div>' +

      '<div class="card"><div class="card-head"><h2>页面配图</h2><span class="hint">英文 / 中文 / 阿语站同步替换</span></div>' +
        '<div class="media-list" style="padding:14px">' + photoTiles + '</div></div>' +

      '<div class="card"><div class="card-head"><h2>站点标识</h2><span class="hint">建议透明底 PNG，高度不低于 80px</span></div>' +
        '<div class="media-list" style="padding:14px">' + mediaTile({ src: logo, label: '网站 Logo', note: '显示在页头左侧与页脚', target: 'logo' }) + '</div></div>';
  }

  function bindImages(root) {
    root.addEventListener('change', function (e) {
      var input = e.target;
      if (!input || input.tagName !== 'INPUT' || !input.getAttribute('data-media')) return;
      var file = input.files && input.files[0];
      if (!file) return;
      if (!/^image\//.test(file.type)) { toast('请选择图片文件', 'err'); return; }
      if (file.size > 5 * 1024 * 1024) { toast('图片不能超过 5MB', 'err'); input.value = ''; return; }
      var target = input.getAttribute('data-media');
      toast('上传中…');
      uploadImageFile(file).then(function (src) { return applyMedia(target, src); })
        .catch(function (err) { toast('上传失败：' + err.message, 'err'); });
    });

    root.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-media-clear]');
      if (!btn) return;
      applyMedia(btn.getAttribute('data-media-clear'), '');
    });
  }

  /* ================= 文字样式 ================= */
  var FONT_CHOICES = {
    en: [['system', '系统默认（无衬线）'], ['Inter', 'Inter'], ['Roboto', 'Roboto'], ['Open Sans', 'Open Sans'], ['Montserrat', 'Montserrat']],
    zh: [['system', '系统默认（苹方 / 微软雅黑）'], ['Noto Sans SC', 'Noto Sans SC 思源黑体']],
    ar: [['system', '系统默认'], ['Noto Kufi Arabic', 'Noto Kufi Arabic'], ['Noto Naskh Arabic', 'Noto Naskh Arabic']]
  };

  var SLOT_FONTS = [
    ['system', '默认字体'], ['Inter', 'Inter'], ['Roboto', 'Roboto'], ['Open Sans', 'Open Sans'],
    ['Montserrat', 'Montserrat'], ['Noto Sans SC', 'Noto Sans SC'], ['Noto Kufi Arabic', 'Noto Kufi Arabic'],
    ['Noto Naskh Arabic', 'Noto Naskh Arabic']
  ];

  var TYPO_GROUPS = [
    { k: 'header', t: '页头页脚', items: [
      { sel: '.logo span', label: '品牌名称' },
      { sel: '.nav-menu a', label: '导航菜单' },
      { sel: '.nav-right .btn', label: '导航询价按钮' },
      { sel: '.lang-switch a', label: '语言切换' },
      { sel: '.mobile-menu a', label: '手机端菜单' },
      { sel: '.footer-col h3', label: '页脚栏目标题' },
      { sel: '.footer-col p', label: '页脚说明文字' },
      { sel: '.footer-col ul li a', label: '页脚链接' },
      { sel: '.footer-bottom', label: '页脚版权' }
    ] },
    { k: 'home', t: '首页', items: [
      { sel: '.hero-text h1', label: '首屏主标题' },
      { sel: '.hero-text p', label: '首屏副标题' },
      { sel: '.hero-buttons .btn', label: '首屏按钮' },
      { sel: '.stat-number', label: '数据指标数字' },
      { sel: '.stat-label', label: '数据指标说明' },
      { sel: '.section-title h2', label: '区块标题' },
      { sel: '.section-title p', label: '区块副标题' },
      { sel: '.feature-card h3', label: '优势卡片标题' },
      { sel: '.feature-card p', label: '优势卡片说明' },
      { sel: '.products-more .btn', label: '查看全部产品按钮' },
      { sel: '.about-home-text h2', label: '公司简介标题' },
      { sel: '.about-home-text > p', label: '公司简介正文' },
      { sel: '.about-feature-item span', label: '简介要点文字' },
      { sel: '.about-home-text .btn', label: '简介区按钮' },
      { sel: '.cta h2', label: '底部转化标题' },
      { sel: '.cta p', label: '底部转化说明' },
      { sel: '.cta .btn', label: '底部转化按钮' }
    ] },
    { k: 'products', t: '产品页', items: [
      { sel: '.page-banner h1', label: '页面横幅标题' },
      { sel: '.page-banner p', label: '页面横幅副标题' },
      { sel: '.section-title h2', label: '区块标题' },
      { sel: '.section-title p', label: '区块副标题' },
      { sel: '.search-box input', label: '搜索框文字' },
      { sel: '.brand-filter', label: '品牌筛选按钮' },
      { sel: '.products-count', label: '结果统计文字' },
      { sel: '.no-results', label: '无结果提示' },
      { sel: '.load-more .btn', label: '加载更多按钮' },
      { sel: '.cta h2', label: '底部转化标题' },
      { sel: '.cta p', label: '底部转化说明' },
      { sel: '.cta .btn', label: '底部转化按钮' }
    ] },
    { k: 'about', t: '关于页', items: [
      { sel: '.page-banner h1', label: '页面横幅标题' },
      { sel: '.page-banner p', label: '页面横幅副标题' },
      { sel: '.about-section h2', label: '版块标题' },
      { sel: '.about-section p', label: '版块正文' },
      { sel: '.about-section ul li', label: '正文列表' },
      { sel: '.about-grid-2 h3', label: '业务版块小标题' },
      { sel: '.factory-card h3', label: '工厂卡片标题' },
      { sel: '.factory-card p', label: '工厂卡片说明' },
      { sel: '.quality-step h4', label: '质检步骤标题' },
      { sel: '.quality-step p', label: '质检步骤说明' },
      { sel: '.about-stat-item h3', label: '数据数字' },
      { sel: '.about-stat-item p', label: '数据说明' },
      { sel: '.cta h2', label: '底部转化标题' },
      { sel: '.cta p', label: '底部转化说明' },
      { sel: '.cta .btn', label: '底部转化按钮' }
    ] },
    { k: 'contact', t: '联系页', items: [
      { sel: '.page-banner h1', label: '页面横幅标题' },
      { sel: '.page-banner p', label: '页面横幅副标题' },
      { sel: '.contact-info h2', label: '联系信息标题' },
      { sel: '.contact-info-text h4', label: '联系信息小标题' },
      { sel: '.contact-info-text p', label: '联系信息文字' },
      { sel: '.contact-info-text a', label: 'WhatsApp 链接' },
      { sel: '.contact-form h2', label: '表单标题' },
      { sel: '.contact-form > p', label: '表单说明' },
      { sel: '.form-group label', label: '表单字段标签' },
      { sel: '.form-group input', label: '输入框文字' },
      { sel: '.form-group select', label: '下拉框文字' },
      { sel: '.form-group textarea', label: '多行输入文字' },
      { sel: '.contact-form .btn', label: '提交按钮' },
      { sel: '.contact-process h3', label: '合作流程标题' },
      { sel: '.process-step h4', label: '流程步骤标题' },
      { sel: '.process-step p', label: '流程步骤说明' }
    ] }
  ];

  var THEME_DEFAULTS = {
    font_en: 'system', font_zh: 'system', font_ar: 'system',
    scale: 1, heading_color: '', text_color: '',
    hero_align: 'left', section_align: 'center'
  };

  function ensureTheme() {
    if (S.themeDraft) return Promise.resolve();
    return Promise.all([
      settingsJSON('content/settings/theme.json'),
      settingsJSON('content/settings/typography.json')
    ]).then(function (res) {
      S.themeDraft = Object.assign({}, THEME_DEFAULTS, res[0] || {});
      S.typoDraft = Object.assign({ slots: {} }, res[1] || {});
      S.typoDraft.slots = S.typoDraft.slots || {};
    });
  }

  function themeSelect(key, label, opts) {
    var t = S.themeDraft;
    return '<div class="f"><label>' + esc(label) + '</label><select class="field" data-theme="' + key + '">' +
      opts.map(function (o) {
        return '<option value="' + esc(o[0]) + '"' + (String(t[key] || 'system') === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
      }).join('') + '</select></div>';
  }

  function themeSeg(key, label, opts) {
    var t = S.themeDraft;
    return '<div class="f"><label>' + esc(label) + '</label><div class="seg">' +
      opts.map(function (o) {
        var on = String(t[key]) === o[0];
        return '<button type="button" class="' + (on ? 'on' : '') + '" data-align-key="' + key + '" data-align-val="' + o[0] + '">' + esc(o[1]) + '</button>';
      }).join('') + '</div></div>';
  }

  function themeColor(key, label, fallback, hint) {
    var val = S.themeDraft[key] || fallback;
    return '<div class="f"><label>' + esc(label) + '</label><div class="ty-color-row">' +
      '<input type="color" data-theme="' + key + '" value="' + esc(val) + '">' +
      '<input type="text" class="field" data-theme="' + key + '" value="' + esc(S.themeDraft[key] || '') + '" placeholder="' + esc(fallback) + '">' +
      '<button type="button" class="btn sm ghost" data-color-reset="' + key + '">默认</button>' +
      '</div><div class="fhint">' + esc(hint) + '</div></div>';
  }

  function updateThemePreview(root) {
    var box = $('#ty-preview', root);
    if (!box) return;
    var t = S.themeDraft;
    var fonts = [];
    ['font_zh', 'font_ar', 'font_en'].forEach(function (k) {
      if (t[k] && t[k] !== 'system') fonts.push('"' + t[k] + '"');
    });
    box.style.fontFamily = fonts.concat(['-apple-system', '"Microsoft YaHei"', 'sans-serif']).join(', ');
    box.style.fontSize = (16 * (t.scale || 1)).toFixed(1) + 'px';
    var h = $('#ty-preview-h', root);
    var p = $('#ty-preview-p', root);
    var align = t.hero_align === 'center' ? 'center' : 'left';
    if (h) { h.style.color = t.heading_color || '#1a365d'; h.style.textAlign = align; }
    if (p) { p.style.color = t.text_color || '#718096'; p.style.textAlign = align; }
  }

  function slotKey(g, sel) { return g.k + ':' + sel; }

  function slotCfg(key) {
    return (S.typoDraft && S.typoDraft.slots && S.typoDraft.slots[key]) || {};
  }

  function slotFilled(cfg) {
    return !!(cfg.font || cfg.size || cfg.weight || cfg.color || cfg.align);
  }

  function slotStyle(cfg) {
    var s = '';
    if (cfg.font && cfg.font !== 'system') s += 'font-family:"' + cfg.font + '",sans-serif;';
    if (cfg.size) s += 'font-size:' + Number(cfg.size) + 'px;';
    if (cfg.weight) s += 'font-weight:' + Number(cfg.weight) + ';';
    if (cfg.color) s += 'color:' + cfg.color + ';';
    if (cfg.align) s += 'text-align:' + cfg.align + ';';
    return s;
  }

  var ADMIN_GOOGLE_FONTS = {
    'Inter': 'Inter:wght@400;500;600;700',
    'Roboto': 'Roboto:wght@400;500;700',
    'Open Sans': 'Open+Sans:wght@400;500;600;700',
    'Montserrat': 'Montserrat:wght@400;500;600;700',
    'Noto Sans SC': 'Noto+Sans+SC:wght@400;500;700',
    'Noto Kufi Arabic': 'Noto+Kufi+Arabic:wght@400;500;700',
    'Noto Naskh Arabic': 'Noto+Naskh+Arabic:wght@400;500;700'
  };

  function loadAdminFont(name) {
    var spec = ADMIN_GOOGLE_FONTS[name];
    if (!spec) return;
    var id = 'af-' + name.replace(/\s+/g, '-').toLowerCase();
    if (document.getElementById(id)) return;
    var link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=' + spec + '&display=swap';
    document.head.appendChild(link);
  }

  function slotRow(g, item) {
    var key = slotKey(g, item.sel);
    var cfg = slotCfg(key);
    if (cfg.font) loadAdminFont(cfg.font);

    var fonts = SLOT_FONTS.map(function (f) {
      return '<option value="' + esc(f[0]) + '"' + ((cfg.font || 'system') === f[0] ? ' selected' : '') + '>' + esc(f[1]) + '</option>';
    }).join('');

    var weights = [['', '默认'], ['400', '常规 400'], ['500', '中等 500'], ['600', '半粗 600'], ['700', '加粗 700'], ['800', '特粗 800']].map(function (w) {
      return '<option value="' + w[0] + '"' + (String(cfg.weight || '') === w[0] ? ' selected' : '') + '>' + w[1] + '</option>';
    }).join('');

    var aligns = [['', '默认'], ['left', '左对齐'], ['center', '居中'], ['right', '右对齐']].map(function (a) {
      return '<option value="' + a[0] + '"' + (String(cfg.align || '') === a[0] ? ' selected' : '') + '>' + a[1] + '</option>';
    }).join('');

    return '<div class="ty-slot">' +
      '<div class="ty-slot-head">' +
        '<b>' + esc(item.label) + '</b>' +
        '<code>' + esc(item.sel) + '</code>' +
        (slotFilled(cfg) ? '<span class="badge on">已自定义</span>' : '<span class="badge">默认</span>') +
        '<button type="button" class="btn sm ghost" data-slot-reset="' + esc(key) + '">恢复默认</button>' +
      '</div>' +
      '<div class="ty-slot-grid">' +
        '<div class="f"><label>字体</label><select class="field" data-slot="' + esc(key) + '" data-prop="font">' + fonts + '</select></div>' +
        '<div class="f"><label>字号 (px)</label><input type="number" class="field" min="8" max="96" step="1" placeholder="默认" data-slot="' + esc(key) + '" data-prop="size" value="' + (cfg.size || '') + '"></div>' +
        '<div class="f"><label>字重</label><select class="field" data-slot="' + esc(key) + '" data-prop="weight">' + weights + '</select></div>' +
        '<div class="f"><label>颜色</label><div class="ty-color-row">' +
          '<input type="color" data-slot="' + esc(key) + '" data-prop="color" value="' + esc(cfg.color || '#1a365d') + '">' +
          '<input type="text" class="field" data-slot="' + esc(key) + '" data-prop="color" value="' + esc(cfg.color || '') + '" placeholder="默认">' +
        '</div></div>' +
        '<div class="f"><label>对齐</label><select class="field" data-slot="' + esc(key) + '" data-prop="align">' + aligns + '</select></div>' +
      '</div>' +
      '<div class="ty-demo" data-demo="' + esc(key) + '" style="' + slotStyle(cfg) + '">' + esc(item.sample || ('Aa 曲轴 Crankshaft · ' + item.label)) + '</div>' +
    '</div>';
  }

  function typographyView() {
    if (!S.themeDraft) {
      ensureTheme().then(function () { if (S.view === 'typography') renderView('typography'); });
      return '<div class="loading"><div class="spinner"></div>正在读取样式配置…</div>';
    }
    var t = S.themeDraft;
    var pct = Math.round((t.scale || 1) * 100);
    var g = TYPO_GROUPS.filter(function (x) { return x.k === S.typoGroup; })[0] || TYPO_GROUPS[0];
    S.typoGroup = g.k;

    var tabs = TYPO_GROUPS.map(function (x) {
      var n = x.items.filter(function (it) { return slotFilled(slotCfg(slotKey(x, it.sel))); }).length;
      return '<button data-group="' + x.k + '" class="' + (x.k === g.k ? 'on' : '') + '">' + esc(x.t) +
        (n ? '<i>' + n + '</i>' : '') + '</button>';
    }).join('');

    var rows = g.items.map(function (it) { return slotRow(g, it); }).join('');

    return '' +
      '<div class="page-head"><div><h1>🅰️ 文字样式 <span class="en">Typography</span></h1>' +
        '<div class="desc">除产品卡片外，前台每一处文字都可单独调整字体、字号、字重、颜色和对齐。留空即沿用默认样式，三种语言同时生效。</div></div>' +
        '<div class="head-actions"><button class="btn primary" id="ty-save">保存并发布</button></div></div>' +

      '<div class="card"><div class="card-head"><h2>全局字体与缩放</h2><span class="hint">作为所有文字的底稿，单独区块未设置时使用</span></div>' +
        '<div class="ty-grid">' +
          themeSelect('font_en', '英文字体', FONT_CHOICES.en) +
          themeSelect('font_zh', '中文字体', FONT_CHOICES.zh) +
          themeSelect('font_ar', '阿拉伯语字体', FONT_CHOICES.ar) +
        '</div>' +
        '<div class="ty-row">' +
          '<span style="font-size:12.5px;color:var(--muted);white-space:nowrap">全站字号</span>' +
          '<input type="range" id="ty-scale" min="85" max="125" step="5" value="' + pct + '" style="flex:1">' +
          '<b id="ty-scale-val" style="width:56px;text-align:right">' + pct + '%</b>' +
        '</div></div>' +

      '<div class="card"><div class="card-head"><h2>逐区块设置</h2><span class="hint">选择页面后，按前台版块逐处调整</span></div>' +
        '<div class="ty-tabs">' + tabs + '</div>' +
        '<div class="ty-slots">' + rows + '</div>' +
      '</div>';
  }

  function saveTheme() {
    if (PREVIEW) { toast('预览模式：未保存'); return; }
    var jobs = [
      api('/api/content', {
        method: 'POST',
        body: { action: 'save', type: 'settings', slug: 'theme', data: S.themeDraft, label: 'theme' }
      })
    ];
    if (S.typoDraft) {
      jobs.push(api('/api/content', {
        method: 'POST',
        body: { action: 'save', type: 'settings', slug: 'typography', data: S.typoDraft, label: 'typography' }
      }));
    }
    Promise.all(jobs).then(function () {
      toast('文字样式已保存，约 1 分钟生效', 'ok');
    }).catch(function (e) { toast('保存失败：' + e.message, 'err'); });
  }

  function bindTypography(root) {
    function onChange(e) {
      var el = e.target;

      var slot = el.getAttribute('data-slot');
      if (slot) {
        var prop = el.getAttribute('data-prop');
        var v = el.value;
        if (prop === 'size') {
          v = v === '' ? '' : Math.max(8, Math.min(96, parseInt(v, 10) || 0));
          if (v === '') v = '';
        }
        var slots = S.typoDraft.slots;
        var cfg = slots[slot] || {};
        if (v === '') delete cfg[prop]; else cfg[prop] = v;
        if (slotFilled(cfg)) slots[slot] = cfg; else delete slots[slot];

        if (prop === 'font' && v && v !== 'system') loadAdminFont(v);
        if (prop === 'color') {
          var twinTxt = root.querySelector('input[type="text"][data-slot="' + slot + '"][data-prop="color"]');
          var twinCol = root.querySelector('input[type="color"][data-slot="' + slot + '"][data-prop="color"]');
          if (el.type === 'color' && twinTxt) twinTxt.value = v;
          if (el.type === 'text' && twinCol && /^#[0-9a-fA-F]{6}$/.test(v)) twinCol.value = v;
        }
        var demo = root.querySelector('[data-demo="' + slot + '"]');
        if (demo) demo.setAttribute('style', slotStyle(cfg));
        var box = el.closest('.ty-slot');
        var badge = box ? box.querySelector('.ty-slot-head .badge') : null;
        if (badge) {
          badge.textContent = slotFilled(cfg) ? '已自定义' : '默认';
          badge.classList.toggle('on', slotFilled(cfg));
        }
        return;
      }

      var key = el.getAttribute('data-theme');
      if (!key) return;
      if (key === 'scale') return;
      S.themeDraft[key] = el.value;
      if (el.type === 'color') {
        var twin = root.querySelector('input[type="text"][data-theme="' + key + '"]');
        if (twin) twin.value = el.value;
      } else if (el.type === 'text') {
        var twin2 = root.querySelector('input[type="color"][data-theme="' + key + '"]');
        if (twin2 && /^#[0-9a-fA-F]{6}$/.test(el.value)) twin2.value = el.value;
      }
      updateThemePreview(root);
    }

    root.addEventListener('change', onChange);
    root.addEventListener('input', function (e) {
      if (e.target.id !== 'ty-scale') return;
      var pct = parseInt(e.target.value, 10);
      S.themeDraft.scale = pct / 100;
      var lab = $('#ty-scale-val', root);
      if (lab) lab.textContent = pct + '%';
      updateThemePreview(root);
    });

    root.addEventListener('click', function (e) {
      var tab = e.target.closest('[data-group]');
      if (tab) {
        var gk = tab.getAttribute('data-group');
        if (gk === S.typoGroup) return;
        S.typoGroup = gk;
        renderView('typography');
        return;
      }

      var slotReset = e.target.closest('[data-slot-reset]');
      if (slotReset) {
        var sk = slotReset.getAttribute('data-slot-reset');
        if (S.typoDraft.slots) delete S.typoDraft.slots[sk];
        renderView('typography');
        return;
      }

      var seg = e.target.closest('[data-align-key]');
      if (seg) {
        var key = seg.getAttribute('data-align-key');
        S.themeDraft[key] = seg.getAttribute('data-align-val');
        $$('[data-align-key="' + key + '"]', root).forEach(function (b) {
          b.classList.toggle('on', b === seg);
        });
        updateThemePreview(root);
        return;
      }
      var reset = e.target.closest('[data-color-reset]');
      if (reset) {
        var k = reset.getAttribute('data-color-reset');
        S.themeDraft[k] = '';
        var txt = root.querySelector('input[type="text"][data-theme="' + k + '"]');
        var col = root.querySelector('input[type="color"][data-theme="' + k + '"]');
        if (txt) txt.value = '';
        if (col) col.value = k === 'heading_color' ? '#1a365d' : '#718096';
        updateThemePreview(root);
      }
    });

    var save = $('#ty-save', root);
    if (save) save.onclick = saveTheme;

    updateThemePreview(root);
  }

  var VIEW_META = {
    inquiries: { title: '询盘管理', render: inquiriesView, bind: bindInquiries },
    hot: { title: '爆款产品', render: hotView, bind: bindHot },
    products: { title: '产品管理', render: productsView, bind: bindProducts },
    brands: { title: '品牌管理', render: brandsView, bind: bindBrands },
    pages: { title: '页面管理', render: pagesView, bind: bindPages },
    images: { title: '图片管理', render: imagesView, bind: bindImages },
    typography: { title: '文字样式', render: typographyView, bind: bindTypography },
    settings: { title: '全局设置', render: settingsView, bind: bindSettings }
  };

  function renderView(name) {
    if (!VIEW_META[name]) name = 'inquiries';
    S.view = name;
    var meta = VIEW_META[name];

    // 每次重建容器，避免事件监听重复叠加
    var old = $('#view');
    var root = document.createElement('div');
    root.id = 'view';
    root.className = 'view';
    old.replaceWith(root);

    root.innerHTML = meta.render();

    $$('.nav-item').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-view') === name);
    });
    var crumb = $('#crumb-current');
    if (crumb) crumb.textContent = meta.title;

    meta.bind(root);
  }

  function route() {
    var hash = (location.hash || '').replace('#', '');
    if (!VIEW_META[hash]) hash = 'inquiries';
    if (S.view === hash && $('#view').children.length) return;
    renderView(hash);
  }

  /* ================= 登录 ================= */
  function showLogin(err) {
    $('#login').hidden = false;
    $('#app').hidden = true;
    if (err) $('#login-err').textContent = err;
  }

  function showApp() {
    $('#login').hidden = true;
    $('#app').hidden = false;
    var name = (S.user && (S.user.login || S.user.name)) || 'admin';
    $('#user-name').textContent = name;
    $('#user-avatar').textContent = String(name).slice(0, 1).toUpperCase();
  }

  function login() {
    if (PREVIEW) return;
    var popup = window.open('/api/auth', 'demahe_oauth', 'width=640,height=760,menubar=no,toolbar=no');
    if (!popup) { showLogin('弹窗被浏览器拦截，请允许弹窗后重试'); return; }
    $('#login-err').textContent = '';

    var onMessage = function (e) {
      if (e.origin !== location.origin) return;
      var data = e.data;
      if (data === 'authorizing:github' && popup && !popup.closed) {
        popup.postMessage('authorization:github:ready', location.origin);
        return;
      }
      if (typeof data !== 'string') return;
      if (data.indexOf('authorization:github:success:') === 0) {
        var payload;
        try { payload = JSON.parse(data.slice('authorization:github:success:'.length)); } catch (err) { return; }
        if (!payload || !payload.token) return;
        S.token = payload.token;
        localStorage.setItem(TOKEN_KEY, payload.token);
        try { localStorage.setItem('demahe_internal', '1'); } catch (e) {}
        window.removeEventListener('message', onMessage);
        try { popup.close(); } catch (err) {}
        start();
      } else if (data.indexOf('authorization:github:error:') === 0) {
        showLogin('GitHub 授权失败，请重试');
      }
    };
    window.addEventListener('message', onMessage);

    var timer = setInterval(function () {
      if (popup.closed) {
        clearInterval(timer);
        setTimeout(function () {
          if (!S.token) { window.removeEventListener('message', onMessage); showLogin('登录窗口已关闭，请重新登录'); }
        }, 600);
      }
    }, 700);
  }

  function logout() {
    if (PREVIEW) { location.reload(); return; }
    localStorage.removeItem(TOKEN_KEY);
    S.token = '';
    S.user = null;
    S.loaded = false;
    S.inquiries = null;
    S.data = { products: [], brands: [], pages: {}, settings: {} };
    showLogin();
  }

  /* ================= 启动 ================= */
  function start() {
    if (PREVIEW) {
      S.user = { login: 'preview' };
      if (DEMO) {
        S.data = clone(DEMO.data) || S.data;
        S.inquiries = clone(DEMO.inquiries);
        S.hot = clone(DEMO.hot);
      }
      S.loaded = true;
      showApp();
      updateCounts();
      route();
      toast('设计稿预览模式：所有操作仅本地生效');
      return;
    }

    api('/api/content?action=me').then(function (me) {
      S.user = me;
      showApp();
      var jobs = [loadContent(), loadInquiries().catch(function () {})];
      Promise.all(jobs).then(function () { route(); })
        .catch(function (err) { toast('内容加载失败：' + err.message, 'err'); route(); });
    }).catch(function (err) {
      localStorage.removeItem(TOKEN_KEY);
      S.token = '';
      showLogin(err.status === 403 ? '当前 GitHub 账号没有该仓库的写入权限' : '');
    });
  }

  function boot() {
    $('#login-btn').onclick = login;
    $('#logout-btn').onclick = logout;
    $$('.nav-item').forEach(function (a) {
      a.onclick = function () {
        location.hash = a.getAttribute('data-view');
      };
    });
    window.addEventListener('hashchange', function () {
      if (!S.loaded && !PREVIEW) return;
      route();
    });
    $('#drawer-mask').onclick = closeDrawer;
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeDrawer();
    });

    if (PREVIEW) { start(); return; }

    var token = localStorage.getItem(TOKEN_KEY) || '';
    if (!token) { showLogin(); return; }
    S.token = token;
    start();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

// ============================================
// Demahe - CMS content binding
// Reads content/pages/*.json and updates the page in place.
// Static markup stays as the fallback if the JSON cannot be loaded.
// ============================================

(function () {
    const page = document.body.dataset.page;
    if (!page) return;

    const LANG = window.DEMAHE_LANG || 'en';
    const asset = window.asset || ((p) => p);
    const contentUrl = '/content/pages/' + page + (LANG === 'en' ? '' : '.' + LANG) + '.json';

    const q = (sel, root) => (root || document).querySelector(sel);
    const qa = (sel, root) => Array.from((root || document).querySelectorAll(sel));
    const setHTML = (el, val) => { if (el && val != null) el.innerHTML = val; };
    const setText = (el, val) => { if (el && val != null) el.textContent = val; };

    const setMeta = (name, content) => {
        if (!content) return;
        let tag = q('meta[name="' + name + '"]');
        if (!tag) {
            tag = document.createElement('meta');
            tag.setAttribute('name', name);
            document.head.appendChild(tag);
        }
        tag.setAttribute('content', content);
    };

    const setButton = (el, text, href) => {
        if (!el) return;
        if (text != null) {
            const icon = q('i', el);
            el.innerHTML = (icon ? '<i class="' + icon.className + '"></i> ' : '') + text;
        }
        if (href) el.setAttribute('href', href);
    };

    const paragraphs = (s) => String(s || '').split(/\n\s*\n/).map(t => t.trim()).filter(Boolean);
    const lines = (s) => String(s || '').split('\n').map(t => t.trim()).filter(Boolean);

    function renderStats(grid, stats) {
        if (!grid || !Array.isArray(stats)) return;
        grid.innerHTML = stats.map(s =>
            '<div class="stat-item">' +
                '<div class="stat-number">' + (s.number || '') + (s.suffix || '') + '</div>' +
                '<div class="stat-label">' + (s.label || '') + '</div>' +
            '</div>'
        ).join('');
    }

    function renderAboutStats(grid, stats) {
        if (!grid || !Array.isArray(stats)) return;
        grid.innerHTML = stats.map(s =>
            '<div class="about-stat-item">' +
                '<h3>' + (s.number || '') + (s.suffix || '') + '</h3>' +
                '<p>' + (s.label || '') + '</p>' +
            '</div>'
        ).join('');
    }

    function renderIconCards(grid, items) {
        if (!grid || !Array.isArray(items)) return;
        grid.innerHTML = items.map(it =>
            '<div class="factory-card">' +
                '<div class="factory-icon"><i class="' + (it.icon || 'fas fa-cog') + '"></i></div>' +
                '<h3>' + (it.title || '') + '</h3>' +
                '<p>' + (it.description || '') + '</p>' +
            '</div>'
        ).join('');
    }

    function renderCta(cta) {
        if (!cta) return;
        setText(q('.cta h2'), cta.title);
        setText(q('.cta p'), cta.subtitle);
        setButton(q('.cta .btn'), cta.button_text, cta.button_link);
    }

    function applyHome(d) {
        const hero = d.hero || {};
        setHTML(q('.hero .hero-text h1'), hero.title);
        setText(q('.hero .hero-text > p'), hero.subtitle);

        const heroBtns = qa('.hero .hero-buttons .btn');
        setButton(heroBtns[0], hero.primary_text, hero.primary_link);
        setButton(heroBtns[1], hero.secondary_text, hero.secondary_link);

        const heroImg = q('.hero-image img');
        if (heroImg && hero.image) heroImg.setAttribute('src', asset(hero.image));

        renderStats(q('.stats-grid'), d.stats);

        const featured = d.featured || {};
        setText(q('.section.products .section-title h2'), featured.title);
        setText(q('.section.products .section-title p'), featured.subtitle);
        if (featured.count) window.CMS_HOME_FEATURED_COUNT = featured.count;

        const featureSections = qa('section.section');
        const featureSection = featureSections[1];
        const features = d.features || {};
        if (featureSection) {
            setText(q('.section-title h2', featureSection), features.title);
            setText(q('.section-title p', featureSection), features.subtitle);
            if (Array.isArray(features.items)) {
                q('.features-grid', featureSection).innerHTML = features.items.map(it =>
                    '<div class="feature-card">' +
                        '<div class="feature-icon"><i class="' + (it.icon || 'fas fa-check') + '"></i></div>' +
                        '<h3>' + (it.title || '') + '</h3>' +
                        '<p>' + (it.description || '') + '</p>' +
                    '</div>'
                ).join('');
            }
        }

        const about = d.about || {};
        setText(q('.about-home-text h2'), about.title);
        if (about.paragraphs != null) {
            const textWrap = q('.about-home-text');
            if (textWrap) {
                qa(':scope > p', textWrap).forEach(p => p.remove());
                const anchor = q('.about-features', textWrap);
                paragraphs(about.paragraphs).forEach(t => {
                    const p = document.createElement('p');
                    p.textContent = t;
                    textWrap.insertBefore(p, anchor);
                });
            }
        }
        if (about.bullets != null) {
            const bullets = q('.about-features');
            if (bullets) {
                bullets.innerHTML = lines(about.bullets).map(t =>
                    '<div class="about-feature-item"><i class="fas fa-check-circle"></i><span>' + t + '</span></div>'
                ).join('');
            }
        }
        const aboutImg = q('.about-home-image img');
        if (aboutImg && about.image) aboutImg.setAttribute('src', asset(about.image));
        setText(q('.img-badge strong'), about.badge_number);
        setText(q('.img-badge span'), about.badge_label);
        setButton(q('.about-home-text .btn'), about.button_text, about.button_link);

        renderCta(d.cta);
    }

    function applyAbout(d) {
        const banner = d.banner || {};
        setText(q('.page-banner h1'), banner.title);
        setText(q('.page-banner p'), banner.subtitle);

        const overview = d.overview || {};
        const overviewEl = q('#cms-overview');
        if (overviewEl) {
            setText(q('h2', overviewEl), overview.title);
            const col = q('.about-grid-2 > div', overviewEl);
            if (col && overview.paragraphs != null) {
                qa(':scope > p', col).forEach(p => p.remove());
                paragraphs(overview.paragraphs).forEach(t => {
                    const p = document.createElement('p');
                    p.textContent = t;
                    col.appendChild(p);
                });
            }
            const img = q('img', overviewEl);
            if (img && overview.image) img.setAttribute('src', asset(overview.image));
        }

        renderAboutStats(q('#cms-stats .about-stats-grid'), d.stats);

        const core = d.core || {};
        const coreEl = q('#cms-core');
        if (coreEl) {
            setText(q('.section-title h2', coreEl), core.title);
            setText(q('.section-title p', coreEl), core.subtitle);
            setText(q('.about-grid-2 h3', coreEl), core.heading);
            const col = q('.about-grid-2 > div', coreEl);
            if (col && core.paragraphs != null) {
                qa(':scope > p', col).forEach(p => p.remove());
                const list = q('ul', col);
                paragraphs(core.paragraphs).forEach(t => {
                    const p = document.createElement('p');
                    p.textContent = t;
                    col.insertBefore(p, list);
                });
            }
            if (core.bullets != null) {
                const list = q('.about-grid-2 ul', coreEl);
                if (list) list.innerHTML = lines(core.bullets).map(t => '<li>' + t + '</li>').join('');
            }
            const img = q('.about-grid-2 img', coreEl);
            if (img && core.image) img.setAttribute('src', asset(core.image));
        }

        const factory = d.factory || {};
        const factoryEl = q('#cms-factory');
        if (factoryEl) {
            setText(q('.section-title h2', factoryEl), factory.title);
            setText(q('.section-title p', factoryEl), factory.subtitle);
            renderIconCards(q('.factory-grid', factoryEl), factory.items);
        }

        const engineering = d.engineering || {};
        const engEl = q('#cms-engineering');
        if (engEl) {
            setText(q('.section-title h2', engEl), engineering.title);
            setText(q('.section-title p', engEl), engineering.subtitle);
            renderIconCards(q('.factory-grid', engEl), engineering.items);
        }

        const quality = d.quality || {};
        const qualityEl = q('#cms-quality');
        if (qualityEl) {
            setText(q('.section-title h2', qualityEl), quality.title);
            setText(q('.section-title p', qualityEl), quality.subtitle);
            const wrap = q('.quality-process', qualityEl);
            if (wrap && Array.isArray(quality.items)) {
                wrap.innerHTML = quality.items.map((it, i) =>
                    '<div class="quality-step">' +
                        '<div class="quality-step-num">' + (i + 1) + '</div>' +
                        '<h4>' + (it.title || '') + '</h4>' +
                        '<p>' + (it.description || '') + '</p>' +
                    '</div>'
                ).join('');
            }
        }

        renderCta(d.cta);
    }

    function applyContact(d) {
        const banner = d.banner || {};
        setText(q('.page-banner h1'), banner.title);
        setText(q('.page-banner p'), banner.subtitle);

        const info = d.info || {};
        const infoWrap = q('.contact-info');
        if (infoWrap) {
            setText(q('h2', infoWrap), info.title);
            if (Array.isArray(info.items)) {
                qa('.contact-info-item', infoWrap).forEach(el => el.remove());
                info.items.forEach(it => {
                    const div = document.createElement('div');
                    div.className = 'contact-info-item';
                    div.innerHTML =
                        '<div class="contact-info-icon"><i class="' + (it.icon || 'fas fa-info-circle') + '"></i></div>' +
                        '<div class="contact-info-text"><h4>' + (it.label || '') + '</h4>' +
                        lines(it.text).map(t => '<p>' + t + '</p>').join('') +
                        (it.link_text && it.link_url
                            ? '<a href="' + it.link_url + '" target="_blank" rel="noopener" style="color: var(--gold); text-decoration: underline; font-size: 14px;">' + it.link_text + '</a>'
                            : '') +
                        '</div>';
                    infoWrap.appendChild(div);
                });
            }
        }

        const form = d.form || {};
        setText(q('.contact-form h2'), form.title);
        setText(q('.contact-form > p'), form.subtitle);
        setText(q('.form-success strong'), form.success_title);
        setText(q('.form-success p'), form.success_text);

        const process = d.process || {};
        setText(q('.contact-process h3'), process.title);
        const steps = q('.process-steps');
        if (steps && Array.isArray(process.items)) {
            steps.innerHTML = process.items.map(it =>
                '<div class="process-step">' +
                    '<div class="process-step-icon"><i class="' + (it.icon || 'fas fa-arrow-right') + '"></i></div>' +
                    '<h4>' + (it.title || '') + '</h4>' +
                    '<p>' + (it.description || '') + '</p>' +
                '</div>'
            ).join('');
        }
    }

    function applyProducts(d) {
        const banner = d.banner || {};
        setText(q('.page-banner h1'), banner.title);
        setText(q('.page-banner p'), banner.subtitle);

        const hot = d.hot || {};
        const board = q('#cms-hot-board');
        if (board) {
            if (hot.enabled === false) {
                board.style.display = 'none';
            } else {
                setText(q('h2', board), hot.title);
                setText(q('.section-title p', board), hot.subtitle);
                board.dataset.count = hot.count || 6;
                board.dataset.ready = 'true';
                if (window.initHotBoard) window.initHotBoard();
            }
        }

        renderCta(d.cta);
    }

    function apply(d) {
        if (d.seo) {
            if (d.seo.title) document.title = d.seo.title;
            setMeta('description', d.seo.description);
            setMeta('keywords', d.seo.keywords);
        }
        if (page === 'home') applyHome(d);
        else if (page === 'about') applyAbout(d);
        else if (page === 'contact') applyContact(d);
        else if (page === 'products') applyProducts(d);

        if (page === 'home' && window.allProducts && window.allProducts.length && window.renderFeaturedProducts) {
            window.renderFeaturedProducts('featured-products', window.CMS_HOME_FEATURED_COUNT || 6);
        }
    }

    fetch(contentUrl, { cache: 'no-cache' })
        .then(r => { if (!r.ok) throw new Error('CMS content not found'); return r.json(); })
        .then(apply)
        .catch(err => console.warn('CMS content not applied, keeping static markup:', err.message));
})();

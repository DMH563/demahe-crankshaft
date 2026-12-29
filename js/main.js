// ============================================
// Demahe Crankshaft - Main JavaScript
// ============================================

// Header scroll effect
window.addEventListener('scroll', function() {
    const header = document.querySelector('.header');
    if (window.scrollY > 50) {
        header.classList.add('scrolled');
    } else {
        header.classList.remove('scrolled');
    }
});

// Mobile menu toggle
function initMobileMenu() {
    const menuBtn = document.querySelector('.mobile-menu-btn');
    const mobileMenu = document.querySelector('.mobile-menu');
    
    if (menuBtn && mobileMenu) {
        menuBtn.addEventListener('click', function() {
            mobileMenu.classList.toggle('active');
            const icon = menuBtn.querySelector('i');
            if (mobileMenu.classList.contains('active')) {
                icon.classList.remove('fa-bars');
                icon.classList.add('fa-times');
            } else {
                icon.classList.remove('fa-times');
                icon.classList.add('fa-bars');
            }
        });
    }
}

// Smooth scroll for anchor links
function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                e.preventDefault();
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
                // Close mobile menu if open
                document.querySelector('.mobile-menu')?.classList.remove('active');
            }
        });
    });
}

// Animate stats counter
function animateCounters() {
    const counters = document.querySelectorAll('.stat-number, .about-stat-item h3');
    
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const counter = entry.target;
                const target = parseInt(counter.getAttribute('data-target'));
                if (target) {
                    let count = 0;
                    const increment = target / 50;
                    const updateCounter = () => {
                        if (count < target) {
                            count += increment;
                            counter.textContent = Math.ceil(count) + (counter.dataset.suffix || '');
                            requestAnimationFrame(updateCounter);
                        } else {
                            counter.textContent = target + (counter.dataset.suffix || '');
                        }
                    };
                    updateCounter();
                }
                observer.unobserve(counter);
            }
        });
    }, { threshold: 0.5 });
    
    counters.forEach(counter => observer.observe(counter));
}

// Fade in animation on scroll
function initFadeIn() {
    const elements = document.querySelectorAll('.feature-card, .product-card, .factory-card, .about-home-text, .about-home-image');
    
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1 });
    
    elements.forEach(el => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(30px)';
        el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        observer.observe(el);
    });
}

// Hero Banner Carousel
function initHeroCarousel() {
    const slides = document.querySelectorAll('.hero-slide');
    const dots = document.querySelectorAll('.hero-dot');
    let currentSlide = 0;
    let slideInterval;

    if (slides.length <= 1) return;

    function showSlide(index) {
        slides.forEach((slide, i) => {
            slide.classList.toggle('active', i === index);
        });
        dots.forEach((dot, i) => {
            dot.classList.toggle('active', i === index);
        });
        currentSlide = index;
    }

    function nextSlide() {
        showSlide((currentSlide + 1) % slides.length);
    }

    function startAutoPlay() {
        slideInterval = setInterval(nextSlide, 5000);
    }

    function stopAutoPlay() {
        clearInterval(slideInterval);
    }

    dots.forEach((dot, i) => {
        dot.addEventListener('click', () => {
            stopAutoPlay();
            showSlide(i);
            startAutoPlay();
        });
    });

    startAutoPlay();
}

// Contact form handling
function initContactForm() {
    const form = document.querySelector('.contact-form form');
    const successMsg = document.querySelector('.form-success');
    
    if (form) {
        form.addEventListener('submit', function(e) {
            // Native POST to /api/contact, this is just visual feedback
            const submitBtn = form.querySelector('button[type="submit"]');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Sending...';
            }
        });
    }
}

// Load header and footer dynamically (for multi-page)
const LANG = window.DEMAHE_LANG || 'en';
const SW = window.DEMAHE_SWITCH || { en: 'index.html', zh: 'zh/index.html', ar: 'ar/index.html' };
const t = window.t || ((k) => k);

async function loadSiteSettings() {
    try {
        const r = await fetch('/content/settings/global.json', { cache: 'no-cache' });
        return r.ok ? await r.json() : {};
    } catch (e) {
        return {};
    }
}

async function applyThemeImages() {
    try {
        const r = await fetch('/content/settings/images.json', { cache: 'no-cache' });
        if (!r.ok) return;
        const imgs = await r.json();
        const paint = (sel, url) => {
            if (!url) return;
            const el = document.querySelector(sel);
            if (!el) return;
            const src = window.asset ? window.asset(url) : url;
            el.style.backgroundImage = 'linear-gradient(rgba(10,24,44,.72), rgba(10,24,44,.72)), url("' + src + '")';
            el.style.backgroundSize = 'cover';
            el.style.backgroundPosition = 'center';
            el.style.backgroundRepeat = 'no-repeat';
        };
        const page = document.body.dataset.page || 'home';
        if (page === 'home') paint('.hero', imgs.hero_bg);
        if (page === 'products') paint('.page-banner', imgs.banner_products);
        if (page === 'about') paint('.page-banner', imgs.banner_about);
        if (page === 'contact') paint('.page-banner', imgs.banner_contact);
        paint('.cta', imgs.cta_bg);
    } catch (e) {
        // 背景图为可选配置，读取失败时保持默认渐变
    }
}

const GOOGLE_FONTS = {
    'Inter': 'Inter:wght@400;500;600;700',
    'Roboto': 'Roboto:wght@400;500;700',
    'Open Sans': 'Open+Sans:wght@400;500;600;700',
    'Montserrat': 'Montserrat:wght@400;500;600;700',
    'Noto Sans SC': 'Noto+Sans+SC:wght@400;500;700',
    'Noto Kufi Arabic': 'Noto+Kufi+Arabic:wght@400;500;700',
    'Noto Naskh Arabic': 'Noto+Naskh+Arabic:wght@400;500;700'
};

function loadFontFamily(name) {
    const spec = GOOGLE_FONTS[name];
    if (!spec) return;
    const id = 'gf-' + name.replace(/\s+/g, '-').toLowerCase();
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=' + spec + '&display=swap';
    document.head.appendChild(link);
}

async function applyTheme() {
    try {
        const r = await fetch('/content/settings/theme.json', { cache: 'no-cache' });
        if (!r.ok) return;
        const t = await r.json();
        const custom = [];
        ['font_zh', 'font_ar', 'font_en'].forEach((k) => {
            const v = t[k];
            if (v && v !== 'system') {
                loadFontFamily(v);
                custom.push('"' + v + '"');
            }
        });
        const stack = custom.concat([
            '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto',
            '"PingFang SC"', '"Microsoft YaHei"', 'sans-serif'
        ]).join(', ');
        const root = document.documentElement;
        root.style.setProperty('--font-stack', stack);

        const scale = Number(t.scale);
        if (scale >= 0.8 && scale <= 1.3) root.style.setProperty('--fs', String(scale));

        if (t.heading_color) root.style.setProperty('--c-heading', t.heading_color);
        if (t.text_color) root.style.setProperty('--c-text', t.text_color);

        document.body.classList.toggle('hero-center', t.hero_align === 'center');
        document.body.classList.toggle('section-left', t.section_align === 'left');
    } catch (e) {
        // 样式配置为可选项，读取失败时使用默认值
    }
}

const TYPO_SCOPE = {
    header: '',
    home: '[data-page="home"]',
    products: '[data-page="products"]',
    about: '[data-page="about"]',
    contact: '[data-page="contact"]'
};

async function applyTypography() {
    try {
        const r = await fetch('/content/settings/typography.json', { cache: 'no-cache' });
        if (!r.ok) return;
        const data = await r.json();
        const slots = data.slots || {};
        const rules = [];
        Object.keys(slots).forEach((key) => {
            const cfg = slots[key] || {};
            const i = key.indexOf(':');
            if (i < 0) return;
            const group = key.slice(0, i);
            const sel = key.slice(i + 1).trim();
            if (!(group in TYPO_SCOPE) || !sel) return;
            const decl = [];
            if (cfg.font && cfg.font !== 'system') {
                loadFontFamily(cfg.font);
                decl.push('font-family:"' + cfg.font + '",var(--font-stack)!important');
            }
            if (cfg.size) decl.push('font-size:calc(' + Number(cfg.size) + 'px * var(--fs,1))!important');
            if (cfg.weight) decl.push('font-weight:' + Number(cfg.weight) + '!important');
            if (cfg.color) decl.push('color:' + cfg.color + '!important');
            if (cfg.align) decl.push('text-align:' + cfg.align + '!important');
            if (!decl.length) return;
            rules.push('body' + TYPO_SCOPE[group] + ' ' + sel + '{' + decl.join(';') + '}');
        });
        const old = document.getElementById('typo-style');
        if (old) old.remove();
        if (!rules.length) return;
        const style = document.createElement('style');
        style.id = 'typo-style';
        style.textContent = rules.join('\n');
        document.head.appendChild(style);
    } catch (e) {
        // 逐区块样式为可选配置
    }
}

async function loadComponents() {
    const settings = await loadSiteSettings();
    if (window.setI18nOverride) window.setI18nOverride(settings.i18n || {});
    applyTheme();
    applyTypography();
    applyThemeImages();
    const contact = settings.contact || {};
    const email = contact.email || 'demahe.henan@gmail.com';
    const phone = contact.phone || '+86 189 3785 1777';
    const whatsapp = contact.whatsapp || phone;
    const logoUrl = settings.logo ? (window.asset ? window.asset(settings.logo) : settings.logo) : '';
    const logoHTML = logoUrl
        ? '<div class="logo-icon has-img"><img src="' + logoUrl + '" alt="Demahe" onerror="this.parentElement.className=\'logo-icon\';this.parentElement.textContent=\'⚙️\'"></div>'
        : '<div class="logo-icon">⚙️</div>';

    // Load header
    const header = document.getElementById('site-header');
    if (header && !header.querySelector('.nav')) {
        const currentPage = document.body.dataset.page || 'home';
        header.innerHTML = `
            <header class="header">
                <div class="container">
                    <nav class="nav">
                        <a href="index.html" class="logo">
                            ${logoHTML}
                            <span>Demahe</span>
                        </a>
                        
                        <div class="nav-menu">
                            <a href="index.html" class="${currentPage === 'home' ? 'active' : ''}">${t('nav.home')}</a>
                            <a href="products.html" class="${currentPage === 'products' ? 'active' : ''}">${t('nav.products')}</a>
                            <a href="about.html" class="${currentPage === 'about' ? 'active' : ''}">${t('nav.about')}</a>
                            <a href="contact.html" class="${currentPage === 'contact' ? 'active' : ''}">${t('nav.contact')}</a>
                        </div>
                        
                        <div class="nav-right">
                            <div class="lang-switch">
                                <a href="${SW.en}" class="${LANG === 'en' ? 'active' : ''}" title="English" hreflang="en">EN</a>
                                <a href="${SW.zh}" class="${LANG === 'zh' ? 'active' : ''}" title="中文" hreflang="zh">中文</a>
                                <a href="${SW.ar}" class="${LANG === 'ar' ? 'active' : ''}" title="العربية" hreflang="ar">العربية</a>
                            </div>
                            <a href="contact.html" class="btn btn-primary">${t('nav.quote')}</a>
                            <button class="mobile-menu-btn">
                                <i class="fas fa-bars"></i>
                            </button>
                        </div>
                    </nav>
                    
                    <div class="mobile-menu">
                        <a href="index.html" class="${currentPage === 'home' ? 'active' : ''}">${t('nav.home')}</a>
                        <a href="products.html" class="${currentPage === 'products' ? 'active' : ''}">${t('nav.products')}</a>
                        <a href="about.html" class="${currentPage === 'about' ? 'active' : ''}">${t('nav.about')}</a>
                        <a href="contact.html" class="${currentPage === 'contact' ? 'active' : ''}">${t('nav.contact')}</a>
                        <a href="contact.html">${t('nav.quote')}</a>
                    </div>
                </div>
            </header>
        `;
    }
    
    // Load footer
    const footer = document.getElementById('site-footer');
    if (footer && !footer.querySelector('.footer-grid')) {
        footer.innerHTML = `
            <footer class="footer">
                <div class="container">
                    <div class="footer-grid">
                        <div class="footer-col">
                            <h3>Demahe Power</h3>
                            <p>${t('footer.about')}</p>
                        </div>
                        <div class="footer-col">
                            <h3>${t('footer.quick')}</h3>
                            <ul>
                                <li><a href="index.html">${t('nav.home')}</a></li>
                                <li><a href="products.html">${t('nav.products')}</a></li>
                                <li><a href="about.html">${t('nav.about')}</a></li>
                                <li><a href="contact.html">${t('nav.contact')}</a></li>
                            </ul>
                        </div>
                        <div class="footer-col">
                            <h3>${t('footer.brands')}</h3>
                            <ul>
                                <li><a href="products.html?brand=Toyota">Toyota</a></li>
                                <li><a href="products.html?brand=BMW">BMW</a></li>
                                <li><a href="products.html?brand=Nissan">Nissan</a></li>
                                <li><a href="products.html?brand=Ford">Ford</a></li>
                                <li><a href="products.html?brand=Isuzu">Isuzu</a></li>
                            </ul>
                        </div>
                        <div class="footer-col">
                            <h3>${t('footer.contact')}</h3>
                            <div class="footer-contact-item">
                                <i class="fas fa-map-marker-alt"></i>
                                <p>${t('footer.address')}</p>
                            </div>
                            <div class="footer-contact-item">
                                <i class="fas fa-envelope"></i>
                                <p>${email}</p>
                            </div>
                            <div class="footer-contact-item">
                                <i class="fab fa-whatsapp"></i>
                                <p>${whatsapp}</p>
                            </div>
                            <div class="footer-contact-item">
                                <i class="fas fa-phone"></i>
                                <p>${phone}</p>
                            </div>
                        </div>
                    </div>
                    <div class="footer-bottom">
                        <p>&copy; ${new Date().getFullYear()} Demahe (Henan) Power Technology Co., Ltd. ${t('footer.rights')}</p>
                    </div>
                </div>
            </footer>
        `;
    }
    
    // Re-initialize mobile menu after loading
    initMobileMenu();
}

// Initialize everything when DOM is ready
document.addEventListener('DOMContentLoaded', function() {
    loadComponents().then(() => {
        initSmoothScroll();
        initContactForm();
        initHeroCarousel();
        
        // Delay animations slightly for better UX
        setTimeout(() => {
            animateCounters();
            initFadeIn();
        }, 100);
    });
});

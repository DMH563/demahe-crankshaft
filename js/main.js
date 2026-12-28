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
            // Netlify forms handle submission automatically
            // This is just for visual feedback
            const submitBtn = form.querySelector('button[type="submit"]');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Sending...';
            }
        });
    }
}

// Load header and footer dynamically (for multi-page)
async function loadComponents() {
    // Load header
    const header = document.getElementById('site-header');
    if (header && !header.querySelector('.nav')) {
        const currentPage = document.body.dataset.page || 'home';
        header.innerHTML = `
            <header class="header">
                <div class="container">
                    <nav class="nav">
                        <a href="index.html" class="logo">
                            <div class="logo-icon">⚙️</div>
                            <span>Demahe</span>
                        </a>
                        
                        <div class="nav-menu">
                            <a href="index.html" class="${currentPage === 'home' ? 'active' : ''}">Home</a>
                            <a href="products.html" class="${currentPage === 'products' ? 'active' : ''}">Products</a>
                            <a href="about.html" class="${currentPage === 'about' ? 'active' : ''}">About Us</a>
                            <a href="contact.html" class="${currentPage === 'contact' ? 'active' : ''}">Contact</a>
                        </div>
                        
                        <div class="nav-right">
                            <div class="lang-switch">
                                <a href="#" class="active" title="English">EN</a>
                                <a href="#" title="中文 - Coming Soon" style="opacity:0.5;cursor:not-allowed;">中文</a>
                                <a href="#" title="العربية - Coming Soon" style="opacity:0.5;cursor:not-allowed;">العربية</a>
                            </div>
                            <a href="contact.html" class="btn btn-primary">Get Quote</a>
                            <button class="mobile-menu-btn">
                                <i class="fas fa-bars"></i>
                            </button>
                        </div>
                    </nav>
                    
                    <div class="mobile-menu">
                        <a href="index.html" class="${currentPage === 'home' ? 'active' : ''}">Home</a>
                        <a href="products.html" class="${currentPage === 'products' ? 'active' : ''}">Products</a>
                        <a href="about.html" class="${currentPage === 'about' ? 'active' : ''}">About Us</a>
                        <a href="contact.html" class="${currentPage === 'contact' ? 'active' : ''}">Contact</a>
                        <a href="contact.html">Get Quote</a>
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
                            <p>Premium quality crankshaft manufacturer with 19+ years of experience. Serving global automotive brands with reliable engine parts.</p>
                        </div>
                        <div class="footer-col">
                            <h3>Quick Links</h3>
                            <ul>
                                <li><a href="index.html">Home</a></li>
                                <li><a href="products.html">Products</a></li>
                                <li><a href="about.html">About Us</a></li>
                                <li><a href="contact.html">Contact</a></li>
                            </ul>
                        </div>
                        <div class="footer-col">
                            <h3>Brands</h3>
                            <ul>
                                <li><a href="products.html?brand=Toyota">Toyota</a></li>
                                <li><a href="products.html?brand=BMW">BMW</a></li>
                                <li><a href="products.html?brand=Nissan">Nissan</a></li>
                                <li><a href="products.html?brand=Ford">Ford</a></li>
                                <li><a href="products.html?brand=Isuzu">Isuzu</a></li>
                            </ul>
                        </div>
                        <div class="footer-col">
                            <h3>Contact Us</h3>
                            <div class="footer-contact-item">
                                <i class="fas fa-map-marker-alt"></i>
                                <p>Room 718, South Unit, Building 4, Juyi International Plaza, Zhengzhou, Henan, China</p>
                            </div>
                            <div class="footer-contact-item">
                                <i class="fas fa-envelope"></i>
                                <p>demahe.henan@gmail.com</p>
                            </div>
                            <div class="footer-contact-item">
                                <i class="fab fa-whatsapp"></i>
                                <p>+86 189 3785 1777</p>
                            </div>
                            <div class="footer-contact-item">
                                <i class="fas fa-phone"></i>
                                <p>+86 189 3785 1777</p>
                            </div>
                        </div>
                    </div>
                    <div class="footer-bottom">
                        <p>&copy; ${new Date().getFullYear()} Demahe (Henan) Power Technology Co., Ltd. All rights reserved.</p>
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

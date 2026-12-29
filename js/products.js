// ============================================
// Demahe Crankshaft - Products Page JavaScript
// Loads products from CMS content files (content/products/*.json)
// ============================================

let allProducts = [];
let filteredProducts = [];
let currentBrand = 'all';
let searchQuery = '';
let displayedCount = 9;
const ITEMS_PER_PAGE = 9;
const t = window.t || ((k) => k);

function slugifyProduct(p) {
    return String(`${p.brand || ''}-${p.model || p.name || ''}`)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

// Initialize products page
document.addEventListener('DOMContentLoaded', function() {
    loadProducts();
    
    // Check URL params for brand filter
    const urlParams = new URLSearchParams(window.location.search);
    const brandParam = urlParams.get('brand');
    if (brandParam) {
        currentBrand = brandParam;
    }
});

// Load products from CMS content files
async function loadProducts() {
    try {
        // Try loading from CMS content files first
        const indexResponse = await fetch('/content/products/_index.json');
        if (!indexResponse.ok) throw new Error('Index not found');
        
        const indexData = await indexResponse.json();
        const slugs = indexData.products || [];
        
        // Fetch all product files in parallel
        const productPromises = slugs.map(async (slug, index) => {
            try {
                const response = await fetch(`/content/products/${slug}.json`);
                if (!response.ok) return null;
                const product = await response.json();
                product.id = index + 1;
                product.slug = slug;
                return product;
            } catch (e) {
                console.warn(`Failed to load product: ${slug}`, e);
                return null;
            }
        });
        
        const products = await Promise.all(productPromises);
        allProducts = products.filter(p => p !== null && p.published !== false);
        
        if (allProducts.length === 0) {
            throw new Error('No products loaded from CMS');
        }
        
        console.log(`Loaded ${allProducts.length} products from CMS`);
        
    } catch (error) {
        console.warn('CMS content load failed, falling back to data/products.json:', error);
        // Fallback to single JSON file
        try {
            const response = await fetch('/data/products.json');
            if (!response.ok) throw new Error('Fallback file not found');
            allProducts = (await response.json()).filter(p => p.published !== false);
            allProducts.forEach(p => { if (!p.slug) p.slug = slugifyProduct(p); });
            console.log(`Loaded ${allProducts.length} products from fallback JSON`);
        } catch (e) {
            console.error('All product loading methods failed:', e);
            return;
        }
    }
    
    if (window.localizeProduct) allProducts = allProducts.map(p => window.localizeProduct(p));
    
    window.allProducts = allProducts;
    filteredProducts = [...allProducts];

    // 产品加载完成后再渲染一次热门榜，保证榜单使用当前语言的产品名
    if (window.initHotBoard) window.initHotBoard();
    
    // Initialize brand filters
    initBrandFilters();
    
    // Apply initial filter if brand is set
    if (currentBrand !== 'all') {
        filterByBrand(currentBrand);
    } else {
        renderProducts();
    }
    
    // Initialize search
    initSearch();
    
    // Update count
    updateProductCount();
}

// Get unique brands
function getBrands() {
    const brands = [...new Set(allProducts.map(p => p.brand))];
    return brands.sort();
}

// Initialize brand filter buttons
function initBrandFilters() {
    const brands = getBrands();
    const filterContainer = document.querySelector('.brand-filters');
    
    if (!filterContainer) return;
    
    let html = `<button class="brand-filter ${currentBrand === 'all' ? 'active' : ''}" data-brand="all">${t('products.all')}</button>`;
    
    brands.forEach(brand => {
        html += `<button class="brand-filter ${currentBrand === brand ? 'active' : ''}" data-brand="${brand}">${brand}</button>`;
    });
    
    filterContainer.innerHTML = html;
    
    // Add click events
    document.querySelectorAll('.brand-filter').forEach(btn => {
        btn.addEventListener('click', function() {
            const brand = this.dataset.brand;
            filterByBrand(brand);
        });
    });
}

// Filter by brand
function filterByBrand(brand) {
    currentBrand = brand;
    displayedCount = ITEMS_PER_PAGE;
    
    // Update active button
    document.querySelectorAll('.brand-filter').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.brand === brand);
    });
    
    // Apply filters
    applyFilters();
}

// Initialize search
function initSearch() {
    const searchInput = document.querySelector('.search-box input');
    
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            searchQuery = this.value.toLowerCase();
            displayedCount = ITEMS_PER_PAGE;
            applyFilters();
        });
    }
}

// Apply all filters
function applyFilters() {
    filteredProducts = allProducts.filter(product => {
        // Brand filter
        if (currentBrand !== 'all' && product.brand !== currentBrand) {
            return false;
        }
        
        // Search filter
        if (searchQuery) {
            const searchFields = [
                product.name,
                product.model,
                product.oem,
                product.engine,
                product.fits,
                product.brand
            ].join(' ').toLowerCase();
            
            if (!searchFields.includes(searchQuery)) {
                return false;
            }
        }
        
        return true;
    });
    
    renderProducts();
    updateProductCount();
}

// Render products grid
function renderProducts() {
    const grid = document.querySelector('.products-grid');
    if (!grid) return;
    
    const productsToShow = filteredProducts.slice(0, displayedCount);
    
    if (productsToShow.length === 0) {
        grid.innerHTML = `
            <div class="no-results" style="grid-column: 1/-1;">
                <i class="fas fa-search"></i>
                <h3>${t('products.none')}</h3>
                <p>${t('products.noneTip')}</p>
            </div>
        `;
        document.querySelector('.load-more')?.remove();
        return;
    }
    
    let html = '';
    
    productsToShow.forEach(product => {
        html += `
            <div class="product-card" onclick="openProductModal(${product.id})">
                <div class="product-image">
                    <img src="${product.image}" alt="${product.name}" loading="lazy">
                    ${product.featured ? `<span class="product-badge">${t('products.featured')}</span>` : ''}
                </div>
                <div class="product-info">
                    <span class="product-brand">${product.brand}</span>
                    <h3 class="product-name">${product.name}</h3>
                    <p class="product-oem">OEM: ${product.oem}</p>
                    <p class="product-engine">🔧 ${product.engine}</p>
                    <div class="product-actions">
                        <button class="btn btn-primary btn-sm" onclick="event.stopPropagation(); trackAndQuote(${product.id})">
                            <i class="fas fa-envelope"></i>
                            ${t('products.quote')}
                        </button>
                        <button class="btn btn-outline btn-sm" onclick="openProductModal(${product.id}); event.stopPropagation();">
                            <i class="fas fa-eye"></i>
                            ${t('products.details')}
                        </button>
                    </div>
                </div>
            </div>
        `;
    });
    
    grid.innerHTML = html;
    
    // Show/hide load more button
    const loadMoreBtn = document.querySelector('.load-more button');
    if (loadMoreBtn) {
        if (displayedCount >= filteredProducts.length) {
            loadMoreBtn.style.display = 'none';
        } else {
            loadMoreBtn.style.display = 'inline-flex';
        }
    }
}

// Update product count
function updateProductCount() {
    const countEl = document.querySelector('.products-count');
    if (countEl) {
        countEl.textContent = t('products.showing', { shown: Math.min(displayedCount, filteredProducts.length), total: filteredProducts.length });
    }
}

// Load more products
function loadMore() {
    displayedCount += ITEMS_PER_PAGE;
    renderProducts();
    updateProductCount();
}

// Open product modal
function openProductModal(productId) {
    const product = allProducts.find(p => p.id === productId);
    if (!product) return;

    if (window.DemaheTrack) window.DemaheTrack.view(product);
    
    const modalHtml = `
        <div class="modal-overlay active" onclick="closeModal(event)">
            <div class="modal" onclick="event.stopPropagation()">
                <button class="modal-close" onclick="closeModal()">
                    <i class="fas fa-times"></i>
                </button>
                <div class="modal-content">
                    <div class="modal-image">
                        <img src="${product.image}" alt="${product.name}">
                    </div>
                    <div class="modal-info">
                        <span class="product-brand">${product.brand}</span>
                        <h2>${product.name}</h2>
                        
                        <div class="modal-specs">
                            <div class="modal-spec-item">
                                <span class="modal-spec-label">${t('products.model')}</span>
                                <span class="modal-spec-value">${product.model}</span>
                            </div>
                            <div class="modal-spec-item">
                                <span class="modal-spec-label">${t('products.oem')}</span>
                                <span class="modal-spec-value">${product.oem}</span>
                            </div>
                            <div class="modal-spec-item">
                                <span class="modal-spec-label">${t('products.engine')}</span>
                                <span class="modal-spec-value">${product.engine}</span>
                            </div>
                            <div class="modal-spec-item">
                                <span class="modal-spec-label">${t('products.fits')}</span>
                                <span class="modal-spec-value">${product.fits}</span>
                            </div>
                            <div class="modal-spec-item">
                                <span class="modal-spec-label">${t('products.material')}</span>
                                <span class="modal-spec-value">${product.material}</span>
                            </div>
                            <div class="modal-spec-item">
                                <span class="modal-spec-label">${t('products.process')}</span>
                                <span class="modal-spec-value">${product.process}</span>
                            </div>
                        </div>
                        
                        <p class="modal-description">${product.description || product.excerpt || ''}</p>
                        
                        <div style="display: flex; gap: 10px; margin-top: 20px;">
                            <a href="contact.html?product=${encodeURIComponent(product.name)}&oem=${product.oem}" onclick="if(window.DemaheTrack) window.DemaheTrack.quote(allProducts.find(p => p.id === ${product.id}))" class="btn btn-primary" style="flex:1;">
                                <i class="fas fa-envelope"></i>
                                ${t('products.quote')}
                            </a>
                            <a href="https://wa.me/8618937851777?text=${encodeURIComponent(t('wa.text', { name: product.name, oem: product.oem || '' }))}" target="_blank" class="btn btn-outline" style="flex:1;">
                                <i class="fab fa-whatsapp"></i>
                                WhatsApp
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Remove existing modal
    const existingModal = document.querySelector('.modal-overlay');
    if (existingModal) existingModal.remove();
    
    // Add new modal
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    document.body.style.overflow = 'hidden';
}

// Close modal
function closeModal(event) {
    if (event && event.target !== event.currentTarget) return;
    
    const modal = document.querySelector('.modal-overlay');
    if (modal) {
        modal.classList.remove('active');
        setTimeout(() => {
            modal.remove();
            document.body.style.overflow = '';
        }, 300);
    }
}

// Close modal on ESC key
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        closeModal();
    }
});

// Featured products for home page
function renderFeaturedProducts(containerId, count = 6) {
    const container = document.getElementById(containerId);
    if (!container || allProducts.length === 0) return;
    
    let featured = allProducts.filter(p => p.featured).slice(0, count);
    if (featured.length === 0) featured = allProducts.slice(0, count);
    
    let html = '';
    featured.forEach(product => {
        html += `
            <div class="product-card" onclick="window.location.href='products.html?brand=${encodeURIComponent(product.brand)}'">
                <div class="product-image">
                    <img src="${product.image}" alt="${product.name}" loading="lazy">
                    <span class="product-badge">${t('products.featured')}</span>
                </div>
                <div class="product-info">
                    <span class="product-brand">${product.brand}</span>
                    <h3 class="product-name">${product.name}</h3>
                    <p class="product-oem">OEM: ${product.oem}</p>
                    <p class="product-engine">🔧 ${product.engine}</p>
                    <div class="product-actions">
                        <button class="btn btn-primary btn-sm" onclick="event.stopPropagation(); trackAndQuote(${product.id})">
                            <i class="fas fa-envelope"></i>
                            ${t('products.quote')}
                        </button>
                    </div>
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

// Make functions globally available
window.openProductModal = openProductModal;
window.closeModal = closeModal;
window.loadMore = loadMore;
window.filterByBrand = filterByBrand;
window.renderFeaturedProducts = renderFeaturedProducts;
window.loadProducts = loadProducts;

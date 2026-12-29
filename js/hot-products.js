// ============================================
// Demahe - Hot products board (auto statistics)
// Reads /api/hot-products which is built from real view / quote events.
// ============================================

(function () {
    let loaded = false;
    let loading = false;
    let cachedItems = [];

    const fmt = (n) => Number(n || 0).toLocaleString('en-US');
    const t = window.t || ((k) => k);

    const levelLabel = (level) => ({
        super: t('hot.topSeller'),
        hot: t('hot.hot'),
        potential: t('hot.trending')
    }[level] || '');

    // 榜单里显示当前语言的商品名（按 slug 映射），取不到时回退英文
    const nameFor = (it) => {
        const list = window.allProducts || [];
        const p = list.find(x => x.slug === it.slug);
        return (p && p.name) || it.name || it.slug;
    };

    function render(board, items) {
        const grid = document.getElementById('cms-hot-grid');
        if (!grid) return;

        if (!items.length) {
            board.style.display = 'none';
            return;
        }

        grid.innerHTML = items.map((it, i) =>
            '<div class="hot-card" onclick="openHotProduct(\'' + it.slug + '\',\'' + (it.brand || '').replace(/'/g, '') + '\')">' +
                '<div class="hot-rank' + (i < 3 ? ' top' : '') + '">' + (i + 1) + '</div>' +
                '<div class="hot-body">' +
                    '<span class="product-brand">' + (it.brand || '') + '</span>' +
                    '<h3 class="hot-name">' + nameFor(it) + '</h3>' +
                    '<div class="hot-metrics">' +
                        '<span><i class="fas fa-eye"></i> ' + fmt(it.views) + '</span>' +
                        '<span><i class="fas fa-envelope"></i> ' + fmt(it.quotes) + '</span>' +
                        (levelLabel(it.level) ? '<span class="hot-level">' + levelLabel(it.level) + '</span>' : '') +
                    '</div>' +
                    '<div class="hot-bar"><div class="hot-bar-fill" style="width:' + (it.heat || 0) + '%"></div></div>' +
                '</div>' +
            '</div>'
        ).join('');

        board.style.display = 'block';
    }

    window.openHotProduct = function (slug, brand) {
        const products = window.allProducts || [];
        const product = products.find(p => p.slug === slug) ||
            products.find(p => p.brand === brand && p.slug === slug);
        if (product && typeof window.openProductModal === 'function') {
            window.openProductModal(product.id);
        } else {
            window.location.href = 'products.html?brand=' + encodeURIComponent(brand || '');
        }
    };

    window.initHotBoard = function () {
        const board = document.getElementById('cms-hot-board');
        if (!board || board.dataset.ready !== 'true') return;

        if (loaded) {
            render(board, cachedItems);
            return;
        }
        if (loading) return;
        loading = true;

        const limit = parseInt(board.dataset.count || '6', 10) || 6;

        fetch('/api/hot-products?limit=' + limit, { cache: 'no-store' })
            .then(r => { if (!r.ok) throw new Error('Hot products API unavailable'); return r.json(); })
            .then(data => {
                loaded = true;
                cachedItems = data.items || [];
                render(board, cachedItems);
            })
            .catch(() => { board.style.display = 'none'; })
            .finally(() => { loading = false; });
    };

    document.addEventListener('DOMContentLoaded', function () {
        window.initHotBoard();
    });
})();

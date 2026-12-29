// ============================================
// Demahe - Product interest tracking
// Sends anonymous view / quote-click events to /api/track
// ============================================

(function () {
    const ENDPOINT = '/api/track';
    const INTERNAL_KEY = 'demahe_internal';

    // 内部设备（自己/同事）不计入统计：登录过后台，或访问过一次 ?internal=1
    function isInternal() {
        try {
            const flag = new URLSearchParams(location.search).get('internal');
            if (flag === '1') {
                localStorage.setItem(INTERNAL_KEY, '1');
                return true;
            }
            if (flag === '0') {
                localStorage.removeItem(INTERNAL_KEY);
                return false;
            }
            return localStorage.getItem(INTERNAL_KEY) === '1';
        } catch (e) {
            return false;
        }
    }

    function send(type, product) {
        if (!product || !product.slug) return;
        if (isInternal()) return;
        const payload = JSON.stringify({
            type: type,
            slug: product.slug,
            name: product.name_en || product.name || '',
            brand: product.brand || ''
        });

        try {
            if (navigator.sendBeacon) {
                navigator.sendBeacon(ENDPOINT, new Blob([payload], { type: 'application/json' }));
                return;
            }
        } catch (e) {
            // fall through to fetch
        }

        fetch(ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
            keepalive: true
        }).catch(() => {});
    }

    window.DemaheTrack = {
        view: (product) => send('view', product),
        quote: (product) => send('quote', product)
    };

    window.trackAndQuote = function (productId) {
        const product = (window.allProducts || []).find(p => p.id === productId);
        if (!product) return;
        window.DemaheTrack.quote(product);
        window.location.href = 'contact.html?product=' + encodeURIComponent(product.name) +
            '&oem=' + encodeURIComponent(product.oem || '');
    };
})();

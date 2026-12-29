// ============================================
// Demahe - Product interest tracking
// Sends anonymous view / quote-click events to /api/track
// ============================================

(function () {
    const ENDPOINT = '/api/track';

    function send(type, product) {
        if (!product || !product.slug) return;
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

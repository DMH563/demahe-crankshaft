// ============================================
// Demahe - 多语言支持（英文 / 中文 / 阿拉伯语）
// 页面结构相同，语言由 <html lang> 决定；/zh/ /ar/ 为独立路径。
// ============================================

(function () {
    const html = document.documentElement;
    const raw = (html.getAttribute('lang') || 'en').toLowerCase();
    const LANG = raw.indexOf('zh') === 0 ? 'zh' : (raw.indexOf('ar') === 0 ? 'ar' : 'en');
    const RTL = LANG === 'ar';

    const DICT = {
        zh: {
            'nav.home': '首页',
            'nav.products': '产品中心',
            'nav.about': '关于我们',
            'nav.contact': '联系我们',
            'nav.quote': '获取报价',
            'footer.about': '专业曲轴制造商，19 年以上行业经验，为全球汽车品牌提供可靠的发动机配件。',
            'footer.quick': '快速导航',
            'footer.brands': '合作品牌',
            'footer.contact': '联系方式',
            'footer.address': '中国河南省郑州市花园路国基路居易国际广场 4 号楼南单元 718 室',
            'footer.rights': '版权所有',
            'products.all': '全部品牌',
            'products.showing': '显示 {shown} / 共 {total} 款产品',
            'products.loadMore': '加载更多',
            'products.none': '没有找到匹配的产品',
            'products.noneTip': '请调整搜索关键词或筛选条件',
            'products.quote': '获取报价',
            'products.details': '查看详情',
            'products.featured': '推荐',
            'products.model': '型号：',
            'products.oem': 'OEM 号：',
            'products.engine': '发动机：',
            'products.fits': '适配车型：',
            'products.material': '材质：',
            'products.process': '工艺：',
            'products.search': '搜索型号、OEM 号、发动机或车型…',
            'hot.topSeller': '热销冠军',
            'hot.hot': '热门',
            'hot.trending': '潜力上升',
            'wa.text': '您好，我想咨询 {name}（{oem}）'
        },
        ar: {
            'nav.home': 'الرئيسية',
            'nav.products': 'المنتجات',
            'nav.about': 'من نحن',
            'nav.contact': 'اتصل بنا',
            'nav.quote': 'اطلب عرض سعر',
            'footer.about': 'مصنع متخصص في أعمدة المرفق (الكرنك) بخبرة تتجاوز 19 عامًا، نخدم العلامات التجارية العالمية بقطع محرك موثوقة.',
            'footer.quick': 'روابط سريعة',
            'footer.brands': 'العلامات التجارية',
            'footer.contact': 'معلومات التواصل',
            'footer.address': 'غرفة 718، الوحدة الجنوبية، مبنى 4، مجمع جويي الدولي، شارع قوجي، طريق هوايوان، منطقة جينشوي، تشنغتشو، خنان، الصين',
            'footer.rights': 'جميع الحقوق محفوظة',
            'products.all': 'كل العلامات',
            'products.showing': 'عرض {shown} من {total} منتجًا',
            'products.loadMore': 'عرض المزيد',
            'products.none': 'لا توجد منتجات مطابقة',
            'products.noneTip': 'جرّب تعديل كلمة البحث أو معايير التصفية',
            'products.quote': 'اطلب عرض سعر',
            'products.details': 'التفاصيل',
            'products.featured': 'مميز',
            'products.model': 'الطراز: ',
            'products.oem': 'رقم OEM: ',
            'products.engine': 'المحرك: ',
            'products.fits': 'يناسب: ',
            'products.material': 'المادة: ',
            'products.process': 'التصنيع: ',
            'products.search': 'ابحث بالطراز أو رقم OEM أو المحرك أو السيارة…',
            'hot.topSeller': 'الأكثر مبيعًا',
            'hot.hot': 'رائج',
            'hot.trending': 'صاعد',
            'wa.text': 'مرحبًا، أرغب في الاستفسار عن {name} ({oem})'
        }
    };

    function pick(ov, key) {
        if (!ov) return undefined;
        return key.split('.').reduce(function (o, k) {
            return (o && typeof o === 'object') ? o[k] : undefined;
        }, ov);
    }

    // 后台「全局设置 → 界面文案」写入的覆盖值，按语言覆盖默认词典
    var OVERRIDE = {};

    function t(key, vars) {
        let s = pick(OVERRIDE[LANG], key) || (DICT[LANG] && DICT[LANG][key]) || key;
        if (vars) {
            Object.keys(vars).forEach((k) => {
                s = s.split('{' + k + '}').join(vars[k] == null ? '' : vars[k]);
            });
        }
        return s;
    }

    function setI18nOverride(data) {
        if (!data || typeof data !== 'object') return;
        OVERRIDE = data;
    }

    // 相对资源路径转根路径，保证 /zh/ /ar/ 子目录下图片和接口正常
    function asset(p) {
        if (!p) return p;
        const s = String(p);
        if (/^(https?:)?\/\//.test(s) || s.charAt(0) === '/' || /^(data|blob|mailto|tel):/.test(s)) return s;
        return '/' + s.replace(/^\.\//, '');
    }

    // 产品字段按语言取本地化版本
    function product(p) {
        if (!p) return p;
        const out = Object.assign({}, p);
        if (LANG !== 'en') {
            out.name_en = p.name;
            out.name = p['name_' + LANG] || p.name;
            out.excerpt = p['excerpt_' + LANG] || p.excerpt;
            out.description = p['description_' + LANG] || p['excerpt_' + LANG] || p.description || p.excerpt;
        }
        out.image = asset(p.image);
        return out;
    }

    function switchLinks() {
        const path = location.pathname;
        const m = path.match(/\/(products|about|contact)(\.html)?$/);
        const page = m ? '/' + m[1] : '/';

        // 本地以 file:// 打开时无法使用根路径，退回相对路径
        if (location.protocol === 'file:') {
            const file = (path.split('/').pop() || 'index.html').split('?')[0] || 'index.html';
            const prefix = { en: '', zh: 'zh/', ar: 'ar/' };
            const self = LANG === 'en' ? '' : '../';
            return {
                en: LANG === 'en' ? file : self + file,
                zh: LANG === 'zh' ? file : (LANG === 'en' ? prefix.zh : self + prefix.zh) + file,
                ar: LANG === 'ar' ? file : (LANG === 'en' ? prefix.ar : self + prefix.ar) + file
            };
        }

        return {
            en: page,
            zh: '/zh' + page,
            ar: '/ar' + page
        };
    }

    window.DEMAHE_LANG = LANG;
    window.DEMAHE_RTL = RTL;
    window.t = t;
    window.setI18nOverride = setI18nOverride;
    window.asset = asset;
    window.localizeProduct = product;
    window.DEMAHE_SWITCH = switchLinks();
})();

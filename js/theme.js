/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM — THEME MODULE
   Editorial dark/light + curated muted accent engine
═══════════════════════════════════════════════════════════ */

const Theme = {
    /* Curated muted palette metadata matching css/tokens.css
       Preserves all legacy accent IDs for Storage/Firestore compatibility. */
    ACCENT_META: {
        matcha:   { dark: '#8FB080', light: '#3F5E34', n: 'Sage' },
        neon:     { dark: '#70AEB0', light: '#236062', n: 'Slate Teal' },
        royal:    { dark: '#C9A75E', light: '#7D5B14', n: 'Muted Brass' },
        sunset:   { dark: '#D4816E', light: '#963D28', n: 'Terracotta' },
        lavender: { dark: '#A69EC9', light: '#544880', n: 'Iris Slate' },
        sky:      { dark: '#76A9D1', light: '#265B87', n: 'Steel Blue' },
        rose:     { dark: '#CC8B96', light: '#853C4A', n: 'Dusty Rose' },
        mint:     { dark: '#74B0A0', light: '#266355', n: 'Eucalyptus' },
        void:     { dark: '#D8D6D0', light: '#262522', n: 'Graphite' }
    },

    DEFAULT_ACCENT: 'matcha',

    getResolvedTheme() {
        const pref = State.data?.settings?.theme || 'dark';
        if (pref === 'system') {
            return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        }
        return pref === 'light' ? 'light' : 'dark';
    },

    getCuratedAccents() {
        const resolved = this.getResolvedTheme();
        const source = (typeof ACCENTS !== 'undefined' && Array.isArray(ACCENTS))
            ? ACCENTS
            : Object.keys(this.ACCENT_META).map(id => ({ id, c: this.ACCENT_META[id].dark, n: this.ACCENT_META[id].n }));

        return source.map(a => {
            const meta = this.ACCENT_META[a.id];
            if (!meta) return a;
            return {
                id: a.id,
                c: resolved === 'light' ? meta.light : meta.dark,
                n: meta.n
            };
        });
    },

    hexToRGB(hex) {
        hex = hex.replace('#', '');
        const r = parseInt(hex.substring(0, 2), 16);
        const g = parseInt(hex.substring(2, 4), 16);
        const b = parseInt(hex.substring(4, 6), 16);
        return { r, g, b };
    },

    lightenHex(hex, amount = 22) {
        const { r, g, b } = this.hexToRGB(hex);
        const lr = Math.min(255, r + amount);
        const lg = Math.min(255, g + amount);
        const lb = Math.min(255, b + amount);
        return `#${lr.toString(16).padStart(2, '0')}${lg.toString(16).padStart(2, '0')}${lb.toString(16).padStart(2, '0')}`;
    },

    darkenHex(hex, amount = 22) {
        const { r, g, b } = this.hexToRGB(hex);
        const dr = Math.max(0, r - amount);
        const dg = Math.max(0, g - amount);
        const db = Math.max(0, b - amount);
        return `#${dr.toString(16).padStart(2, '0')}${dg.toString(16).padStart(2, '0')}${db.toString(16).padStart(2, '0')}`;
    },

    /* ── Relative luminance (WCAG 2.1 formula) ── */
    luminance(r, g, b) {
        const [rs, gs, bs] = [r, g, b].map(c => {
            const s = c / 255;
            return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
    },

    /* ── Contrast ratio between two luminances ── */
    contrastRatio(lum1, lum2) {
        const lighter = Math.max(lum1, lum2);
        const darker  = Math.min(lum1, lum2);
        return (lighter + 0.05) / (darker + 0.05);
    },

    /* ── Auto text color on accent (WCAG AA) ── */
    accentTextColor(r, g, b) {
        const lum = this.luminance(r, g, b);
        const onWhite = this.contrastRatio(lum, 1);
        const onBlack = this.contrastRatio(lum, this.luminance(17, 17, 19));
        return onBlack >= onWhite ? '#111113' : '#FFFFFF';
    },

    /* ── Dark-shift bright colors on light theme for WCAG AA readability ── */
    ensureReadableOnLight(r, g, b) {
        const lum = this.luminance(r, g, b);
        if (this.contrastRatio(lum, this.luminance(245, 243, 238)) < 4.5) {
            return this._toHSLDark(r, g, b, 34);
        }
        return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    },

    _toHSLDark(r, g, b, targetL) {
        const rr = r / 255, gg = g / 255, bb = b / 255;
        const max = Math.max(rr, gg, bb), min = Math.min(rr, gg, bb);
        let h, s, l = (max + min) / 2;
        if (max === min) {
            h = s = 0;
        } else {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            if (max === rr) h = ((gg - bb) / d + (gg < bb ? 6 : 0)) / 6;
            else if (max === gg) h = ((bb - rr) / d + 2) / 6;
            else h = ((rr - gg) / d + 4) / 6;
        }
        /* Mildly desaturate harsh neon custom hues for calm editorial consistency */
        s = Math.min(s, 0.55);
        l = targetL / 100;
        const hue2rgb = (p, q, t) => {
            if (t < 0) t += 1; if (t > 1) t -= 1;
            if (t < 1/6) return p + (q - p) * 6 * t;
            if (t < 1/2) return q;
            if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
            return p;
        };
        let nr, ng, nb;
        if (s === 0) {
            nr = ng = nb = l;
        } else {
            const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
            const p = 2 * l - q;
            nr = hue2rgb(p, q, h + 1/3);
            ng = hue2rgb(p, q, h);
            nb = hue2rgb(p, q, h - 1/3);
        }
        const toHex = n => Math.round(n * 255).toString(16).padStart(2, '0');
        return `#${toHex(nr)}${toHex(ng)}${toHex(nb)}`;
    },

    applyCustomAccent(hex) {
        hex = hex.replace('#', '');
        if (!/^[0-9A-Fa-f]{6}$/.test(hex)) return;

        const root  = document.documentElement;
        const theme = root.getAttribute('data-theme') || 'dark';
        let color   = `#${hex}`;
        let { r, g, b } = this.hexToRGB(color);

        if (theme === 'light') {
            const readableColor = this.ensureReadableOnLight(r, g, b);
            if (readableColor !== color) {
                color = readableColor;
                ({ r, g, b } = this.hexToRGB(color));
            }
        }

        const lighter = this.lightenHex(color, 18);
        const darker  = this.darkenHex(color, 20);
        const acText  = this.accentTextColor(r, g, b);

        root.style.setProperty('--ac',      color);
        root.style.setProperty('--acr',     `${r}, ${g}, ${b}`);
        root.style.setProperty('--acl',     lighter);
        root.style.setProperty('--acd',     darker);
        root.style.setProperty('--acg',     `rgba(${r}, ${g}, ${b}, 0.12)`);
        root.style.setProperty('--acgr',    `linear-gradient(180deg, ${lighter}, ${color})`);
        root.style.setProperty('--acs',     `rgba(${r}, ${g}, ${b}, 0.10)`);
        root.style.setProperty('--ac-text', acText);
    },

    clearCustomAccent() {
        const root = document.documentElement;
        ['--ac', '--acr', '--acl', '--acd', '--acg', '--acgr', '--acs', '--ac-text'].forEach(p => {
            root.style.removeProperty(p);
        });
    },

    _syncMetaThemeColor(theme) {
        const color = theme === 'light' ? '#F5F3EE' : '#0B0B0C';
        const metas = document.querySelectorAll('meta[name="theme-color"]:not([media])');
        metas.forEach(m => m.setAttribute('content', color));
    },

    apply() {
        const theme = this.getResolvedTheme();
        document.documentElement.setAttribute('data-theme', theme);
        this._syncMetaThemeColor(theme);

        if (State.data?.settings?.accent === 'custom' && State.data?.settings?.customHex) {
            document.documentElement.setAttribute('data-accent', 'custom');
            this.applyCustomAccent(State.data.settings.customHex);
        } else {
            this.clearCustomAccent();
            const accent = State.data?.settings?.accent || this.DEFAULT_ACCENT;
            document.documentElement.setAttribute('data-accent', accent);
        }
    }
};

// System preference change listener
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (State.data?.settings?.theme === 'system') Theme.apply();
});

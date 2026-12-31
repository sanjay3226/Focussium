/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM 4.3 — NATIVE SCROLL CONTROLLER
   Zero wheel hijacking: pure OS/browser momentum scrolling
   with subtle .is-scrolling indicator state and scrollToTop().
═══════════════════════════════════════════════════════════ */

const SmoothScroll = {
    _timers: new WeakMap(),

    init() {
        /* Passive scroll listener only — never blocks compositor or hijacks wheel/touch */
        document.addEventListener('scroll', (e) => {
            const target = e.target;
            if (!target || !target.classList) return;
            if (
                target.classList.contains('page') ||
                target.classList.contains('modal-sheet') ||
                target.classList.contains('modal-body') ||
                target.classList.contains('arena-body')
            ) {
                this.markScrolling(target);
            }
        }, { capture: true, passive: true });

        this.applyContainerOptimizations();
    },

    applyContainerOptimizations() {
        document.querySelectorAll('.page, .modal-sheet, .modal-body, .arena-body').forEach((el) => {
            el.style.scrollBehavior = 'auto';
            el.style.overscrollBehaviorY = 'contain';
        });
    },

    getActiveContainer() {
        const modal = document.querySelector('.modal.on .modal-sheet, .modal.on .modal-body');
        if (modal) return modal;
        return document.querySelector('.page.active');
    },

    markScrolling(el) {
        if (!el) return;
        el.classList.add('is-scrolling');
        const prev = this._timers.get(el);
        if (prev) clearTimeout(prev);
        const timer = setTimeout(() => {
            el.classList.remove('is-scrolling');
            this._timers.delete(el);
        }, 700);
        this._timers.set(el, timer);
    },

    scrollToTop(container = null, smooth = false) {
        const c = container || this.getActiveContainer();
        if (!c) return;
        const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        c.scrollTo({ top: 0, behavior: smooth && !prefersReduced ? 'smooth' : 'auto' });
    }
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => SmoothScroll.init());
} else {
    SmoothScroll.init();
}

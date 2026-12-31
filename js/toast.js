/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM — TOAST MODULE
   Tactile spring notification toasts with undo support
═══════════════════════════════════════════════════════════ */

const Toast = {
    timeout: null,
    undoTimeout: null,

    _clearTimers() {
        clearTimeout(this.timeout);
        clearTimeout(this.undoTimeout);
        this.timeout = null;
        this.undoTimeout = null;
    },

    hide() {
        const el = document.getElementById('toast');
        this._clearTimers();
        if (!el) return;
        el.classList.remove('show', 'has-undo');
    },

    show(msg, duration) {
        const el = document.getElementById('toast');
        if (!el) return;
        this._clearTimers();
        el.innerHTML = msg;
        el.classList.remove('has-undo');
        /* Re-trigger spring cleanly if already visible */
        void el.offsetWidth;
        el.classList.add('show');
        this.timeout = setTimeout(() => el.classList.remove('show'), duration || CONFIG.TOAST_DURATION);
    },

    showUndo(msg, undoFn, duration) {
        const el = document.getElementById('toast');
        if (!el) return;
        this._clearTimers();
        el.innerHTML = `<span>${msg}</span><button type="button" class="toast-undo-btn" id="toastUndoBtn">Undo</button>`;
        void el.offsetWidth;
        el.classList.add('show', 'has-undo');

        const btn = document.getElementById('toastUndoBtn');
        if (btn) {
            btn.onclick = () => {
                this.hide();
                if (typeof undoFn === 'function') undoFn();
            };
        }

        this.undoTimeout = setTimeout(() => {
            el.classList.remove('show', 'has-undo');
        }, duration || CONFIG.UNDO_DURATION);
    }
};

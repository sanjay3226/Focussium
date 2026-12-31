/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM — ONBOARDING MODULE
   Short, calm first-run setup (5 steps, zero fluff)
═══════════════════════════════════════════════════════════ */

const Onboard = {
    show() {
        document.getElementById('onboardScreen')?.classList.add('show');
        State.onboardStep = 0;
        this.render();
        this.renderColors();

        const nameInput = document.getElementById('onboardName');
        if (nameInput && !nameInput.dataset.boundEnter) {
            nameInput.dataset.boundEnter = '1';
            nameInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.next();
                }
            });
        }
    },

    renderColors() {
        const container = document.getElementById('onboardColors');
        if (!container) return;

        const palette = (typeof Theme !== 'undefined' && Theme.getCuratedAccents)
            ? Theme.getCuratedAccents()
            : ACCENTS;

        const activeAccent = State.data.settings.accent || 'matcha';

        container.innerHTML = palette.map(a => {
            const isActive = activeAccent === a.id;
            return `<button type="button" class="onboard-color ${isActive ? 'active' : ''}"
                  data-accent="${a.id}"
                  style="background:${a.c}"
                  title="${a.n}" aria-label="${a.n}" aria-pressed="${isActive}"></button>`;
        }).join('');

        container.onclick = (e) => {
            const swatch = e.target.closest('.onboard-color');
            if (swatch) this.setAccent(swatch.dataset.accent);
        };
    },

    render() {
        document.querySelectorAll('.onboard-step').forEach((step, i) => {
            step.classList.toggle('active', i === State.onboardStep);
        });

        const dotsEl = document.getElementById('onboardDots');
        if (dotsEl) {
            dotsEl.innerHTML = Array.from({ length: 5 }, (_, i) =>
                `<div class="onboard-dot ${i === State.onboardStep ? 'active' : ''}"></div>`
            ).join('');
        }

        if (State.onboardStep === 1) {
            setTimeout(() => document.getElementById('onboardName')?.focus(), 80);
        }
    },

    next() {
        if (State.onboardStep === 1) {
            const nameInput = document.getElementById('onboardName');
            State.data.name = nameInput?.value.trim() || '';
        }

        State.onboardStep++;
        if (State.onboardStep > 4) State.onboardStep = 4;
        this.render();
        Sound.toggle();
    },

    setAccent(accent) {
        State.data.settings.accent = accent;
        Theme.apply();
        this.renderColors();
    },

    setTheme(theme) {
        State.data.settings.theme = theme;
        Theme.apply();
        this.renderColors();
        document.querySelectorAll('.onboard-theme').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.theme === theme);
        });
    },

    done() {
        State.data.onboarded = true;
        if (!State.data.habitConfig?.length) {
            State.data.habitConfig = Utils.clone(DEFAULT_HABITS);
        }
        Storage.save();
        document.getElementById('onboardScreen')?.classList.remove('show');
        document.getElementById('app')?.classList.add('show');
        App.init();
        Sound.success();
    }
};

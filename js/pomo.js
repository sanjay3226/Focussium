/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM — FOCUS TIMER MODULE
   Drift-compensated timer, hairline ring, Zen fullscreen,
   ambient audio tray, and F-key shortcut
═══════════════════════════════════════════════════════════ */

const Pomo = {
    liveInsights: [
        'One thing at a time.',
        'Begin before you feel ready.',
        'Stillness sharpens the work.',
        'Stay with the problem a minute longer.',
        'Silence is where progress settles.',
        'Depth over speed.',
        'Leave distractions outside the frame.',
        'Small finished blocks outlast grand plans.',
        'Work steadily; stop cleanly.',
        'Guard this hour.'
    ],
    currentInsightIndex: 0,
    _shortcutsBound: false,
    _visibilityBound: false,
    _insightTimer: null,
    _baseTitle: '',

    init() {
        if (!this._baseTitle) this._baseTitle = document.title || 'Focussium';

        const settings = State.data?.settings || {};
        const focusDur = Math.max(1, Number(settings.focusDur) || 25);

        State.pomo.mode = State.pomo.mode || 'focus';
        const durations = {
            focus: focusDur,
            break: Math.max(1, Number(settings.breakDur) || 5),
            long:  Math.max(1, Number(settings.longDur)  || 15)
        };

        if (!State.pomo.running) {
            const dur = durations[State.pomo.mode] || focusDur;
            State.pomo.left  = dur * 60;
            State.pomo.total = State.pomo.left;
        }

        document.querySelectorAll('.pomo-mode-tab').forEach(tab => {
            const active = tab.dataset.mode === State.pomo.mode;
            tab.classList.toggle('active', active);
            tab.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        this.initModeIndicator();
        this.initIntentionUI();
        this.initNotifyUI();
        this.updateDisplay();
        this.renderDots();
        this.updatePlayButton(Boolean(State.pomo.running));
        this.updateRunningState(Boolean(State.pomo.running));
        this.cycleInsight(true);
        this.initAmbientUI();
        this.bindShortcuts();
        this.bindVisibilitySync();
    },

    bindVisibilitySync() {
        if (this._visibilityBound) return;
        this._visibilityBound = true;
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && State.pomo.running) {
                this._syncTick();
            }
        });
    },

    initModeIndicator() {
        const tabsWrap = document.querySelector('.pomo-mode-tabs');
        if (!tabsWrap) return;
        let indicator = document.getElementById('pomoModeIndicator');
        if (!indicator) {
            indicator = document.createElement('div');
            indicator.id = 'pomoModeIndicator';
            indicator.className = 'pomo-mode-indicator';
            indicator.setAttribute('aria-hidden', 'true');
            tabsWrap.insertBefore(indicator, tabsWrap.firstChild);
        }
        this.updateModeIndicator(State.pomo.mode || 'focus');
    },

    updateModeIndicator(mode) {
        const tabsWrap = document.querySelector('.pomo-mode-tabs');
        if (!tabsWrap) return;
        const idxMap = { focus: 0, break: 1, long: 2 };
        const idx = idxMap[mode] !== undefined ? idxMap[mode] : 0;
        tabsWrap.style.setProperty('--mode-idx', String(idx));
        tabsWrap.dataset.hasIndicator = 'true';
    },

    initIntentionUI() {
        const container = document.querySelector('.pomo-container');
        const modeTabs  = container?.querySelector('.pomo-mode-tabs');
        if (!container || !modeTabs) return;

        let input = document.getElementById('pomoIntention');
        if (!input) {
            input = document.createElement('input');
            input.type = 'text';
            input.id = 'pomoIntention';
            input.className = 'pomo-intention-input';
            input.placeholder = 'Focusing on...';
            input.maxLength = 80;
            input.autocomplete = 'off';
            input.setAttribute('aria-label', 'Session intention');

            input.addEventListener('input', () => {
                State.pomo.intention = input.value;
                this.syncFullscreenIntention();
            });
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    input.blur();
                } else if (e.key === 'Escape') {
                    input.blur();
                }
            });

            modeTabs.insertAdjacentElement('afterend', input);
        }

        if (typeof State.pomo.intention === 'string') {
            input.value = State.pomo.intention;
        }
        this.syncFullscreenIntention();
    },

    syncFullscreenIntention() {
        const fs = document.getElementById('fullscreenPomo');
        if (!fs) return;
        let el = document.getElementById('fsIntention');
        const note = (State.pomo.intention || '').trim();
        if (!note) {
            if (el) el.textContent = '';
            return;
        }
        if (!el) {
            el = document.createElement('div');
            el.id = 'fsIntention';
            el.className = 'fs-intention';
            const label = document.getElementById('fsLabel');
            if (label) label.insertAdjacentElement('afterend', el);
            else fs.appendChild(el);
        }
        el.textContent = note;
    },

    initNotifyUI() {
        const focusBtn = document.getElementById('pomoFocusModeBtn');
        if (!focusBtn || !focusBtn.parentElement) return;

        let row = focusBtn.parentElement;
        if (!row.classList.contains('pomo-aux-row')) {
            row = document.createElement('div');
            row.className = 'pomo-aux-row';
            focusBtn.parentElement.insertBefore(row, focusBtn);
            row.appendChild(focusBtn);
        }

        let btn = document.getElementById('pomoNotifyBtn');
        const supported = typeof window !== 'undefined' && 'Notification' in window;
        const perm = supported ? Notification.permission : 'unsupported';

        if (!supported || perm !== 'default') {
            if (btn) btn.remove();
            return;
        }

        if (!btn) {
            btn = document.createElement('button');
            btn.type = 'button';
            btn.id = 'pomoNotifyBtn';
            btn.className = 'pomo-notify-btn';
            btn.textContent = 'Enable alerts';
            btn.setAttribute('aria-label', 'Enable session completion alerts');
            btn.addEventListener('click', () => this.requestNotificationPermission(true));
            row.appendChild(btn);
        }
    },

    bindShortcuts() {
        if (this._shortcutsBound) return;
        this._shortcutsBound = true;

        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;

            const target = e.target;
            const tag = target && target.tagName ? target.tagName.toUpperCase() : '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;

            if (e.key === 'f' || e.key === 'F') {
                const fsPomo = document.getElementById('fullscreenPomo');
                const isOpen = fsPomo?.classList.contains('on');
                const onFocusPage = State.currentPage === 'focus';
                const cmdOpen = document.getElementById('cmdGlass')?.classList.contains('show');
                const modalOpen = Boolean(document.querySelector('.modal.on'));
                if (cmdOpen || modalOpen) return;

                if (isOpen) {
                    e.preventDefault();
                    this.exitFullscreen();
                } else if (onFocusPage) {
                    e.preventDefault();
                    this.enterFullscreen();
                }
            }
        });
    },

    initAmbientUI() {
        const icon = document.getElementById('ambientVolIcon');
        if (icon && typeof Icons !== 'undefined' && Icons.volume) {
            icon.innerHTML = Icons.volume(14);
        }

        if (!State.data.settings) State.data.settings = {};
        const sound = State.data.settings.ambientSound || 'none';
        const vol   = State.data.settings.ambientVol !== undefined ? State.data.settings.ambientVol : 40;

        document.querySelectorAll('.ambient-icon-btn').forEach(btn => {
            const active = btn.dataset.sound === sound;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        const slider = document.getElementById('ambientVolumeSlider');
        if (slider) {
            slider.value = vol;
            slider.style.setProperty('--val', vol + '%');
            slider.setAttribute('aria-label', 'Ambient volume');
            slider.setAttribute('aria-valuenow', String(vol));
        }
    },

    setAmbient(type) {
        if (!State.data.settings) State.data.settings = {};
        State.data.settings.ambientSound = type;
        if (typeof Storage !== 'undefined') Storage.save();

        document.querySelectorAll('.ambient-icon-btn').forEach(btn => {
            const active = btn.dataset.sound === type;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        if (typeof Sound !== 'undefined') {
            if (type !== 'none') {
                const vol = State.data.settings.ambientVol !== undefined ? State.data.settings.ambientVol : 40;
                Sound.startAmbient(type, vol / 100);
            } else {
                Sound.stopAmbient();
            }
            Sound.click();
        }
    },

    setAmbientVolume(val) {
        const num = Math.max(0, Math.min(100, parseInt(val, 10) || 0));
        if (!State.data.settings) State.data.settings = {};
        State.data.settings.ambientVol = num;
        if (typeof Storage !== 'undefined') Storage.save();
        if (typeof Sound !== 'undefined') Sound.setAmbientVolume(num / 100);

        const slider = document.getElementById('ambientVolumeSlider');
        if (slider) {
            slider.style.setProperty('--val', num + '%');
            slider.setAttribute('aria-valuenow', String(num));
        }
    },

    setMode(mode) {
        if (State.pomo.running) {
            if (mode !== State.pomo.mode && typeof Toast !== 'undefined') {
                Toast.show('Pause timer to switch mode');
            }
            return;
        }

        State.pomo.mode = mode;
        document.querySelectorAll('.pomo-mode-tab').forEach(tab => {
            const active = tab.dataset.mode === mode;
            tab.classList.toggle('active', active);
            tab.setAttribute('aria-pressed', active ? 'true' : 'false');
            tab.setAttribute('aria-disabled', 'false');
        });
        this.updateModeIndicator(mode);

        const settings = State.data?.settings || {};
        const durations = {
            focus: Math.max(1, Number(settings.focusDur) || 25),
            break: Math.max(1, Number(settings.breakDur) || 5),
            long:  Math.max(1, Number(settings.longDur)  || 15)
        };

        const dur = durations[mode] || durations.focus;
        State.pomo.left  = dur * 60;
        State.pomo.total = State.pomo.left;
        this.updateDisplay();
        this.renderDots();
        if (typeof Sound !== 'undefined') Sound.click();
        this.cycleInsight(true);
    },

    cycleInsight(force = false) {
        const el = document.getElementById('pomoLiveInsight');
        if (!el) return;

        if (this._insightTimer) {
            clearTimeout(this._insightTimer);
            this._insightTimer = null;
        }

        if (State.pomo.mode !== 'focus') {
            el.classList.remove('show');
            return;
        }

        if (force) {
            this.currentInsightIndex = Math.floor(Math.random() * this.liveInsights.length);
            el.textContent = this.liveInsights[this.currentInsightIndex];
            requestAnimationFrame(() => el.classList.add('show'));
            return;
        }

        el.classList.remove('show');
        this._insightTimer = setTimeout(() => {
            let nextIndex;
            do {
                nextIndex = Math.floor(Math.random() * this.liveInsights.length);
            } while (nextIndex === this.currentInsightIndex && this.liveInsights.length > 1);

            this.currentInsightIndex = nextIndex;
            el.textContent = this.liveInsights[this.currentInsightIndex];
            requestAnimationFrame(() => el.classList.add('show'));
        }, 320);
    },

    toggle() {
        if (State.pomo.running) {
            clearInterval(State.pomo.interval);
            State.pomo.interval = null;
            State.pomo.running = false;
            this.updatePlayButton(false);
            this.updateRunningState(false);
            this.updateDocTitle(false);
            if (typeof Sound !== 'undefined') Sound.stopAmbient();
        } else {
            if (State.pomo.left <= 0) this.setMode(State.pomo.mode);

            State.pomo.running   = true;
            State.pomo.startTime = Date.now();
            State.pomo.startLeft = State.pomo.left;
            this.updatePlayButton(true);
            this.updateRunningState(true);
            this.updateDocTitle(true);
            if (typeof Sound !== 'undefined') Sound.timerStart();
            this.requestNotificationPermission();

            const sound = State.data?.settings?.ambientSound || 'none';
            const vol   = State.data?.settings?.ambientVol !== undefined ? State.data.settings.ambientVol : 40;
            if (typeof Sound !== 'undefined' && sound !== 'none') {
                Sound.startAmbient(sound, vol / 100);
            }

            this.cycleInsight(true);

            this._lastMinuteMark = Math.floor(State.pomo.left / 60);
            State.pomo.interval = setInterval(() => this._syncTick(), 250);
        }
    },

    _syncTick() {
        if (!State.pomo.running) return;
        // Drift-compensated timestamp delta: immune to CPU throttle and tab/system sleep
        const elapsed = Math.floor((Date.now() - State.pomo.startTime) / 1000);
        State.pomo.left = Math.max(0, State.pomo.startLeft - elapsed);
        this.updateDisplay();
        this.updateDocTitle(true);

        const curMinute = Math.floor(State.pomo.left / 60);
        if (State.pomo.mode === 'focus' && curMinute < (this._lastMinuteMark ?? curMinute) && State.pomo.left > 0) {
            this._lastMinuteMark = curMinute;
            if (curMinute % 5 === 0) this.cycleInsight();
        }

        if (State.pomo.left <= 0) {
            clearInterval(State.pomo.interval);
            State.pomo.interval = null;
            State.pomo.running = false;
            this.updatePlayButton(false);
            this.updateRunningState(false);
            this.updateDocTitle(false);
            if (typeof Sound !== 'undefined') Sound.stopAmbient();
            this.done();
        }
    },

    updateDocTitle(running) {
        if (!this._baseTitle) this._baseTitle = document.title || 'Focussium';
        if (!running) {
            document.title = this._baseTitle;
            return;
        }
        const mm = String(Math.floor(State.pomo.left / 60)).padStart(2, '0');
        const ss = String(State.pomo.left % 60).padStart(2, '0');
        const label = State.pomo.mode === 'focus' ? 'Focus' : (State.pomo.mode === 'break' ? 'Break' : 'Long Break');
        document.title = `${mm}:${ss} · ${label}`;
    },

    updatePlayButton(playing) {
        const iconHtml = typeof Icons !== 'undefined'
            ? (playing ? Icons.pause(22) : Icons.play(22))
            : (playing ? 'II' : '&#9654;');
        const label = playing ? 'Pause timer' : 'Start timer';
        const main = document.getElementById('pomoPlayBtn');
        const fs   = document.getElementById('fsPlayBtn');
        if (main) {
            main.innerHTML = iconHtml;
            main.classList.toggle('playing', playing);
            main.setAttribute('aria-label', label);
            main.setAttribute('title', label);
        }
        if (fs) {
            fs.innerHTML = iconHtml;
            fs.classList.toggle('playing', playing);
            fs.setAttribute('aria-label', label);
            fs.setAttribute('title', label);
        }
    },

    updateRunningState(running) {
        const timer = document.getElementById('pomoTimer');
        const ring  = document.getElementById('pomoRingCircle');
        if (timer) timer.classList.toggle('running', running);
        if (ring)  ring.classList.toggle('running', running);
        document.querySelectorAll('.pomo-mode-tab').forEach(tab => {
            const isActive = tab.dataset.mode === State.pomo.mode;
            tab.setAttribute('aria-disabled', running && !isActive ? 'true' : 'false');
        });
    },

    reset() {
        clearInterval(State.pomo.interval);
        State.pomo.interval = null;
        State.pomo.running = false;
        this.updatePlayButton(false);
        this.updateRunningState(false);
        this.updateDocTitle(false);
        this.setMode(State.pomo.mode);
        if (typeof Sound !== 'undefined') {
            Sound.stopAmbient();
            Sound.click();
        }
    },

    skip() {
        clearInterval(State.pomo.interval);
        State.pomo.interval = null;
        State.pomo.running = false;
        this.updatePlayButton(false);
        this.updateRunningState(false);
        this.updateDocTitle(false);
        if (typeof Sound !== 'undefined') {
            Sound.stopAmbient();
            Sound.click();
        }
        // Advance cleanly without fabricating uncompleted focus minutes/XP
        if (State.pomo.mode === 'focus') {
            this.setMode('break');
            if (typeof Toast !== 'undefined') Toast.show('Skipped to Short Break');
        } else {
            this.setMode('focus');
            if (typeof Toast !== 'undefined') Toast.show('Skipped to Focus');
        }
    },

    done() {
        if (typeof Sound !== 'undefined') Sound.timerDone();
        this.sendNotification();

        const settings = State.data?.settings || {};
        const focusDur = Number(settings.focusDur) || 25;
        const sessions = Number(settings.sessions) || 4;

        if (State.pomo.mode === 'focus') {
            State.pomo.count++;
            if (!Array.isArray(State.data.pomo)) State.data.pomo = [];
            const note = (State.pomo.intention || document.getElementById('pomoIntention')?.value || '').trim();
            const entry = {
                date: Utils.today(),
                dur:  focusDur,
                ts:   Date.now()
            };
            if (note) entry.note = note;
            State.data.pomo.push(entry);
            State.data.totalFocusMinutes = (State.data.totalFocusMinutes || 0) + focusDur;

            // Clear intention after logging completed focus session
            State.pomo.intention = '';
            const inp = document.getElementById('pomoIntention');
            if (inp) inp.value = '';
            this.syncFullscreenIntention();

            if (typeof Storage !== 'undefined') Storage.save();
            this.renderDots();
            if (typeof Level !== 'undefined') Level.update();
            if (typeof Toast !== 'undefined') Toast.show(`Focus block complete (${focusDur}m)`);

            if (State.pomo.count >= sessions) {
                State.pomo.count = 0;
                this.setMode('long');
            } else {
                this.setMode('break');
                if (typeof Sound !== 'undefined') Sound.breakStart();
            }
        } else {
            if (typeof Toast !== 'undefined') Toast.show('Break complete — ready for focus');
            this.setMode('focus');
        }

        if (typeof Home !== 'undefined') Home.render();
        if (State.currentPage === 'report' && typeof Report !== 'undefined') Report.render();
    },

    updateDisplay() {
        const mm   = String(Math.floor(State.pomo.left / 60)).padStart(2, '0');
        const ss   = String(State.pomo.left % 60).padStart(2, '0');
        const time = `${mm}:${ss}`;

        const pomoTime = document.getElementById('pomoTime');
        const fsTime   = document.getElementById('fsTime');
        if (pomoTime) pomoTime.textContent = time;
        if (fsTime)   fsTime.textContent   = time;

        const labels = { focus: 'Focus', break: 'Short Break', long: 'Long Break' };
        const textLabel = labels[State.pomo.mode] || 'Focus';
        const modeLabel = document.getElementById('pomoModeLabel');
        const fsLabel   = document.getElementById('fsLabel');
        if (modeLabel) modeLabel.textContent = textLabel;
        if (fsLabel)   fsLabel.textContent   = textLabel;

        const ring = document.getElementById('pomoRingCircle');
        if (ring) {
            const r        = 130;
            const circ     = 2 * Math.PI * r;
            const progress = State.pomo.total > 0 ? Math.max(0, Math.min(1, State.pomo.left / State.pomo.total)) : 1;
            ring.style.strokeDasharray  = String(circ);
            ring.style.strokeDashoffset = String(circ * (1 - progress));
        }

        const fsBg = document.getElementById('fsBg');
        if (fsBg) fsBg.className = `fs-bg ${State.pomo.mode === 'focus' ? 'focus' : 'break'}`;
    },

    renderDots() {
        const container = document.getElementById('pomoSessionDots');
        if (!container) return;
        const sessions = Number(State.data?.settings?.sessions) || 4;
        let html = '';
        for (let i = 0; i < sessions; i++) {
            const isFilled  = i < State.pomo.count;
            const isCurrent = i === State.pomo.count && State.pomo.mode === 'focus';
            html += `<div class="session-dot ${isFilled ? 'done' : ''} ${isCurrent ? 'active' : ''}" aria-hidden="true"></div>`;
        }
        container.innerHTML = html;
        container.setAttribute('aria-label', `Session ${Math.min(State.pomo.count + 1, sessions)} of ${sessions}`);
    },

    enterFullscreen() {
        const fs = document.getElementById('fullscreenPomo');
        if (!fs) return;
        fs.classList.add('on');
        fs.setAttribute('aria-hidden', 'false');
        if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
        }
        if (typeof Sound !== 'undefined') Sound.click();
    },

    exitFullscreen() {
        const fs = document.getElementById('fullscreenPomo');
        if (!fs) return;
        fs.classList.remove('on');
        fs.setAttribute('aria-hidden', 'true');
        if (typeof Sound !== 'undefined') Sound.click();
    },

    requestNotificationPermission(userInitiated = false) {
        if (!userInitiated) return;
        if (!('Notification' in window) || Notification.permission !== 'default') {
            this.initNotifyUI();
            return;
        }
        try {
            const res = Notification.requestPermission();
            if (res && typeof res.then === 'function') {
                res.then(perm => {
                    this.initNotifyUI();
                    if (perm === 'granted' && typeof Toast !== 'undefined') {
                        Toast.show('Session alerts enabled');
                    }
                }).catch(() => {});
            } else {
                this.initNotifyUI();
            }
        } catch (e) {}
    },

    sendNotification() {
        if (!('Notification' in window) || Notification.permission !== 'granted') return;
        try {
            const labels = {
                focus: 'Focus session complete',
                break: 'Break complete',
                long:  'Long break complete'
            };
            const focusDur = Number(State.data?.settings?.focusDur) || 25;
            const lastNote = State.data?.pomo?.[State.data.pomo.length - 1]?.note;
            const body = State.pomo.mode === 'focus'
                ? (lastNote ? `Done (${focusDur}m): ${lastNote}` : `Completed ${focusDur} minutes of focused work.`)
                : 'Ready to begin the next session.';
            new Notification(labels[State.pomo.mode] || 'Timer complete', {
                body,
                icon: 'icon-192.png',
                badge: 'icon-192.png',
                tag: 'focussium-pomo',
                silent: false
            });
        } catch (e) {
            if (typeof handleError === 'function') handleError('Notification failed', e);
        }
    }
};

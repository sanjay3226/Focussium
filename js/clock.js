/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM — CLOCK MODULE
   Tabular-nums live clock, subtle date display, streak check
═══════════════════════════════════════════════════════════ */

const Clock = {
    _lastClockKey: '',
    _lastDateKey: '',
    _lastGreetKey: '',

    update() {
        const now = new Date();
        const h = now.getHours();
        const m = String(now.getMinutes()).padStart(2, '0');
        const h12 = h % 12 || 12;
        const period = h < 12 ? 'AM' : 'PM';
        const clockKey = `${h12}:${m}${period}`;

        if (clockKey !== this._lastClockKey) {
            const clockEl = document.getElementById('clock');
            if (clockEl) {
                this._lastClockKey = clockKey;
                clockEl.innerHTML = `${h12}:${m}<span class="clock-period">${period}</span>`;
                clockEl.setAttribute('aria-label', `${h12}:${m} ${period}`);
            }
        }

        const days   = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const dateStr = `${days[now.getDay()]}, ${months[now.getMonth()]} ${now.getDate()}`;
        if (dateStr !== this._lastDateKey) {
            const dateEl = document.getElementById('dateDisplay');
            if (dateEl) {
                this._lastDateKey = dateStr;
                const calIcon = (typeof Icons !== 'undefined' && Icons.calendar) ? Icons.calendar(12) : '';
                dateEl.innerHTML = `<span class="date-chip-icon">${calIcon}</span><span class="date-chip-text">${dateStr}</span>`;
            }
        }

        let greeting = 'Good morning';
        if (h < 5)       greeting = 'Late night';
        else if (h < 12) greeting = 'Good morning';
        else if (h < 17) greeting = 'Good afternoon';
        else if (h < 21) greeting = 'Good evening';
        else             greeting = 'Good night';

        const name = State.data?.name || State.user?.displayName?.split(' ')[0] || '';
        const greetText = name ? `${greeting}, ${name}` : greeting;
        if (greetText !== this._lastGreetKey) {
            const greetEl = document.getElementById('greeting');
            if (greetEl) {
                this._lastGreetKey = greetText;
                greetEl.textContent = greetText;
            }
        }

        this.checkStreak();
    },

    start() {
        this._lastClockKey = '';
        this._lastDateKey = '';
        this._lastGreetKey = '';
        this.update();
        if (State.clockInterval) clearInterval(State.clockInterval);
        const interval = (typeof CONFIG !== 'undefined' && CONFIG.CLOCK_INTERVAL) ? CONFIG.CLOCK_INTERVAL : 1000;
        State.clockInterval = setInterval(() => this.update(), interval);
    },

    checkStreak() {
        if (typeof Utils === 'undefined' || !State.data) return;
        const today = Utils.today();
        if (State.data.lastVisit !== today) {
            const yesterday = Utils.daysAgo(1);
            if (State.data.lastVisit === yesterday) {
                State.data.streak = Math.max(0, Number(State.data.streak) || 0) + 1;
            } else {
                State.data.streak = 1;
            }

            State.data.lastVisit = today;
            if (typeof Tasks !== 'undefined' && Tasks.summonRepeats) Tasks.summonRepeats();
            if (typeof Storage !== 'undefined' && Storage.save) Storage.save();
        }
    }
};

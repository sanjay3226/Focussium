/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM 4.3 — UTILS MODULE
   Pure utility functions + centralized error logging
═══════════════════════════════════════════════════════════ */

/* ─────────────────────────────────────────────────────────
   CENTRALIZED ERROR LOGGER
───────────────────────────────────────────────────────── */
const ErrorLog = {
    entries: [],
    maxEntries: 50,

    log(context, error, severity = 'warn') {
        const safeContext = context == null ? 'unknown' : String(context);
        let message = '';
        if (error && typeof error === 'object' && typeof error.message === 'string') {
            message = error.message;
        } else if (error != null) {
            message = String(error);
        }

        const entry = {
            ts: new Date().toISOString(),
            context: safeContext,
            message,
            severity
        };
        this.entries.unshift(entry);
        if (this.entries.length > this.maxEntries) this.entries.pop();

        if (severity === 'error') {
            console.error(`[Focussium] ${safeContext}:`, error);
        } else {
            console.warn(`[Focussium] ${safeContext}:`, error);
        }
    }
};

/** Legacy compat wrapper used throughout app */
function handleError(context, error) {
    ErrorLog.log(context, error, 'warn');
}

/* ─────────────────────────────────────────────────────────
   UTILITIES
───────────────────────────────────────────────────────── */
const Utils = {
    /** Format Date object, timestamp, or date string to YYYY-MM-DD in LOCAL time (immune to UTC shift) */
    formatDate(d = new Date()) {
        if (d === null || d === '' || typeof d === 'boolean') return '';

        // Parse date-only strings (YYYY-MM-DD) strictly in local time to prevent UTC day shift
        if (typeof d === 'string') {
            const trimmed = d.trim();
            if (!trimmed) return '';
            const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
            if (m) {
                const year = Number(m[1]);
                const month = Number(m[2]);
                const day = Number(m[3]);
                const check = new Date(year, month - 1, day, 12, 0, 0, 0);
                if (
                    Number.isNaN(check.getTime()) ||
                    check.getFullYear() !== year ||
                    check.getMonth() !== month - 1 ||
                    check.getDate() !== day
                ) {
                    return '';
                }
                return `${m[1]}-${m[2]}-${m[3]}`;
            }
            d = trimmed;
        }

        if (typeof d === 'number' && !Number.isFinite(d)) return '';

        const dateObj = (d instanceof Date) ? d : new Date(d);
        if (Number.isNaN(dateObj.getTime())) return '';

        const year  = dateObj.getFullYear();
        const month = String(dateObj.getMonth() + 1).padStart(2, '0');
        const day   = String(dateObj.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    },

    today() {
        return this.formatDate(new Date());
    },

    isToday(dateStr) {
        if (typeof dateStr !== 'string' || !dateStr.trim()) return false;
        const normalized = this.formatDate(dateStr);
        return Boolean(normalized) && normalized === this.today();
    },

    isOverdue(dateStr) {
        if (typeof dateStr !== 'string' || !dateStr.trim()) return false;
        const normalized = this.formatDate(dateStr);
        return Boolean(normalized) && normalized < this.today();
    },

    daysAgo(n) {
        const offset = Number(n);
        const safeOffset = Number.isFinite(offset) ? Math.trunc(offset) : 0;
        const d = new Date();
        d.setHours(12, 0, 0, 0); // Noon anchor prevents midnight/DST boundary shifts
        d.setDate(d.getDate() - safeOffset);
        return this.formatDate(d);
    },

    escape(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    /** Short alias for escape() */
    esc(str) {
        return this.escape(str);
    },

    /** Convert 24h time string ("HH:MM" or "HH:MM:SS") to 12h display safely */
    formatTime12(time) {
        if (typeof time !== 'string') return '';
        const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(time.trim());
        if (!m) return '';
        const hr = Number(m[1]);
        const min = Number(m[2]);
        if (!Number.isInteger(hr) || !Number.isInteger(min) || hr < 0 || hr > 23 || min < 0 || min > 59) {
            return '';
        }
        return `${hr % 12 || 12}:${String(min).padStart(2, '0')} ${hr < 12 ? 'AM' : 'PM'}`;
    },

    /** Clamp a numeric value safely within [min, max] */
    clamp(val, min, max) {
        const lo = Number.isFinite(Number(min)) ? Number(min) : 0;
        const hi = Number.isFinite(Number(max)) ? Number(max) : lo;
        const low = Math.min(lo, hi);
        const high = Math.max(lo, hi);
        const num = Number(val);
        if (!Number.isFinite(num)) return low;
        return Math.min(high, Math.max(low, num));
    },

    /** Debounce a function with an optional .cancel() method */
    debounce(fn, wait = 200) {
        if (typeof fn !== 'function') {
            const noop = () => {};
            noop.cancel = () => {};
            return noop;
        }
        const delay = Math.max(0, Number.isFinite(Number(wait)) ? Number(wait) : 200);
        let timer = null;
        const debounced = function(...args) {
            if (timer !== null) clearTimeout(timer);
            timer = setTimeout(() => {
                timer = null;
                fn.apply(this, args);
            }, delay);
        };
        debounced.cancel = () => {
            if (timer !== null) {
                clearTimeout(timer);
                timer = null;
            }
        };
        return debounced;
    },

    clone(obj) {
        if (obj === null || typeof obj !== 'object') return obj;
        if (typeof structuredClone === 'function') {
            try {
                return structuredClone(obj);
            } catch (_) {
                // Fall back to JSON clone for non-cloneable values
            }
        }
        return JSON.parse(JSON.stringify(obj));
    },

    generateId(prefix = 'id') {
        const safePrefix = String(prefix || 'id').replace(/[^a-zA-Z0-9_-]/g, '') || 'id';
        return `${safePrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    },

    /** Returns a priority weight for sorting (lower = higher priority) */
    priorityWeight(p) {
        const key = typeof p === 'string' ? p.trim().toLowerCase() : 'none';
        const weights = { high: 0, medium: 1, low: 2, none: 3 };
        return Object.prototype.hasOwnProperty.call(weights, key) ? weights[key] : 3;
    },

    /** Sort tasks: overdue first, then respect manual drag-and-drop order */
    sortTasks(tasks) {
        if (!Array.isArray(tasks)) return [];
        const today = this.today();
        const master = Array.isArray(State?.data?.tasks) ? State.data.tasks : [];
        const indexMap = new Map();
        for (let i = 0; i < master.length; i++) {
            const item = master[i];
            if (item && item.id != null && !indexMap.has(item.id)) {
                indexMap.set(item.id, i);
            }
        }

        return [...tasks].sort((a, b) => {
            const aDate = (a && typeof a.date === 'string') ? this.formatDate(a.date) : '';
            const bDate = (b && typeof b.date === 'string') ? this.formatDate(b.date) : '';
            const aOverdue = aDate && aDate < today && !a?.completed ? 1 : 0;
            const bOverdue = bDate && bDate < today && !b?.completed ? 1 : 0;
            if (bOverdue !== aOverdue) return bOverdue - aOverdue;

            const aIdx = (a && indexMap.has(a.id)) ? indexMap.get(a.id) : -1;
            const bIdx = (b && indexMap.has(b.id)) ? indexMap.get(b.id) : -1;
            if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;

            return this.priorityWeight(a?.priority) - this.priorityWeight(b?.priority);
        });
    },

    weekDates(offset = 0) {
        const numOffset = Number(offset);
        const safeOffset = Number.isFinite(numOffset) ? Math.trunc(numOffset) : 0;
        const monday = new Date();
        // Anchor at 12:00 noon local time BEFORE shifting days so DST/midnight never rolls over
        monday.setHours(12, 0, 0, 0);
        const day = monday.getDay();
        monday.setDate(monday.getDate() - (day === 0 ? 6 : day - 1) + safeOffset * 7);

        return Array.from({ length: 7 }, (_, i) => {
            const d = new Date(monday);
            d.setDate(monday.getDate() + i);
            return this.formatDate(d);
        });
    },

    weekData(offset = 0) {
        const dates = this.weekDates(offset);
        const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        const tasks = Array.isArray(State?.data?.tasks) ? State.data.tasks : [];
        const pomo  = Array.isArray(State?.data?.pomo)  ? State.data.pomo  : [];

        const days = dates.map((date, i) => ({
            date,
            name: names[i],
            tasks: tasks.filter(t =>
                t &&
                t.completed &&
                t.completedAt &&
                this.formatDate(t.completedAt) === date
            ).length,
            focus: pomo
                .filter(p => p && p.date === date)
                .reduce((a, p) => {
                    const dur = Number(p.dur);
                    return a + (Number.isFinite(dur) && dur > 0 ? dur : 0);
                }, 0),
            habitsCompleted: this._getHabitsCompletedCount(date)
        }));

        return {
            dates,
            days,
            totalTasks: days.reduce((a, d) => a + d.tasks, 0),
            totalFocus: days.reduce((a, d) => a + d.focus, 0),
            activeDays: days.filter(d => d.tasks > 0 || d.focus > 0).length,
            bestDay: days.reduce((best, day) => {
                const bestScore = best.tasks + best.focus / 25;
                const dayScore = day.tasks + day.focus / 25;
                return dayScore > bestScore ? day : best;
            }, days[0])
        };
    },

    /** Get count of habits completed on a specific date */
    _getHabitsCompletedCount(date) {
        const dayHabits = State?.data?.habits?.[date];
        if (!Array.isArray(dayHabits)) return 0;
        return dayHabits.length;
    },

    /** Get total enabled habits count */
    getTotalHabitsEnabled() {
        const fallback = (typeof DEFAULT_HABITS !== 'undefined' && Array.isArray(DEFAULT_HABITS)) ? DEFAULT_HABITS : [];
        const config = Array.isArray(State?.data?.habitConfig) ? State.data.habitConfig : fallback;
        return config.filter(h => h && h.enabled).length;
    }
};

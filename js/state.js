/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM 4.3 — STATE MODULE
   Global reactive state store with schema versioning & validation
═══════════════════════════════════════════════════════════ */

function _isPlainObject(val) {
    return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function _cloneDefaultHabits() {
    if (typeof DEFAULT_HABITS === 'undefined' || !Array.isArray(DEFAULT_HABITS)) return [];
    return DEFAULT_HABITS.map(h => ({ ...h }));
}

function _safeClone(obj) {
    if (typeof Utils !== 'undefined' && typeof Utils.clone === 'function') {
        return Utils.clone(obj);
    }
    return JSON.parse(JSON.stringify(obj));
}

function _clampInt(val, min, max, fallback) {
    const num = Number(val);
    if (!Number.isFinite(num)) return fallback;
    return Math.min(max, Math.max(min, Math.round(num)));
}

function _nonNegInt(val, fallback = 0) {
    const num = Number(val);
    if (!Number.isFinite(num) || num < 0) return fallback;
    return Math.floor(num);
}

/* ─────────────────────────────────────────────────────────
   STATE OBJECT
───────────────────────────────────────────────────────── */
const State = {
    defaults: {
        schemaVersion: 3,
        tasks: [],
        lists: ['My Tasks', 'Work', 'Personal'],
        dumps: [],
        pomo: [],
        moods: [],
        habits: {},                 // { 'YYYY-MM-DD': ['workout', 'water', ...] }
        habitConfig: _cloneDefaultHabits(),
        _habitBonusAwardedDays: [],
        games: {},
        currentList: 'All',
        streak: 0,
        lastVisit: null,
        name: '',
        onboarded: false,
        totalTasksCompleted: 0,
        totalFocusMinutes: 0,
        totalHabitDaysCompleted: 0,
        level: 1,
        settings: {
            theme: 'dark',
            accent: 'royal',
            customHex: '',
            sound: true,
            soundPalette: 'zen',
            avatar: 'default',
            focusDur: 25,
            breakDur: 5,
            longDur: 15,
            sessions: 4,
            ambientSound: 'none',
            ambientVol: 40,
            taskFilter: 'all'
        }
    },

    data: null,
    user: null,
    offlineMode: false,
    currentPage: 'home',
    weekOffset: 0,
    monthOffset: 0,
    selectedReportDate: null,
    selectedRepeat: 'none',
    tempSubtasks: [],
    onboardStep: 0,
    editingTaskId: null,
    saveTimeout: null,
    clockInterval: null,
    reportMode: 'week',
    reportChartTab: 'tasks',

    pomo: {
        running: false,
        mode: 'focus',
        left: 0,
        total: 0,
        interval: null,
        count: 0,
        startTime: null,
        startLeft: 0
    }
};

/* ─────────────────────────────────────────────────────────
   SCHEMA MIGRATION ENGINE
   Migrates legacy v1/v2 data to v3 without data loss
───────────────────────────────────────────────────────── */
State.migrate = function(data) {
    if (!_isPlainObject(data)) return _safeClone(State.defaults);

    const out = _safeClone(data);
    const version = _nonNegInt(out.schemaVersion, 1);

    // v1/v2 → v3 migrations
    if (version < 3) {
        if (!_isPlainObject(out.habits)) {
            out.habits = {};
        }

        if (!Array.isArray(out.habitConfig) || !out.habitConfig.length) {
            out.habitConfig = _cloneDefaultHabits();
        }

        if (typeof out.totalHabitDaysCompleted === 'undefined' || !Number.isFinite(Number(out.totalHabitDaysCompleted))) {
            out.totalHabitDaysCompleted = 0;
        }

        // Preserve legacy object-map moods ({ 'YYYY-MM-DD': 'good' }) by converting to array
        if (_isPlainObject(out.moods)) {
            out.moods = Object.entries(out.moods)
                .filter(([date, mood]) => date && typeof mood === 'string')
                .map(([date, mood]) => ({ date, mood }));
        } else if (!Array.isArray(out.moods)) {
            out.moods = [];
        }

        if (!_isPlainObject(out.games)) {
            out.games = {};
        }

        if (!Array.isArray(out._habitBonusAwardedDays)) {
            out._habitBonusAwardedDays = [];
        }

        // Merge settings while preserving existing user preferences
        out.settings = {
            ...State.defaults.settings,
            ...(_isPlainObject(out.settings) ? out.settings : {})
        };

        // Stamp current schema version
        out.schemaVersion = 3;

        console.log('[Focussium] Migrated data from schema v' + version + ' → v3');
    }

    return out;
};

/* ─────────────────────────────────────────────────────────
   STATE VALIDATORS
   Guarantees safe types & bounds without dropping user data
───────────────────────────────────────────────────────── */
State.validate = function(data) {
    if (!_isPlainObject(data)) return _safeClone(State.defaults);

    const defaultSettings = State.defaults.settings;
    const rawSettings = _isPlainObject(data.settings) ? data.settings : {};
    const validThemes = ['dark', 'light', 'system'];
    const validPalettes = ['zen', 'retro'];

    const settings = {
        ...defaultSettings,
        ...rawSettings,
        theme: validThemes.includes(rawSettings.theme) ? rawSettings.theme : defaultSettings.theme,
        accent: (typeof rawSettings.accent === 'string' && rawSettings.accent.trim())
            ? rawSettings.accent.trim()
            : defaultSettings.accent,
        customHex: typeof rawSettings.customHex === 'string' ? rawSettings.customHex.trim() : '',
        sound: typeof rawSettings.sound === 'boolean' ? rawSettings.sound : defaultSettings.sound,
        soundPalette: validPalettes.includes(rawSettings.soundPalette)
            ? rawSettings.soundPalette
            : defaultSettings.soundPalette,
        avatar: (typeof rawSettings.avatar === 'string' && rawSettings.avatar.trim())
            ? rawSettings.avatar.trim()
            : defaultSettings.avatar,
        focusDur: _clampInt(rawSettings.focusDur, 1, 180, defaultSettings.focusDur),
        breakDur: _clampInt(rawSettings.breakDur, 1, 60, defaultSettings.breakDur),
        longDur: _clampInt(rawSettings.longDur, 1, 90, defaultSettings.longDur),
        sessions: _clampInt(rawSettings.sessions, 1, 12, defaultSettings.sessions),
        ambientSound: (typeof rawSettings.ambientSound === 'string' && rawSettings.ambientSound.trim())
            ? rawSettings.ambientSound.trim()
            : defaultSettings.ambientSound,
        ambientVol: _clampInt(rawSettings.ambientVol, 0, 100, defaultSettings.ambientVol),
        taskFilter: (typeof rawSettings.taskFilter === 'string' && rawSettings.taskFilter.trim())
            ? rawSettings.taskFilter.trim()
            : defaultSettings.taskFilter
    };

    // Sanitize tasks while preserving every extra field
    const tasks = Array.isArray(data.tasks)
        ? data.tasks
            .filter(_isPlainObject)
            .map(t => ({
                ...t,
                text: typeof t.text === 'string' ? t.text : (t.text == null ? '' : String(t.text)),
                completed: Boolean(t.completed),
                subtasks: Array.isArray(t.subtasks)
                    ? t.subtasks.filter(_isPlainObject).map(s => ({
                        ...s,
                        text: typeof s.text === 'string' ? s.text : (s.text == null ? '' : String(s.text)),
                        done: Boolean(s.done)
                    }))
                    : []
            }))
        : [];

    // Sanitize lists (deduped non-empty strings)
    const rawLists = Array.isArray(data.lists)
        ? [...new Set(data.lists.filter(l => typeof l === 'string' && l.trim()).map(l => l.trim()))]
        : [];
    const lists = rawLists.length ? rawLists : _safeClone(State.defaults.lists);

    // Sanitize dumps while preserving legacy timestamp keys (ts / created / createdAt)
    const dumps = Array.isArray(data.dumps)
        ? data.dumps
            .filter(_isPlainObject)
            .map(d => ({
                ...d,
                text: typeof d.text === 'string' ? d.text : (d.text == null ? '' : String(d.text))
            }))
        : [];

    // Sanitize pomo sessions while preserving .note and extra metadata
    const pomo = Array.isArray(data.pomo)
        ? data.pomo
            .filter(_isPlainObject)
            .map(p => {
                const dur = Number(p.dur);
                const sanitized = {
                    ...p,
                    dur: Number.isFinite(dur) && dur >= 0 ? dur : 0,
                    date: typeof p.date === 'string' ? p.date : ''
                };
                if (Object.prototype.hasOwnProperty.call(p, 'note')) {
                    sanitized.note = typeof p.note === 'string'
                        ? p.note
                        : (p.note == null ? '' : String(p.note));
                }
                return sanitized;
            })
        : [];

    // Sanitize moods (handle legacy object-map gracefully as well)
    let moods = [];
    if (Array.isArray(data.moods)) {
        moods = data.moods
            .filter(m => _isPlainObject(m) && typeof m.date === 'string' && m.date.trim())
            .map(m => ({
                ...m,
                date: m.date.trim(),
                mood: typeof m.mood === 'string' ? m.mood : (m.mood == null ? '' : String(m.mood))
            }));
    } else if (_isPlainObject(data.moods)) {
        moods = Object.entries(data.moods)
            .filter(([date, mood]) => date && typeof mood === 'string')
            .map(([date, mood]) => ({ date, mood }));
    }

    // Sanitize habits map (reject arrays, keep deduped string IDs per date)
    const habits = {};
    if (_isPlainObject(data.habits)) {
        for (const [dateKey, list] of Object.entries(data.habits)) {
            if (!dateKey || !Array.isArray(list)) continue;
            habits[dateKey] = [...new Set(list.filter(id => typeof id === 'string' && id.trim()))];
        }
    }

    // Sanitize habitConfig — preserve intentionally empty array; only seed defaults when missing/non-array
    const habitConfig = Array.isArray(data.habitConfig)
        ? data.habitConfig
            .filter(h => _isPlainObject(h) && typeof h.id === 'string' && h.id.trim())
            .map(h => ({
                ...h,
                id: h.id.trim(),
                label: typeof h.label === 'string' && h.label.trim() ? h.label.trim() : h.id.trim(),
                icon: typeof h.icon === 'string' && h.icon.trim() ? h.icon.trim() : 'study',
                enabled: Boolean(h.enabled)
            }))
        : _cloneDefaultHabits();

    // Sanitize bonus-awarded days
    const _habitBonusAwardedDays = Array.isArray(data._habitBonusAwardedDays)
        ? [...new Set(data._habitBonusAwardedDays.filter(d => typeof d === 'string' && d.trim()))]
        : [];

    const games = _isPlainObject(data.games) ? _safeClone(data.games) : {};

    return {
        ..._safeClone(State.defaults),
        ...data,
        schemaVersion: Math.max(3, _nonNegInt(data.schemaVersion, 3)),
        tasks,
        lists,
        dumps,
        pomo,
        moods,
        habits,
        habitConfig,
        _habitBonusAwardedDays,
        games,
        currentList: (typeof data.currentList === 'string' && data.currentList.trim()) ? data.currentList : 'All',
        name: typeof data.name === 'string' ? data.name : '',
        onboarded: Boolean(data.onboarded),
        streak: _nonNegInt(data.streak, 0),
        lastVisit: typeof data.lastVisit === 'string' ? data.lastVisit : null,
        totalTasksCompleted: _nonNegInt(data.totalTasksCompleted, 0),
        totalFocusMinutes: _nonNegInt(data.totalFocusMinutes, 0),
        totalHabitDaysCompleted: _nonNegInt(data.totalHabitDaysCompleted, 0),
        level: Math.max(1, _nonNegInt(data.level, 1)),
        settings
    };
};

/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM — HABITS MODULE
   Calm binary ticks, 7-day rhythm grid, SVG icons only
═══════════════════════════════════════════════════════════ */

const Habits = {
    _delegated: false,
    _lastToggleTime: 0,
    _lastToggleId: null,
    _confirmDeleteId: null,
    _confirmTimer: null,

    _getConfig() {
        if (!Array.isArray(State.data.habitConfig)) {
            State.data.habitConfig = Utils.clone(DEFAULT_HABITS);
        }
        return State.data.habitConfig;
    },

    _getDoneCount(date, enabledIds) {
        const list = State.data.habits?.[date];
        if (!Array.isArray(list)) return 0;
        return list.filter(id => enabledIds.has(id)).length;
    },

    /* ─── RENDER MAIN HABITS PAGE ─── */
    render(opts = {}) {
        const container = document.getElementById('habitsContainer');
        if (!container) return;

        const scroller = opts.silent ? (document.querySelector('.page.active') || document.querySelector('.content')) : null;
        const savedScroll = scroller ? scroller.scrollTop : null;
        const animate    = !opts.silent;
        const today      = Utils.today();
        const config     = this._getConfig();
        const enabled    = config.filter(h => h.enabled);
        const enabledIds = new Set(enabled.map(h => h.id));
        const todayDone  = State.data.habits?.[today] || [];
        const doneCount  = this._getDoneCount(today, enabledIds);

        const allDone = enabled.length > 0 && doneCount === enabled.length;
        const pct = enabled.length ? Math.round((doneCount / enabled.length) * 100) : 0;
        const streak = this.calculateStreak();

        const bonusHTML = allDone ? `
        <div class="habits-bonus-banner" role="status">
            ${Icons.check(13)}<span>All habits completed for today · +${CONFIG.XP_PER_HABIT_DAY} XP</span>
        </div>` : '';

        container.innerHTML = `
        <div class="habits-header">
            <div class="habits-header-meta">
                <span class="habits-streak">${Icons.shield(13)}<span>${streak} day streak</span></span>
                <span class="habits-xp-hint tabular-nums">${doneCount}/${enabled.length}</span>
            </div>
            <div class="habits-progress-bar-wrap" aria-hidden="true">
                <div class="habits-progress-bar" style="width:${pct}%"></div>
            </div>
        </div>
        ${bonusHTML}
        <div class="habits-list">
            ${enabled.length === 0 ? `
            <div class="habits-empty-state">
                <div class="habits-empty-icon">${Icons.shield(28)}</div>
                <p>No active habits. Add one below to start tracking.</p>
            </div>` :
            enabled.map((habit, idx) => {
                const done = todayDone.includes(habit.id);
                const enterClass = animate && idx < 6 ? 'row-enter' : '';
                const enterStyle = animate && idx < 6 ? `style="--stagger-i:${idx}"` : '';
                return `
                <button type="button"
                        class="habit-item ${done ? 'done' : ''} ${enterClass}"
                        ${enterStyle}
                        data-action="toggle-habit"
                        data-habit-id="${habit.id}"
                        aria-pressed="${done}">
                    <span class="habit-icon" aria-hidden="true">${Icons.getHabitIcon(habit.icon, 16)}</span>
                    <span class="habit-label">${Utils.escape(habit.label)}</span>
                    <span class="habit-check" aria-hidden="true">${Icons.check(11)}</span>
                </button>`;
            }).join('')}
        </div>

        <div class="habits-section-title">Last 7 Days</div>
        ${this.renderStreakGrid()}

        <div class="habits-manage-section">
            <div class="habits-manage-header">
                <span class="habits-manage-title">Manage Habits</span>
                <button type="button" class="habits-add-btn" data-action="open-habit-add">
                    ${Icons.plus(13)}<span>Add Habit</span>
                </button>
            </div>
            <div class="habits-all-list">
                ${config.length === 0 ? `<p class="habits-none-msg">No habits configured yet.</p>` :
                config.map(h => {
                    const isConfirming = this._confirmDeleteId === h.id;
                    return `
                    <div class="habit-config-row">
                        <div class="habit-config-left">
                            <span class="habit-config-icon" aria-hidden="true">${Icons.getHabitIcon(h.icon, 14)}</span>
                            <span class="habit-config-label ${!h.enabled ? 'disabled' : ''}">${Utils.escape(h.label)}</span>
                        </div>
                        <div class="habit-config-actions">
                            <button type="button"
                                    class="toggle mini-toggle ${h.enabled ? 'on' : ''}"
                                    data-action="habit-toggle-enable"
                                    data-habit-id="${h.id}"
                                    role="switch"
                                    aria-checked="${h.enabled}"
                                    aria-label="Enable ${Utils.escape(h.label)}"></button>
                            <button type="button"
                                    class="habit-edit-btn"
                                    data-action="open-habit-edit"
                                    data-habit-id="${h.id}"
                                    title="Edit"
                                    aria-label="Edit ${Utils.escape(h.label)}">
                                ${Icons.edit(13)}
                            </button>
                            <button type="button"
                                    class="habit-delete-btn ${isConfirming ? 'confirming' : ''}"
                                    data-action="habit-delete"
                                    data-habit-id="${h.id}"
                                    title="${isConfirming ? 'Click again to delete' : 'Delete'}"
                                    aria-label="${isConfirming ? 'Confirm delete' : 'Delete'} ${Utils.escape(h.label)}">
                                ${isConfirming ? 'Sure?' : Icons.trash(13)}
                            </button>
                        </div>
                    </div>`;
                }).join('')}
            </div>
        </div>`;
        if (scroller && savedScroll !== null) scroller.scrollTop = savedScroll;
    },

    /* ─── TOGGLE HABIT COMPLETION ─── */
    toggle(habitId) {
        if (!habitId) return;
        const now = Date.now();
        if (this._lastToggleId === habitId && (now - this._lastToggleTime) < 220) {
            return;
        }
        this._lastToggleTime = now;
        this._lastToggleId = habitId;

        const today = Utils.today();
        if (!State.data.habits) State.data.habits = {};
        if (!State.data.habits[today]) State.data.habits[today] = [];

        const dayHabits = State.data.habits[today];
        const idx = dayHabits.indexOf(habitId);
        const completedNow = idx === -1;

        if (completedNow) dayHabits.push(habitId);
        else dayHabits.splice(idx, 1);

        const config  = this._getConfig();
        const enabled = config.filter(h => h.enabled);
        const allDone = enabled.length > 0 && enabled.every(h => dayHabits.includes(h.id));

        if (allDone && !State.data._habitBonusAwardedDays?.includes(today)) {
            if (!State.data._habitBonusAwardedDays) State.data._habitBonusAwardedDays = [];
            State.data._habitBonusAwardedDays.push(today);
            State.data.totalHabitDaysCompleted = (State.data.totalHabitDaysCompleted || 0) + 1;
            if (typeof Level !== 'undefined') Level.update();
            Toast.show(`All habits complete · +${CONFIG.XP_PER_HABIT_DAY} XP`);
            Sound.success();
        } else {
            const habit = config.find(h => h.id === habitId);
            if (completedNow && habit) Toast.show(`${habit.label} logged`);
            Sound.click();
        }

        Storage.save();
        this.render({ silent: true });
        if (typeof Home !== 'undefined') Home.renderHabitsPreview();
    },

    /* ─── TOGGLE ENABLE/DISABLE ─── */
    toggleEnable(habitId) {
        const habit = this._getConfig().find(h => h.id === habitId);
        if (!habit) return;
        habit.enabled = !habit.enabled;
        Storage.save();
        this.render({ silent: true });
        if (typeof Home !== 'undefined') Home.renderHabitsPreview();
        Sound.click();
    },

    /* ─── DELETE HABIT (inline 2-tap confirm for list rows) ─── */
    deleteHabit(habitId, fromModal = false) {
        const id = habitId || document.getElementById('editingHabitId')?.value;
        if (!id) return;

        if (!fromModal && this._confirmDeleteId !== id) {
            this._confirmDeleteId = id;
            clearTimeout(this._confirmTimer);
            this._confirmTimer = setTimeout(() => {
                this._confirmDeleteId = null;
                this.render();
            }, 3500);
            this.render();
            return;
        }

        clearTimeout(this._confirmTimer);
        this._confirmDeleteId = null;
        State.data.habitConfig = this._getConfig().filter(h => h.id !== id);
        Storage.save();
        document.getElementById('habitModal')?.classList.remove('on');
        this.render();
        if (typeof Home !== 'undefined') Home.renderHabitsPreview();
        Sound.delete();
        Toast.show('Habit removed');
    },

    /* ─── OPEN ADD MODAL ─── */
    openAddModal() {
        document.getElementById('habitModalTitle').textContent = 'Add Habit';
        document.getElementById('habitLabelInput').value       = '';
        document.getElementById('habitIconSelect').value       = 'workout';
        document.getElementById('editingHabitId').value        = '';
        document.getElementById('habitSubmitBtn').textContent  = 'Add Habit';
        const delBtn = document.getElementById('habitDeleteBtn');
        if (delBtn) delBtn.style.display = 'none';
        document.getElementById('habitModal')?.classList.add('on');
        setTimeout(() => document.getElementById('habitLabelInput')?.focus(), 180);
        Sound.open();
    },

    /* ─── OPEN EDIT MODAL ─── */
    openEditModal(habitId) {
        const habit = this._getConfig().find(h => h.id === habitId);
        if (!habit) return;

        document.getElementById('habitModalTitle').textContent = 'Edit Habit';
        document.getElementById('habitLabelInput').value       = habit.label;
        document.getElementById('habitIconSelect').value       = habit.icon || 'workout';
        document.getElementById('editingHabitId').value        = habitId;
        document.getElementById('habitSubmitBtn').textContent  = 'Save Changes';
        const delBtn = document.getElementById('habitDeleteBtn');
        if (delBtn) delBtn.style.display = 'block';
        document.getElementById('habitModal')?.classList.add('on');
        Sound.open();
    },

    /* ─── SUBMIT HABIT (add or edit) ─── */
    submitHabit() {
        const labelInput = document.getElementById('habitLabelInput');
        const label  = labelInput?.value.trim();
        const icon   = document.getElementById('habitIconSelect')?.value || 'default';
        const editId = document.getElementById('editingHabitId')?.value;

        if (!label) {
            labelInput?.focus();
            Toast.show('Enter a habit name');
            return;
        }

        const config = this._getConfig();

        if (editId) {
            const habit = config.find(h => h.id === editId);
            if (habit) {
                habit.label = label;
                habit.icon  = icon;
            }
            Toast.show('Habit updated');
        } else {
            config.push({
                id: 'habit_' + Date.now(),
                label,
                icon,
                enabled: true
            });
            Toast.show('Habit added');
        }

        Storage.save();
        document.getElementById('habitModal')?.classList.remove('on');
        this.render();
        if (typeof Home !== 'undefined') Home.renderHabitsPreview();
        Sound.success();
    },

    /* ─── 7-DAY RHYTHM GRID (local timezone safe) ─── */
    renderStreakGrid() {
        const enabled    = this._getConfig().filter(h => h.enabled);
        const enabledIds = new Set(enabled.map(h => h.id));
        const total      = enabled.length || 1;
        const days       = [];

        for (let i = 6; i >= 0; i--) {
            const date    = Utils.daysAgo(i);
            const done    = this._getDoneCount(date, enabledIds);
            const pct     = enabled.length ? Math.min(100, Math.round((done / total) * 100)) : 0;
            const isToday = i === 0;
            const [y, m, dt] = date.split('-').map(Number);
            const dayName = new Date(y, m - 1, dt, 12, 0, 0).toLocaleDateString('en', { weekday: 'short' });
            days.push({ date, done, pct, isToday, dayName });
        }

        const matrixRows = enabled.map(h => `
            <div class="habit-rhythm-row">
                <span class="habit-rhythm-name">${Utils.escape(h.label)}</span>
                <div class="habit-rhythm-dots">
                    ${days.map(d => {
                        const hit = (State.data.habits?.[d.date] || []).includes(h.id);
                        return `<span class="habit-rhythm-dot ${hit ? 'done' : ''} ${d.isToday ? 'today' : ''}" title="${Utils.escape(h.label)} · ${d.dayName}"></span>`;
                    }).join('')}
                </div>
            </div>`).join('');

        return `
        <div class="habits-streak-grid">
            <div class="habits-bars-row">
                ${days.map(d => `
                <div class="habit-streak-col">
                    <div class="habit-streak-bar-wrap">
                        <div class="habit-streak-bar-fill ${d.pct === 100 ? 'is-full' : d.pct > 0 ? 'is-partial' : ''}" style="height:${d.pct}%"></div>
                    </div>
                    <div class="habit-streak-day ${d.isToday ? 'today' : ''}">${d.dayName}</div>
                    <div class="habit-streak-count">${d.done}/${enabled.length}</div>
                </div>`).join('')}
            </div>
            ${enabled.length ? `<div class="habit-rhythm-matrix">${matrixRows}</div>` : ''}
        </div>`;
    },

    /* ─── STREAK CALCULATION (local timezone safe) ─── */
    calculateStreak() {
        const enabled = this._getConfig().filter(h => h.enabled);
        if (!enabled.length) return 0;

        const today = Utils.today();
        const todayHabits = State.data.habits?.[today] || [];
        const todayDone = enabled.every(h => todayHabits.includes(h.id));

        let streak = 0;
        const dayOffset = todayDone ? 0 : 1;

        for (let i = 0; i < 365; i++) {
            const date = Utils.daysAgo(dayOffset + i);
            const dayHabits = State.data.habits?.[date] || [];
            const allDone = enabled.every(h => dayHabits.includes(h.id));
            if (!allDone) break;
            streak++;
        }
        return streak;
    },

    /* ─── MINI STRIP FOR HOME (direct 1-tap toggle) ─── */
    renderHomeCard() {
        const today      = Utils.today();
        const enabled    = this._getConfig().filter(h => h.enabled);
        const enabledIds = new Set(enabled.map(h => h.id));
        const doneList   = State.data.habits?.[today] || [];
        const done       = this._getDoneCount(today, enabledIds);
        const pct        = enabled.length ? Math.round((done / enabled.length) * 100) : 0;

        if (!enabled.length) {
            return `
            <div class="home-habits-card" data-action="nav-go" data-page="habits">
                <div class="home-habits-header">
                    <span class="home-habits-title">${Icons.shield(13)}<span>Daily Habits</span></span>
                    <span class="home-habits-empty-cta">Set up ${Icons.arrowRight(11)}</span>
                </div>
            </div>`;
        }

        return `
        <div class="home-habits-card">
            <div class="home-habits-header" data-action="nav-go" data-page="habits" role="button" tabindex="0">
                <span class="home-habits-title">${Icons.shield(13)}<span>Daily Habits</span></span>
                <span class="home-habits-count">${done}/${enabled.length}</span>
            </div>
            <div class="home-habits-progress-bar" aria-hidden="true">
                <div class="home-habits-progress-fill" style="width:${pct}%"></div>
            </div>
            <div class="home-habits-dots">
                ${enabled.map(h => {
                    const isDone = doneList.includes(h.id);
                    return `
                    <button type="button"
                            class="home-habit-chip ${isDone ? 'done' : ''}"
                            data-action="toggle-habit"
                            data-habit-id="${h.id}"
                            aria-pressed="${isDone}"
                            title="${Utils.escape(h.label)}">
                        <span class="home-habit-icon" aria-hidden="true">${Icons.getHabitIcon(h.icon, 13)}</span>
                        <span class="home-habit-name">${Utils.escape(h.label)}</span>
                    </button>`;
                }).join('')}
            </div>
        </div>`;
    },

    _bindEvents() {
        if (this._delegated) return;
        this._delegated = true;

        document.addEventListener('click', (e) => {
            const el = e.target.closest('[data-action]');
            if (!el) return;
            const action = el.dataset.action;

            if (action === 'toggle-habit') {
                e.preventDefault();
                e.stopPropagation();
                Habits.toggle(el.dataset.habitId);
            } else if (action === 'habit-toggle-enable') {
                e.preventDefault();
                Habits.toggleEnable(el.dataset.habitId);
            } else if (action === 'habit-delete') {
                const fromModal = Boolean(el.closest('#habitModal'));
                Habits.deleteHabit(el.dataset.habitId || document.getElementById('editingHabitId')?.value, fromModal);
            } else if (action === 'open-habit-add') {
                Habits.openAddModal();
            } else if (action === 'open-habit-edit') {
                Habits.openEditModal(el.dataset.habitId);
            } else if (action === 'habit-submit') {
                Habits.submitHabit();
            } else if (action === 'habit-modal-close') {
                document.getElementById('habitModal')?.classList.remove('on');
                Sound.close();
            }
        });
    }
};

Habits._bindEvents();

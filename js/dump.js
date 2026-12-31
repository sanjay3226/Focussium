/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM — BRAIN DUMP MODULE
   Distraction-free capture notebook & subtle energy selector
═══════════════════════════════════════════════════════════ */

const Dump = {
    _delegated: false,

    add() {
        const ta = document.getElementById('dumpTextarea');
        const text = ta?.value.trim();
        if (!text) return;

        if (!Array.isArray(State.data.dumps)) State.data.dumps = [];
        State.data.dumps.unshift({
            id: Utils.generateId('dump'),
            text,
            ts: Date.now()
        });

        if (ta) {
            ta.value = '';
            ta.style.height = '';
        }

        Storage.save();
        this.render();
        if (typeof Nav !== 'undefined') Nav.updateBadges();
        Sound.success();
        Toast.show('Note captured');
    },

    render(opts = {}) {
        const container = document.getElementById('dumpsContainer');
        if (!container) return;

        const scroller = opts.silent ? (document.querySelector('.page.active') || document.querySelector('.content')) : null;
        const savedScroll = scroller ? scroller.scrollTop : null;
        const animate = !opts.silent;
        this.updateMoodUI();

        const dumps = State.data.dumps || [];
        if (!dumps.length) {
            container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">${Icons.brain(38)}</div>
                <p>Clear desk, clear head.<br>Capture fleeting notes here and promote later.</p>
            </div>`;
            return;
        }

        const listHTML = dumps.map((d, i) => {
            const rawTs = d.ts ?? d.created ?? d.createdAt;
            const dt = rawTs != null ? new Date(rawTs) : null;
            const hasValidDate = dt && !Number.isNaN(dt.getTime());
            const time = hasValidDate
                ? dt.toLocaleDateString('en', { month: 'short', day: 'numeric' }) +
                  ' · ' +
                  dt.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })
                : '';

            const enterClass = animate && i < 6 ? 'row-enter' : '';
            const enterStyle = animate && i < 6 ? `style="--stagger-i:${i}"` : '';

            return `
            <article class="dump-card ${enterClass}" ${enterStyle}>
                <div class="dump-card-text">${Utils.escape(d.text)}</div>
                <div class="dump-card-footer">
                    <span class="dump-card-time">${time}</span>
                    <div class="dump-card-actions">
                        <button type="button" class="dump-action-btn convert" data-action="dump-to-task" data-dump-id="${d.id}">
                            ${Icons.arrowRight(11)}<span>Task</span>
                        </button>
                        <button type="button" class="dump-action-btn delete" data-action="dump-remove" data-dump-id="${d.id}" aria-label="Remove note">
                            ${Icons.trash(12)}
                        </button>
                    </div>
                </div>
            </article>`;
        }).join('');

        container.innerHTML = `<div class="dump-list-frame">${listHTML}</div>`;
        if (scroller && savedScroll !== null) scroller.scrollTop = savedScroll;
    },

    updateMoodUI() {
        const icon = document.getElementById('moodLoggerIcon');
        if (icon) icon.innerHTML = Icons.spark(12);

        if (!Array.isArray(State.data.moods)) State.data.moods = [];
        const today = Utils.today();
        const todayMood = State.data.moods.find(m => m.date === today)?.mood || '';

        document.querySelectorAll('.mood-btn').forEach(btn => {
            const isActive = btn.dataset.mood === todayMood;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-pressed', String(isActive));
        });
    },

    logMood(moodType) {
        if (!Array.isArray(State.data.moods)) State.data.moods = [];
        const today = Utils.today();
        const existingIndex = State.data.moods.findIndex(m => m.date === today);

        const moodEntry = {
            date: today,
            time: new Date().toLocaleTimeString(),
            mood: moodType
        };

        if (existingIndex !== -1) State.data.moods[existingIndex] = moodEntry;
        else State.data.moods.push(moodEntry);

        Storage.save();
        this.updateMoodUI();
        Sound.success();
        const label = moodType.charAt(0).toUpperCase() + moodType.slice(1);
        Toast.show(`Energy logged: ${label}`);

        if (document.getElementById('reportCardDayDetail') && typeof Report !== 'undefined') {
            Report.render();
        }
    },

    toTask(id) {
        const dump = (State.data.dumps || []).find(d => d.id === id);
        if (!dump) return;

        State.data.tasks.unshift({
            id: Utils.generateId('task'),
            repeatGroupId: Utils.generateId('rg'),
            text: dump.text,
            notes: '',
            date: Utils.today(),
            time: '',
            priority: 'none',
            list: State.data.lists[0] || 'My Tasks',
            completed: false,
            completedAt: null,
            createdAt: Date.now(),
            subtasks: [],
            repeat: 'none'
        });

        State.data.dumps = State.data.dumps.filter(d => d.id !== id);
        Storage.save();
        this.render({ silent: true });
        if (typeof Tasks !== 'undefined') Tasks.render({ silent: true });
        if (typeof Home !== 'undefined') Home.render({ silent: true });
        if (typeof Nav !== 'undefined') Nav.updateBadges();
        Sound.success();
        Toast.show('Promoted to task');
    },

    remove(id) {
        State.data.dumps = (State.data.dumps || []).filter(d => d.id !== id);
        Storage.save();
        this.render({ silent: true });
        if (typeof Nav !== 'undefined') Nav.updateBadges();
        Sound.delete();
        Toast.show('Note removed');
    },

    _bindEvents() {
        if (this._delegated) return;
        this._delegated = true;

        document.addEventListener('click', (e) => {
            const el = e.target.closest('[data-action]');
            if (!el) return;
            if (el.dataset.action === 'dump-to-task') Dump.toTask(el.dataset.dumpId);
            if (el.dataset.action === 'dump-remove')  Dump.remove(el.dataset.dumpId);
        });

        document.addEventListener('input', (e) => {
            if (e.target.id === 'dumpTextarea') {
                e.target.style.height = 'auto';
                e.target.style.height = Math.min(180, e.target.scrollHeight) + 'px';
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.target.id === 'dumpTextarea' && (e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                Dump.add();
            }
        });
    }
};

Dump._bindEvents();

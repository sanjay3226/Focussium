/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM — COMMAND PALETTE (Ctrl/Cmd+K)
   Calm, keyboard-first quick capture & navigation
═══════════════════════════════════════════════════════════ */

const CommandGlass = {
    selectedIndex: 0,
    visibleItems: [],

    _ensureStyles() {
        if (document.getElementById('cmdPaletteStyles')) return;
        const style = document.createElement('style');
        style.id = 'cmdPaletteStyles';
        style.textContent = `
            .cmd-glass {
                transition: opacity 200ms var(--spring-smooth, cubic-bezier(0.16, 1, 0.3, 1)),
                            visibility 200ms var(--spring-smooth, cubic-bezier(0.16, 1, 0.3, 1));
            }
            .cmd-glass .cmd-card {
                box-shadow: var(--card-sheen, inset 0 1px 0 rgba(255,250,240,0.06)),
                            var(--shadow-float, 0 20px 50px rgba(0,0,0,0.35));
                transform: translateY(10px) scale(0.975);
                opacity: 0;
                transition: transform 240ms var(--spring-snappy, cubic-bezier(0.22, 1, 0.36, 1)),
                            opacity 180ms var(--spring-smooth, cubic-bezier(0.16, 1, 0.3, 1));
                will-change: transform, opacity;
            }
            .cmd-glass.show .cmd-card {
                transform: translateY(0) scale(1);
                opacity: 1;
            }
            .cmd-results {
                border-top: 1px solid var(--bd);
                max-height: 248px;
                overflow-y: auto;
                padding: 6px;
                display: flex;
                flex-direction: column;
                gap: 2px;
            }
            .cmd-results:empty { display: none; }
            .cmd-item {
                display: flex;
                align-items: center;
                justify-content: space-between;
                width: 100%;
                padding: 9px 11px;
                border: 0;
                border-radius: var(--radius-sm, 8px);
                background: transparent;
                color: var(--tx2);
                font-family: var(--font-sans, inherit);
                font-size: 0.875rem;
                text-align: left;
                cursor: pointer;
                transition: background 140ms var(--spring-snappy, cubic-bezier(0.22, 1, 0.36, 1)),
                            color 140ms ease,
                            transform 120ms var(--spring-snappy, cubic-bezier(0.22, 1, 0.36, 1));
            }
            .cmd-item:active {
                transform: scale(0.985);
            }
            .cmd-item:hover,
            .cmd-item.is-selected {
                background: var(--bg3);
                color: var(--tx1);
            }
            .cmd-item.is-selected {
                box-shadow: inset 2px 0 0 var(--ac);
            }
            .cmd-item-main {
                display: flex;
                align-items: center;
                gap: 8px;
                min-width: 0;
            }
            .cmd-item-label {
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .cmd-item-kind {
                font-family: var(--font-mono, monospace);
                font-size: 0.6875rem;
                color: var(--tx4);
                flex-shrink: 0;
                letter-spacing: 0.02em;
            }
            .cmd-item.is-selected .cmd-item-kind {
                color: var(--tx3);
            }
            @media (prefers-reduced-motion: reduce) {
                .cmd-glass,
                .cmd-glass .cmd-card,
                .cmd-item {
                    transition: none !important;
                }
                .cmd-glass .cmd-card {
                    transform: none !important;
                }
            }
        `;
        document.head.appendChild(style);
    },

    _baseCommands() {
        return [
            { id: 'go-home',    label: 'Go to Dashboard', kind: 'nav',    keywords: 'home dashboard',        run: () => Nav.go('home') },
            { id: 'go-tasks',   label: 'Go to Tasks',     kind: 'nav',    keywords: 'tasks todo list',       run: () => Nav.go('tasks') },
            { id: 'go-habits',  label: 'Go to Habits',    kind: 'nav',    keywords: 'habits streak daily',   run: () => Nav.go('habits') },
            { id: 'go-focus',   label: 'Go to Focus',     kind: 'nav',    keywords: 'focus timer pomodoro',  run: () => Nav.go('focus') },
            { id: 'go-dump',    label: 'Go to Brain Dump',kind: 'nav',    keywords: 'dump notes capture',    run: () => Nav.go('dump') },
            { id: 'go-report',  label: 'Go to Report',    kind: 'nav',    keywords: 'report analytics vibe', run: () => Nav.go('report') },
            { id: 'go-games',   label: 'Go to Break Games',kind: 'nav',   keywords: 'games breathe break',   run: () => Nav.go('games') },
            { id: 'act-task',   label: 'New task dialog', kind: 'action', keywords: 'add create task modal', run: () => { Nav.go('tasks'); setTimeout(() => Tasks.openAddModal(), 60); } },
            { id: 'act-zen',    label: 'Start fullscreen focus', kind: 'action', keywords: 'zen fullscreen timer', run: () => { Nav.go('focus'); if (typeof Pomo !== 'undefined') Pomo.enterFullscreen(); } },
            { id: 'act-theme',  label: 'Toggle Dark / Light theme', kind: 'action', keywords: 'theme dark light mode', run: () => {
                const next = Theme.getResolvedTheme() === 'dark' ? 'light' : 'dark';
                Settings.setTheme(next);
                Toast.show(next === 'dark' ? 'Dark theme' : 'Light theme');
            }},
            { id: 'act-settings', label: 'Open Settings', kind: 'action', keywords: 'settings preferences',  run: () => Settings.open() },
            { id: 'act-account',  label: 'Open Profile',  kind: 'action', keywords: 'profile account xp',    run: () => Account.open() }
        ];
    },

    _createTask(text) {
        State.data.tasks.unshift({
            id:            Utils.generateId('task'),
            repeatGroupId: Utils.generateId('rg'),
            text,
            notes:         '',
            date:          Utils.today(),
            time:          '',
            priority:      'none',
            list:          State.data.lists?.[0] || 'My Tasks',
            completed:     false,
            completedAt:   null,
            createdAt:     Date.now(),
            subtasks:      [],
            repeat:        'none'
        });
        Storage.save();
        Tasks.render();
        Home.render();
        Nav.updateBadges();
        Toast.show('Task added');
    },

    _createDump(dumpText) {
        State.data.dumps.unshift({
            id:   Utils.generateId('dump'),
            text: dumpText,
            ts:   Date.now()
        });
        Storage.save();
        Dump.render();
        Nav.updateBadges();
        Toast.show('Saved to Brain Dump');
    },

    _escapeHtml(str) {
        return String(str).replace(/[&<>"']/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[ch]);
    },

    _buildItems(raw) {
        const text = raw.trim();
        const lower = text.toLowerCase();

        if (!text) return this._baseCommands().slice(0, 7);

        if (lower.startsWith('dump ')) {
            const dumpText = text.substring(5).trim();
            if (!dumpText) return [];
            return [{
                id: 'create-dump',
                label: `Dump: ${dumpText}`,
                kind: 'enter',
                run: () => this._createDump(dumpText)
            }];
        }

        const matched = this._baseCommands().filter(cmd =>
            cmd.label.toLowerCase().includes(lower) || cmd.keywords.includes(lower)
        );

        const taskItem = {
            id: 'create-task',
            label: `Add task: ${text}`,
            kind: 'task',
            run: () => this._createTask(text)
        };

        const dumpItem = {
            id: 'create-dump-alt',
            label: `Save to dump: ${text}`,
            kind: 'dump',
            run: () => this._createDump(text)
        };

        /* Exact keyword shortcuts preserve legacy behavior */
        if (lower === 'focus' || lower === 'report' || lower === 'habits') {
            return [...matched, taskItem];
        }

        return [taskItem, ...matched.slice(0, 4), dumpItem];
    },

    renderResults() {
        const input = document.getElementById('cmdInput');
        const list = document.getElementById('cmdResults');
        if (!input || !list) return;

        this.visibleItems = this._buildItems(input.value);
        if (this.selectedIndex >= this.visibleItems.length) this.selectedIndex = 0;
        if (this.selectedIndex < 0) this.selectedIndex = Math.max(0, this.visibleItems.length - 1);

        list.innerHTML = this.visibleItems.map((item, idx) => `
            <button type="button"
                    class="cmd-item ${idx === this.selectedIndex ? 'is-selected' : ''}"
                    role="option"
                    aria-selected="${idx === this.selectedIndex}"
                    data-cmd-idx="${idx}">
                <span class="cmd-item-main">
                    <span class="cmd-item-label">${this._escapeHtml(item.label)}</span>
                </span>
                <span class="cmd-item-kind">${this._escapeHtml(item.kind)}</span>
            </button>
        `).join('');
    },

    open() {
        const glass = document.getElementById('cmdGlass');
        const input = document.getElementById('cmdInput');
        if (!glass || !input) return;

        this._ensureStyles();
        this.selectedIndex = 0;

        let list = document.getElementById('cmdResults');
        if (!list) {
            list = document.createElement('div');
            list.id = 'cmdResults';
            list.className = 'cmd-results';
            list.setAttribute('role', 'listbox');
            input.insertAdjacentElement('afterend', list);
        }

        glass.classList.add('show');
        const iconEl = document.getElementById('cmdIcon');
        if (iconEl && typeof Icons !== 'undefined' && Icons.search) {
            iconEl.innerHTML = Icons.search(14);
        } else if (iconEl && typeof Icons !== 'undefined' && Icons.zap) {
            iconEl.innerHTML = Icons.zap(12);
        }

        this.renderResults();
        setTimeout(() => input.focus(), 40);
        Sound.click();
    },

    close() {
        const glass = document.getElementById('cmdGlass');
        const input = document.getElementById('cmdInput');
        glass?.classList.remove('show');
        if (input) input.value = '';
        this.visibleItems = [];
        this.selectedIndex = 0;
        Sound.close();
    },

    executeIndex(idx) {
        const item = this.visibleItems[idx];
        if (!item) return;
        const run = item.run;
        this.close();
        run();
        Sound.success();
    },

    submit() {
        const input = document.getElementById('cmdInput');
        const text  = input?.value.trim();
        if (!text && this.visibleItems.length) {
            this.executeIndex(this.selectedIndex);
            return;
        }
        if (!text) return;

        if (this.visibleItems[this.selectedIndex]) {
            this.executeIndex(this.selectedIndex);
            return;
        }

        const lower = text.toLowerCase();
        if (lower.startsWith('dump ')) {
            const dumpText = text.substring(5).trim();
            if (dumpText) this._createDump(dumpText);
        } else if (lower === 'focus') {
            Nav.go('focus');
        } else if (lower === 'report') {
            Nav.go('report');
        } else if (lower === 'habits') {
            Nav.go('habits');
        } else {
            this._createTask(text);
        }

        this.close();
        Sound.success();
    },

    handleTab(e) {
        const glass = document.getElementById('cmdGlass');
        if (!glass?.classList.contains('show')) return;

        const focusable = glass.querySelectorAll(
            'button, input, [tabindex]:not([tabindex="-1"])'
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last  = focusable[focusable.length - 1];

        if (e.shiftKey) {
            if (document.activeElement === first) { e.preventDefault(); last.focus(); }
        } else {
            if (document.activeElement === last)  { e.preventDefault(); first.focus(); }
        }
    }
};

/* ─── COMMAND PALETTE EVENTS ─── */
document.addEventListener('input', (e) => {
    if (e.target.id === 'cmdInput') {
        CommandGlass.selectedIndex = 0;
        CommandGlass.renderResults();
    }
});

document.addEventListener('click', (e) => {
    const item = e.target.closest('.cmd-item[data-cmd-idx]');
    if (!item) return;
    const idx = parseInt(item.dataset.cmdIdx, 10);
    if (!Number.isNaN(idx)) CommandGlass.executeIndex(idx);
});

document.addEventListener('keydown', (e) => {
    /* Ctrl+K or Cmd+K — toggle */
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const glass = document.getElementById('cmdGlass');
        if (glass?.classList.contains('show')) CommandGlass.close();
        else CommandGlass.open();
        return;
    }

    const glass = document.getElementById('cmdGlass');
    const isOpen = glass?.classList.contains('show');

    /* Arrow navigation inside palette */
    if (isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        if (!CommandGlass.visibleItems.length) return;
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        CommandGlass.selectedIndex =
            (CommandGlass.selectedIndex + delta + CommandGlass.visibleItems.length) %
            CommandGlass.visibleItems.length;
        CommandGlass.renderResults();
        const active = document.querySelector('.cmd-item.is-selected');
        active?.scrollIntoView({ block: 'nearest' });
        return;
    }

    /* Enter — submit selected command */
    if (isOpen && e.key === 'Enter') {
        e.preventDefault();
        CommandGlass.submit();
        return;
    }

    /* Escape — global priority handler */
    if (e.key === 'Escape') {
        const fsPomo = document.getElementById('fullscreenPomo');
        if (fsPomo?.classList.contains('on')) { Pomo.exitFullscreen(); return; }

        if (isOpen) { CommandGlass.close(); return; }

        document.querySelectorAll('.modal.on').forEach(m => {
            m.classList.remove('on');
            Sound.close();
        });
        return;
    }

    /* Tab focus trap */
    if (e.key === 'Tab') CommandGlass.handleTab(e);
});

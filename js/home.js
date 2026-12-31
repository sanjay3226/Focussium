/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM — HOME MODULE
   Serene Things-3-level focus dashboard
═══════════════════════════════════════════════════════════ */

const Home = {
    _skipAnim: false,

    render(opts = {}) {
        this._skipAnim = Boolean(opts.silent);
        this.renderGreeting();
        if (typeof Quotes !== 'undefined') Quotes.render();

        const todayTasks = Tasks.getVisibleToday();
        const doneTasks  = todayTasks.filter(t => t.completed);
        const focusMin   = (State.data.pomo || [])
            .filter(p => p.date === Utils.today())
            .reduce((a, p) => a + (Number(p.dur) || 0), 0);

        const percent = todayTasks.length
            ? Math.round((doneTasks.length / todayTasks.length) * 100)
            : 0;

        this.renderProgress(percent, doneTasks.length, todayTasks.length, focusMin);
        this.renderWeekSnapshot();
        this.renderStats(todayTasks.length, doneTasks.length, focusMin, State.data.streak || 0);
        this.renderHabitsPreview();
        this.renderTaskPreview(todayTasks);
    },

    renderGreeting() {
        const homePage = document.querySelector('.page[data-page="home"]');
        if (!homePage) return;

        let bar = document.getElementById('homeGreetingBar');
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'homeGreetingBar';
            bar.className = 'home-greeting-bar';
            const header = homePage.querySelector('.page-header');
            if (header) header.insertAdjacentElement('afterend', bar);
            else homePage.prepend(bar);
        }

        const now = new Date();
        const dateText = now.toLocaleDateString('en', {
            weekday: 'long',
            month: 'short',
            day: 'numeric'
        });

        bar.innerHTML = `
            <div class="home-greeting-date">${dateText}</div>
            <div class="home-quick-actions" aria-label="Quick actions">
                <button type="button" class="home-quick-link" data-action="nav-go" data-page="focus">
                    ${Icons.focus(13)}<span>Focus</span>
                </button>
                <button type="button" class="home-quick-link" data-action="nav-go" data-page="dump">
                    ${Icons.dump(13)}<span>Dump</span>
                </button>
            </div>`;
    },

    renderProgress(percent, done, total, focusMin) {
        const ring = document.getElementById('progressRingCircle');
        if (ring) {
            const r = 52;
            const circ = 2 * Math.PI * r;
            ring.style.strokeDasharray  = String(circ);
            ring.style.strokeDashoffset = String(circ * (1 - Math.max(0, Math.min(100, percent)) / 100));
        }

        const pctEl    = document.getElementById('progressPercent');
        const tasksEl  = document.getElementById('progressTasks');
        const focusEl  = document.getElementById('progressFocus');
        const streakEl = document.getElementById('progressStreak');

        if (pctEl)    pctEl.textContent    = `${percent}%`;
        if (tasksEl)  tasksEl.textContent  = `${done}/${total}`;
        const focusStr = (typeof Report !== 'undefined' && Report.formatDuration)
            ? Report.formatDuration(focusMin)
            : `${focusMin}m`;
        if (focusEl)  focusEl.textContent  = focusStr;
        if (streakEl) streakEl.textContent = String(State.data.streak || 0);
    },

    renderWeekSnapshot() {
        const w     = Utils.weekData(0);
        const prevW = Utils.weekData(-1);
        if (!w?.days?.length) return;
        const score     = (typeof Report !== 'undefined' && Report.getScore) ? Report.getScore(w) : 0;
        const prevScore = (typeof Report !== 'undefined' && Report.getScore) ? Report.getScore(prevW) : 0;
        const diff = Number.isFinite(score - prevScore) ? (score - prevScore) : 0;

        const scoreEl = document.getElementById('homeWeekScore');
        if (scoreEl) scoreEl.textContent = String(score);

        const trendEl = document.getElementById('homeWeekTrend');
        if (trendEl) {
            if (diff > 0) {
                trendEl.innerHTML = `<span class="trend-up">${Icons.trendUp(11)} +${diff}</span>`;
            } else if (diff < 0) {
                trendEl.innerHTML = `<span class="trend-down">${Icons.trendDown(11)} ${diff}</span>`;
            } else {
                trendEl.innerHTML = `<span class="trend-flat">— flat</span>`;
            }
        }

        // Flat hairline cubic curve (Linear/Stripe editorial style — zero glow)
        const values = w.days.map(d => (Number(d.tasks) || 0) + Math.round((Number(d.focus) || 0) / 25));
        const max = Math.max(...values, 1);
        const W = 320, H = 64, padX = 12, padY = 10;
        const chartW = W - padX * 2;
        const chartH = H - padY * 2;

        // Flat hairline cubic curve (Linear/Stripe editorial style — zero glow)
        const points = values.map((v, i) => ({
            x: padX + (values.length > 1 ? (i / (values.length - 1)) : 0.5) * chartW,
            y: padY + chartH - (v / max) * chartH
        }));
        if (!points.length) return;

        let curveD = `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
        for (let i = 0; i < points.length - 1; i++) {
            const p0 = points[i];
            const p1 = points[i + 1];
            const cx = (p0.x + (p1.x - p0.x) * 0.45).toFixed(1);
            const cx2 = (p0.x + (p1.x - p0.x) * 0.55).toFixed(1);
            curveD += ` C ${cx},${p0.y.toFixed(1)} ${cx2},${p1.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
        }
        const areaD = `${curveD} L ${points[points.length - 1].x.toFixed(1)},${H - 2} L ${points[0].x.toFixed(1)},${H - 2} Z`;
        const ac = getComputedStyle(document.documentElement).getPropertyValue('--ac').trim() || '#8FB080';

        const refLines = [0.25, 0.625, 1].map((ratio, idx) => {
            const y = (padY + chartH * ratio).toFixed(1);
            return `<line x1="${padX}" y1="${y}" x2="${W - padX}" y2="${y}" stroke="var(--bd)" stroke-width="1" ${idx < 2 ? 'stroke-dasharray="2 4"' : ''}/>`;
        }).join('');

        const dotsHTML = points.map((p, i) => {
            const active = values[i] > 0;
            const cx = p.x.toFixed(1);
            const cy = p.y.toFixed(1);
            return `<circle cx="${cx}" cy="${cy}" r="${active ? 3 : 1.75}"
                fill="${active ? 'var(--bg2)' : 'var(--bdh)'}"
                stroke="${active ? ac : 'none'}" stroke-width="1.75"
                class="mini-chart-dot"/>`;
        }).join('');

        const todayStr = Utils.today();
        const labelsHTML = w.days.map((d, i) => {
            const isToday = d.date === todayStr;
            return `<text x="${points[i].x.toFixed(1)}" y="${H + 14}" text-anchor="middle"
                fill="${isToday ? 'var(--tx1)' : 'var(--tx3)'}"
                font-size="9" font-weight="${isToday ? '600' : '500'}"
                font-family="var(--font-mono), monospace">${d.name}</text>`;
        }).join('');

        const chartEl = document.getElementById('weekMiniChart');
        if (chartEl) {
            chartEl.innerHTML = `
            <svg viewBox="0 0 ${W} ${H + 20}" class="mini-line-chart" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Weekly activity trend">
                <defs>
                    <linearGradient id="miniAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="${ac}" stop-opacity="0.14"/>
                        <stop offset="100%" stop-color="${ac}" stop-opacity="0"/>
                    </linearGradient>
                </defs>
                ${refLines}
                <path d="${areaD}" fill="url(#miniAreaGrad)"/>
                <path d="${curveD}" fill="none" stroke="${ac}" stroke-width="1.75"
                      stroke-linecap="round" stroke-linejoin="round"/>
                ${dotsHTML}
                ${labelsHTML}
            </svg>`;
        }

        let insight = 'No sessions logged yet this week.';
        if (score >= 80)      insight = 'Steady, high-focus week.';
        else if (score >= 60) insight = 'Consistent rhythm across the week.';
        else if (score >= 35) insight = 'Momentum is taking shape.';
        else if (score > 0)   insight = 'Early progress logged. Keep it quiet and steady.';

        const insightEl = document.getElementById('weekInsight');
        if (insightEl) insightEl.textContent = insight;
    },

    renderStats(total, done, focus, streak) {
        const icons = [Icons.tasks(14), Icons.check(14), Icons.clock(14), Icons.shield(14)];
        const focusStr = (typeof Report !== 'undefined' && Report.formatDuration)
            ? Report.formatDuration(focus)
            : `${focus}m`;
        const values = [total, done, focusStr, streak];

        for (let i = 0; i < 4; i++) {
            const iconEl  = document.getElementById(`statIcon${i}`);
            const valueEl = document.getElementById(`statValue${i}`);
            if (iconEl)  iconEl.innerHTML    = icons[i] || '';
            if (valueEl) valueEl.textContent = String(values[i]);
        }
    },

    renderTaskPreview(todayTasks) {
        const container = document.getElementById('homeTasksPreview');
        if (!container) return;

        const openAll = Utils.sortTasks(todayTasks.filter(t => !t.completed));
        const preview = openAll.slice(0, 4);

        if (!preview.length) {
            container.innerHTML = `
            <div class="empty-state small">
                <p>All clear for today.</p>
                <button type="button" class="empty-inline-link" data-action="nav-go" data-page="tasks">Open Tasks ${Icons.arrowRight(11)}</button>
            </div>`;
            return;
        }

        const remaining = openAll.length - preview.length;
        const moreHTML = remaining > 0
            ? `<button type="button" class="home-more-tasks-link" data-action="nav-go" data-page="tasks">+${remaining} more in Tasks ${Icons.arrowRight(11)}</button>`
            : '';

        const animClass = this._skipAnim ? '' : 'stagger-in';
        container.innerHTML = `
            <div class="task-list-frame ${animClass}" style="--stagger-i:3">
                ${preview.map((t, i) => Tasks.taskHTML(t, i, { preview: true, animate: !this._skipAnim })).join('')}
            </div>
            ${moreHTML}`;
    },

    renderHabitsPreview() {
        const container = document.getElementById('homeHabitsPreview');
        if (!container || typeof Habits === 'undefined') return;
        container.innerHTML = Habits.renderHomeCard();
    }
};

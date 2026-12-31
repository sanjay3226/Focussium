/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM — LEVEL MODULE
   Understated XP & rank progression
═══════════════════════════════════════════════════════════ */

const Level = {
    getXP() {
        const totalFocus     = Math.max(0, Number(State.data?.totalFocusMinutes) || 0);
        const totalTasks     = Math.max(0, Number(State.data?.totalTasksCompleted) || 0);
        const totalHabitDays = Math.max(0, Number(State.data?.totalHabitDaysCompleted) || 0);
        const pm = Number(CONFIG?.XP_PER_FOCUS_MINUTE) || 2;
        const pt = Number(CONFIG?.XP_PER_TASK) || 5;
        const ph = Number(CONFIG?.XP_PER_HABIT_DAY) || 25;
        return (totalFocus * pm) + (totalTasks * pt) + (totalHabitDays * ph);
    },

    // Level N requires XP_LEVEL_DIVISOR * (N - 1)^2 total XP
    getCurrentLevel() {
        const xp = this.getXP();
        const div = Number(CONFIG?.XP_LEVEL_DIVISOR) || 800;
        return Math.max(1, Math.floor(Math.sqrt(Math.max(xp, 0) / div)) + 1);
    },

    calc() {
        return this.getXPInfo();
    },

    getXPInfo() {
        const xp    = this.getXP();
        const level = this.getCurrentLevel();

        const xpForCurrentLevel = CONFIG.XP_LEVEL_DIVISOR * Math.pow(level - 1, 2);
        const xpForNextLevel    = CONFIG.XP_LEVEL_DIVISOR * Math.pow(level, 2);
        const xpInCurrentLevel  = xp - xpForCurrentLevel;
        const xpNeededForNext   = xpForNextLevel - xpForCurrentLevel;
        const pct               = Math.min(100, Math.max(0, (xpInCurrentLevel / xpNeededForNext) * 100));

        return {
            xp,
            level,
            current: Math.round(xpInCurrentLevel),
            needed:  Math.round(xpNeededForNext),
            pct:     Math.round(pct),
            rank:    this.getRankTitle(level),
            toNext:  Math.ceil(xpForNextLevel - xp)
        };
    },

    getRankTitle(level) {
        const rankKeys = Object.keys(CONFIG.RANKS).map(Number).sort((a, b) => a - b);
        let title = 'Focus Initiate';
        for (const k of rankKeys) {
            if (level >= k) title = CONFIG.RANKS[k].title;
        }
        return title;
    },

    update() {
        const { level, xp, pct, toNext, rank } = this.getXPInfo();

        if (State.data.level === undefined) {
            State.data.level = level;
        } else if (level > State.data.level && State.data.onboarded) {
            this.celebrate(level);
            State.data.level = level;
            Storage.save();
        } else if (level < State.data.level) {
            State.data.level = level;
            Storage.save();
        }

        const badge = document.getElementById('userLevelBadge');
        if (badge) badge.textContent = level;

        const barContainer = document.querySelector('.xp-bar-container');
        if (barContainer) {
            barContainer.title = `Lv ${level} · ${rank} · ${xp.toLocaleString()} XP (${toNext.toLocaleString()} to Lv ${level + 1})`;
        }

        const bar = document.getElementById('xpBarFill');
        if (bar) bar.style.width = `${pct}%`;

        const greetingEl = document.getElementById('greeting');
        if (greetingEl && State.data?.name) {
            const base = (typeof Clock !== 'undefined' && Clock.getGreeting)
                ? Clock.getGreeting()
                : greetingEl.textContent.split(',')[0];
            greetingEl.textContent = `${base}, ${State.data.name}`;
        }

        if (window.Settings && typeof Settings.renderAccents === 'function') {
            try {
                Settings.renderAccents();
                Settings.renderAvatars();
                Settings.renderSoundPalette();
            } catch (e) {}
        }
    },

    celebrate(newLvl) {
        if (typeof Sound !== 'undefined' && Sound.success) Sound.success();

        const { xp, rank } = this.getXPInfo();
        const modal      = document.getElementById('levelUpModal');
        const badgeVal   = document.getElementById('levelUpBadgeVal');
        const titleText  = document.getElementById('levelUpTitleText');
        const subText    = document.getElementById('levelUpSubText');
        const unlockText = document.getElementById('levelUpUnlockText');

        if (badgeVal)   badgeVal.textContent   = newLvl;
        if (titleText)  titleText.textContent  = rank;
        if (subText)    subText.textContent    = `Level ${newLvl} · ${xp.toLocaleString()} total XP`;
        if (unlockText) { unlockText.textContent = ''; unlockText.style.display = 'none'; }
        if (modal)      modal.classList.add('on');
    },

    claimVibe() {
        document.getElementById('levelUpModal')?.classList.remove('on');
        if (typeof Sound !== 'undefined' && Sound.click) Sound.click();
    }
};

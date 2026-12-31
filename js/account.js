/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM 4.3 — ACCOUNT MODULE
   Profile modal, XP display, backup & sign-out
═══════════════════════════════════════════════════════════ */

const Account = {
    open() {
        this.render();
        document.getElementById('accountModal')?.classList.add('on');
        if (typeof Sound !== 'undefined' && Sound.open) Sound.open();
    },

    close() {
        document.getElementById('accountModal')?.classList.remove('on');
        if (typeof Sound !== 'undefined' && Sound.click) Sound.click();
    },

    render() {
        const user   = State.user;
        const data   = State.data;
        if (!data) return;

        const rawXp = (typeof Level !== 'undefined' && Level.getXPInfo)
            ? Level.getXPInfo()
            : { xp: 0, level: 1, current: 0, needed: 800, pct: 0, rank: 'Focus Initiate', toNext: 800 };

        const xpInfo = {
            level: Number.isFinite(Number(rawXp?.level)) ? Math.max(1, Math.floor(Number(rawXp.level))) : 1,
            current: Number.isFinite(Number(rawXp?.current)) ? Math.max(0, Math.floor(Number(rawXp.current))) : 0,
            needed: Number.isFinite(Number(rawXp?.needed)) ? Math.max(1, Math.floor(Number(rawXp.needed))) : 800,
            pct: Utils.clamp(rawXp?.pct, 0, 100),
            rank: typeof rawXp?.rank === 'string' && rawXp.rank ? rawXp.rank : 'Focus Initiate'
        };

        /* ─── Avatar ─── */
        const avatarEl = document.getElementById('accountAvatar');
        const fallbackEl = document.getElementById('accountAvatarFallback');
        const activeAvatar = data?.settings?.avatar || 'default';
        const googlePhoto = user?.photoURL;
        const customPhoto = data?.settings?.customAvatarDataUrl;
        const name = data?.name || user?.displayName || 'Focus Warrior';
        const initial = name.trim().charAt(0).toUpperCase() || 'F';

        let photo = null;
        if (activeAvatar === 'google' && typeof googlePhoto === 'string' && googlePhoto.startsWith('http')) {
            photo = googlePhoto;
        } else if (activeAvatar === 'custom' && typeof customPhoto === 'string' && customPhoto.startsWith('data:image')) {
            photo = customPhoto;
        } else if (typeof customPhoto === 'string' && customPhoto.startsWith('data:image')) {
            photo = customPhoto;
        } else if (typeof googlePhoto === 'string' && googlePhoto.startsWith('http')) {
            photo = googlePhoto;
        }

        if (avatarEl && fallbackEl) {
            if (photo) {
                avatarEl.onerror = function() {
                    this.style.display = 'none';
                    fallbackEl.textContent = initial;
                    fallbackEl.style.display = 'flex';
                };
                avatarEl.src = photo;
                avatarEl.style.display = 'block';
                fallbackEl.style.display = 'none';
            } else {
                avatarEl.style.display = 'none';
                avatarEl.removeAttribute('src');
                fallbackEl.textContent = initial;
                fallbackEl.style.display = 'flex';
            }
        }

        /* ─── Name / email ─── */
        const nameEl  = document.getElementById('accountName');
        const emailEl = document.getElementById('accountEmail');
        if (nameEl)  nameEl.textContent  = name;
        if (emailEl) {
            emailEl.textContent = user?.email || (State.offlineMode ? 'Local-only (Offline Mode)' : 'Offline Mode');
        }

        /* ─── Level badge ─── */
        const levelEl = document.getElementById('accountLevel');
        if (levelEl) levelEl.textContent = String(xpInfo.level);

        /* ─── Rank pill ─── */
        const rankEl = document.getElementById('accountRank');
        if (rankEl) {
            const zap = (typeof Icons !== 'undefined' && Icons.zap) ? Icons.zap(13) : '';
            rankEl.innerHTML = `${zap} LVL ${xpInfo.level} • ${Utils.escape(xpInfo.rank)}`;
        }

        /* ─── XP bar ─── */
        const xpFillEl = document.getElementById('accountXpFill');
        const xpTextEl = document.getElementById('accountXpText');
        if (xpFillEl) xpFillEl.style.width = `${xpInfo.pct}%`;
        if (xpTextEl) xpTextEl.textContent = `${xpInfo.current} / ${xpInfo.needed} XP to Level ${xpInfo.level + 1}`;

        /* ─── Lifetime stats ─── */
        const safeStat = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : 0);
        const statsData = [
            { id: 'accountStatTasks',  val: safeStat(data.totalTasksCompleted) },
            { id: 'accountStatFocus',  val: `${safeStat(data.totalFocusMinutes)}m` },
            { id: 'accountStatStreak', val: safeStat(data.streak) },
            { id: 'accountStatHabits', val: safeStat(data.totalHabitDaysCompleted) }
        ];
        statsData.forEach(({ id, val }) => {
            const el = document.getElementById(id);
            if (el) el.textContent = String(val);
        });

        /* ─── Sign out / sign in button ─── */
        const signBtn = document.getElementById('accountSignBtn');
        if (signBtn) {
            signBtn.disabled = false;
            if (user) {
                signBtn.textContent = 'Sign Out';
                signBtn.dataset.action = 'account-sign-out';
            } else {
                signBtn.textContent = 'Sign In with Google';
                signBtn.dataset.action = 'account-sign-in';
            }
        }
    },

    /* ─── EXPORT ─── */
    exportData() {
        Storage.export();
    },

    /* ─── IMPORT ─── */
    importData() {
        const input   = document.createElement('input');
        input.type    = 'file';
        input.accept  = '.json,application/json';
        input.onchange = (e) => Storage.import(e.target?.files?.[0]);
        input.click();
    },

    /* ─── DELETE ALL ─── */
    deleteAllData() {
        if (!confirm('Delete ALL your Focussium data? This cannot be undone.')) return;

        clearTimeout(State.saveTimeout);
        State.saveTimeout = null;

        try {
            localStorage.removeItem(Storage.LOCAL_KEY);
            localStorage.removeItem(Storage.LEGACY_KEY);
        } catch (_) { /* ignore blocked storage */ }

        State.data = State.validate(State.migrate({ onboarded: true }));
        Storage.save();

        if (typeof App !== 'undefined' && App.init) App.init();
        this.close();
        if (typeof Sound !== 'undefined' && Sound.delete) Sound.delete();
        if (typeof Toast !== 'undefined' && Toast.show) Toast.show('All data deleted');
    }
};

/* ─── ACCOUNT EVENT DELEGATION ─── */
document.addEventListener('click', (e) => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (!action) return;

    if (action === 'account-import') { Account.importData(); }
    if (action === 'account-delete') { Account.deleteAllData(); }
});

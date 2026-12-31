/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM 4.3 — AUTH MODULE
   Firebase Google Auth + Offline Local-Only Fallback
   + Psychological Boot Reveal
═══════════════════════════════════════════════════════════ */

const Auth = {
    OFFLINE_FLAG_KEY: 'focussium_offline_mode',
    _signingIn: false,

    _readOfflineFlag() {
        try {
            return localStorage.getItem(this.OFFLINE_FLAG_KEY) === '1';
        } catch (_) {
            return false;
        }
    },

    _writeOfflineFlag(enabled) {
        try {
            if (enabled) localStorage.setItem(this.OFFLINE_FLAG_KEY, '1');
            else localStorage.removeItem(this.OFFLINE_FLAG_KEY);
        } catch (_) { /* ignore blocked storage */ }
    },

    _setLoginError(msg) {
        const err = document.getElementById('loginError');
        if (err) err.textContent = msg || '';
    },

    _resetGoogleButton() {
        const btn = document.getElementById('googleBtn');
        if (!btn) return;
        const label = btn.querySelector('span:last-child');
        if (label) label.textContent = 'Continue with Google';
        btn.disabled = false;
    },

    _humanizeAuthError(error) {
        const code = String(error?.code || '');
        switch (code) {
            case 'auth/popup-blocked':
                return 'Popup blocked by browser. Allow popups or continue offline.';
            case 'auth/popup-closed-by-user':
                return 'Sign-in window closed. Try again or continue offline.';
            case 'auth/cancelled-popup-request':
                return 'Sign-in cancelled. Try again.';
            case 'auth/network-request-failed':
                return 'Network error — check your connection or continue offline.';
            case 'auth/unauthorized-domain':
                return 'Google sign-in is unavailable on this host. Continue offline (local-only).';
            case 'auth/operation-not-supported-in-this-environment':
                return 'Google sign-in is unsupported in this environment. Continue offline (local-only).';
            case 'auth/web-storage-unsupported':
                return 'Browser storage is blocked. Enable storage to sign in.';
            case 'auth/internal-error':
                return 'Sign-in service error. Try again or continue offline.';
            default:
                return error?.message || 'Sign-in failed. Try again or continue offline.';
        }
    },

    _showAuthFailure(msg, fromAccountModal) {
        this._setLoginError(msg);
        if (fromAccountModal && typeof Toast !== 'undefined' && Toast.show) {
            Toast.show(msg);
        }
    },

    async signInGoogle() {
        if (this._signingIn) return;

        const accountModalOpen = Boolean(document.getElementById('accountModal')?.classList.contains('on'));
        const loginBtn = document.getElementById('googleBtn');
        const accountBtn = document.getElementById('accountSignBtn');
        const loginLabel = loginBtn?.querySelector('span:last-child');

        this._setLoginError('');

        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            this._showAuthFailure('You are offline. Connect to sign in, or continue offline.', accountModalOpen);
            return;
        }

        if (
            typeof FB === 'undefined' ||
            !FB.auth ||
            typeof firebase === 'undefined' ||
            !firebase.auth
        ) {
            this._showAuthFailure(
                'Google sign-in is unavailable (offline or blocked by browser shield). Continue offline (local-only).',
                accountModalOpen
            );
            return;
        }

        this._signingIn = true;
        if (!accountModalOpen && loginBtn) {
            if (loginLabel) loginLabel.textContent = 'Signing in...';
            loginBtn.disabled = true;
        } else if (accountModalOpen && accountBtn) {
            accountBtn.textContent = 'Signing in...';
            accountBtn.disabled = true;
        }

        try {
            const provider = new firebase.auth.GoogleAuthProvider();
            await FB.auth.signInWithPopup(provider);
            this._writeOfflineFlag(false);
            State.offlineMode = false;
            if (accountModalOpen && typeof Account !== 'undefined' && Account.close) {
                Account.close();
            }
        } catch (e) {
            const friendly = this._humanizeAuthError(e);
            this._showAuthFailure(friendly, accountModalOpen);
            ErrorLog.log('Google sign-in failed', e, 'warn');
        } finally {
            this._signingIn = false;
            this._resetGoogleButton();
            if (accountBtn) {
                accountBtn.disabled = false;
                accountBtn.textContent = State.user ? 'Sign Out' : 'Sign In with Google';
            }
        }
    },

    /** Local-only mode for offline, desktop, or adblocker-restricted users */
    continueOffline() {
        if (State.offlineMode && document.getElementById('app')?.classList.contains('show')) {
            return;
        }

        State.user = null;
        State.offlineMode = true;
        this._writeOfflineFlag(true);
        this._setLoginError('');
        this._resetGoogleButton();

        if (!State.data || typeof State.data !== 'object') {
            State.data = Storage.load();
        }

        document.getElementById('loginScreen')?.classList.remove('show');

        const indicator = document.getElementById('syncIndicator');
        if (indicator) {
            indicator.className = 'sync-indicator';
            indicator.title = 'Local-only mode — data stays on this device';
        }

        const emailDisp = document.getElementById('userEmailDisplay');
        if (emailDisp) emailDisp.textContent = 'Local-only';

        if (!State.data.onboarded) {
            if (typeof Onboard !== 'undefined' && Onboard.show) Onboard.show();
            this._reveal();
        } else {
            try { App.init(); } catch (err) {
                ErrorLog.log('Offline App.init error', err, 'error');
            }
            this._reveal();
        }

        if (typeof Toast !== 'undefined' && Toast.show) {
            Toast.show('Continuing offline — data stays on this device');
        }
    },

    async signOut() {
        try {
            document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on'));

            clearTimeout(State.saveTimeout);
            State.saveTimeout = null;

            if (State.pomo.running) {
                clearInterval(State.pomo.interval);
                State.pomo.running = false;
                State.pomo.interval = null;
            }

            if (typeof FB !== 'undefined' && FB.auth && State.user) {
                try {
                    await FB.auth.signOut();
                } catch (signOutErr) {
                    ErrorLog.log('Remote signOut failed, clearing local session', signOutErr, 'warn');
                }
            }

            State.user = null;
            State.offlineMode = false;
            this._writeOfflineFlag(false);
            State.data = Utils.clone(State.defaults);

            try {
                localStorage.removeItem(Storage.LOCAL_KEY);
                localStorage.removeItem(Storage.LEGACY_KEY);
            } catch (_) { /* ignore blocked storage */ }

            this._setLoginError('');
            this._resetGoogleButton();

            const indicator = document.getElementById('syncIndicator');
            if (indicator) {
                indicator.className = 'sync-indicator';
                indicator.title = 'Sync status';
            }

            const emailDisp = document.getElementById('userEmailDisplay');
            if (emailDisp) emailDisp.textContent = '—';

            document.getElementById('loginScreen')?.classList.add('show');
            document.getElementById('onboardScreen')?.classList.remove('show');
            document.getElementById('app')?.classList.remove('show');

            if (typeof Sound !== 'undefined' && Sound.click) Sound.click();
            if (typeof Toast !== 'undefined' && Toast.show) Toast.show('Signed out cleanly');
        } catch (e) {
            ErrorLog.log('Sign out failed', e, 'error');
            if (typeof Toast !== 'undefined' && Toast.show) Toast.show('Sign out failed');
        }
    },

    /**
     * Psychological reveal: app renders fully behind the splash (opacity:0),
     * then rAF triggers the CSS crossfade (splash blurs out, app floats up).
     */
    _reveal() {
        const app    = document.getElementById('app');
        const splash = document.getElementById('loadingScreen');
        if (app) {
            app.style.setProperty('visibility', 'visible');
            app.classList.add('show');
        }
        if (splash) {
            requestAnimationFrame(() => {
                splash.classList.add('hide');
            });
        }
    },

    _mergeByKey(localArr, remoteArr, keyFn) {
        const map = new Map();
        const safeRemote = Array.isArray(remoteArr) ? remoteArr : [];
        const safeLocal  = Array.isArray(localArr)  ? localArr  : [];

        for (const item of safeRemote) {
            if (item && typeof item === 'object') {
                const k = keyFn(item);
                if (k) map.set(k, item);
            }
        }
        for (const item of safeLocal) {
            if (item && typeof item === 'object') {
                const k = keyFn(item);
                if (k) map.set(k, item);
            }
        }
        return Array.from(map.values());
    },

    /**
     * Merge remote Firestore data with local data without losing recent local changes.
     * Local wins for active preferences, habits history, and any offline-only entries.
     */
    _mergeRemoteData(local, remote) {
        if (!remote || typeof remote !== 'object' || Array.isArray(remote)) return local;
        if (!local  || typeof local  !== 'object' || Array.isArray(local))  return State.validate(State.migrate(remote));

        const localLists  = Array.isArray(local.lists)  ? local.lists  : [];
        const remoteLists = Array.isArray(remote.lists) ? remote.lists : [];
        const mergedLists = [...new Set([...remoteLists, ...localLists].filter(l => typeof l === 'string' && l.trim()))];

        const mergedBonusDays = [
            ...new Set([
                ...(Array.isArray(remote._habitBonusAwardedDays) ? remote._habitBonusAwardedDays : []),
                ...(Array.isArray(local._habitBonusAwardedDays)  ? local._habitBonusAwardedDays  : [])
            ].filter(d => typeof d === 'string' && d.trim()))
        ];

        const merged = {
            ...remote,
            settings: {
                ...(remote.settings && typeof remote.settings === 'object' ? remote.settings : {}),
                ...(local.settings  && typeof local.settings  === 'object' ? local.settings  : {})
            },
            habitConfig: (Array.isArray(local.habitConfig) && local.habitConfig.length)
                ? local.habitConfig
                : (Array.isArray(remote.habitConfig) ? remote.habitConfig : []),
            name: local.name || remote.name || '',
            onboarded: Boolean(local.onboarded || remote.onboarded),

            lists: mergedLists,

            // Habits history: local wins per recorded day
            habits: {
                ...(remote.habits && typeof remote.habits === 'object' && !Array.isArray(remote.habits) ? remote.habits : {}),
                ...(local.habits  && typeof local.habits  === 'object' && !Array.isArray(local.habits)  ? local.habits  : {})
            },

            _habitBonusAwardedDays: mergedBonusDays,

            // Preserve offline dumps, pomo sessions, and moods by union key
            dumps: this._mergeByKey(local.dumps, remote.dumps, d => d.id || `${d.ts || d.created || ''}:${d.text || ''}`),
            pomo:  this._mergeByKey(local.pomo,  remote.pomo,  p => p.id || `${p.date || ''}:${p.ts || ''}:${p.dur || 0}`),
            moods: this._mergeByKey(local.moods, remote.moods, m => m.date),

            // Tasks: prefer whichever side has more (offline edits)
            tasks: (Array.isArray(local.tasks) && local.tasks.length >= (Array.isArray(remote.tasks) ? remote.tasks.length : 0))
                ? local.tasks
                : (Array.isArray(remote.tasks) ? remote.tasks : []),

            // Keep highest XP counters (offline sessions)
            totalFocusMinutes:       Math.max(Number(local.totalFocusMinutes)       || 0, Number(remote.totalFocusMinutes)       || 0),
            totalTasksCompleted:     Math.max(Number(local.totalTasksCompleted)     || 0, Number(remote.totalTasksCompleted)     || 0),
            totalHabitDaysCompleted: Math.max(Number(local.totalHabitDaysCompleted) || 0, Number(remote.totalHabitDaysCompleted) || 0),
            level: Math.max(Number(local.level) || 1, Number(remote.level) || 1)
        };

        return State.validate(State.migrate(merged));
    },

    init() {
        // ── Step 1: Load cached local data instantly (zero network wait) ──
        State.data = Storage.load();
        State.offlineMode = this._readOfflineFlag();

        // ── Step 2: If user is known (onboarded), render app fully BEHIND the splash ──
        if (State.data && State.data.onboarded) {
            document.getElementById('app')?.style.setProperty('visibility', 'visible');
            try {
                App.init();
            } catch (e) {
                ErrorLog.log('Initial App.init error', e, 'error');
            }
        }

        // ── Step 3: Wait for Firebase auth state ──
        let revealed = false;

        const doReveal = () => {
            if (revealed) return;
            revealed = true;
            Auth._reveal();
        };

        const showLocalOrLogin = () => {
            if (State.offlineMode) {
                if (!State.data?.onboarded) {
                    document.getElementById('loginScreen')?.classList.remove('show');
                    if (typeof Onboard !== 'undefined' && Onboard.show) Onboard.show();
                } else {
                    document.getElementById('loginScreen')?.classList.remove('show');
                    if (!document.getElementById('app')?.classList.contains('show')) {
                        try { App.init(); } catch (err) {}
                    }
                }
            } else if (!State.data?.onboarded) {
                document.getElementById('app')?.classList.remove('show');
                document.getElementById('loginScreen')?.classList.add('show');
            } else {
                try { App.init(); } catch (err) {}
            }
        };

        // Safety net: reveal after 1.2s max even if Firebase is slow/blocked
        const safetyTimer = setTimeout(() => {
            if (!State.user && !State.data?.onboarded && !State.offlineMode) {
                showLocalOrLogin();
                if (typeof navigator !== 'undefined' && navigator.onLine === false) {
                    this._setLoginError('Offline — sign in later or continue offline (local-only).');
                }
            }
            doReveal();
        }, 1200);

        if (typeof FB !== 'undefined' && FB.auth) {
            try {
                FB.auth.onAuthStateChanged(async user => {
                    clearTimeout(safetyTimer);

                    if (user) {
                        State.user = user;
                        State.offlineMode = false;
                        this._writeOfflineFlag(false);
                        this._setLoginError('');

                        if (typeof Settings !== 'undefined' && Settings.applyAvatarDisplay) {
                            Settings.applyAvatarDisplay();
                        }

                        const emailDisp = document.getElementById('userEmailDisplay');
                        if (emailDisp) emailDisp.textContent = user.email || '';

                        document.getElementById('loginScreen')?.classList.remove('show');

                        if (!State.data.onboarded) {
                            if (typeof Onboard !== 'undefined' && Onboard.show) Onboard.show();
                            doReveal();
                        } else {
                            if (!document.getElementById('app')?.classList.contains('show')) {
                                try { App.init(); } catch (err) {}
                            }
                            doReveal();
                        }

                        // ── Step 4: Background Firestore sync — non-blocking, 5s timeout ──
                        if (!FB.db || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
                            const indicator = document.getElementById('syncIndicator');
                            if (indicator) {
                                indicator.className = 'sync-indicator';
                                indicator.title = 'Offline — saved locally';
                            }
                            return;
                        }

                        let syncTimeoutId = null;
                        const syncTimeout = new Promise((_, reject) => {
                            syncTimeoutId = setTimeout(() => reject(new Error('sync-timeout')), 5000);
                        });

                        try {
                            const doc = await Promise.race([
                                FB.db.collection('users').doc(user.uid).get(),
                                syncTimeout
                            ]);

                            if (doc && doc.exists) {
                                State.data = Auth._mergeRemoteData(State.data, doc.data());
                                Storage.saveLocal();

                                const indicator = document.getElementById('syncIndicator');
                                if (indicator) {
                                    indicator.className = 'sync-indicator synced';
                                    indicator.title = 'Synced to cloud';
                                }

                                if (typeof Home     !== 'undefined' && Home.render)      Home.render();
                                if (typeof Tasks    !== 'undefined' && Tasks.render)     Tasks.render();
                                if (typeof Habits   !== 'undefined' && Habits.render)    Habits.render();
                                if (typeof Report   !== 'undefined' && Report.render)    Report.render();
                                if (typeof Settings !== 'undefined' && Settings.render)  Settings.render();
                                if (typeof Level    !== 'undefined' && Level.update)     Level.update();
                                if (typeof Nav      !== 'undefined' && Nav.updateBadges) Nav.updateBadges();
                                if (document.getElementById('accountModal')?.classList.contains('on') && typeof Account !== 'undefined' && Account.render) {
                                    Account.render();
                                }
                            }
                        } catch (e) {
                            const indicator = document.getElementById('syncIndicator');
                            if (indicator) {
                                indicator.className = 'sync-indicator';
                                indicator.title = 'Cloud sync paused — using local data';
                            }
                            if (e?.message !== 'sync-timeout') {
                                ErrorLog.log('Firestore background sync failed, using local', e, 'warn');
                            }
                        } finally {
                            if (syncTimeoutId !== null) clearTimeout(syncTimeoutId);
                        }

                    } else {
                        State.user = null;
                        showLocalOrLogin();
                        doReveal();
                    }
                });
            } catch (err) {
                clearTimeout(safetyTimer);
                ErrorLog.log('FB.auth failed, revealing local', err, 'warn');
                showLocalOrLogin();
                if (!State.data?.onboarded && !State.offlineMode) {
                    this._setLoginError('Cloud sign-in unavailable (offline or blocked). You can continue offline.');
                }
                doReveal();
            }
        } else {
            clearTimeout(safetyTimer);
            showLocalOrLogin();
            if (!State.data?.onboarded && !State.offlineMode) {
                this._setLoginError('Cloud sign-in unavailable (offline or blocked). You can continue offline.');
            }
            doReveal();
        }
    }
};

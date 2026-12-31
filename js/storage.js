/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM 4.3 — STORAGE MODULE
   localStorage + Firestore sync + Safe Data Export/Import
═══════════════════════════════════════════════════════════ */

const Storage = {
    LOCAL_KEY: 'focussium_v3_data',
    LEGACY_KEY: 'focussium_v2_data',
    CORRUPT_BACKUP_KEY: 'focussium_v3_corrupt_backup',
    MAX_IMPORT_BYTES: 20 * 1024 * 1024, // 20 MB guard
    _lastQuotaToastAt: 0,
    _lastRemoteWarnAt: 0,
    _remoteSeq: 0,

    _safeGet(key) {
        try {
            return localStorage.getItem(key);
        } catch (e) {
            handleError('localStorage read blocked', e);
            return null;
        }
    },

    _safeSet(key, value) {
        localStorage.setItem(key, value);
    },

    _isQuotaError(err) {
        if (!err) return false;
        return (
            err.name === 'QuotaExceededError' ||
            err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
            err.code === 22 ||
            err.code === 1014
        );
    },

    _notify(msg) {
        if (typeof Toast !== 'undefined' && Toast.show) {
            Toast.show(msg);
        }
    },

    _setSyncIndicator(stateClass, title) {
        const indicator = document.getElementById('syncIndicator');
        if (!indicator) return;
        indicator.className = stateClass ? `sync-indicator ${stateClass}` : 'sync-indicator';
        if (title) indicator.title = title;
    },

    _parseCandidate(raw, sourceLabel) {
        if (!raw) return null;
        try {
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                throw new Error('Stored data is not an object');
            }
            return State.validate(State.migrate(parsed));
        } catch (e) {
            handleError(`Failed to parse ${sourceLabel}`, e);
            return null;
        }
    },

    /* ─── LOAD ─── */
    load() {
        const v3Raw = this._safeGet(this.LOCAL_KEY);
        if (v3Raw) {
            const loadedV3 = this._parseCandidate(v3Raw, 'local v3 data');
            if (loadedV3) return loadedV3;

            // Preserve corrupt snapshot so user data is never silently destroyed
            try {
                this._safeSet(this.CORRUPT_BACKUP_KEY, v3Raw);
            } catch (_) { /* ignore storage errors */ }
            this._notify('Local data was unreadable — attempting recovery.');
        }

        const v2Raw = this._safeGet(this.LEGACY_KEY);
        if (v2Raw) {
            const loadedV2 = this._parseCandidate(v2Raw, 'legacy v2 data');
            if (loadedV2) return loadedV2;
        }

        return Utils.clone(State.defaults);
    },

    /* ─── SAVE LOCAL ─── */
    saveLocal() {
        if (!State.data || typeof State.data !== 'object') return false;
        try {
            this._safeSet(this.LOCAL_KEY, JSON.stringify(State.data));
            return true;
        } catch (e) {
            if (this._isQuotaError(e)) {
                const now = Date.now();
                if (now - this._lastQuotaToastAt > 15000) {
                    this._lastQuotaToastAt = now;
                    this._notify('Storage full — export a backup or remove large avatar.');
                }
                ErrorLog.log('localStorage quota exceeded', e, 'error');
            } else {
                handleError('localStorage save failed', e);
            }
            return false;
        }
    },

    /* ─── SAVE REMOTE (Firestore) ─── */
    async saveRemote() {
        if (!State.user || State.offlineMode) return;
        if (typeof FB === 'undefined' || !FB.db) {
            this._setSyncIndicator('', 'Cloud sync unavailable — saved locally');
            return;
        }
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            this._setSyncIndicator('', 'Offline — saved locally');
            return;
        }

        const seq = ++this._remoteSeq;
        this._setSyncIndicator('syncing', 'Syncing to cloud...');

        let timeoutId = null;
        const timeout = new Promise((_, reject) => {
            timeoutId = setTimeout(() => reject(new Error('Firestore timeout')), 5000);
        });

        try {
            await Promise.race([
                FB.db.collection('users').doc(State.user.uid).set(Utils.clone(State.data)),
                timeout
            ]);
            if (seq === this._remoteSeq) {
                this._setSyncIndicator('synced', 'Synced to cloud');
            }
        } catch (e) {
            const msg = String(e?.message || '');
            const code = String(e?.code || '');
            const isTransient = (
                msg === 'Firestore timeout' ||
                code === 'unavailable' ||
                code === 'failed-precondition' ||
                /network|offline|blocked|fetch/i.test(msg)
            );

            if (isTransient) {
                // Quiet neutral dot when offline or blocked by adblockers/shields
                if (seq === this._remoteSeq) {
                    this._setSyncIndicator('', 'Cloud sync paused — saved locally');
                }
            } else {
                if (seq === this._remoteSeq) {
                    this._setSyncIndicator('error', 'Sync issue — saved locally');
                }
            }

            const now = Date.now();
            if (now - this._lastRemoteWarnAt > 60000) {
                this._lastRemoteWarnAt = now;
                handleError(isTransient ? 'Firestore unreachable (saved locally)' : 'Firestore save failed', e);
            }
        } finally {
            if (timeoutId !== null) clearTimeout(timeoutId);
        }
    },

    /* ─── DEBOUNCED SAVE (local now, remote after delay) ─── */
    save() {
        this.saveLocal();
        clearTimeout(State.saveTimeout);
        if (State.user && !State.offlineMode) {
            State.saveTimeout = setTimeout(() => this.saveRemote(), CONFIG.SAVE_DEBOUNCE);
        } else {
            State.saveTimeout = null;
        }
    },

    /* ─── EXPORT ─── */
    export() {
        let url = null;
        let a = null;
        try {
            const snapshot = State.data ? Utils.clone(State.data) : Utils.clone(State.defaults);
            const exportData = {
                exportedAt: new Date().toISOString(),
                appVersion: typeof APP_VERSION !== 'undefined' ? APP_VERSION : '4.3.0',
                schemaVersion: typeof SCHEMA_VERSION !== 'undefined' ? SCHEMA_VERSION : 3,
                data: snapshot
            };

            const safeDate = (Utils.today() || 'export').replace(/[^0-9-]/g, '') || 'export';
            const filename = `focussium-backup-${safeDate}.json`;

            const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
            url = URL.createObjectURL(blob);
            a = document.createElement('a');
            a.href = url;
            a.download = filename;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();

            this._notify('Backup downloaded!');
        } catch (e) {
            handleError('Export failed', e);
            this._notify('Export failed. Try again.');
        } finally {
            if (a && a.parentNode) a.parentNode.removeChild(a);
            if (url) {
                const revokeUrl = url;
                // Delay revoke so browsers finish initiating download before blob is freed
                setTimeout(() => {
                    try { URL.revokeObjectURL(revokeUrl); } catch (_) { /* ignore */ }
                }, 1500);
            }
        }
    },

    _validateImportPayload(json) {
        if (!json || typeof json !== 'object' || Array.isArray(json)) {
            return { ok: false, reason: 'Backup must be a JSON object.' };
        }

        const rawData = (json.data && typeof json.data === 'object' && !Array.isArray(json.data))
            ? json.data
            : json;

        const knownKeys = [
            'tasks', 'lists', 'dumps', 'pomo', 'moods',
            'habits', 'habitConfig', 'settings', 'schemaVersion',
            'totalFocusMinutes', 'totalTasksCompleted', 'games'
        ];
        const hasKnownKey = knownKeys.some(k => Object.prototype.hasOwnProperty.call(rawData, k));
        if (!hasKnownKey) {
            return { ok: false, reason: 'File is not a valid Focussium backup.' };
        }

        const arrayKeys = ['tasks', 'lists', 'dumps', 'pomo', 'habitConfig'];
        for (const key of arrayKeys) {
            if (key in rawData && rawData[key] != null && !Array.isArray(rawData[key])) {
                return { ok: false, reason: `Invalid "${key}" field in backup.` };
            }
        }

        if ('habits' in rawData && rawData.habits != null && (typeof rawData.habits !== 'object' || Array.isArray(rawData.habits))) {
            return { ok: false, reason: 'Invalid "habits" field in backup.' };
        }
        if ('settings' in rawData && rawData.settings != null && (typeof rawData.settings !== 'object' || Array.isArray(rawData.settings))) {
            return { ok: false, reason: 'Invalid "settings" field in backup.' };
        }

        return { ok: true, data: rawData };
    },

    /* ─── IMPORT ─── */
    import(file) {
        if (!file) return;

        if (typeof file.size === 'number' && file.size > this.MAX_IMPORT_BYTES) {
            this._notify('Backup file is too large (max 20 MB).');
            return;
        }

        const reader = new FileReader();
        reader.onerror = () => {
            handleError('Import file read failed', reader.error);
            this._notify('Could not read backup file.');
        };

        reader.onload = (e) => {
            const text = e?.target?.result;
            if (typeof text !== 'string' || !text.trim()) {
                this._notify('Import failed — backup file is empty.');
                return;
            }

            let parsed;
            try {
                parsed = JSON.parse(text);
            } catch (err) {
                handleError('Import JSON parse failed', err);
                this._notify('Import failed — invalid JSON file.');
                return;
            }

            const check = this._validateImportPayload(parsed);
            if (!check.ok) {
                this._notify(check.reason);
                return;
            }

            let validated;
            try {
                validated = State.validate(State.migrate(check.data));
            } catch (err) {
                handleError('Import migration failed', err);
                this._notify('Import failed — could not process backup.');
                return;
            }

            if (!confirm('Replace all current data with imported backup?')) return;

            const previous = State.data ? Utils.clone(State.data) : Utils.clone(State.defaults);
            try {
                State.data = validated;
                const saved = this.saveLocal();
                if (!saved) {
                    State.data = previous;
                    return;
                }

                if (State.user && !State.offlineMode) {
                    clearTimeout(State.saveTimeout);
                    State.saveTimeout = setTimeout(() => this.saveRemote(), CONFIG.SAVE_DEBOUNCE);
                }

                // Re-render all active modules safely
                if (typeof Theme    !== 'undefined' && Theme.apply)      Theme.apply();
                if (typeof Home     !== 'undefined' && Home.render)      Home.render();
                if (typeof Tasks    !== 'undefined' && Tasks.render)     Tasks.render();
                if (typeof Dump     !== 'undefined' && Dump.render)      Dump.render();
                if (typeof Pomo     !== 'undefined' && Pomo.init)        Pomo.init();
                if (typeof Report   !== 'undefined' && Report.render)    Report.render();
                if (typeof Habits   !== 'undefined' && Habits.render)    Habits.render();
                if (typeof Settings !== 'undefined' && Settings.render)  Settings.render();
                if (typeof Level    !== 'undefined' && Level.update)     Level.update();
                if (typeof Nav      !== 'undefined' && Nav.updateBadges) Nav.updateBadges();

                this._notify('Data imported successfully!');
            } catch (err) {
                // Roll back so partial corrupt state is never left behind
                State.data = previous;
                this.saveLocal();
                handleError('Import apply failed — rolled back', err);
                this._notify('Import failed — previous data restored.');
            }
        };

        reader.readAsText(file);
    }
};

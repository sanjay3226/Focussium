/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM — SOUND & AMBIENT AUDIO ENGINE
   Lazy AudioContext unlock, gentle synthesized cues,
   smooth crossfades, and graceful missing-file handling
═══════════════════════════════════════════════════════════ */

const Sound = (() => {
    let ctx = null;
    let delayNode = null;
    let delayGain = null;
    let unlocked = false;

    const ambientTracks = {
        rain:     [{ src: 'sounds/rain.mp3',     weight: 1.0,  audio: null }],
        birds:    [{ src: 'sounds/birds.mp3',    weight: 1.0,  audio: null }],
        exam:     [
            { src: 'sounds/library.mp3', weight: 0.92, audio: null },
            { src: 'sounds/clock.mp3',   weight: 0.24, audio: null }
        ],
        binaural: [{ src: 'sounds/binaural.wav', weight: 0.85, audio: null }],
        fire:     [{ src: 'sounds/fire.mp3',     weight: 1.0,  audio: null }]
    };

    const failedSources = new Set();
    let activeAmbientType = 'none';
    let currentActiveElements = [];
    let fadingOutElements = [];
    let currentMasterVol = 0.4;
    let fadeOutTimer = null;
    let fadeInTimer = null;

    function clampVol(v) {
        return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
    }

    function hardStopElements(elements) {
        elements.forEach(({ audio }) => {
            try {
                audio.pause();
                audio.currentTime = 0;
                audio.volume = 0;
            } catch (e) {}
        });
    }

    function clearTimers() {
        if (fadeOutTimer) { clearInterval(fadeOutTimer); fadeOutTimer = null; }
        if (fadeInTimer)  { clearInterval(fadeInTimer);  fadeInTimer  = null; }
    }

    function markSourceFailed(src) {
        if (!failedSources.has(src)) {
            failedSources.add(src);
            console.warn('Ambient track unavailable:', src);
        }
    }

    function getAudioElement(item) {
        if (failedSources.has(item.src)) return null;
        if (!item.audio) {
            try {
                const audio = new Audio();
                audio.loop = true;
                audio.preload = 'metadata';
                audio.addEventListener('error', () => {
                    markSourceFailed(item.src);
                    currentActiveElements = currentActiveElements.filter(el => el.item.src !== item.src);
                    try { audio.pause(); } catch (e) {}
                });
                audio.src = item.src;
                item.audio = audio;
            } catch (e) {
                markSourceFailed(item.src);
                return null;
            }
        }
        return item.audio;
    }

    function fadeOutElements(elements, fadeMs = 360) {
        // Immediately stop any prior in-flight fade-out so tracks can never leak on rapid switching
        if (fadeOutTimer) { clearInterval(fadeOutTimer); fadeOutTimer = null; }
        if (fadingOutElements.length) {
            const incomingSet = new Set(elements.map(e => e.audio));
            const stale = fadingOutElements.filter(e => !incomingSet.has(e.audio));
            hardStopElements(stale);
            fadingOutElements = [];
        }
        if (!elements.length) return;

        fadingOutElements = elements;
        const snapshots = elements.map(entry => ({
            audio: entry.audio,
            startVol: (() => {
                try { return clampVol(entry.audio.volume); } catch (e) { return 0; }
            })()
        }));

        const steps = 12;
        const stepMs = Math.max(16, Math.round(fadeMs / steps));
        let step = 0;

        fadeOutTimer = setInterval(() => {
            step++;
            const factor = Math.max(0, 1 - step / steps);
            snapshots.forEach(({ audio, startVol }) => {
                try { audio.volume = clampVol(startVol * factor); } catch (e) {}
            });

            if (step >= steps) {
                clearInterval(fadeOutTimer);
                fadeOutTimer = null;
                fadingOutElements = [];
                hardStopElements(snapshots);
            }
        }, stepMs);
    }

    function stopAllAmbient(fadeMs = 360) {
        if (fadeInTimer) { clearInterval(fadeInTimer); fadeInTimer = null; }
        const outgoing = [...currentActiveElements];
        currentActiveElements = [];
        activeAmbientType = 'none';
        fadeOutElements(outgoing, fadeMs);
    }

    /** Lazy AudioContext creation — only called inside user-triggered SFX paths */
    function getContext() {
        if (!ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            try {
                ctx = new AC();
            } catch (e) {
                return null;
            }
        }
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        return ctx;
    }

    function bindUnlockListener() {
        if (unlocked || typeof document === 'undefined') return;
        const unlock = () => {
            unlocked = true;
            if (ctx && ctx.state === 'suspended') {
                ctx.resume().catch(() => {});
            }
            document.removeEventListener('pointerdown', unlock, true);
            document.removeEventListener('keydown', unlock, true);
        };
        document.addEventListener('pointerdown', unlock, true);
        document.addEventListener('keydown', unlock, true);
    }
    bindUnlockListener();

    function setupDelay(c) {
        if (!delayNode) {
            delayNode = c.createDelay(1.0);
            delayGain = c.createGain();
            delayNode.delayTime.value = 0.16;
            delayGain.gain.value = 0.22;
            delayNode.connect(delayGain);
            delayGain.connect(delayNode);
            delayNode.connect(c.destination);
        }
    }

    function synth({
        freq,
        dur,
        vol = 0.08,
        type = 'sine',
        modFreq = 0,
        modAmt = 0,
        delay = 0,
        useDelay = false,
        decayType = 'expo',
        pitchSweep = 0
    }) {
        try {
            const c = getContext();
            if (!c || c.state === 'closed') return;

            const now = c.currentTime + delay;
            const osc = c.createOscillator();
            const gain = c.createGain();

            osc.type = type;
            osc.frequency.setValueAtTime(freq, now);

            if (pitchSweep > 0) {
                osc.frequency.exponentialRampToValueAtTime(pitchSweep, now + dur);
            }

            if (modFreq > 0 && modAmt > 0) {
                const modulator = c.createOscillator();
                const modGain = c.createGain();
                modulator.type = 'sine';
                modulator.frequency.value = modFreq;
                modGain.gain.value = modAmt;
                modulator.connect(modGain);
                modGain.connect(osc.frequency);
                modulator.start(now);
                modulator.stop(now + dur);
            }

            osc.connect(gain);
            gain.connect(c.destination);
            if (useDelay) {
                setupDelay(c);
                gain.connect(delayNode);
            }

            const safeVol = clampVol(vol);
            gain.gain.setValueAtTime(safeVol, now);
            if (decayType === 'linear') {
                gain.gain.linearRampToValueAtTime(0.0, now + dur);
            } else {
                gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
            }

            osc.start(now);
            osc.stop(now + dur);
        } catch (e) {
            // Silent fallback when audio hardware/autoplay blocks playback
        }
    }

    function play(fn) {
        if (typeof State !== 'undefined' && State.data?.settings?.sound === false) return;
        if (ctx && ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        fn();
    }

    function getPalette() {
        return (typeof State !== 'undefined' && State.data?.settings?.soundPalette) || 'zen';
    }

    return {
        startAmbient(type, vol = 0.4) {
            try {
                // Backward-compatibility aliases
                if (type === 'waves') type = 'birds';
                if (type === 'brown') type = 'exam';

                currentMasterVol = clampVol(vol);

                const allPlaying = currentActiveElements.length > 0 && currentActiveElements.every(({ audio }) => !audio.paused);
                if (activeAmbientType === type && allPlaying) {
                    this.setAmbientVolume(currentMasterVol);
                    return;
                }

                // Crossfade: fade out outgoing while fading in incoming
                const outgoing = [...currentActiveElements];
                currentActiveElements = [];
                clearTimers();

                if (type === 'none' || !ambientTracks[type]) {
                    activeAmbientType = 'none';
                    fadeOutElements(outgoing, 360);
                    return;
                }

                fadeOutElements(outgoing, 380);
                activeAmbientType = type;

                const incoming = [];
                ambientTracks[type].forEach(item => {
                    const audio = getAudioElement(item);
                    if (!audio) return;

                    try { audio.volume = 0; } catch (e) {}
                    const entry = { audio, item };
                    incoming.push(entry);

                    const p = audio.play();
                    if (p && typeof p.catch === 'function') {
                        p.catch(err => {
                            if (err && err.name === 'NotSupportedError') {
                                markSourceFailed(item.src);
                            }
                            currentActiveElements = currentActiveElements.filter(el => el !== entry);
                        });
                    }
                });

                currentActiveElements = incoming;
                if (!incoming.length) {
                    activeAmbientType = 'none';
                    return;
                }

                const steps = 16;
                const stepMs = Math.max(16, Math.round(420 / steps));
                let step = 0;

                fadeInTimer = setInterval(() => {
                    step++;
                    const factor = Math.min(1, step / steps);
                    incoming.forEach(({ audio, item }) => {
                        if (!currentActiveElements.some(el => el.audio === audio)) return;
                        try {
                            audio.volume = clampVol(currentMasterVol * item.weight * factor);
                        } catch (e) {}
                    });
                    if (step >= steps) {
                        clearInterval(fadeInTimer);
                        fadeInTimer = null;
                    }
                }, stepMs);
            } catch (e) {
                activeAmbientType = 'none';
            }
        },

        stopAmbient() {
            stopAllAmbient(380);
        },

        setAmbientVolume(vol) {
            currentMasterVol = clampVol(vol);
            if (fadeInTimer) return; // fade loop reads currentMasterVol smoothly
            try {
                currentActiveElements.forEach(({ audio, item }) => {
                    audio.volume = clampVol(currentMasterVol * item.weight);
                });
            } catch (e) {}
        },

        getActiveAmbient() {
            return activeAmbientType;
        },

        click() {
            play(() => {
                if (getPalette() === 'retro') {
                    synth({ freq: 980, pitchSweep: 280, dur: 0.04, vol: 0.08, type: 'triangle', decayType: 'linear' });
                } else {
                    synth({ freq: 480, pitchSweep: 190, dur: 0.035, vol: 0.12, type: 'sine', decayType: 'linear' });
                }
            });
        },

        nav() {
            play(() => {
                if (getPalette() === 'retro') {
                    synth({ freq: 320, pitchSweep: 640, dur: 0.05, vol: 0.07, type: 'square', decayType: 'linear' });
                } else {
                    synth({ freq: 587, dur: 0.11, vol: 0.06, type: 'sine', modFreq: 1174, modAmt: 80 });
                    synth({ freq: 784, dur: 0.14, vol: 0.05, type: 'sine', modFreq: 1568, modAmt: 90, delay: 0.035 });
                }
            });
        },

        success() {
            play(() => {
                if (getPalette() === 'retro') {
                    synth({ freq: 440, dur: 0.05, vol: 0.08, type: 'square' });
                    synth({ freq: 554, dur: 0.05, vol: 0.08, type: 'square', delay: 0.04 });
                    synth({ freq: 659, dur: 0.12, vol: 0.09, type: 'square', delay: 0.08 });
                } else {
                    [523, 659, 784].forEach((f, i) => {
                        synth({
                            freq: f,
                            dur: 0.34 + i * 0.04,
                            vol: 0.09,
                            type: 'sine',
                            modFreq: f * 2,
                            modAmt: 70,
                            delay: i * 0.05,
                            useDelay: true
                        });
                    });
                }
            });
        },

        delete() {
            play(() => {
                if (getPalette() === 'retro') {
                    synth({ freq: 620, pitchSweep: 110, dur: 0.11, vol: 0.08, type: 'sawtooth', decayType: 'linear' });
                } else {
                    synth({ freq: 340, pitchSweep: 140, dur: 0.12, vol: 0.11, type: 'sine', decayType: 'linear' });
                }
            });
        },

        open() {
            play(() => {
                if (getPalette() === 'retro') {
                    synth({ freq: 420, pitchSweep: 760, dur: 0.08, vol: 0.08, type: 'triangle', decayType: 'linear' });
                } else {
                    synth({ freq: 320, pitchSweep: 460, dur: 0.12, vol: 0.09, type: 'sine', decayType: 'linear' });
                }
            });
        },

        close() {
            play(() => {
                if (getPalette() === 'retro') {
                    synth({ freq: 740, pitchSweep: 380, dur: 0.08, vol: 0.08, type: 'triangle', decayType: 'linear' });
                } else {
                    synth({ freq: 460, pitchSweep: 310, dur: 0.12, vol: 0.09, type: 'sine', decayType: 'linear' });
                }
            });
        },

        toggle() {
            play(() => {
                if (getPalette() === 'retro') {
                    synth({ freq: 560, pitchSweep: 800, dur: 0.045, vol: 0.08, type: 'square' });
                } else {
                    synth({ freq: 392, dur: 0.07, vol: 0.08, type: 'sine', modFreq: 784, modAmt: 50 });
                    synth({ freq: 523, dur: 0.09, vol: 0.06, type: 'sine', modFreq: 1046, modAmt: 60, delay: 0.025 });
                }
            });
        },

        timerStart() {
            play(() => {
                if (getPalette() === 'retro') {
                    synth({ freq: 880, dur: 0.07, vol: 0.09, type: 'square' });
                    synth({ freq: 1174, dur: 0.18, vol: 0.10, type: 'square', delay: 0.05 });
                } else {
                    synth({ freq: 220, dur: 1.5, vol: 0.20, type: 'sine', useDelay: true });
                    synth({ freq: 330, dur: 1.2, vol: 0.12, type: 'sine', modFreq: 660, modAmt: 22, useDelay: true, delay: 0.03 });
                }
            });
        },

        timerDone() {
            play(() => {
                if (getPalette() === 'retro') {
                    [523, 659, 784, 1047].forEach((f, i) => {
                        synth({ freq: f, dur: 0.06, vol: 0.09, type: 'square', delay: i * 0.055 });
                    });
                    synth({ freq: 1047, dur: 0.35, vol: 0.11, type: 'square', delay: 0.24, useDelay: true });
                } else {
                    [523, 659, 784, 1047].forEach((f, i) => {
                        synth({
                            freq: f,
                            dur: 1.3,
                            vol: 0.12,
                            type: 'sine',
                            modFreq: f * 2,
                            modAmt: 55,
                            delay: i * 0.09,
                            useDelay: true
                        });
                    });
                }
            });
        },

        breakStart() {
            play(() => {
                if (getPalette() === 'retro') {
                    synth({ freq: 720, pitchSweep: 392, dur: 0.18, vol: 0.09, type: 'triangle', decayType: 'linear' });
                } else {
                    synth({ freq: 220, dur: 1.4, vol: 0.16, type: 'sine', useDelay: true });
                    synth({ freq: 440, dur: 1.0, vol: 0.09, type: 'sine', modFreq: 880, modAmt: 28, useDelay: true, delay: 0.03 });
                }
            });
        },

        levelUp() {
            play(() => {
                if (getPalette() === 'retro') {
                    [392, 523, 659, 784, 1047].forEach((f, i) => {
                        synth({ freq: f, dur: 0.055, vol: 0.09, type: 'square', delay: i * 0.045 });
                    });
                } else {
                    [392, 494, 587, 784].forEach((f, i) => {
                        synth({ freq: f, dur: 0.85, vol: 0.10, type: 'sine', delay: i * 0.06, useDelay: true });
                    });
                }
            });
        }
    };
})();

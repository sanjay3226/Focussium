/* ═══════════════════════════════════════════════════════════
   FOCUSSIUM — QUOTES & FOCUS NOTES
   Curated stoic, craft, and attention notes (compact, calm)
═══════════════════════════════════════════════════════════ */

const QUOTES_COLLECTION = [
    /* ─── STOICISM & COMPOSURE ─── */
    { text: "You have power over your mind, not outside events.", author: "Marcus Aurelius", cat: "Stoic" },
    { text: "We suffer more often in imagination than in reality.", author: "Seneca", cat: "Stoic" },
    { text: "It is not that we have a short time to live, but that we waste a lot of it.", author: "Seneca", cat: "Stoic" },
    { text: "First say to yourself what you would be; then do what you have to do.", author: "Epictetus", cat: "Stoic" },
    { text: "Waste no more time arguing what a good person should be. Be one.", author: "Marcus Aurelius", cat: "Stoic" },
    { text: "The impediment to action advances action. What stands in the way becomes the way.", author: "Marcus Aurelius", cat: "Stoic" },
    { text: "No one is free who is not master of himself.", author: "Epictetus", cat: "Stoic" },
    { text: "If you accomplish something good with hard work, the labor passes quickly, but the good endures.", author: "Musonius Rufus", cat: "Stoic" },
    { text: "The soul becomes dyed with the color of its thoughts.", author: "Marcus Aurelius", cat: "Stoic" },
    { text: "He who has a why to live can bear almost any how.", author: "Viktor Frankl", cat: "Stoic" },
    { text: "It is not things themselves that disturb us, but our judgments about them.", author: "Epictetus", cat: "Stoic" },
    { text: "Begin at once to live, and count each separate day as a separate life.", author: "Seneca", cat: "Stoic" },

    /* ─── ATTENTION & DEEP WORK ─── */
    { text: "Clarity about what matters provides clarity about what does not.", author: "Cal Newport", cat: "Focus" },
    { text: "All of humanity's problems stem from our inability to sit quietly in a room alone.", author: "Blaise Pascal", cat: "Focus" },
    { text: "How we spend our days is, of course, how we spend our lives.", author: "Annie Dillard", cat: "Craft" },
    { text: "My experience is what I agree to attend to.", author: "William James", cat: "Focus" },
    { text: "Attention is the rarest and purest form of generosity.", author: "Simone Weil", cat: "Focus" },
    { text: "Focus is a matter of deciding what things you are not going to do.", author: "John Carmack", cat: "Focus" },
    { text: "Your mind is for having ideas, not holding them.", author: "David Allen", cat: "Clarity" },
    { text: "If you do not prioritize your life, someone else will.", author: "Greg McKeown", cat: "Clarity" },
    { text: "The ability to simplify means to eliminate the unnecessary so that the necessary may speak.", author: "Hans Hofmann", cat: "Clarity" },
    { text: "Less, but better.", author: "Dieter Rams", cat: "Craft" },
    { text: "Simplicity is prerequisite for reliability.", author: "Edsger Dijkstra", cat: "Craft" },
    { text: "Almost everything will work again if you unplug it for a few minutes, including you.", author: "Anne Lamott", cat: "Rest" },

    /* ─── CRAFT, SYSTEMS & PATIENCE ─── */
    { text: "You do not rise to the level of your goals. You fall to the level of your systems.", author: "James Clear", cat: "Systems" },
    { text: "We are what we repeatedly do. Excellence, then, is not an act, but a habit.", author: "Will Durant", cat: "Systems" },
    { text: "The man who moves a mountain begins by carrying away small stones.", author: "Confucius", cat: "Patience" },
    { text: "Do nothing that is of no use.", author: "Miyamoto Musashi", cat: "Craft" },
    { text: "Step by step walk the thousand-mile road.", author: "Miyamoto Musashi", cat: "Patience" },
    { text: "It is not a daily increase, but a daily decrease. Hack away at the unessential.", author: "Bruce Lee", cat: "Clarity" },
    { text: "Silence is a source of great strength.", author: "Lao Tzu", cat: "Stillness" },
    { text: "Nature does not hurry, yet everything is accomplished.", author: "Lao Tzu", cat: "Stillness" },
    { text: "A room without clutter lets the mind settle on one thing.", author: "Zen Proverb", cat: "Stillness" },
    { text: "Impatience with actions, patience with results.", author: "Naval Ravikant", cat: "Patience" },
    { text: "The first principle is that you must not fool yourself — and you are the easiest person to fool.", author: "Richard Feynman", cat: "Clarity" },
    { text: "Patience is not passive; on the contrary, it is active strength.", author: "Edward G. Bulwer-Lytton", cat: "Patience" },
    { text: "The quiet work done when no one is watching sets the standard for everything else.", author: "Anonymous", cat: "Craft" },
    { text: "Amateurs wait for inspiration. The rest of us just get up and go to work.", author: "Chuck Close", cat: "Craft" },
    { text: "Do not seek perfection in the first draft. Seek honesty and momentum.", author: "Donald Knuth", cat: "Craft" },
    { text: "The best time to simplify a schedule is before it fills up.", author: "Henry David Thoreau", cat: "Clarity" },
    { text: "Read slowly, think carefully, finish what you start.", author: "Seneca", cat: "Craft" },
    { text: "Small, repeated effort outlasts bursts of intensity.", author: "Aristotle", cat: "Systems" },
    { text: "Keep a few honest promises to yourself each day.", author: "Epictetus", cat: "Systems" },
    { text: "Calm is a competitive advantage in a noisy room.", author: "Anonymous", cat: "Stillness" }
];

/* ─── CONTEXTUAL FOCUS NOTES ─── */
const AI_INSIGHTS_COLLECTION = [
    {
        tag: "Morning",
        text: "Protect the first quiet hour for your hardest task before opening messages or feeds.",
        author: "Focus Note"
    },
    {
        tag: "Deep Work",
        text: "Every context switch leaves attention residue. Finish one block before checking the next.",
        author: "Focus Note"
    },
    {
        tag: "Friction",
        text: "Motivation usually arrives after the first five minutes. Lower the barrier to starting.",
        author: "Focus Note"
    },
    {
        tag: "Leverage",
        text: "The task you keep postponing is often the single item that moves the day forward.",
        author: "Focus Note"
    },
    {
        tag: "Consistency",
        text: "Missing one day is noise. Returning the next day keeps the routine intact.",
        author: "Focus Note"
    },
    {
        tag: "Pacing",
        text: "Work in deliberate intervals, then step away from the screen for a real reset.",
        author: "Focus Note"
    },
    {
        tag: "Subtraction",
        text: "A shorter list finished cleanly beats an ambitious list carried into tomorrow.",
        author: "Focus Note"
    },
    {
        tag: "Evening",
        text: "Close open loops on paper before bed so your mind can stop rehearsing tomorrow.",
        author: "Focus Note"
    },
    {
        tag: "Late Hours",
        text: "Quiet hours are useful for wrapping up, not borrowing energy from tomorrow's sleep.",
        author: "Focus Note"
    }
];

const Quotes = {
    _currentIndex: -1,
    _isInsight: false,
    _cycleTimer: null,

    /** Deterministic daily quote based on day of year */
    getTodayQuote() {
        const now = new Date();
        const start = new Date(now.getFullYear(), 0, 0);
        const dayOfYear = Math.floor((now - start) / 86400000);
        return QUOTES_COLLECTION[dayOfYear % QUOTES_COLLECTION.length];
    },

    /** Contextual focus note based on local hour */
    getAdaptiveInsight() {
        const hour = new Date().getHours();
        if (hour >= 5 && hour < 11)  return AI_INSIGHTS_COLLECTION[0];
        if (hour >= 11 && hour < 14) return AI_INSIGHTS_COLLECTION[1];
        if (hour >= 14 && hour < 18) return AI_INSIGHTS_COLLECTION[3];
        if (hour >= 18 && hour < 22) return AI_INSIGHTS_COLLECTION[7];
        if (hour >= 22 || hour < 5)  return AI_INSIGHTS_COLLECTION[8];
        return AI_INSIGHTS_COLLECTION[2];
    },

    /** Random stoic quote for reports and export studio */
    getRandomStoic() {
        const stoics = QUOTES_COLLECTION.filter(q => q.cat === 'Stoic');
        return stoics[Math.floor(Math.random() * stoics.length)];
    },

    /** Random general quote */
    getRandom() {
        return QUOTES_COLLECTION[Math.floor(Math.random() * QUOTES_COLLECTION.length)];
    },

    /** Cycle to next quote or focus note */
    next() {
        const card   = document.getElementById('dailyQuoteCard');
        const text   = document.getElementById('dailyQuoteText');
        const author = document.getElementById('dailyQuoteAuthor');
        const tag    = document.getElementById('quoteTag');

        if (!card || !text || !author) return;
        if (typeof Sound !== 'undefined' && Sound.click) Sound.click();

        text.classList.add('quote-fade-out');
        author.classList.add('quote-fade-out');

        if (this._cycleTimer) clearTimeout(this._cycleTimer);
        this._cycleTimer = setTimeout(() => {
            this._isInsight = !this._isInsight;

            let item;
            if (this._isInsight) {
                const n = AI_INSIGHTS_COLLECTION[Math.floor(Math.random() * AI_INSIGHTS_COLLECTION.length)];
                item = { text: n.text, author: n.author, tag: n.tag || 'Note' };
            } else {
                this._currentIndex = this._currentIndex === -1
                    ? Math.floor(Math.random() * QUOTES_COLLECTION.length)
                    : (this._currentIndex + 1) % QUOTES_COLLECTION.length;
                const q = QUOTES_COLLECTION[this._currentIndex];
                item = { text: q.text, author: q.author, tag: q.cat || 'Note' };
            }

            text.textContent = `"${item.text}"`;
            author.textContent = `— ${item.author}`;
            if (tag) tag.textContent = item.tag;

            text.classList.remove('quote-fade-out');
            author.classList.remove('quote-fade-out');
        }, 140);
    },

    render() {
        const card    = document.getElementById('dailyQuoteCard');
        const text    = document.getElementById('dailyQuoteText');
        const author  = document.getElementById('dailyQuoteAuthor');
        const sparkle = document.getElementById('quoteSparkleIcon');
        const tag     = document.getElementById('quoteTag');

        if (!card || !text || !author) return;

        const q = this.getTodayQuote();
        text.textContent = `"${q.text}"`;
        author.textContent = `— ${q.author}`;
        if (tag) tag.textContent = q.cat || 'Note';
        if (sparkle) sparkle.innerHTML = '';

        card.style.display = 'flex';
    }
};

/**
 * Focussium — Calm Architectural Canvas (Dark Theme)
 * Ultra-subtle static dot grid rendered once per resize (0 animation loop, ~0 CPU).
 * Opt-in: only renders if a #threeJsBg container exists in the DOM.
 */

(function () {
    var canvas = null;
    var resizeBound = false;
    var enabled = true;

    function drawStaticGrid(container) {
        if (!enabled || !container) return;

        var width = window.innerWidth;
        var height = window.innerHeight;
        var dpr = Math.min(window.devicePixelRatio || 1, 2);

        if (!canvas || !canvas.parentNode) {
            container.innerHTML = '';
            canvas = document.createElement('canvas');
            canvas.setAttribute('aria-hidden', 'true');
            canvas.style.display = 'block';
            canvas.style.width = '100%';
            canvas.style.height = '100%';
            canvas.style.pointerEvents = 'none';
            container.appendChild(canvas);
        }

        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);

        var ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        /* Faint architectural dot rhythm — warm chalk on charcoal-ink */
        var step = width < 768 ? 32 : 40;
        ctx.fillStyle = 'rgba(244, 243, 239, 0.045)';

        for (var y = step / 2; y < height; y += step) {
            for (var x = step / 2; x < width; x += step) {
                ctx.fillRect(x, y, 1, 1);
            }
        }
    }

    window.stopThreeBg = function () {
        enabled = false;
        var container = document.getElementById('threeJsBg');
        if (container) container.innerHTML = '';
        canvas = null;
    };

    window.initThreeBg = function () {
        var container = document.getElementById('threeJsBg');
        if (!container) return;

        enabled = true;
        drawStaticGrid(container);

        if (!resizeBound) {
            resizeBound = true;
            var timer = null;
            window.addEventListener('resize', function () {
                if (!enabled) return;
                clearTimeout(timer);
                timer = setTimeout(function () {
                    var el = document.getElementById('threeJsBg');
                    if (el) drawStaticGrid(el);
                }, 150);
            });
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', window.initThreeBg);
    } else {
        window.initThreeBg();
    }
})();

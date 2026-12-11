/* v11 TITLE SEQUENCE
   The nine letters of "RYO STUDIO" are nine films. One reel runs behind the wordmark; the letters are
   windows cut into the dark, and each letter owns one segment of the reel. A small monitor shows the
   whole frame. On scroll the monitor floods the screen, the wordmark stays as an outline, the gate closes. */
(function () {
    'use strict';
    var sec = document.getElementById('hero');
    if (!sec || !sec.classList.contains('ttl')) return;
    var q = function (s) { return sec.querySelector(s); };
    var dataEl = document.getElementById('titleReel');
    var pin = q('.ttl-pin'), film = q('.ttl-film'), cv = q('.ttl-canvas'), word = q('.ttl-word'), hits = q('.ttl-hits'), segs = q('.ttl-segs');
    var mon = q('.ttl-mon'), topEl = q('.ttl-top'), foot = q('.ttl-foot'), slotD = q('.ttl-monslot--d'), slotM = q('.ttl-monslot--m');
    if (!dataEl || !pin || !film || !cv || !cv.getContext || !word || !hits || !segs || !mon || !slotD || !slotM) return;
    var DATA;
    try { DATA = JSON.parse(dataEl.textContent); } catch (e) { return; }
    var WORKS = DATA.works || [], N = WORKS.length, SEG = DATA.seg || 2.5;
    if (!N) return;

    var LINE1 = 3;                                   // letters on the first line ("RYO")
    var LS = -0.012, GAP = 0.075, LEAD = 0.78, DESC = 0.03;   // letter-spacing, gap between the two lines, baseline distance, room under the baseline (em)
    var PAD = 10;                                    // canvas bleed around the word block (px) — room for the outlines
    var FAMILY = "Kanit, 'Arial Black', Impact, sans-serif";
    var FPS = 24;
    var ctx = cv.getContext('2d');
    var mq = function (s) { return !!(window.matchMedia && window.matchMedia(s).matches); };
    var reduce = mq('(prefers-reduced-motion: reduce)');
    var stat = reduce;                               // static: nothing pinned, nothing floods, nothing autoplays
    var saveData = !!(navigator.connection && navigator.connection.saveData);
    var noop = function () {};
    var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
    var smooth = function (t) { return t * t * (3 - 2 * t); };
    var easeIO = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
    var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
    var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
    var isEn = function () { return document.documentElement.lang === 'en'; };

    var monNo = q('.ttl-mon-no'), monTitle = q('.ttl-mon-title'), monSub = q('.ttl-mon-sub'), monTag = q('.ttl-mon-tag');
    var monGo = q('.ttl-mon-go'), monGoLabel = monGo ? monGo.querySelector('span') : null, monOpen = q('.ttl-mon-open'), monTc = q('.ttl-mon-tc');
    var GO = {
        yt: ['本編を観る', 'WATCH THE FILM'],
        premiere: ['試写室で観る', 'TO THE SCREENING ROOM'],
        journey: ['FILM JOURNEY で観る', 'IN THE FILM JOURNEY']
    };

    var adv = [], cap = 0.7, w1 = 2, w2 = 3.5;
    var PW = 0, PH = 0, fs = 100, bw = 0, bh = 0, mobile = false, dpr = 1;
    var boxes = [], dock = { x: 0, y: 0, w: 0, h: 0 }, wordOff = { x: 0, y: 0 };
    var active = -1, holdIdx = -1, dirty = true, running = false, inView = true, raf = 0, useVfc = false;
    var pSm = 0, pLast = -1, flood = { e: 0, fill: 1, line: 0.26 };
    var introT0 = 0, introDone = false, lastT = -1, lastTc = '', ambAt = 0, pendingSeek = -1, tickAt = 0;
    var par = { x: 0, y: 0, tx: 0, ty: 0 };          // pointer parallax (−1…1)
    var segLis = [], hitBtns = [];

    var poster = new Image();
    poster.decoding = 'async';
    poster.onload = function () { dirty = true; if (!running) draw(); };
    poster.src = DATA.poster;

    /* ---------- build the index + the letter hit areas ---------- */
    WORKS.forEach(function (w, i) {
        var li = document.createElement('li'), b = document.createElement('button');
        b.type = 'button'; b.setAttribute('data-i', i); b.setAttribute('aria-label', w.l + ' — ' + w.jp);
        b.innerHTML = '<b></b><i></i>'; b.firstChild.textContent = w.l;
        li.appendChild(b); segs.appendChild(li); segLis.push(li);
        var h = document.createElement('button');
        h.type = 'button'; h.tabIndex = -1; h.setAttribute('data-i', i); h.setAttribute('data-cursor', 'open');
        hits.appendChild(h); hitBtns.push(h);
    });

    /* ---------- metrics + layout ---------- */
    function measure() {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.font = '900 100px ' + FAMILY;
        adv = WORKS.map(function (w) { return ctx.measureText(w.l).width / 100; });
        var m = ctx.measureText('H');
        cap = (m.actualBoundingBoxAscent > 20 ? m.actualBoundingBoxAscent : 70) / 100;
        LEAD = cap + GAP;
        w1 = 0; w2 = 0;
        adv.forEach(function (a, i) { if (i < LINE1) w1 += a; else w2 += a; });
        w1 += LS * (LINE1 - 1); w2 += LS * (N - LINE1 - 1);
    }

    function layout() {
        var pr = pin.getBoundingClientRect();
        PW = pr.width; PH = pin.clientHeight || pr.height;
        mobile = PW <= 820;
        var cs = getComputedStyle(pin);
        var padL = parseFloat(cs.paddingLeft) || 0, padR = parseFloat(cs.paddingRight) || 0, padT = parseFloat(cs.paddingTop) || 0;
        var wide = Math.max(w1, w2), f = (PW - padL - padR) / wide;
        if (!mobile) {
            // everything else on the screen keeps its natural height; the wordmark takes what is left
            var avail = (stat ? Math.max(PH, window.innerHeight) : PH) - padT - topEl.offsetHeight - segs.offsetHeight - foot.offsetHeight - 62;
            f = Math.min(f, avail / (cap + LEAD + DESC));
        }
        fs = Math.max(54, Math.min(f, 430));
        bw = Math.ceil(wide * fs); bh = Math.ceil((cap + LEAD + DESC) * fs);
        pin.style.setProperty('--fs', fs.toFixed(1) + 'px');
        pin.style.setProperty('--bw', bw + 'px');
        pin.style.setProperty('--bh', bh + 'px');

        boxes = [];
        var x = 0, i;
        for (i = 0; i < N; i++) {
            if (i === LINE1) x = 0;
            var base = cap * fs + (i < LINE1 ? 0 : LEAD * fs);
            boxes.push({ x: x, base: base, top: base - cap * fs, w: adv[i] * fs, h: cap * fs });
            x += (adv[i] + LS) * fs;
        }
        hitBtns.forEach(function (h, k) {
            var b = boxes[k];
            h.style.left = b.x + 'px'; h.style.top = b.top + 'px'; h.style.width = b.w + 'px'; h.style.height = b.h + 'px';
        });

        // the monitor docks beside "RYO" (desktop) or in its own slot under the index (phone)
        var showMon = true;
        if (!mobile) {
            var free = bw - w1 * fs - 0.075 * fs, mh = cap * fs, mw = mh * 16 / 9;
            if (mw > free) { mw = Math.max(0, free); mh = mw * 9 / 16; }
            showMon = mw >= 170;
            slotD.style.width = mw + 'px'; slotD.style.height = mh + 'px';
        }
        sec.classList.toggle('no-mon', !showMon);

        dpr = Math.min(window.devicePixelRatio || 1, mobile ? 2 : 1.5);
        var cw = Math.round((bw + PAD * 2) * dpr), ch = Math.round((bh + PAD * 2) * dpr);
        if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }

        var p2 = pin.getBoundingClientRect(), wr = word.getBoundingClientRect(), sr = (mobile ? slotM : slotD).getBoundingClientRect();
        wordOff = { x: wr.left - p2.left, y: wr.top - p2.top };
        dock = { x: sr.left - p2.left, y: sr.top - p2.top, w: sr.width, h: sr.height };
        mon.style.left = dock.x + 'px'; mon.style.top = dock.y + 'px'; mon.style.width = dock.w + 'px'; mon.style.height = dock.h + 'px';
        pin.style.setProperty('--mx', dock.x + 'px'); pin.style.setProperty('--my', dock.y + 'px');
        pin.style.setProperty('--mw', dock.w + 'px'); pin.style.setProperty('--mh', dock.h + 'px');
        pLast = -1; dirty = true;
        applyFlood(pSm);
    }

    /* ---------- scroll: the monitor floods the screen, then the gate closes ---------- */
    function progress() {
        if (stat || mobile) return 0;
        var r = sec.getBoundingClientRect(), range = r.height - PH;
        return range > 1 ? clamp(-r.top / range) : 0;
    }

    function applyFlood(p) {
        var e = easeIO(clamp(p / 0.5));
        var ui = 1 - smooth(clamp(p / 0.13));
        flood.e = e;
        flood.fill = 1 - smooth(clamp((p - 0.08) / 0.3));
        flood.line = (0.26 + 0.66 * smooth(clamp((p - 0.05) / 0.3))) * (1 - smooth(clamp((p - 0.76) / 0.12)));
        var card = smooth(clamp((p - 0.42) / 0.12)) * (1 - smooth(clamp((p - 0.76) / 0.1)));
        var gate = smooth(clamp((p - 0.72) / 0.28));
        var k = 1 - e;
        film.style.left = (dock.x * k) + 'px';
        film.style.top = (dock.y * k) + 'px';
        film.style.width = (dock.w + (PW - dock.w) * e) + 'px';
        film.style.height = (dock.h + (PH - dock.h) * e) + 'px';
        film.style.borderRadius = (12 * k) + 'px';
        pin.style.setProperty('--ui', ui.toFixed(3));
        pin.style.setProperty('--card', card.toFixed(3));
        pin.style.setProperty('--gate', gate.toFixed(4));
        pin.style.setProperty('--gline', (1 - smooth(clamp((p - 0.93) / 0.07))).toFixed(3));
        pin.style.setProperty('--scrim', (e * 0.92).toFixed(3));
        sec.classList.toggle('is-flood', ui < 0.02);
    }

    /* ---------- drawing ---------- */
    function pictureSource() {
        if (film.readyState >= 2 && film.videoWidth) return { el: film, w: film.videoWidth, h: film.videoHeight };
        if (poster.complete && poster.naturalWidth) return { el: poster, w: poster.naturalWidth, h: poster.naturalHeight };
        return null;
    }

    function drawPicture(src) {
        // rest: the film covers the word block (plus a margin for the parallax);
        // flood: it covers the whole pin, exactly like the monitor does, so the two become one picture
        var over = 1.07, bwP = bw + PAD * 2, bhP = bh + PAD * 2;
        var s0 = Math.max(bwP / src.w, bhP / src.h) * over, w0 = src.w * s0, h0 = src.h * s0;
        var x0 = -PAD + (bwP - w0) / 2 - par.x * (w0 - bwP) * 0.5, y0 = -PAD + (bhP - h0) / 2 - par.y * (h0 - bhP) * 0.5;
        var s1 = Math.max(PW / src.w, PH / src.h), w1p = src.w * s1, h1p = src.h * s1;
        var x1 = -wordOff.x + (PW - w1p) / 2, y1 = -wordOff.y + (PH - h1p) / 2;
        var e = flood.e;
        ctx.drawImage(src.el, x0 + (x1 - x0) * e, y0 + (y1 - y0) * e, w0 + (w1p - w0) * e, h0 + (h1p - h0) * e);
    }

    function draw() {
        if (!boxes.length) return;
        var i, now = performance.now(), k = [], moving = false;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.setTransform(dpr, 0, 0, dpr, PAD * dpr, PAD * dpr);          // origin = the word block's top-left corner
        ctx.font = '900 ' + fs.toFixed(2) + 'px ' + FAMILY;
        ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
        for (i = 0; i < N; i++) {
            var kk = (introDone || stat) ? 1 : (introT0 ? easeOut(clamp((now - introT0 - i * 75) / 760)) : 0);
            k.push(kk); if (kk < 1) moving = true;
        }
        if (!introDone && introT0 && !moving) introDone = true;

        if (flood.fill > 0.004) {
            // 1) the letters are the mask
            ctx.fillStyle = '#fff';
            for (i = 0; i < N; i++) {
                ctx.globalAlpha = k[i] * flood.fill;
                ctx.fillText(WORKS[i].l, boxes[i].x, boxes[i].base + (1 - k[i]) * fs * 0.14);
            }
            ctx.globalAlpha = 1;
            // 2) the film shows only through them
            ctx.globalCompositeOperation = 'source-in';
            var src = pictureSource();
            if (src) drawPicture(src);
            else {
                var g = ctx.createLinearGradient(0, 0, bw, bh);
                g.addColorStop(0, '#5a3f12'); g.addColorStop(0.5, '#c9a04e'); g.addColorStop(1, '#3a2c14');
                ctx.fillStyle = g; ctx.fillRect(-PAD, -PAD, bw + PAD * 2, bh + PAD * 2);
            }
            // 3) a little lift, so a dark shot never swallows the wordmark
            ctx.globalCompositeOperation = 'source-atop';
            ctx.fillStyle = 'rgba(255,238,205,.07)';
            ctx.fillRect(-PAD, -PAD, bw + PAD * 2, bh + PAD * 2);
        }
        // 4) a hairline around every letter; gold around the one whose film is playing
        ctx.globalCompositeOperation = 'source-over';
        var hl = 1 - smooth(clamp(flood.e / 0.6));
        for (i = 0; i < N; i++) {
            var on = i === active;
            ctx.globalAlpha = k[i] * flood.line; ctx.lineWidth = 1; ctx.strokeStyle = 'rgb(255,244,224)';
            if (ctx.globalAlpha > 0.004) ctx.strokeText(WORKS[i].l, boxes[i].x, boxes[i].base + (1 - k[i]) * fs * 0.14);
            if (on && hl > 0.01) {
                ctx.globalAlpha = k[i] * hl; ctx.lineWidth = 2; ctx.strokeStyle = '#d9b15c';
                ctx.strokeText(WORKS[i].l, boxes[i].x, boxes[i].base);
            }
        }
        ctx.globalAlpha = 1;
        if (moving) dirty = true;
        if (!sec.classList.contains('is-live') && performance.now() >= introT0 - 40) sec.classList.add('is-live');
    }

    /* ---------- caption / index ---------- */
    function renderCaption() {
        var i = active < 0 ? 0 : active, w = WORKS[i], en = isEn();
        if (monNo) monNo.innerHTML = pad2(i + 1) + '<em>/' + pad2(N) + '</em>';
        if (monTitle) monTitle.textContent = en ? w.en : w.jp;
        if (monSub) monSub.textContent = w.sub || (en ? w.jp : w.en);
        if (monTag) monTag.textContent = en ? (w.tagEn || w.tag) : w.tag;
        var go = (GO[w.act] || GO.yt)[en ? 1 : 0];
        if (monGoLabel) monGoLabel.textContent = go;
        if (monOpen) monOpen.setAttribute('aria-label', (en ? w.en : w.jp) + ' — ' + go);
        segLis.forEach(function (li, k) {
            li.classList.toggle('on', k === i);
            li.classList.toggle('done', k < i);
            if (k !== i) li.style.removeProperty('--k');
        });
    }

    function setActive(i) {
        if (i === active) return;
        active = i; renderCaption(); dirty = true;
    }

    function seekTo(i) {
        var t = i * SEG + 0.02;
        if (film.readyState >= 1) { try { film.currentTime = t; } catch (e) { /* not seekable yet */ } }
        else pendingSeek = t;
        if (!stat && film.paused && inView) film.play().catch(noop);
        setActive(i);
    }
    function hold(i) { holdIdx = i; seekTo(i); }
    function release() { holdIdx = -1; }

    /* ---------- where a letter leads ---------- */
    function toSeat(key) {
        var prm = document.getElementById('premiere');
        if (!prm) return;
        try {
            var pd = JSON.parse(document.getElementById('premiereData').textContent), idx = pd.order.indexOf(key);
            if (idx >= 0 && window.PremiereScreening && window.PremiereScreening.selectReel) window.PremiereScreening.selectReel(idx);
        } catch (e) { /* the room still opens on its first reel */ }
        var r = prm.getBoundingClientRect();
        window.scrollTo({ top: r.top + window.pageYOffset + Math.max(0, r.height - window.innerHeight) * 0.62, behavior: reduce ? 'auto' : 'smooth' });
    }
    function openWork(i) {
        var w = WORKS[i];
        if (!w) return;
        if (w.act === 'yt' && window.V4 && window.V4.modules && window.V4.modules.lightbox) { window.V4.modules.lightbox.open(w.id, false, isEn() ? w.en : w.jp); return; }
        if (w.act === 'premiere') { toSeat(w.key); return; }
        var d = document.querySelector('.jny-dots button[data-ch="' + w.ch + '"]');
        if (w.act === 'journey' && d && d.offsetParent !== null) { d.click(); return; }
        var j = document.getElementById('journey');
        if (j) j.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    }

    /* ---------- events ---------- */
    function idxOf(t) { var b = t && t.closest ? t.closest('button[data-i]') : null; return b ? +b.getAttribute('data-i') : -1; }
    hits.addEventListener('pointerover', function (e) { var i = idxOf(e.target); if (i >= 0 && e.pointerType === 'mouse') hold(i); });
    hits.addEventListener('pointerout', function (e) { if (e.pointerType === 'mouse') release(); });
    var lastPointer = 'mouse';
    hits.addEventListener('pointerdown', function (e) { lastPointer = e.pointerType || 'mouse'; });
    hits.addEventListener('click', function (e) {
        var i = idxOf(e.target);
        if (i < 0) return;
        if (lastPointer === 'mouse' || i === active) openWork(i); else seekTo(i);   // touch: first tap selects, second opens
    });
    segs.addEventListener('pointerover', function (e) { var i = idxOf(e.target); if (i >= 0 && e.pointerType === 'mouse') hold(i); });
    segs.addEventListener('pointerout', function (e) { if (e.pointerType === 'mouse') release(); });
    segs.addEventListener('focusin', function (e) { var i = idxOf(e.target); if (i >= 0) hold(i); });
    segs.addEventListener('focusout', release);
    segs.addEventListener('click', function (e) { var i = idxOf(e.target); if (i >= 0) seekTo(i); });
    segs.addEventListener('keydown', function (e) {
        var i = idxOf(e.target);
        if (i < 0) return;
        var n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1;
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openWork(i); return; }
        if (n >= 0 && n < N) { e.preventDefault(); segLis[n].firstChild.focus(); }
    });
    if (monOpen) monOpen.addEventListener('click', function () { openWork(active < 0 ? 0 : active); });
    if (monGo) monGo.addEventListener('click', function () { openWork(active < 0 ? 0 : active); });
    pin.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse' || stat) return;
        var r = pin.getBoundingClientRect();
        par.tx = clamp((e.clientX - r.left) / r.width) * 2 - 1; par.ty = clamp((e.clientY - r.top) / r.height) * 2 - 1;
    }, { passive: true });
    pin.addEventListener('pointerleave', function () { par.tx = 0; par.ty = 0; });
    new MutationObserver(renderCaption).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

    /* ---------- ambient light from the film ---------- */
    var ambCv = document.createElement('canvas');
    ambCv.width = 8; ambCv.height = 4;
    var ambCtx = ambCv.getContext('2d', { willReadFrequently: true });
    function ambient() {
        var src = pictureSource();
        if (!src || !ambCtx) return;
        try {
            ambCtx.drawImage(src.el, 0, 0, 8, 4);
            var d = ambCtx.getImageData(0, 0, 8, 4).data, r = 0, g = 0, b = 0, n = d.length / 4, i;
            for (i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
            r /= n; g /= n; b /= n;
            var gain = Math.min(2.4, 175 / Math.max(r, g, b, 1));
            pin.style.setProperty('--amb', Math.round(Math.min(255, r * gain)) + ', ' + Math.round(Math.min(255, g * gain)) + ', ' + Math.round(Math.min(255, b * gain)));
        } catch (e) { /* a tainted or not-yet-decoded frame: keep the last colour */ }
    }

    /* ---------- loop ---------- */
    function tick(now) {
        if (!running) return;
        raf = requestAnimationFrame(tick);
        var dt = Math.min(120, Math.max(0, now - (tickAt || now))); tickAt = now;
        var p = progress();
        pSm += (p - pSm) * (1 - Math.exp(-dt / 95));     // frame-rate independent smoothing
        if (Math.abs(p - pSm) < 0.0004) pSm = p;
        if (pSm !== pLast) { applyFlood(pSm); pLast = pSm; dirty = true; }

        var dx = par.tx - par.x, dy = par.ty - par.y;
        if (Math.abs(dx) > 0.0015 || Math.abs(dy) > 0.0015) {
            var kp = 1 - Math.exp(-dt / 230);
            par.x += dx * kp; par.y += dy * kp; dirty = true;
            var kk = 1 - flood.e;
            pin.style.setProperty('--px', (par.x * 9 * kk).toFixed(2) + 'px');
            pin.style.setProperty('--py', (par.y * 6 * kk).toFixed(2) + 'px');
        }

        var tm = film.currentTime || 0, i = Math.min(N - 1, Math.floor(tm / SEG));
        if (film.readyState < 1 && active >= 0) i = active;
        if (holdIdx >= 0 && i !== holdIdx && film.readyState >= 1 && !film.seeking) {
            try { film.currentTime = holdIdx * SEG + 0.02; } catch (e) { /* keep playing */ }
            i = holdIdx; tm = holdIdx * SEG;
        }
        if (i !== active) setActive(i);
        if (tm !== lastT) {
            lastT = tm;
            if (!useVfc) dirty = true;
            segLis[i].style.setProperty('--k', clamp((tm - i * SEG) / SEG).toFixed(3));
            var tc = '00:00:' + pad2(Math.floor(tm)) + ':' + pad2(Math.floor((tm % 1) * FPS));
            if (tc !== lastTc && monTc) { monTc.textContent = tc; lastTc = tc; }
        }
        if (now - ambAt > 260) { ambAt = now; ambient(); }
        if (dirty) { dirty = false; draw(); }
    }
    function start() {
        if (running) return;
        running = true; tickAt = 0;
        if (!stat) film.play().catch(noop);
        raf = requestAnimationFrame(tick);
    }
    function stop() { running = false; cancelAnimationFrame(raf); if (!film.paused) film.pause(); }

    /* ---------- boot ---------- */
    var booted = false, relayout = 0;
    function schedule() { cancelAnimationFrame(relayout); relayout = requestAnimationFrame(function () { measure(); layout(); if (!running) draw(); }); }
    function boot() {
        if (booted) { schedule(); return; }
        booted = true;
        if (stat) sec.classList.add('is-static');
        measure(); layout();
        // the leader (3-2-1) may still be on screen: the entrance starts as its gates part
        var openAt = (typeof window.__v11open === 'function' && !stat) ? window.__v11open() : 0;   // the wordmark is ready: let the gates part
        introT0 = Math.max(performance.now(), openAt + 60);
        setActive(0);
        draw();

        film.muted = true; film.defaultMuted = true; film.loop = true; film.playsInline = true;
        film.setAttribute('muted', ''); film.setAttribute('playsinline', '');
        film.preload = 'auto';
        film.addEventListener('loadedmetadata', function () {
            if (pendingSeek >= 0) { try { film.currentTime = pendingSeek; } catch (e) { /* ignore */ } pendingSeek = -1; }
        });
        ['loadeddata', 'seeked', 'playing'].forEach(function (ev) { film.addEventListener(ev, function () { dirty = true; if (!running) draw(); }); });
        if (film.requestVideoFrameCallback) {
            useVfc = true;
            var onFrame = function () { dirty = true; film.requestVideoFrameCallback(onFrame); };
            film.requestVideoFrameCallback(onFrame);
        }
        film.src = (PW <= 700 || saveData) ? (DATA.srcSmall || DATA.src) : DATA.src;

        window.addEventListener('resize', schedule);
        window.addEventListener('orientationchange', schedule);
        if (window.ResizeObserver) new ResizeObserver(schedule).observe(pin);
        if ('IntersectionObserver' in window) {
            new IntersectionObserver(function (es) {
                inView = es[0].isIntersecting;
                if (inView && !document.hidden) start(); else stop();
            }, { rootMargin: '80px 0px' }).observe(sec);
        } else start();
        document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else if (inView) start(); });
        start();
    }

    sec.classList.toggle('is-static', stat);
    var fontReady = (document.fonts && document.fonts.load) ? document.fonts.load('900 100px Kanit', 'RYOSTUDIH') : Promise.resolve();
    var kick = setTimeout(boot, 1600);               // never wait on the font for longer than this
    fontReady.then(function () { clearTimeout(kick); boot(); }, function () { clearTimeout(kick); boot(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (booted) schedule(); });

    window.TitleSequence = { seek: seekTo, open: openWork, state: function () { return { active: active, fs: fs, p: pSm, live: sec.classList.contains('is-live'), playing: !film.paused, t: film.currentTime }; } };
})();

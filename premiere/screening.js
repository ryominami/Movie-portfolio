/* v10 screening player — plays a reel (teaser -> feature) and hands over between items.
   Source per item: YouTube id (`yt`) when set; a `local` file only on localhost (preview);
   otherwise a "coming soon" card. Never points a production visitor at a missing file. */
(function () {
    'use strict';

    var dataEl = document.getElementById('premiereData');
    if (!dataEl) return;
    var DATA, WORKS;
    try { DATA = JSON.parse(dataEl.textContent); WORKS = DATA.works || {}; } catch (e) { return; }

    var IS_LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    var YT_ID = /^[A-Za-z0-9_-]{11}$/;
    var HANDOVER_SEC = 5;

    var root, playerEl, reelEl, titleEl, nextBtn, card, cardK, cardT, cardS, cardBtns, countEl, countNum;
    var state = { work: null, index: 0, yt: null, video: null, timer: null, tick: null, lastFocus: null };

    function isEn() { return document.documentElement.lang === 'en'; }
    function t(jp, en) { return isEn() && en ? en : jp; }
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

    function build() {
        root = el('div', 'scr'); root.id = 'scr';
        root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Screening');
        root.appendChild(el('div', 'scr-curtain scr-curtain--l'));
        root.appendChild(el('div', 'scr-curtain scr-curtain--r'));

        var bar = el('header', 'scr-bar');
        bar.appendChild(el('span', 'scr-now', 'NOW SCREENING'));
        reelEl = el('ol', 'scr-reel'); bar.appendChild(reelEl);
        var close = el('button', 'scr-close', '✕'); close.type = 'button'; close.setAttribute('aria-label', 'Close');
        close.addEventListener('click', closePlayer); bar.appendChild(close);
        root.appendChild(bar);

        var stage = el('div', 'scr-stage'); var frame = el('div', 'scr-frame');
        playerEl = el('div', 'scr-player'); frame.appendChild(playerEl);
        card = el('div', 'scr-card'); card.hidden = true;
        cardK = el('p', 'scr-card-k'); cardT = el('p', 'scr-card-t'); cardS = el('p', 'scr-card-s');
        countEl = el('div', 'scr-count');
        countEl.innerHTML = '<svg viewBox="0 0 92 92"><circle class="bg" cx="46" cy="46" r="44"/><circle class="fg" cx="46" cy="46" r="44"/></svg>';
        countNum = el('span', null, String(HANDOVER_SEC)); countEl.appendChild(countNum);
        cardBtns = el('div', 'scr-card-btns');
        card.appendChild(cardK); card.appendChild(countEl); card.appendChild(cardT); card.appendChild(cardS); card.appendChild(cardBtns);
        frame.appendChild(card); stage.appendChild(frame); root.appendChild(stage);

        var foot = el('footer', 'scr-foot');
        titleEl = el('span', 'scr-title'); foot.appendChild(titleEl);
        nextBtn = el('button', 'prm-btn scr-next'); nextBtn.type = 'button'; nextBtn.hidden = true;
        nextBtn.addEventListener('click', function () { play(state.index + 1); });
        foot.appendChild(nextBtn); root.appendChild(foot);

        /* on document: focus can fall back to <body> when a focused card button is removed */
        document.addEventListener('keydown', function (e) {
            if (!root.classList.contains('on')) return;
            if (e.key === 'Escape') { closePlayer(); return; }
            if (e.key !== 'Tab') return;
            if (!root.contains(document.activeElement)) { e.preventDefault(); root.querySelector('.scr-close').focus(); return; }
            var f = root.querySelectorAll('button:not([hidden]), a[href], video, iframe');
            f = Array.prototype.filter.call(f, function (n) { return n.offsetParent !== null; });
            if (!f.length) return;
            if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
            else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
        });
        document.body.appendChild(root);
    }

    function clearTimers() {
        if (state.timer) { clearTimeout(state.timer); state.timer = null; }
        if (state.tick) { clearInterval(state.tick); state.tick = null; }
    }
    function teardownMedia() {
        if (state.yt && state.yt.destroy) { try { state.yt.destroy(); } catch (e) {} }
        state.yt = null;
        if (state.video) { state.video.pause(); state.video.removeAttribute('src'); state.video.load(); }
        state.video = null;
        playerEl.textContent = '';
    }
    function button(label, small, ghost, fn) {
        var b = el('button', 'prm-btn' + (ghost ? ' prm-btn--ghost' : '')); b.type = 'button';
        b.appendChild(document.createTextNode(label));
        if (small) b.appendChild(el('small', null, small));
        b.addEventListener('click', fn); return b;
    }
    function showCard(k, title, sub, withCount, buttons) {
        cardK.textContent = k; cardT.textContent = title; cardS.textContent = sub || '';
        countEl.style.display = withCount ? '' : 'none';
        cardBtns.textContent = '';
        buttons.forEach(function (b) { cardBtns.appendChild(b); });
        card.style.setProperty('--scr-poster', state.work.poster ? 'url("' + new URL(state.work.poster, document.baseURI).href + '")' : 'none');
        card.classList.remove('run'); card.hidden = false;
        if (buttons[0]) buttons[0].focus();
    }

    function paintReel() {
        reelEl.textContent = '';
        state.work.reel.forEach(function (item, i) {
            var li = el('li', i === state.index ? 'on' : (i < state.index ? 'done' : ''), t(item.label, item.labelEn) + (item.dur ? '  ' + item.dur : ''));
            reelEl.appendChild(li);
        });
        var nxt = state.work.reel[state.index + 1];
        nextBtn.hidden = !nxt;
        if (nxt) {
            nextBtn.textContent = '';
            nextBtn.appendChild(document.createTextNode(t(nxt.label + 'へ進む', 'Skip to ' + (nxt.labelEn || nxt.label)) + ' ▶'));
            nextBtn.appendChild(el('small', null, nxt.dur));
        }
        titleEl.textContent = t(state.work.title, state.work.titleEn);
    }

    function sourceOf(item) {
        if (item.yt && YT_ID.test(item.yt)) return { kind: 'yt', id: item.yt };
        if (IS_LOCAL && item.local && /^_local\/[\w.-]+\.mp4$/.test(item.local)) return { kind: 'file', src: item.local };
        return { kind: 'soon' };
    }

    var ytReady = null;
    function loadYT() {
        if (ytReady) return ytReady;
        ytReady = new Promise(function (resolve, reject) {
            if (window.YT && window.YT.Player) { resolve(); return; }
            var prev = window.onYouTubeIframeAPIReady;
            window.onYouTubeIframeAPIReady = function () { if (prev) prev(); resolve(); };
            var s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = reject;
            document.head.appendChild(s);
        });
        return ytReady;
    }

    function play(index) {
        clearTimers(); teardownMedia(); card.hidden = true;
        var item = state.work.reel[index];
        if (!item) { closePlayer(); return; }
        state.index = index; paintReel();
        if (!root.contains(document.activeElement)) root.querySelector('.scr-close').focus();
        var src = sourceOf(item);
        var token = state.token = {};

        if (src.kind === 'soon') {
            var btns = [];
            if (state.work.reel[index + 1] && sourceOf(state.work.reel[index + 1]).kind !== 'soon') {
                btns.push(button(t('次へ進む', 'Next'), null, false, function () { play(index + 1); }));
            }
            btns.push(button(t('閉じる', 'Close'), null, true, closePlayer));
            showCard('COMING SOON', t(state.work.title, state.work.titleEn),
                t('この作品の ' + item.label + ' は公開準備中です。まもなく上映します。', 'This ' + (item.labelEn || item.label) + ' is being prepared for release.'), false, btns);
            return;
        }
        if (src.kind === 'file') {
            var v = document.createElement('video');
            v.controls = true; v.autoplay = true; v.playsInline = true; v.preload = 'auto'; v.src = src.src;
            v.addEventListener('ended', function () { if (state.token === token) onEnded(); });
            playerEl.appendChild(v); state.video = v;
            var p = v.play(); if (p && p.catch) p.catch(function () {});
            return;
        }
        var holder = document.createElement('div'); playerEl.appendChild(holder);
        loadYT().then(function () {
            if (state.token !== token) return;
            state.yt = new YT.Player(holder, {
                host: 'https://www.youtube-nocookie.com', videoId: src.id, width: '100%', height: '100%',
                playerVars: { autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1 },
                events: { onStateChange: function (e) { if (e.data === 0 && state.token === token) onEnded(); } }
            });
        }).catch(function () {
            if (state.token !== token) return;
            var f = document.createElement('iframe');
            f.src = 'https://www.youtube-nocookie.com/embed/' + src.id + '?autoplay=1&rel=0';
            f.allow = 'autoplay; encrypted-media; picture-in-picture'; f.allowFullscreen = true;
            playerEl.appendChild(f);
        });
    }

    function onEnded() {
        var nxt = state.work.reel[state.index + 1];
        if (!nxt) {
            showCard('END', t(state.work.title, state.work.titleEn), t('ご鑑賞ありがとうございました。', 'Thank you for watching.'), false, [
                button(t('もう一度観る', 'Watch again'), null, false, function () { play(state.index); }),
                button(t('閉じる', 'Close'), null, true, closePlayer)
            ]);
            return;
        }
        var left = HANDOVER_SEC;
        countNum.textContent = String(left);
        showCard(t('まもなく ' + nxt.label + ' を上映します', (nxt.labelEn || nxt.label) + ' starts in'), t(state.work.title, state.work.titleEn),
            t(nxt.label + '  ' + nxt.dur, (nxt.labelEn || nxt.label) + '  ' + nxt.dur), true, [
                button(t('今すぐ ' + nxt.label + ' へ', 'Start now'), nxt.dur, false, function () { play(state.index + 1); }),
                button(t('ここで終える', 'Stop here'), null, true, function () { clearTimers(); card.classList.remove('run'); countEl.style.display = 'none'; })
            ]);
        card.style.setProperty('--scr-sec', HANDOVER_SEC + 's');
        void card.offsetWidth; card.classList.add('run');
        state.tick = setInterval(function () { left -= 1; if (left >= 0) countNum.textContent = String(left); }, 1000);
        state.timer = setTimeout(function () { play(state.index + 1); }, HANDOVER_SEC * 1000);
    }

    function openPlayer(key, startIndex) {
        var work = WORKS[key];
        if (!work || !work.reel || !work.reel.length) return;
        if (!root) build();
        state.work = work; state.lastFocus = document.activeElement;
        document.body.classList.add('scr-open');
        root.classList.add('on');
        document.dispatchEvent(new CustomEvent('premiere:screening', { detail: { open: true } }));
        play(Math.max(0, Math.min(startIndex || 0, work.reel.length - 1)));
        root.querySelector('.scr-close').focus();
    }
    function closePlayer() {
        if (!root) return;
        clearTimers(); state.token = null; teardownMedia(); card.hidden = true;
        root.classList.remove('on'); document.body.classList.remove('scr-open');
        document.dispatchEvent(new CustomEvent('premiere:screening', { detail: { open: false } }));
        if (state.lastFocus && state.lastFocus.focus) state.lastFocus.focus();
    }

    document.addEventListener('click', function (e) {
        var trg = e.target.closest && e.target.closest('[data-premiere]');
        if (!trg) return;
        e.preventDefault();
        openPlayer(trg.getAttribute('data-premiere'), parseInt(trg.getAttribute('data-premiere-start') || '0', 10));
    });

    /* JP/EN: follow the site's language switch (it sets <html lang>) */
    function applyLang() {
        var en = isEn();
        document.querySelectorAll('[data-en]').forEach(function (n) {
            if (!n.hasAttribute('data-jp')) n.setAttribute('data-jp', n.innerHTML);
            n.innerHTML = en ? n.getAttribute('data-en') : n.getAttribute('data-jp');
        });
    }
    new MutationObserver(applyLang).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    if (isEn()) applyLang();

    /* tilt for NOW SHOWING tickets */
    if (window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
        document.querySelectorAll('.nws-card').forEach(function (c) {
            c.addEventListener('pointermove', function (e) {
                var r = c.getBoundingClientRect();
                c.style.setProperty('--ry', (((e.clientX - r.left) / r.width) - .5) * 10 + 'deg');
                c.style.setProperty('--rx', (.5 - ((e.clientY - r.top) / r.height)) * 8 + 'deg');
            });
            c.addEventListener('pointerleave', function () { c.style.setProperty('--ry', '0deg'); c.style.setProperty('--rx', '0deg'); });
        });
    }

    /* ---------- reel selector: the visitor threads the film through the gate ---------- */
    var sec = document.getElementById('premiere');
    var ORDER = (DATA.order || Object.keys(WORKS)).filter(function (k) { return WORKS[k]; });
    var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"/></svg>';
    var reel = { index: 0 };
    var strip = sec && sec.querySelector('.prm-strip'), film, win, frames = [], drag = null;

    function cta(key, start, ghost, label, small) {
        var b = el('button', 'prm-btn' + (ghost ? ' prm-btn--ghost' : '')); b.type = 'button';
        b.setAttribute('data-premiere', key); b.setAttribute('data-premiere-start', String(start));
        if (!ghost) b.insertAdjacentHTML('beforeend', PLAY);
        b.appendChild(el('span', null, label));
        if (small) b.appendChild(el('small', null, small));
        return b;
    }
    function renderTicket() {
        if (!sec) return;
        var key = ORDER[reel.index], w = WORKS[key], multi = w.reel.length > 1, last = w.reel[w.reel.length - 1];
        var ticket = sec.querySelector('.prm-ticket');
        if (ticket) {
            ticket.textContent = '';
            var k = el('p', 'prm-kicker'); (w.kicker || []).forEach(function (x) { k.appendChild(el('span', null, x)); }); ticket.appendChild(k);
            ticket.appendChild(el('h2', 'prm-title', w.head || w.titleEn || w.title));
            if (w.sub) ticket.appendChild(el('p', 'prm-title-jp', w.sub));
            ticket.appendChild(el('p', 'prm-log', t(w.log, w.logEn)));
            var c = el('div', 'prm-cta');
            var durs = w.reel.map(function (r) { return r.dur; }).filter(Boolean).join(' → ');
            c.appendChild(cta(key, 0, false, multi ? t(w.reel[0].label + 'から観る', 'Watch from the ' + (w.reel[0].labelEn || '').toLowerCase()) : t('上映する', 'Play'), durs));
            if (multi) c.appendChild(cta(key, w.reel.length - 1, true, t(last.label + 'だけ観る', (last.labelEn || last.label) + ' only'), last.dur));
            ticket.appendChild(c);
            if (multi) {
                var f = el('div', 'prm-flow');
                w.reel.forEach(function (r, i) { if (i) f.appendChild(el('i')); f.appendChild(el('b', null, t(r.label, r.labelEn))); });
                ticket.appendChild(f);
            }
        }
        var s3 = sec.querySelector('.prm-s3');
        if (s3) {
            s3.textContent = '';
            s3.appendChild(el('p', null, t(w.tag || w.title, w.tagEn || w.titleEn)));
            s3.appendChild(cta(key, 0, false, t('上映をはじめる', 'Start the screening'), w.reel.map(function (r) { return r.labelEn || r.label; }).join(' → ')));
        }
        var fb = sec.querySelector('.prm-fallback');
        if (fb && w.poster) fb.style.setProperty('--prm-poster', 'url("' + new URL(w.poster, document.baseURI).href + '")');
    }
    function layoutStrip(dx) {
        if (!film || !frames.length) return;
        var fw = frames[0].offsetWidth, gap = parseFloat(getComputedStyle(film).columnGap) || 0;
        film.style.transform = 'translate3d(' + (win.clientWidth / 2 - (reel.index * (fw + gap) + fw / 2) + (dx || 0)) + 'px,0,0)';
        frames.forEach(function (f, i) { f.classList.toggle('on', i === reel.index); f.setAttribute('aria-selected', i === reel.index ? 'true' : 'false'); });
        return fw + gap;
    }
    function selectReel(i, silent) {
        i = Math.max(0, Math.min(ORDER.length - 1, i));
        var changed = i !== reel.index;
        reel.index = i; layoutStrip(0);
        if (!changed) return;
        renderTicket();
        if (!silent) clack();
        document.dispatchEvent(new CustomEvent('premiere:reel', { detail: { key: ORDER[i], index: i, total: ORDER.length } }));
    }
    if (strip && ORDER.length > 1) {
        strip.hidden = false; strip.setAttribute('role', 'group'); strip.setAttribute('aria-label', 'フィルムを選ぶ / Choose a reel');
        var prev = el('button', 'prm-strip-nav', '‹'); prev.type = 'button'; prev.setAttribute('aria-label', 'Previous reel');
        var next = el('button', 'prm-strip-nav', '›'); next.type = 'button'; next.setAttribute('aria-label', 'Next reel');
        win = el('div', 'prm-strip-win'); film = el('div', 'prm-strip-film'); film.setAttribute('role', 'listbox');
        ORDER.forEach(function (key, i) {
            var w = WORKS[key], f = el('button', 'prm-frame'); f.type = 'button'; f.setAttribute('role', 'option'); f.setAttribute('data-i', String(i));
            var img = document.createElement('img'); img.src = w.poster; img.alt = ''; img.draggable = false; img.loading = 'lazy';
            f.appendChild(img); f.appendChild(el('span', 'prm-frame-no', ('0' + (i + 1)).slice(-2))); f.appendChild(el('span', 'prm-frame-t', w.title));
            film.appendChild(f); frames.push(f);
        });
        win.appendChild(film); win.appendChild(el('i', 'prm-gate'));
        var row = el('div', 'prm-strip-row'); row.appendChild(prev); row.appendChild(win); row.appendChild(next);
        strip.appendChild(row);
        var hint = el('p', 'prm-strip-tip', 'フィルムをドラッグ ― ゲートに合わせると掛け替わる'); hint.setAttribute('data-en', 'DRAG THE FILM — THE REEL IN THE GATE GOES ON SCREEN');
        strip.appendChild(hint);
        prev.addEventListener('click', function () { selectReel(reel.index - 1); });
        next.addEventListener('click', function () { selectReel(reel.index + 1); });
        win.addEventListener('pointerdown', function (e) {
            if (e.button) return;
            drag = { x: e.clientX, dx: 0, moved: false, id: e.pointerId, hit: e.target.closest('.prm-frame') };
        });
        win.addEventListener('pointermove', function (e) {
            if (!drag || e.pointerId !== drag.id) return;
            drag.dx = e.clientX - drag.x;
            if (!drag.moved && Math.abs(drag.dx) > 6) { drag.moved = true; film.classList.add('dragging'); try { win.setPointerCapture(e.pointerId); } catch (x) {} }
            if (drag.moved) layoutStrip(drag.dx);
        });
        var endDrag = function (e) {
            if (!drag || e.pointerId !== drag.id) return;
            var d = drag; drag = null; film.classList.remove('dragging');
            if (d.moved) { var step = layoutStrip(d.dx) || 1; selectReel(reel.index - Math.round(d.dx / step)); return; }
            if (!d.hit || e.type === 'pointercancel') return;
            var i = parseInt(d.hit.getAttribute('data-i'), 10);
            if (i === reel.index) openPlayer(ORDER[i], 0); else selectReel(i);
        };
        win.addEventListener('pointerup', endDrag); win.addEventListener('pointercancel', endDrag);
        film.addEventListener('click', function (e) {             /* keyboard activation only: pointer taps are handled above */
            if (e.detail !== 0) return;
            var f = e.target.closest('.prm-frame'); if (!f) return;
            var i = parseInt(f.getAttribute('data-i'), 10);
            if (i === reel.index) openPlayer(ORDER[i], 0); else selectReel(i);
        });
        strip.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowLeft') { e.preventDefault(); selectReel(reel.index - 1); }
            if (e.key === 'ArrowRight') { e.preventDefault(); selectReel(reel.index + 1); }
        });
        window.addEventListener('resize', function () { layoutStrip(0); });
        renderTicket(); layoutStrip(0);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { layoutStrip(0); });
        new MutationObserver(renderTicket).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    }

    /* ---------- projector sound (synthesised, off until asked) ---------- */
    var snd = { ctx: null, on: false, master: null, audible: false, inView: false, blocked: false };
    var sndBtn = sec && sec.querySelector('.prm-snd');
    function sndLevel() {
        if (!snd.ctx) return;
        snd.master.gain.setTargetAtTime(snd.on && snd.inView && !snd.blocked && !document.hidden ? 1 : 0, snd.ctx.currentTime, 0.25);
    }
    function sndInit() {
        var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
        var ctx = snd.ctx = new AC(), n = ctx.sampleRate * 2, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        snd.master = ctx.createGain(); snd.master.gain.value = 0; snd.master.connect(ctx.destination);
        var hum = ctx.createBufferSource(); hum.buffer = buf; hum.loop = true;                      /* motor whirr */
        var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
        var hg = ctx.createGain(); hg.gain.value = 0.09; hum.connect(lp); lp.connect(hg); hg.connect(snd.master); hum.start();
        var tick = ctx.createBufferSource(); tick.buffer = buf; tick.loop = true;                    /* 24 frames a second through the gate */
        var hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 2600; hp.Q.value = 1.2;
        var tg = ctx.createGain(); tg.gain.value = 0;
        var lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 24;
        var ld = ctx.createGain(); ld.gain.value = 0.012; lfo.connect(ld); ld.connect(tg.gain);
        tick.connect(hp); hp.connect(tg); tg.connect(snd.master); tick.start(); lfo.start();
        return true;
    }
    function clack() {
        if (!snd.ctx || !snd.on) return;
        var ctx = snd.ctx, t0 = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(820, t0); o.frequency.exponentialRampToValueAtTime(140, t0 + 0.09);
        g.gain.setValueAtTime(0.16, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
        o.connect(g); g.connect(snd.master); o.start(t0); o.stop(t0 + 0.14);
    }
    if (sndBtn) {
        sndBtn.addEventListener('click', function () {
            if (!snd.ctx && !sndInit()) return;
            snd.on = !snd.on;
            if (snd.on && snd.ctx.state === 'suspended') snd.ctx.resume();
            sndBtn.setAttribute('aria-pressed', snd.on ? 'true' : 'false');
            sndBtn.querySelector('b').textContent = snd.on ? 'ON' : 'OFF';
            sndLevel(); if (snd.on) clack();
        });
        if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { snd.inView = es[0].isIntersecting; sndLevel(); }, { threshold: 0.3 }).observe(sec);
        document.addEventListener('premiere:screening', function (e) { snd.blocked = !!e.detail.open; sndLevel(); });
        document.addEventListener('visibilitychange', sndLevel);
    }

    /* ---------- cards roll their film: on hover (or in view on touch screens) ---------- */
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        var rollers = Array.prototype.slice.call(document.querySelectorAll('[data-loop]'));
        var roll = function (b) {
            if (document.body.classList.contains('scr-open')) return;
            if (!b._v) {
                var v = b._v = document.createElement('video');
                v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.className = 'nws-loop';
                v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
                v.src = b.getAttribute('data-loop');
                v.addEventListener('playing', function () { b.classList.add('is-rolling'); });
                b.insertBefore(v, b.querySelector('.nws-play'));
            }
            var p = b._v.play(); if (p && p.catch) p.catch(function () {});
        };
        var rest = function (b) { if (b._v) b._v.pause(); b.classList.remove('is-rolling'); };
        if (window.matchMedia('(hover: hover)').matches) {
            rollers.forEach(function (b) {
                var card = b.closest('.nws-card, .nws-feature') || b;
                card.addEventListener('pointerenter', function () { roll(b); });
                card.addEventListener('pointerleave', function () { rest(b); });
                b.addEventListener('focus', function () { roll(b); }); b.addEventListener('blur', function () { rest(b); });
            });
        } else if ('IntersectionObserver' in window) {
            var rio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) roll(e.target); else rest(e.target); }); }, { threshold: 0.75 });
            rollers.forEach(function (b) { rio.observe(b); });
        }
        document.addEventListener('premiere:screening', function (e) { if (e.detail.open) rollers.forEach(rest); });
    }

    /* nav turns dark while a dark v10 section sits under it */
    if ('IntersectionObserver' in window) {
        var under = new Set();
        var io = new IntersectionObserver(function (es) {
            es.forEach(function (e) { if (e.isIntersecting) under.add(e.target); else under.delete(e.target); });
            document.body.classList.toggle('nav-on-dark', under.size > 0);
        }, { rootMargin: '0px 0px -94% 0px' });
        document.querySelectorAll('#premiere, #nowshowing, [data-dark]').forEach(function (n) { io.observe(n); });
    }

    window.PremiereScreening = { open: openPlayer, close: closePlayer, reelKey: function () { return ORDER[reel.index]; }, selectReel: selectReel };
})();

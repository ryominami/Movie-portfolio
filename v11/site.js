/* v11 — ONE NIGHT AT RYO STUDIO: the house details.
   A label that follows the pointer, the phone programme (menu), a spotlight in the trophy room,
   a gate of light on the strip of film, and a few things that are only there to be found. */
(function () {
    'use strict';
    var doc = document, root = doc.documentElement, body = doc.body;
    var mq = function (s) { return !!(window.matchMedia && window.matchMedia(s).matches); };
    var reduce = mq('(prefers-reduced-motion: reduce)');
    var fine = mq('(hover: hover) and (pointer: fine)');
    var isEn = function () { return root.lang === 'en'; };
    var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
    var safe = function (fn) { try { fn(); } catch (e) { if (window.console) console.warn('[v11]', e); } };
    root.classList.add('v11');

    /* ---------- 1. the pointer label ---------- */
    safe(function () {
        if (!fine || reduce) return;
        var LABEL = { play: 'PLAY', open: 'OPEN', drag: 'DRAG', rewind: 'REW' };
        var SEL = '[data-cursor], .work-card, .more-work-card';   // cards added later by the publisher carry no data-cursor
        var labelOf = function (t) { return LABEL[t.getAttribute('data-cursor') || 'play'] || ''; };
        var el = doc.createElement('div');
        el.className = 'v11-cursor'; el.setAttribute('aria-hidden', 'true');
        var txt = doc.createElement('b'); el.appendChild(txt); body.appendChild(el);
        var x = -100, y = -100, tx = -100, ty = -100, s = 0, ts = 0, raf = 0, last = 0, on = false;
        function frame(now) {
            var dt = Math.min(64, now - (last || now)); last = now;
            var k = 1 - Math.exp(-dt / 70), ks = 1 - Math.exp(-dt / 110);
            x += (tx - x) * k; y += (ty - y) * k; s += (ts - s) * ks;
            el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(' + s.toFixed(3) + ')';
            el.style.opacity = Math.min(1, s * 1.6).toFixed(3);
            if (Math.abs(tx - x) > 0.2 || Math.abs(ty - y) > 0.2 || Math.abs(ts - s) > 0.004) raf = requestAnimationFrame(frame);
            else { raf = 0; last = 0; }
        }
        function kick() { if (!raf) raf = requestAnimationFrame(frame); }
        function target(e) {
            var t = e.target && e.target.closest ? e.target.closest(SEL) : null;
            if (t && (body.classList.contains('scr-open') || doc.querySelector('.video-lightbox.active'))) t = null;
            return t;
        }
        doc.addEventListener('pointermove', function (e) {
            if (e.pointerType && e.pointerType !== 'mouse') return;
            tx = e.clientX; ty = e.clientY;
            var t = target(e);
            if (t) {
                var lab = labelOf(t);
                if (!lab) { ts = 0; kick(); return; }
                if (txt.textContent !== lab) txt.textContent = lab;
                if (!on) { on = true; x = tx; y = ty; root.classList.add('v11-cursor-on'); }
                ts = 1;
            } else if (on) { on = false; ts = 0; root.classList.remove('v11-cursor-on'); }
            kick();
        }, { passive: true });
        doc.addEventListener('pointerdown', function () { if (on) { s = 0.78; kick(); } }, { passive: true });
        // the page can move under a pointer that does not: ask again what is under it
        var asking = false;
        window.addEventListener('scroll', function () {
            if (!on || asking) return;
            asking = true;
            requestAnimationFrame(function () {
                asking = false;
                var e = doc.elementFromPoint(tx, ty), t = e && e.closest ? e.closest(SEL) : null;
                var lab = t ? labelOf(t) : '';
                if (lab) { if (txt.textContent !== lab) txt.textContent = lab; return; }
                on = false; ts = 0; root.classList.remove('v11-cursor-on'); kick();
            });
        }, { passive: true });
        doc.addEventListener('mouseleave', function () { on = false; ts = 0; root.classList.remove('v11-cursor-on'); kick(); });
        window.addEventListener('blur', function () { on = false; ts = 0; root.classList.remove('v11-cursor-on'); kick(); });
    });

    /* ---------- 2. phone: the programme (full-screen menu) ---------- */
    safe(function () {
        var header = doc.querySelector('header.nav'), links = doc.querySelector('.nav-links'), right = doc.querySelector('.nav-right');
        if (!header || !links || !right) return;
        var btn = doc.createElement('button');
        btn.type = 'button'; btn.className = 'nav-menu-btn'; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'v11Menu');
        btn.setAttribute('aria-label', 'Menu');
        btn.innerHTML = '<i></i><i></i>';
        right.appendChild(btn);

        var menu = doc.createElement('nav');
        menu.className = 'v11-menu'; menu.id = 'v11Menu'; menu.setAttribute('aria-label', 'Programme'); menu.setAttribute('aria-hidden', 'true');
        var k = doc.createElement('p'); k.className = 'v11-menu-kicker'; k.textContent = "TONIGHT'S PROGRAMME"; menu.appendChild(k);
        Array.prototype.forEach.call(links.querySelectorAll('a'), function (a, i) {
            var l = doc.createElement('a');
            l.className = 'v11-menu-link'; l.href = a.getAttribute('href'); l.style.setProperty('--i', i);
            var n = doc.createElement('em'); n.textContent = (i < 9 ? '0' : '') + (i + 1);
            l.appendChild(n); l.appendChild(doc.createTextNode(a.textContent));
            menu.appendChild(l);
        });
        var cta = doc.createElement('a');
        cta.className = 'btn-pill v11-menu-cta'; cta.href = 'https://x.com/ryo05m'; cta.target = '_blank'; cta.rel = 'noopener noreferrer';
        cta.setAttribute('data-lang-key', 'contact-cta-dm'); cta.textContent = isEn() ? 'DM me on X' : 'XのDMで相談する';   // the lang module keeps it in step from here on
        menu.appendChild(cta);
        header.parentNode.insertBefore(menu, header.nextSibling);

        function set(open) {
            root.classList.toggle('v11-menu-open', open);
            btn.setAttribute('aria-expanded', open ? 'true' : 'false');
            menu.setAttribute('aria-hidden', open ? 'false' : 'true');
        }
        btn.addEventListener('click', function () { set(!root.classList.contains('v11-menu-open')); });
        menu.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
        doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('v11-menu-open')) { set(false); btn.focus(); } });
        window.addEventListener('resize', function () { if (window.innerWidth > 700 && root.classList.contains('v11-menu-open')) set(false); });
    });

    /* ---------- 3. trophy room: a spotlight that follows the pointer ---------- */
    safe(function () {
        var room = doc.querySelector('.trophy');
        if (!room || !fine) return;
        var pending = null, ticking = false;
        room.addEventListener('pointermove', function (e) {
            pending = e;
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(function () {
                ticking = false;
                var r = room.getBoundingClientRect();
                room.style.setProperty('--sx', (pending.clientX - r.left).toFixed(0) + 'px');
                room.style.setProperty('--sy', (pending.clientY - r.top).toFixed(0) + 'px');
            });
        }, { passive: true });
    });

    /* ---------- 4. the strip of film: a gate of light crosses it as the page scrolls ---------- */
    safe(function () {
        var strip = doc.querySelector('[data-strip]');
        if (!strip) return;
        var frames = Array.prototype.slice.call(strip.querySelectorAll('.process-step'));
        if (!frames.length) return;
        var wide = function () { return window.innerWidth > 900; };
        if (reduce || !('IntersectionObserver' in window)) { frames.forEach(function (f) { f.classList.add('is-lit'); }); return; }
        var visible = false, ticking = false;
        function update() {
            ticking = false;
            if (!wide()) { frames.forEach(function (f) { f.classList.add('is-lit'); }); return; }
            var r = strip.getBoundingClientRect(), vh = window.innerHeight;
            // 0 when the strip's middle enters at 92% of the viewport height, 1 when it reaches 38%
            var p = clamp((vh * 0.92 - (r.top + r.height / 2)) / (vh * 0.54), 0, 1);
            var first = frames[0].getBoundingClientRect(), lastR = frames[frames.length - 1].getBoundingClientRect();
            var x0 = first.left - r.left - 14, x1 = lastR.right - r.left + 14, head = x0 + (x1 - x0) * p;
            strip.style.setProperty('--head', head.toFixed(1) + 'px');
            strip.style.setProperty('--head-o', (p > 0.005 && p < 0.995) ? '1' : '0');
            frames.forEach(function (f) {
                var fr = f.getBoundingClientRect();
                f.classList.toggle('is-lit', (fr.left - r.left) + fr.width * 0.35 < head);
            });
        }
        function onScroll() { if (visible && !ticking) { ticking = true; requestAnimationFrame(update); } }
        new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) onScroll(); }, { rootMargin: '10% 0px' }).observe(strip);
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);
        update();
    });

    /* ---------- 5. rewind (back to the first reel) ---------- */
    safe(function () {
        var b = doc.querySelector('[data-rewind]');
        if (!b) return;
        b.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); });
    });

    /* ---------- 6. things that are only there to be found ---------- */
    safe(function () {
        // the footer's small print names フク — the name is a call button
        var fine_ = doc.querySelector('.footer-fine');
        var LINES = [
            ['上映中はお静かに、にゃ。', 'Quiet during the film, please. Meow.'],
            ['お席までご案内します。', 'Let me show you to your seat.'],
            ['ポップコーンは売り切れです。', 'We are out of popcorn, I am afraid.'],
            ['次の回は、あなたの作品です。', 'The next screening is yours.']
        ];
        var running = false, n = 0;
        function call() {
            if (running || reduce) return;
            running = true;
            var w = doc.createElement('div');
            w.className = 'v11-fuku-run'; w.setAttribute('aria-hidden', 'true');
            var im = doc.createElement('img'); im.src = 'images/usher-cat.png'; im.alt = '';
            var say = doc.createElement('span'); say.textContent = LINES[n++ % LINES.length][isEn() ? 1 : 0];
            w.appendChild(im); w.appendChild(say); body.appendChild(w);
            var done = function () { if (w.parentNode) w.parentNode.removeChild(w); running = false; };
            w.addEventListener('animationend', function (e) { if (e.target === w) done(); });
            setTimeout(done, 7000);
        }
        function wire() {
            if (!fine_) return;
            var b = fine_.querySelector('.fuku-call');
            if (b) { b.onclick = call; return; }
            var html = fine_.innerHTML, word = isEn() ? 'Fuku' : 'フク';
            var i = html.indexOf(word);
            if (i < 0) return;
            fine_.innerHTML = html.slice(0, i) + '<button type="button" class="fuku-call">' + word + '</button>' + html.slice(i + word.length);
            fine_.querySelector('.fuku-call').onclick = call;
        }
        wire();
        new MutationObserver(function () { setTimeout(wire, 0); }).observe(root, { attributes: true, attributeFilter: ['lang'] });

        // …and typing his name anywhere calls him too
        var typed = '';
        doc.addEventListener('keydown', function (e) {
            if (e.ctrlKey || e.metaKey || e.altKey || !e.key || e.key.length !== 1) return;
            var t = e.target;
            if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
            typed = (typed + e.key.toLowerCase()).slice(-4);
            if (typed === 'fuku') { typed = ''; call(); }
        });
        window.RyoStudio = { callFuku: call };

        // the tab keeps a seat warm while you are away
        var title = doc.title;
        doc.addEventListener('visibilitychange', function () {
            doc.title = doc.hidden ? (isEn() ? 'Intermission — RYO STUDIO' : '休憩中です — RYO STUDIO') : title;
        });

        if (window.console && console.log) {
            console.log('%cRYO STUDIO%c  Where Stories Come Alive', 'font:900 22px/1.2 Kanit,system-ui,sans-serif;color:#d9b15c', 'font:300 12px/2 system-ui,sans-serif;color:#9a8a6a');
            console.log('%cソースまで観てくださってありがとうございます。ご相談は X の DM へ → https://x.com/ryo05m\nヒント: キーボードで f, u, k, u と打つと、案内猫が通ります。', 'font:12px/1.7 system-ui,sans-serif;color:#8a7a5a');
        }
    });

    /* ---------- 7. paper and brass in 3D: tickets and the grand-prix plinth lean toward the pointer ---------- */
    safe(function () {
        if (!fine || reduce || !('rotate' in body.style)) return;
        Array.prototype.forEach.call(doc.querySelectorAll('[data-tilt3d]'), function (el) {
            var max = parseFloat(el.getAttribute('data-tilt3d')) || 6;
            var parts = Array.prototype.slice.call(el.querySelectorAll('[data-sheen]'));
            var cx = 0, cy = 0, cg = 0, tx = 0, ty = 0, tg = 0, mx = 0, my = 0, raf = 0, last = 0;
            var holder = el.parentNode;
            if (holder && getComputedStyle(holder).perspective === 'none') holder.style.perspective = '1500px';
            function frame(now) {
                var dt = Math.min(64, now - (last || now)); last = now;
                var k = 1 - Math.exp(-dt / 120), i;
                cx += (tx - cx) * k; cy += (ty - cy) * k; cg += (tg - cg) * k;
                // rotateX(a) then rotateY(b), small angles: one turn about the axis (a, b, 0)
                var ax = cx * max, ay = cy * max, ang = Math.sqrt(ax * ax + ay * ay);
                el.style.rotate = ang < 0.02 ? '' : ax.toFixed(3) + ' ' + ay.toFixed(3) + ' 0 ' + ang.toFixed(2) + 'deg';
                el.style.setProperty('--rx', cx.toFixed(3)); el.style.setProperty('--ry', cy.toFixed(3));
                el.style.setProperty('--sheen', cg.toFixed(3));
                el.style.setProperty('--mx', mx.toFixed(0) + 'px'); el.style.setProperty('--my', my.toFixed(0) + 'px');
                for (i = 0; i < parts.length; i++) {
                    parts[i].style.setProperty('--lx', (mx - parts[i].offsetLeft).toFixed(0) + 'px');
                    parts[i].style.setProperty('--ly', (my - parts[i].offsetTop).toFixed(0) + 'px');
                }
                if (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002 || Math.abs(tg - cg) > 0.004) { raf = requestAnimationFrame(frame); return; }
                raf = 0; last = 0;
                if (!tg) {
                    el.style.rotate = '';
                    ['--rx', '--ry', '--sheen', '--mx', '--my'].forEach(function (p) { el.style.removeProperty(p); });
                }
            }
            function kick() { if (!raf) raf = requestAnimationFrame(frame); }
            el.addEventListener('pointermove', function (e) {
                if (e.pointerType && e.pointerType !== 'mouse') return;
                var r = el.getBoundingClientRect();
                if (!r.width || !r.height) return;
                var x = clamp((e.clientX - r.left) / r.width, 0, 1), y = clamp((e.clientY - r.top) / r.height, 0, 1);
                ty = (x - 0.5) * 2; tx = -(y - 0.5) * 2; tg = 1;
                mx = x * el.offsetWidth; my = y * el.offsetHeight;
                kick();
            }, { passive: true });
            el.addEventListener('pointerleave', function () { tx = 0; ty = 0; tg = 0; kick(); }, { passive: true });
        });
    });

    /* ---------- 8. the slate in the lobby claps (and counts the takes) ---------- */
    safe(function () {
        var c = doc.querySelector('.corner-obj--clap');
        if (!c) return;
        c.innerHTML = '<i class="clap-arm"></i><span class="clap-slate"><i class="clap-bar"></i>' +
            '<span class="clap-cell"><b>SCENE</b><em>ABOUT</em></span><span class="clap-cell"><b>TAKE</b><em class="clap-take">01</em></span>' +
            '<span class="clap-cell clap-cell--wide"><b>DIRECTOR</b><em>RYO</em></span></span>';
        c.classList.add('is-live');
        c.removeAttribute('aria-hidden'); c.setAttribute('role', 'button'); c.setAttribute('tabindex', '0');
        var label = function () { c.setAttribute('aria-label', isEn() ? 'Clap the slate' : 'カチンコを鳴らす'); };
        label();
        new MutationObserver(label).observe(root, { attributes: true, attributeFilter: ['lang'] });

        var SHOUT = ['ACTION!', 'ROLLING!', 'ONE MORE!', 'OK!'];
        var take = 1, takeEl = c.querySelector('.clap-take'), actx = null, busy = false;
        function clack(delay) {
            try {
                var AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return;
                actx = actx || new AC();
                if (actx.state === 'suspended') actx.resume();
                var t = actx.currentTime + delay, len = Math.floor(actx.sampleRate * 0.09), i;
                var buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
                for (i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
                var src = actx.createBufferSource(); src.buffer = buf;
                var bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.8;
                var g = actx.createGain(); g.gain.setValueAtTime(0.34, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
                src.connect(bp); bp.connect(g); g.connect(actx.destination); src.start(t);
                var o = actx.createOscillator(), og = actx.createGain();
                o.type = 'triangle'; o.frequency.setValueAtTime(340, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.06);
                og.gain.setValueAtTime(0.0001, actx.currentTime); og.gain.setValueAtTime(0.2, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
                o.connect(og); og.connect(actx.destination); o.start(t); o.stop(t + 0.09);
            } catch (e) { /* a silent slate is still a slate */ }
        }
        function go() {
            if (busy) return;
            busy = true;
            var hit = reduce ? 0 : 290;
            clack(hit / 1000);
            c.classList.remove('is-clap'); void c.offsetWidth; c.classList.add('is-clap');
            setTimeout(function () {
                take++; takeEl.textContent = (take < 10 ? '0' : '') + take;
                var s = doc.createElement('span');
                s.className = 'clap-shout'; s.setAttribute('aria-hidden', 'true'); s.textContent = SHOUT[(take - 2) % SHOUT.length];
                c.appendChild(s);
                setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 1100);
            }, hit);
            setTimeout(function () { c.classList.remove('is-clap'); busy = false; }, hit + 340);
        }
        c.addEventListener('click', go);
        c.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });

    /* ---------- 9. end credits: the ticket you picked comes along, and a first line you can paste ---------- */
    safe(function () {
        var wrap = doc.querySelector('#contact .v2-cta-ring-wrap');
        if (!wrap) return;
        var card = null, done = 0, timer = 0;
        var box = doc.createElement('div'); box.className = 'fin-brief';
        var chip = doc.createElement('p'); chip.className = 'fin-brief-plan'; chip.hidden = true;
        var chipK = doc.createElement('span'), chipV = doc.createElement('b'); chip.appendChild(chipK); chip.appendChild(chipV);
        var btn = doc.createElement('button'); btn.type = 'button'; btn.className = 'fin-brief-btn';
        btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg><span></span>';
        var lab = btn.querySelector('span');
        lab.setAttribute('aria-live', 'polite');
        box.appendChild(chip); box.appendChild(btn);
        wrap.parentNode.insertBefore(box, wrap.nextSibling);

        var T = function (jp, en) { return isEn() ? en : jp; };
        var text = function (sel) { var n = card && card.querySelector(sel); return n ? n.textContent.replace(/\s+/g, ' ').trim() : ''; };
        function render() {
            lab.textContent = done === 1 ? T('コピーしました。DMに貼り付けてお送りください', 'Copied. Paste it into your DM')
                : done === -1 ? T('コピーできませんでした。DMに直接お書きください', 'Could not copy. Please write to me directly')
                : T('相談文のひな形をコピーする', 'Copy a first message to send');
            btn.classList.toggle('is-done', done === 1);
            if (card) { chip.hidden = false; chipK.textContent = T('お持ちのチケット', 'YOUR TICKET'); chipV.textContent = text('.pricing-plan'); }
        }
        function brief() {
            var plan = card ? text('.pricing-plan') + T('（', ' (') + text('.pricing-unit') + T('）', ')') : '';
            return isEn()
                ? ['Hi RYO STUDIO,', "I've seen your portfolio and would like to talk about a video project.", '']
                    .concat(plan ? ['- Plan: ' + plan] : [])
                    .concat(["- What I'd like to make: ", '- Where it will be used (social, web, event...): ', '- Preferred deadline: ', '- Rough budget: ']).join('\n')
                : ['RYO STUDIO さま', 'ポートフォリオを拝見しました。映像制作について相談させてください。', '']
                    .concat(plan ? ['・希望のプラン: ' + plan] : [])
                    .concat(['・つくりたい映像: ', '・使う場面（SNS・Web・イベントなど）: ', '・希望の納期: ', '・予算の目安: ']).join('\n');
        }
        function copy(s) {
            if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(s);
            return new Promise(function (ok, ng) {
                var ta = doc.createElement('textarea');
                ta.value = s; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
                body.appendChild(ta); ta.select();
                var good = false;
                try { good = doc.execCommand('copy'); } catch (e) { good = false; }
                body.removeChild(ta);
                if (good) ok(); else ng();
            });
        }
        function settle(v) { done = v; render(); clearTimeout(timer); timer = setTimeout(function () { done = 0; render(); }, 3600); }
        btn.addEventListener('click', function () { copy(brief()).then(function () { settle(1); }, function () { settle(-1); }); });
        doc.addEventListener('click', function (e) {
            var a = e.target && e.target.closest ? e.target.closest('.tkt .pricing-cta') : null;
            if (!a) return;
            card = a.closest('.tkt'); render();
            // the stub tears a little as you take it to the box office
            var torn = card;
            torn.classList.add('is-torn');
            setTimeout(function () { torn.classList.remove('is-torn'); }, 1500);
        });
        new MutationObserver(function () { setTimeout(render, 0); }).observe(root, { attributes: true, attributeFilter: ['lang'] });
        render();
        window.RyoStudio = window.RyoStudio || {};
        window.RyoStudio.brief = brief;
    });

    /* ---------- 10. the leader has left the screen: take it off the reel ---------- */
    safe(function () {
        var lead = doc.getElementById('v11Leader');
        if (lead) setTimeout(function () { if (lead.parentNode) lead.parentNode.removeChild(lead); root.classList.remove("v11-leading"); }, 4600);
    });

    /* ---------- 11. the browser's own frame follows the house lights (phones) ---------- */
    safe(function () {
        var meta = doc.querySelector('meta[name="theme-color"]');
        if (!meta || !('MutationObserver' in window)) return;
        var light = '';
        function set() {
            var dark = body.classList.contains('nav-on-dark') || root.classList.contains('v11-menu-open');
            if (!dark && !light) light = getComputedStyle(body).backgroundColor || '#f5f1e8';
            meta.setAttribute('content', dark ? '#0b0906' : (light || '#f5f1e8'));
        }
        new MutationObserver(set).observe(body, { attributes: true, attributeFilter: ['class'] });
        new MutationObserver(set).observe(root, { attributes: true, attributeFilter: ['class'] });
        set();
    });

    /* ---------- 12. the seal on the gold ticket shimmers only while the box office is on screen ---------- */
    safe(function () {
        var grid = doc.querySelector('#pricing .pricing-grid');
        if (!grid) return;
        if (!('IntersectionObserver' in window)) { grid.classList.add('is-inview'); return; }
        new IntersectionObserver(function (es) { grid.classList.toggle('is-inview', es[0].isIntersecting); }, { rootMargin: '10% 0px' }).observe(grid);
    });
})();

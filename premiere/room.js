/* v10 PREMIERE — scroll-driven 3D screening room (three.js, loaded only when the section comes near) */
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const sec = document.getElementById('premiere');
if (sec) init();

function init() {
    const pin = sec.querySelector('.prm-pin');
    const canvas = sec.querySelector('.prm-canvas');
    const tip = sec.querySelector('.prm-tip');
    const stages = [...sec.querySelectorAll('.prm-stage')];
    const rail = [...sec.querySelectorAll('.prm-rail span')];
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

    let target = reduce ? 0.6 : 0, p = target, inView = false, paused = false, room = null, loading = false;

    function measure() {
        if (reduce) return;
        const r = sec.getBoundingClientRect();
        const span = r.height - innerHeight;
        target = span > 0 ? clamp(-r.top / span, 0, 1) : 0;
    }
    function paintDom() {
        sec.style.setProperty('--prm-p', p.toFixed(4));
        sec.style.setProperty('--prm-fill', clamp(p / 0.1, 0, 1) * 100 + '%');
        const on = [p < 0.115, p >= 0.42 && p < 0.82, p >= 0.9];
        stages.forEach((s, i) => s.classList.toggle('on', on[i]));
        sec.classList.toggle('is-seat', p >= 0.42 && p < 0.9);       // the film strip is on the desk while seated
        const zone = p < 0.14 ? 0 : p < 0.42 ? 1 : p < 0.82 ? 2 : 3;
        rail.forEach((s, i) => s.classList.toggle('on', i === zone));
    }

    addEventListener('scroll', measure, { passive: true });
    addEventListener('resize', () => { measure(); if (room) room.resize(); });
    document.addEventListener('premiere:screening', e => { paused = !!e.detail.open; if (room) room.setPlaying(inView && !paused); kick(); });
    document.addEventListener('visibilitychange', () => { if (room) room.setPlaying(inView && !paused && !document.hidden); kick(); });

    new IntersectionObserver(es => {
        inView = es[0].isIntersecting;
        if (inView && !room && !loading) boot();
        if (room) room.setPlaying(inView && !paused);
        kick();
    }, { rootMargin: '60% 0px 60% 0px' }).observe(sec);

    let raf = 0, last = 0;
    function kick() { if (!raf && inView && !paused && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    function frame(now) {
        raf = 0;
        const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;   // rAF time can precede the kick() timestamp
        p += (target - p) * (1 - Math.exp(-dt * 6));
        if (Math.abs(target - p) < 0.0004) p = target;
        paintDom();
        if (room) room.render(p, now / 1000, dt);
        kick();
    }
    measure(); p = target; paintDom();

    async function boot() {
        loading = true;
        try {
            const probe = document.createElement('canvas');
            if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) throw new Error('no webgl');
            const THREE = await import(THREE_URL);
            const data = JSON.parse(document.getElementById('premiereData').textContent);
            data.order = (data.order || Object.keys(data.works)).filter(k => data.works[k]);
            room = buildRoom(THREE, { canvas, pin, tip, sec, reduce, data });
            room.setPlaying(inView && !paused);
            room.render(p, performance.now() / 1000, 0);
            sec.classList.add('is-live');
        } catch (e) {
            console.warn('[premiere] 3D room unavailable, poster fallback stays', e);
        }
        loading = false;
    }
}

function buildRoom(THREE, { canvas, pin, tip, sec, reduce, data }) {
    const mobile = matchMedia('(max-width: 900px)').matches;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040305);
    scene.fog = new THREE.FogExp2(0x040305, 0.016);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);

    /* ---- dimensions ---- */
    const SW = 12.4, SH = SW / (960 / 432), SY = 3.75, SZ = -14;      // screen
    const HALF = 9.5, CEIL = 9.6, BACK = 16, ROWS = 14, ROW_D = 1.25, ROW_Z0 = -4.4, RISE = 0.2;
    const floorY = r => r * RISE;
    const LAND_Y = floorY(ROWS - 1) + RISE;                            // landing behind the last row (door level)

    const std = (color, rough = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra });
    const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...extra });
    const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); scene.add(m); return m; };

    /* ---- lights ---- */
    scene.add(new THREE.HemisphereLight(0x4a3a5c, 0x050305, 0.55));
    const screenLight = new THREE.PointLight(0xbfd8ff, 260, 0, 1.7);
    screenLight.position.set(0, SY + 0.4, SZ + 2.2);
    scene.add(screenLight);
    const lobbyLight = new THREE.PointLight(0xffc98a, 60, 22, 1.6);
    lobbyLight.position.set(0, LAND_Y + 3.4, BACK + 4.2);
    scene.add(lobbyLight);

    /* ---- shell ---- */
    const wallMat = std(0x121018, 0.92);
    add(new THREE.BoxGeometry(HALF * 2, 1, 11), std(0x09080b, 0.55), 0, -0.5, SZ + 4.5);                 // front floor (slightly glossy)
    for (let r = 0; r < ROWS; r++) {
        const h = floorY(r) + 0.5;
        add(new THREE.BoxGeometry(HALF * 2, h, ROW_D), std(0x0d0b10, 0.95), 0, h / 2 - 0.5, ROW_Z0 + r * ROW_D);
    }
    const landZ0 = ROW_Z0 + (ROWS - 0.5) * ROW_D;
    add(new THREE.BoxGeometry(HALF * 2, LAND_Y + 0.5, BACK + 8 - landZ0), std(0x0d0b10, 0.95), 0, (LAND_Y + 0.5) / 2 - 0.5, (landZ0 + BACK + 8) / 2);
    add(new THREE.PlaneGeometry(HALF * 2, 40), std(0x08070a, 1), 0, CEIL, 2).rotation.x = Math.PI / 2;
    add(new THREE.PlaneGeometry(HALF * 2, CEIL + 1), std(0x070609, 1), 0, CEIL / 2, SZ - 0.3);            // screen wall
    [-1, 1].forEach(s => { const w = add(new THREE.PlaneGeometry(44, CEIL + 1), wallMat, s * HALF, CEIL / 2, 4); w.rotation.y = -s * Math.PI / 2; });

    /* acoustic ribs on side walls */
    {
        const n = 26, ribs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, CEIL, 0.55), std(0x1b1722, 0.8), n * 2);
        const m = new THREE.Matrix4(); let k = 0;
        for (let i = 0; i < n; i++) [-1, 1].forEach(s => { m.makeTranslation(s * (HALF - 0.14), CEIL / 2, SZ + 1 + i * 1.18); ribs.setMatrixAt(k++, m); });
        scene.add(ribs);
    }

    /* glow sprite texture */
    const glowTex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
        const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(255,255,255,.45)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(c);
    })();
    const glow = (x, y, z, size, color, opacity) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
        s.position.set(x, y, z); s.scale.setScalar(size); scene.add(s); return s;
    };

    /* sconces */
    for (let i = 0; i < 6; i++) [-1, 1].forEach(s => {
        const z = SZ + 5 + i * 4.6, y = Math.max(0, floorY((z - ROW_Z0) / ROW_D)) + 3.9;
        add(new THREE.BoxGeometry(0.06, 0.9, 0.16), basic(0xffd89a), s * (HALF - 0.34), y, z);
        glow(s * (HALF - 0.5), y, z, 3.4, 0xffb45e, 0.3);
    });

    /* seats */
    {
        const per = mobile ? 6 : 9, count = ROWS * per * 2;
        const backs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.66, 0.82, 0.14), std(0x5c121b, 0.6), count);
        const cush = new THREE.InstancedMesh(new THREE.BoxGeometry(0.66, 0.16, 0.52), std(0x47101a, 0.7), count);
        const arms = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.3, 0.5), std(0x0c0a0e, 0.5), count);
        const m = new THREE.Matrix4(); let k = 0;
        for (let r = 0; r < ROWS; r++) for (let i = 0; i < per; i++) [-1, 1].forEach(s => {
            const x = s * (1.4 + i * 0.8), y = floorY(r), z = ROW_Z0 + r * ROW_D;
            m.makeRotationX(0.13); m.setPosition(x, y + 0.78, z + 0.3); backs.setMatrixAt(k, m);
            m.makeTranslation(x, y + 0.42, z); cush.setMatrixAt(k, m);
            m.makeTranslation(x + s * 0.37, y + 0.56, z); arms.setMatrixAt(k, m);
            k++;
        });
        scene.add(backs, cush, arms);
    }

    /* aisle step lights */
    {
        const lights = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.03, 0.05), basic(0xffc56a), ROWS * 2);
        const m = new THREE.Matrix4(); let k = 0;
        for (let r = 0; r < ROWS; r++) [-1, 1].forEach(s => { m.makeTranslation(s * 0.82, floorY(r) + 0.02, ROW_Z0 + r * ROW_D - ROW_D / 2 + 0.03); lights.setMatrixAt(k++, m); });
        scene.add(lights);
        for (let r = 1; r < ROWS; r += 3) glow(0, floorY(r) + 0.1, ROW_Z0 + r * ROW_D - 0.6, 3.2, 0xffb45e, 0.1);
    }

    /* ---- screen ---- */
    const loader = new THREE.TextureLoader();
    const ASPECT = SW / SH;
    /* centre-crop any picture to the scope screen */
    const fit = (tex, w, h) => {
        const a = w / h;
        if (a < ASPECT) { tex.repeat.set(1, a / ASPECT); tex.offset.set(0, (1 - a / ASPECT) / 2); }
        else { tex.repeat.set(ASPECT / a, 1); tex.offset.set((1 - ASPECT / a) / 2, 0); }
    };
    const screenMat = basic(0xffffff);
    add(new THREE.PlaneGeometry(SW + 0.5, SH + 0.5), basic(0x000000), 0, SY, SZ - 0.02);
    const screen = add(new THREE.PlaneGeometry(SW, SH), screenMat, 0, SY, SZ);
    const halo = glow(0, SY, SZ + 0.3, 30, 0x9fc4ff, 0.2);

    /* one poster + one looping video per work, made on first use and kept */
    const media = {};
    /* the strip works before the 3D room has loaded, so start from whatever is already in the gate */
    const picked = window.PremiereScreening && window.PremiereScreening.reelKey ? window.PremiereScreening.reelKey() : null;
    let cur = data.works[picked] ? picked : data.order[0], playing = false, leaderStart = -1, leaderNo = 1;
    screen.userData.key = cur;
    function mediaOf(key) {
        if (media[key]) return media[key];
        const w = data.works[key], m = media[key] = { poster: null, video: null, tex: null };
        m.poster = loader.load(w.poster, t => fit(t, t.image.width, t.image.height)); m.poster.colorSpace = THREE.SRGBColorSpace;
        if (w.loop) {
            const v = m.video = document.createElement('video');
            v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
            v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
            v.src = w.loop;
            v.addEventListener('playing', () => {
                if (!m.tex) { m.tex = new THREE.VideoTexture(v); m.tex.colorSpace = THREE.SRGBColorSpace; fit(m.tex, v.videoWidth, v.videoHeight); }
                if (cur === key && leaderStart < 0) show(key);
            });
        }
        return m;
    }
    function show(key) {
        const m = mediaOf(key), tex = m.tex || m.poster;
        screenMat.map = tex; reflMat.map = tex; screenMat.needsUpdate = reflMat.needsUpdate = true; screenMat.color.setScalar(1);
    }

    /* film leader shown while the reel is changed */
    const leadC = document.createElement('canvas'); leadC.width = 512; leadC.height = Math.round(512 / ASPECT);
    const leadG = leadC.getContext('2d'), leadTex = new THREE.CanvasTexture(leadC); leadTex.colorSpace = THREE.SRGBColorSpace;
    function drawLeader(no, k) {
        const W = leadC.width, H = leadC.height, cx = W / 2, cy = H / 2, R = H * 0.42, g = leadG;
        g.fillStyle = '#1a1713'; g.fillRect(0, 0, W, H);
        g.fillStyle = 'rgba(243,238,227,.16)'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, W, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(243,238,227,.75)'; g.lineWidth = 2;
        g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(cx, cy, R * 0.8, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.moveTo(0, cy); g.lineTo(W, cy); g.moveTo(cx, 0); g.lineTo(cx, H); g.stroke();
        g.fillStyle = '#f3eee3'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${Math.round(H * 0.56)}px Kanit, Arial, sans-serif`;
        g.fillText(String(no), cx, cy + H * 0.03);
        g.fillStyle = 'rgba(243,238,227,.5)';
        for (let i = 0; i < 3; i++) g.fillRect(Math.random() * W, 0, 1, H);
        leadTex.needsUpdate = true;
    }
    function changeReel(key, index) {
        if (key === cur || !data.works[key]) return;
        Object.values(media).forEach(m => { if (m.video) m.video.pause(); });
        cur = key; screen.userData.key = key;
        const m = mediaOf(key);
        if (playing && m.video) { const pr = m.video.play(); if (pr && pr.catch) pr.catch(() => {}); }
        if (reduce) { show(key); return; }
        leaderNo = index + 1; leaderStart = -2;                     // -2: start on the next rendered frame
        screenMat.map = leadTex; reflMat.map = leadTex; screenMat.needsUpdate = reflMat.needsUpdate = true;
    }
    document.addEventListener('premiere:reel', e => changeReel(e.detail.key, e.detail.index));

    /* floor reflection of the screen */
    const reflAlpha = (() => {
        const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d');
        const grd = g.createLinearGradient(0, 64, 0, 0); grd.addColorStop(0, '#fff'); grd.addColorStop(0.55, '#333'); grd.addColorStop(1, '#000');
        g.fillStyle = grd; g.fillRect(0, 0, 4, 64); return new THREE.CanvasTexture(c);
    })();
    const reflGeo = new THREE.PlaneGeometry(SW, 7.6);
    { const uv = reflGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); }
    const reflMat = basic(0xffffff, { alphaMap: reflAlpha, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false });
    const refl = add(reflGeo, reflMat, 0, 0.012, SZ + 0.2 + 3.8); refl.rotation.x = -Math.PI / 2;
    show(cur);

    /* curtains */
    {
        const mat = std(0x430a12, 0.86, { side: THREE.DoubleSide });
        [-1, 1].forEach(s => {
            const g = new THREE.PlaneGeometry(3.6, CEIL, 48, 1), pos = g.attributes.position;
            for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 9.5) * 0.14 + Math.sin(pos.getX(i) * 3.1) * 0.08);
            g.computeVertexNormals();
            add(g, mat, s * (SW / 2 + 1.75), CEIL / 2, SZ + 0.35);
        });
        const g = new THREE.PlaneGeometry(HALF * 2, 2.2, 90, 1), pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 7) * 0.12);
        g.computeVertexNormals();
        add(g, mat, 0, CEIL - 1.0, SZ + 0.5);
    }

    /* ceiling pin lights */
    {
        const n = 160, pos = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() * 2 - 1) * (HALF - 0.6); pos[i * 3 + 1] = CEIL - 0.05; pos[i * 3 + 2] = SZ + 2 + Math.random() * 28; }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffdcaa, size: 0.07, map: glowTex, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })));
    }

    /* ---- projector beam + dust ---- */
    const APEX = new THREE.Vector3(0, CEIL - 1.3, BACK - 0.6);
    const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => new THREE.Vector3(a * SW / 2, SY + b * SH / 2, SZ + 0.05));
    const beamUniforms = { uColor: { value: new THREE.Color(0xbfd8ff) }, uTime: { value: 0 }, uGain: { value: 1 } };
    {
        const v = [], t = [];
        for (let i = 0; i < 4; i++) {
            const a = corners[i], b = corners[(i + 1) % 4];
            v.push(APEX.x, APEX.y, APEX.z, a.x, a.y, a.z, b.x, b.y, b.z); t.push(0, 1, 1);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 1));
        scene.add(new THREE.Mesh(g, new THREE.ShaderMaterial({
            uniforms: beamUniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
            vertexShader: 'attribute float aT; varying float vT; varying vec3 vW; void main(){ vT=aT; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
            fragmentShader: 'uniform vec3 uColor; uniform float uTime; uniform float uGain; varying float vT; varying vec3 vW;' +
                'void main(){ float haze=0.5+0.5*sin(vW.x*1.7+vW.y*2.3+vW.z*0.6+uTime*0.5)*sin(vW.z*0.9-uTime*0.3);' +
                'float flick=0.93+0.07*sin(uTime*23.0)*sin(uTime*7.1);' +
                'float a=(0.03+0.085*pow(1.0-vT,1.4))*(0.65+0.35*haze)*flick*uGain; gl_FragColor=vec4(uColor*a,1.0); }'
        })));
        add(new THREE.BoxGeometry(0.9, 0.5, 0.2), basic(0x030303), APEX.x, APEX.y, BACK - 0.1);
        glow(APEX.x, APEX.y, APEX.z - 0.2, 1.6, 0xffffff, 0.9);
    }
    const dustUniforms = { uTime: { value: 0 }, uColor: beamUniforms.uColor, uSize: { value: 26 * renderer.getPixelRatio() } };
    {
        const n = mobile ? 260 : 620, pos = new Float32Array(n * 3), ph = new Float32Array(n);
        const q = new THREE.Vector3();
        for (let i = 0; i < n; i++) {
            q.set((Math.random() - 0.5) * SW, SY + (Math.random() - 0.5) * SH, SZ).lerp(APEX, 0.08 + Math.random() * 0.86);
            pos[i * 3] = q.x; pos[i * 3 + 1] = q.y; pos[i * 3 + 2] = q.z; ph[i] = Math.random() * 6.283;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
        scene.add(new THREE.Points(g, new THREE.ShaderMaterial({
            uniforms: dustUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: 'attribute float aPh; uniform float uTime; uniform float uSize; varying float vA;' +
                'void main(){ vec3 p=position; p.x+=sin(uTime*0.21+aPh)*0.35; p.y+=cos(uTime*0.17+aPh*1.7)*0.28; p.z+=sin(uTime*0.13+aPh*2.3)*0.4;' +
                'vec4 mv=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=uSize*(0.5+0.5*sin(aPh*5.0))/max(1.0,-mv.z);' +
                'vA=(0.35+0.65*abs(sin(uTime*0.6+aPh*3.0)))*smoothstep(0.4,2.5,-mv.z); }',
            fragmentShader: 'uniform vec3 uColor; varying float vA; void main(){ float d=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.0,d)*vA*0.55; gl_FragColor=vec4(mix(uColor,vec3(1.0),0.4)*a,1.0); }'
        })));
    }

    /* ---- back wall with the door ---- */
    const DOOR_W = 3.2, DOOR_H = 3.3;
    {
        const side = (HALF * 2 - DOOR_W) / 2;
        [-1, 1].forEach(s => add(new THREE.BoxGeometry(side, CEIL + 1, 0.3), wallMat, s * (DOOR_W / 2 + side / 2), CEIL / 2, BACK));
        add(new THREE.BoxGeometry(DOOR_W, CEIL - LAND_Y - DOOR_H, 0.3), wallMat, 0, LAND_Y + DOOR_H + (CEIL - LAND_Y - DOOR_H) / 2, BACK);
        const trim = basic(0xc79a4a);
        [-1, 1].forEach(s => add(new THREE.BoxGeometry(0.07, DOOR_H, 0.34), trim, s * (DOOR_W / 2 + 0.03), LAND_Y + DOOR_H / 2, BACK));
        add(new THREE.BoxGeometry(DOOR_W + 0.13, 0.07, 0.34), trim, 0, LAND_Y + DOOR_H + 0.03, BACK);
        /* lobby sign */
        const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
        g.fillStyle = '#0a0809'; g.fillRect(0, 0, 512, 128);
        g.strokeStyle = '#d9b15c'; g.lineWidth = 3; g.strokeRect(8, 8, 496, 112);
        g.fillStyle = '#f1d08a'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '700 54px Kanit, Arial, sans-serif'; g.fillText('SCREEN 01', 256, 52);
        g.font = '500 20px Kanit, Arial, sans-serif'; g.fillStyle = '#d9b15c'; g.fillText('P R E M I E R E   —   N O W   S H O W I N G', 256, 98);
        const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
        add(new THREE.PlaneGeometry(2.8, 0.7), basic(0xffffff, { map: tex }), 0, LAND_Y + DOOR_H + 0.75, BACK + 0.17);
        glow(0, LAND_Y + DOOR_H + 0.75, BACK + 0.6, 4.5, 0xffb45e, 0.22);
        /* lobby side walls */
        [-1, 1].forEach(s => { const w = add(new THREE.PlaneGeometry(14, CEIL + 1), std(0x1a1512, 0.8), s * 5.6, CEIL / 2, BACK + 6.5); w.rotation.y = -s * Math.PI / 2; });
    }
    const leaves = [-1, 1].map(s => {
        const pivot = new THREE.Group(); pivot.position.set(s * DOOR_W / 2, LAND_Y, BACK + 0.05);
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W / 2, DOOR_H, 0.09), std(0x2a1710, 0.45));
        leaf.position.set(-s * DOOR_W / 4, DOOR_H / 2, 0);
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), basic(0x8fb4e8, { transparent: true, opacity: 0.5 }));
        win.position.set(-s * DOOR_W / 4, DOOR_H * 0.68, 0.05);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.9, 0.06), basic(0xd9b15c));
        bar.position.set(-s * (DOOR_W / 2 - 0.16), DOOR_H * 0.48, 0.08);
        pivot.add(leaf, win, bar); scene.add(pivot);
        pivot.userData.s = s; return pivot;
    });

    /* ---- backlit posters in the lobby, beside the door (shorts) ---- */
    const posters = [];
    {
        const w = 2.5, h = w * 9 / 16, x = DOOR_W / 2 + 0.55 + w / 2, zf = BACK + 0.18;
        [['hanaokuri', 'images/now-hanaokuri.webp', -x, LAND_Y + 2.5], ['juuen', 'images/now-juuen.webp', -x, LAND_Y + 0.92], ['mewotojite', 'images/now-mewotojite.webp', x, LAND_Y + 2.5]].forEach(([key, src, px, py]) => {
            const tex = loader.load(src); tex.colorSpace = THREE.SRGBColorSpace;
            const mat = basic(0xd0d0d0, { map: tex });
            add(new THREE.PlaneGeometry(w + 0.12, h + 0.12), basic(0xc79a4a), px, py, zf - 0.01);
            const face = add(new THREE.PlaneGeometry(w, h), mat, px, py, zf);
            const gl = glow(px, py, zf + 0.5, 5.2, 0xffe2b0, 0.1);
            face.userData.key = key; face.userData.mat = mat; face.userData.glow = gl;
            posters.push(face);
        });
        const c = document.createElement('canvas'); c.width = 512; c.height = 300; const g = c.getContext('2d');
        g.fillStyle = '#0a0809'; g.fillRect(0, 0, 512, 300);
        g.strokeStyle = 'rgba(217,177,92,.7)'; g.lineWidth = 2; g.strokeRect(10, 10, 492, 280);
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = '#d9b15c'; g.font = '500 22px Kanit, Arial, sans-serif'; g.fillText('N O W   S H O W I N G', 256, 70);
        g.fillStyle = '#f3eee3'; g.font = '800 64px Kanit, Arial, sans-serif'; g.fillText('SHORT', 256, 140); g.fillText('FILMS', 256, 208);
        g.fillStyle = 'rgba(243,238,227,.6)'; g.font = '500 18px Kanit, Arial, sans-serif'; g.fillText('SCREEN 02  /  03  /  04', 256, 258);
        const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
        add(new THREE.PlaneGeometry(w, w * 300 / 512), basic(0xffffff, { map: tex }), x, LAND_Y + 0.9, zf);
    }
    const pickables = [screen, ...posters];

    /* ---- camera path ---- */
    const TARGET = new THREE.Vector3(0, SY, SZ);
    const EYE = 1.55;
    let endZ = SZ + 7;
    const keys = () => [
        [0.00, 0, LAND_Y + EYE, BACK + 8.2],
        [0.14, 0, LAND_Y + EYE, BACK + 0.4],
        [0.42, 0, floorY(7) + EYE + 0.1, ROW_Z0 + 7.2 * ROW_D],
        [0.62, 0, floorY(4) + 1.75, ROW_Z0 + 4 * ROW_D],
        [0.82, 0, floorY(4) + 1.78, ROW_Z0 + 3.4 * ROW_D],
        [1.00, 0, SY, endZ]
    ];
    const ease = t => t * t * (3 - 2 * t);
    const camPos = new THREE.Vector3(), look = new THREE.Vector3(), mouse = new THREE.Vector2(), mouseS = new THREE.Vector2();
    function pathAt(p) {
        const k = keys(); let i = 0;
        while (i < k.length - 2 && p > k[i + 1][0]) i++;
        const a = k[i], b = k[i + 1], t = ease(Math.min(1, Math.max(0, (p - a[0]) / (b[0] - a[0]))));
        camPos.set(a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t);
    }

    function resize() {
        const w = pin.clientWidth, h = pin.clientHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / h; camera.fov = camera.aspect < 0.8 ? 58 : 42; camera.updateProjectionMatrix();
        const tan = Math.tan(camera.fov * Math.PI / 360);
        const cover = Math.min(SH / 2 / tan, SW / 2 / (tan * camera.aspect)) * 0.97;
        const portrait = (SW / 2 / (tan * camera.aspect)) * 0.42;
        endZ = SZ + (camera.aspect < 0.8 ? Math.max(cover, Math.min(portrait, 12)) : cover);
    }
    resize();

    /* ---- ambilight: tint the room with the picture ---- */
    const amb = document.createElement('canvas'); amb.width = 8; amb.height = 4;
    const ambCtx = amb.getContext('2d', { willReadFrequently: true });
    const ambColor = new THREE.Color(0xbfd8ff), ambTarget = new THREE.Color(0xbfd8ff);
    let ambClock = 0, ambLum = 0.6;
    function sampleAmb() {
        const video = leaderStart === -1 ? mediaOf(cur).video : null;
        if (!video || video.readyState < 2) return;
        try {
            ambCtx.drawImage(video, 0, 0, 8, 4);
            const d = ambCtx.getImageData(0, 0, 8, 4).data; let r = 0, g = 0, b = 0;
            for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
            const n = d.length / 4 * 255; r /= n; g /= n; b /= n;
            const mx = Math.max(r, g, b, 0.001);
            if (!Number.isFinite(mx)) return;
            ambLum = 0.35 + 0.65 * Math.min(1, mx * 1.6);
            ambTarget.setRGB(0.25 + 0.75 * r / mx, 0.25 + 0.75 * g / mx, 0.25 + 0.75 * b / mx, THREE.SRGBColorSpace);
        } catch (e) { /* tainted or not ready */ }
    }

    /* ---- pointer: parallax + pick ---- */
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    let hover = null, curP = 0;
    function pick(e) {
        const r = canvas.getBoundingClientRect();
        ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        mouse.copy(ndc);
        ray.setFromCamera(ndc, camera);
        const hit = ray.intersectObjects(pickables, false)[0];
        return hit ? hit.object : null;
    }
    canvas.addEventListener('pointermove', e => {
        const o = pick(e);
        if (o !== hover) {
            if (hover && hover.userData.mat) hover.userData.mat.color.set(0xd0d0d0);
            hover = o;
            if (hover && hover.userData.mat) hover.userData.mat.color.set(0xffffff);
            sec.classList.toggle('is-poster-hover', !!hover);
            if (tip) { tip.textContent = hover ? data.works[hover.userData.key].title + ' — ▶ PLAY' : ''; tip.classList.toggle('on', !!hover); }
        }
        if (tip && hover) { const r = pin.getBoundingClientRect(); tip.style.transform = `translate(${e.clientX - r.left + 16}px, ${e.clientY - r.top + 18}px)`; }
    });
    canvas.addEventListener('pointerleave', () => { mouse.set(0, 0); hover = null; sec.classList.remove('is-poster-hover'); if (tip) tip.classList.remove('on'); });
    canvas.addEventListener('click', e => { const o = pick(e); if (o && window.PremiereScreening) window.PremiereScreening.open(o.userData.key, 0); });

    function setPlaying(on) {
        playing = on;
        const v = mediaOf(cur).video;
        if (on && v) { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); }
        if (!on) Object.values(media).forEach(m => { if (m.video) m.video.pause(); });
    }

    const tcEl = sec.querySelector('.prm-tc'), two = n => String(n).padStart(2, '0');
    let tcClock = 0;
    function paintTc() {
        if (!tcEl) return;
        const v = mediaOf(cur).video, t = v ? v.currentTime : 0;
        tcEl.textContent = `REEL ${two(data.order.indexOf(cur) + 1)}/${two(data.order.length)} — TC 00:${two(Math.floor(t / 60))}:${two(Math.floor(t % 60))}:${two(Math.floor((t % 1) * 24))} — 24 FPS`;
    }

    function render(p, time, dt) {
        curP = p;
        pathAt(p);
        const par = reduce ? 0 : (1 - ease(Math.min(1, Math.max(0, (p - 0.82) / 0.18))));
        mouseS.lerp(mouse, 1 - Math.exp(-dt * 3));
        const sway = reduce ? 0 : Math.sin(time * 0.5) * 0.03;
        camera.position.set(camPos.x + mouseS.x * 0.55 * par, camPos.y + mouseS.y * 0.22 * par + sway * par, camPos.z);
        look.copy(TARGET); look.x += mouseS.x * 0.9 * par; look.y += mouseS.y * 0.45 * par;
        /* seated: aim a little low so the picture sits clear above the ticket and the film strip */
        look.y -= 1.5 * ease(Math.min(1, Math.max(0, (p - 0.34) / 0.14))) * (1 - ease(Math.min(1, Math.max(0, (p - 0.8) / 0.1))));
        camera.lookAt(look);

        const open = ease(Math.min(1, Math.max(0, (p - 0.01) / 0.1)));
        leaves.forEach(l => { l.rotation.y = l.userData.s * (0.1 + open * 1.72); });
        lobbyLight.intensity = 60 * (1 - ease(Math.min(1, p / 0.3)) * 0.8);

        if (leaderStart !== -1) {
            if (leaderStart === -2) leaderStart = time;
            const k = (time - leaderStart) / 0.75;
            if (k >= 1) { leaderStart = -1; show(cur); }
            else { drawLeader(leaderNo, k); screenMat.color.setScalar(0.78 + Math.random() * 0.22); }
        }
        tcClock += dt;
        if (tcClock > 0.09) { tcClock = 0; paintTc(); }

        ambClock += dt;
        if (ambClock > 0.16) { ambClock = 0; sampleAmb(); }
        ambColor.lerp(ambTarget, 1 - Math.exp(-dt * 4));
        screenLight.color.copy(ambColor); screenLight.intensity = 260 * ambLum;
        halo.material.color.copy(ambColor); halo.material.opacity = 0.2 * ambLum * (1 - ease(Math.min(1, Math.max(0, (p - 0.84) / 0.14))));
        beamUniforms.uColor.value.copy(ambColor); beamUniforms.uTime.value = time; dustUniforms.uTime.value = time;
        beamUniforms.uGain.value = ambLum * par * 0.999 + 0.001;
        reflMat.opacity = 0.34 * ambLum;
        posters.forEach(f => { f.userData.glow.material.opacity = (f === hover ? 0.3 : 0.12); });

        renderer.render(scene, camera);
    }

    /* GPU context can be dropped (memory pressure, tab discard): show the poster until three restores it */
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); sec.classList.remove('is-live'); });
    canvas.addEventListener('webglcontextrestored', () => { sec.classList.add('is-live'); });

    return { render, resize, setPlaying };
}

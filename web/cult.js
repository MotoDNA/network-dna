/* DNA LABS — 오프닝 · 타임코드 · 하프톤 나선 · 와이어프레임 · 가격 펼치기 · 상담 신청 */

(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 오프닝 */
  const intro = document.getElementById('intro');
  const closeIntro = () => { if (!intro.isConnected) return; intro.classList.add('out'); setTimeout(() => intro.remove(), 700); };
  if (reduce || sessionStorageGet()) intro.remove(); else { setTimeout(closeIntro, 2100); intro.addEventListener('click', closeIntro); }
  function sessionStorageGet(){ try { const v = sessionStorage.getItem('dna-intro'); sessionStorage.setItem('dna-intro', '1'); return v; } catch(e){ return null; } }

  /* 녹화 타임코드 */
  const tc = document.getElementById('tc'), t0 = performance.now();
  const pad = n => String(n).padStart(2, '0');
  setInterval(() => { const ms = performance.now() - t0, s = Math.floor(ms / 1000);
    tc.textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(Math.floor(ms / 1000 * 24) % 24)}`; }, 42);

  /* 하프톤 나선 (히어로) */
  const stage = document.getElementById('stage'), cv = document.getElementById('halftone'), ctx = cv.getContext('2d');
  const cross = document.getElementById('cross');
  const off = document.createElement('canvas'), octx = off.getContext('2d', { willReadFrequently: true });
  const N = 96; off.width = off.height = N;               // 밝기 계산용 작은 화면
  let S = 600, dpr = 1, mouse = { x: -1, y: -1, on: false }, ang = 0, visible = true;
  function size(){ const r = stage.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2); S = r.width; cv.width = cv.height = Math.round(S * dpr); }
  size(); new ResizeObserver(size).observe(stage);
  stage.addEventListener('pointermove', e => { const r = stage.getBoundingClientRect(); mouse.x = (e.clientX - r.left) / r.width; mouse.y = (e.clientY - r.top) / r.height; mouse.on = true;
    cross.style.left = (e.clientX - r.left) + 'px'; cross.style.top = (e.clientY - r.top) + 'px'; });
  stage.addEventListener('pointerleave', () => { mouse.on = false; });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(stage);

  function drawHelix(a){
    octx.fillStyle = '#000'; octx.fillRect(0, 0, N, N);
    const pts = [];
    for (let i = 0; i <= 44; i++){
      const t = i / 44, y = N * .07 + t * N * .86, ph = t * Math.PI * 3.2 + a;
      const R = N * .27;
      for (const k of [0, Math.PI]){
        const x = Math.cos(ph + k) * R, z = Math.sin(ph + k);
        pts.push({ x: N / 2 + x, y, z, r: N * .055 + z * N * .018, b: .55 + z * .45 });
      }
      if (i % 3 === 0){                                  // 가로 연결
        for (let j = 1; j < 6; j++){ const f = j / 6; const x = Math.cos(ph) * R * (1 - 2 * f), z = Math.sin(ph) * (1 - 2 * f);
          pts.push({ x: N / 2 + x, y, z, r: N * .022, b: .3 + z * .2 }); }
      }
    }
    pts.sort((p, q) => p.z - q.z);
    for (const p of pts){
      const g = octx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      g.addColorStop(0, `rgba(255,255,255,${p.b})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      octx.fillStyle = g; octx.beginPath(); octx.arc(p.x, p.y, p.r, 0, 7); octx.fill();
    }
  }
  function frame(now){
    requestAnimationFrame(frame);
    if (!visible) return;
    if (!reduce) ang = now / 1000 * .55;
    drawHelix(ang);
    const data = octx.getImageData(0, 0, N, N).data;
    const W = cv.width, cell = W / N;
    ctx.fillStyle = '#141311'; ctx.fillRect(0, 0, W, W);
    ctx.fillStyle = '#FF6A0D';
    const mx = mouse.x * N, my = mouse.y * N, t = now / 1000;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++){
      let v = data[(y * N + x) * 4] / 255;
      if (mouse.on){                                    // 커서 주변: 점이 부풀고 물결
        const d = Math.hypot(x - mx, y - my);
        if (d < 16){ const k = 1 - d / 16; v = Math.min(1, v + k * (.35 + .25 * Math.sin(d * .9 - t * 6))); }
      }
      if (v < .06) continue;
      const r = Math.min(cell * .62, cell * .62 * Math.sqrt(v));
      ctx.beginPath(); ctx.arc((x + .5) * cell, (y + .5) * cell, r, 0, 7); ctx.fill();
    }
  }
  requestAnimationFrame(frame);

  /* 회전하는 와이어프레임 (서비스) */
  const box = (w, h, d, ox = 0, oy = 0, oz = 0) => { const v = []; for (const x of [-w, w]) for (const y of [-h, h]) for (const z of [-d, d]) v.push([x + ox, y + oy, z + oz]);
    const e = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]]; return { v, e }; };
  const merge = parts => { const v = [], e = []; parts.forEach(p => { const o = v.length; v.push(...p.v); p.e.forEach(([a, b]) => e.push([a + o, b + o])); }); return { v, e }; };
  const SHAPES = {
    browser: merge([box(1.4, .95, .06), box(1.4, .08, .07, 0, -.87), box(.55, .3, .08, -.7, -.35), box(.6, .1, .08, .7, -.45), box(.6, .1, .08, .7, -.2), box(1.25, .22, .08, 0, .5)]),
    phone: merge([box(.62, 1.25, .08), box(.52, 1.08, .09, 0, .04), box(.18, .04, .1, 0, -1.15), box(.4, .25, .1, 0, -.55), box(.4, .1, .1, 0, -.05), box(.4, .1, .1, 0, .25)]),
    stack: merge([box(1.2, .14, .8, 0, -.7), box(1.2, .14, .8, 0, -.1), box(1.2, .14, .8, 0, .5), box(.1, .3, .1, -.9, -.4), box(.1, .3, .1, .9, .2)])
  };
  document.querySelectorAll('.wire').forEach(c => {
    const g = c.getContext('2d'), shape = SHAPES[c.dataset.shape];
    let speed = .45, target = .45, a = Math.random() * 6, vis = true, last = 0;
    const card = c.closest('.obj');
    card.addEventListener('pointerenter', () => target = 1.8);
    card.addEventListener('pointerleave', () => target = .45);
    new IntersectionObserver(([e]) => vis = e.isIntersecting).observe(c);
    function draw(now){
      requestAnimationFrame(draw);
      const dt = last ? Math.min((now - last) / 1000, .05) : .016; last = now;
      if (!vis) return;
      const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
      if (c.width !== Math.round(r.width * d)){ c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); }
      speed += (target - speed) * .06; if (!reduce) a += dt * speed;
      const W = c.width, H = c.height, sc = Math.min(W, H) * .3, tilt = -.38;
      g.clearRect(0, 0, W, H);
      const P = shape.v.map(([x, y, z]) => { const cx = x * Math.cos(a) - z * Math.sin(a), cz = x * Math.sin(a) + z * Math.cos(a);
        const cy = y * Math.cos(tilt) - cz * Math.sin(tilt), zz = y * Math.sin(tilt) + cz * Math.cos(tilt);
        const p = 4 / (4 + zz); return [W / 2 + cx * sc * p, H / 2 + cy * sc * p, zz]; });
      g.lineWidth = 1.4 * d;
      shape.e.forEach(([i, j]) => { const z = (P[i][2] + P[j][2]) / 2;
        g.strokeStyle = `rgba(255,106,13,${.35 + (1 - (z + 1.5) / 3) * .6})`;
        g.beginPath(); g.moveTo(P[i][0], P[i][1]); g.lineTo(P[j][0], P[j][1]); g.stroke(); });
      g.fillStyle = '#ECE6CF';
      P.forEach(p => { g.beginPath(); g.arc(p[0], p[1], 1.8 * d, 0, 7); g.fill(); });
    }
    requestAnimationFrame(draw);
  });

  /* 가격 펼치기 */
  const pBtn = document.getElementById('priceBtn'), pBox = document.getElementById('priceBox');
  const setPrice = open => {
    pBox.classList.toggle('open', open); pBtn.setAttribute('aria-expanded', String(open));
    document.getElementById('priceEn').textContent = open ? 'Hide pricing' : 'View pricing';
    document.getElementById('priceKo').textContent = open ? '가격 정보 닫기' : '가격 정보 보기';
    pBtn.setAttribute('aria-label', open ? '가격 정보 닫기' : '가격 정보 보기');
  };
  pBtn.addEventListener('click', () => setPrice(!pBox.classList.contains('open')));
  document.querySelectorAll('a[href="#pricing"]').forEach(a => a.addEventListener('click', () => setPrice(true)));

  /* 상담 신청 → 대표 휴대폰 알림 (상담알림 허브: 카카오 알림톡, 실패 시 문자) */
  const form = document.getElementById('form'), msg = document.getElementById('formMsg'), sendBtn = form.querySelector('.btn-send');
  const HUB_URL = form.dataset.endpoint, HUB_ID = form.dataset.client; let openedAt = Date.now();
  const say = (t, k) => { msg.textContent = t; msg.className = 'form-msg ' + (k || ''); };
  form.addEventListener('submit', e => {
    e.preventDefault();
    const d = new FormData(form); let bad = null;
    ['name', 'phone', 'want'].forEach(n => { const el = form.elements[n], empty = !String(d.get(n) || '').trim();
      el.closest('label').classList.toggle('is-bad', empty); el.setAttribute('aria-invalid', String(empty)); if (empty && !bad) bad = el; });
    if (bad) { say('이름, 연락처, 희망 상담 내용을 적어 주세요.', 'bad'); bad.focus(); return; }
    if (!form.elements.agree.checked) { say('개인정보 수집·이용에 동의해 주세요.', 'bad'); form.elements.agree.focus(); return; }
    const name = String(d.get('name')).trim(), phone = String(d.get('phone')).trim(), company = String(d.get('company') || '').trim();
    const want = String(d.get('want')), text = String(d.get('message') || '').trim(), hp = String(d.get('website') || '');
    const summary = [company && ('상호 ' + company), '희망 상담 ' + want, text].filter(Boolean).join(' / ').slice(0, 500);
    sendBtn.disabled = true; say('보내는 중입니다…');
    fetch(HUB_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ clientId: HUB_ID, name, phone, message: summary, agree: true, website: hp, openedAt, page: location.href }) })
      .then(r => { if (!r.ok) throw new Error('http'); return r.text(); })
      .then(t => { let j = {}; try { j = JSON.parse(t); } catch (_) {} if (j && (j.ok === false || j.error)) throw new Error('hub'); })
      .then(() => {
        try { fetch('/api/contact', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, contact: phone, company, want, message: text, website: hp, agreed: true }) }).catch(() => {}); } catch (_) {}
        form.reset(); openedAt = Date.now(); say('상담 신청이 접수됐습니다. 확인하는 대로 연락드리겠습니다.', 'ok');
      })
      .catch(() => say('지금은 전송되지 않았습니다. 010-4642-3477 또는 hello@dnalabs.kr 로 연락 주세요.', 'bad'))
      .then(() => { sendBtn.disabled = false; });
  });
})();

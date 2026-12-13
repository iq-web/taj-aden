/* ==========================================================================
   تاج عدن — intro.js · انميشن الدخول السينمائي «النقش الذهبي»
   1) ظلام + جمر يتصاعد  2) خطوط ضوء ذهبية ترسم حدود الشعار ثم يتعبّى ذهب
   3) انفجار موجة ذهبية + شرار  4) بوابة دائرية تنفتح على الموقع والشعار يطير لمكانه
   - الزيارة الأولى في الجلسة: النسخة الكاملة (~3.5 ثانية). بعدها: نسخة قصيرة.
   - تخطّي: زر «تخطّي» أو Esc / Enter / مسافة أو أي نقرة.
   - prefers-reduced-motion: ظهور وتلاشي بسيط بدون جزيئات.
   ========================================================================== */
(function () {
  'use strict';
  var pre = document.getElementById('preloader');
  if (!pre) return;
  var body = document.body, root = document.documentElement;
  var logo = document.getElementById('plLogo');
  var canvas = document.getElementById('introFx');
  var skipBtn = document.getElementById('plSkip');
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var seen = false;
  try { seen = sessionStorage.getItem('taj_intro') === '1'; sessionStorage.setItem('taj_intro', '1'); } catch (e) {}
  var full = !seen && !reduced;
  var finished = false, exiting = false, raf = 0;

  function reveal() {
    if (finished) return;
    finished = true;
    body.classList.remove('preloading');
    body.classList.add('ready');
  }
  function cleanup() {
    cancelAnimationFrame(raf);
    pre.style.display = 'none';
    pre.setAttribute('aria-hidden', 'true');
    removeEventListener('keydown', onKey);
  }

  /* ---------- الخروج: بوابة تنفتح + الشعار يطير إلى مكانه في الشريط العلوي ---------- */
  function exit(fast) {
    if (exiting) return;
    exiting = true;
    pre.classList.add('exit');
    if (fast || reduced) {
      reveal();
      pre.classList.add('fade');
      setTimeout(cleanup, 520);
      return;
    }
    var target = document.querySelector('.nav .logo-mark');
    if (logo && target) {
      var a = logo.getBoundingClientRect(), b = target.getBoundingClientRect();
      if (a.width && b.width) {
        var s = b.width / a.width;
        var dx = (b.left + b.width / 2) - (a.left + a.width / 2), dy = (b.top + b.height / 2) - (a.top + a.height / 2);
        logo.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + s + ')';
        logo.classList.add('pl-fly');
      }
    }
    setTimeout(reveal, 260);
    setTimeout(cleanup, 1350);
  }
  function onKey(e) { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); skip(); } }
  function skip() { if (!exiting) exit(!full); }
  addEventListener('keydown', onKey);
  if (skipBtn) skipBtn.addEventListener('click', function (e) { e.stopPropagation(); skip(); });
  pre.addEventListener('click', skip);

  /* ---------- النسخة المختصرة / الحركة المخففة ---------- */
  if (!full || !canvas || !canvas.getContext) {
    pre.classList.add('lite');
    var go = function () { setTimeout(function () { exit(reduced); }, reduced ? 350 : 700); };
    if (logo && !logo.complete) { logo.addEventListener('load', go, { once: true }); logo.addEventListener('error', go, { once: true }); } else go();
    setTimeout(function () { exit(true); }, 2500);
    return;
  }

  /* ---------- النسخة الكاملة: محرك الجزيئات ---------- */
  pre.classList.add('cine');
  var ctx = canvas.getContext('2d');
  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  var W = 0, H = 0, mobile = innerWidth < 700;
  function size() {
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  size();
  addEventListener('resize', size);

  var parts = [], embers = [], sparks = [];
  var T_TRACE = 1500, T_FORM = 1950, T_BURST = 2150, T_EXIT = 3400, lw = 1;
  var io3 = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var t0 = 0, burstDone = false, settledShown = false;
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var ease = function (t) { return 1 - Math.pow(1 - t, 4); };

  /* جمر يتصاعد من الأسفل (نار) */
  function addEmber() {
    embers.push({ x: rnd(0, W), y: H + 10, vx: rnd(-.25, .25), vy: rnd(-1.6, -.6), r: rnd(.6, 2.2), life: 0, max: rnd(90, 200), hue: rnd(18, 42) });
  }
  for (var e = 0; e < (mobile ? 26 : 50); e++) { addEmber(); embers[e].y = rnd(H * .35, H); }

  /* «النقش الذهبي»: استخراج حدود الشعار كسلاسل نقاط حتى يرسمها الضوء */
  function buildTargets() {
    var r = logo.getBoundingClientRect();
    if (!r.width) return false;
    var cw = Math.min(230, Math.round(r.width)), ch = Math.round(cw * r.height / r.width);
    var off = document.createElement('canvas'); off.width = cw; off.height = ch;
    var octx = off.getContext('2d');
    var d;
    try { octx.drawImage(logo, 0, 0, cw, ch); d = octx.getImageData(0, 0, cw, ch).data; } catch (err) { return false; }
    var on = function (X, Y) { return X >= 0 && Y >= 0 && X < cw && Y < ch && d[(Y * cw + X) * 4 + 3] > 110; };
    var idx = new Int32Array(cw * ch).fill(-1), pts = [];
    for (var Y = 0; Y < ch; Y++) for (var X = 0; X < cw; X++)
      if (on(X, Y) && (!on(X + 1, Y) || !on(X - 1, Y) || !on(X, Y + 1) || !on(X, Y - 1))) { idx[Y * cw + X] = pts.length; pts.push([X, Y]); }
    if (!pts.length) return false;
    var used = new Uint8Array(pts.length), k = r.width / cw;
    for (var s0 = 0; s0 < pts.length; s0++) {
      if (used[s0]) continue;
      var chain = [], cur = s0;
      while (cur >= 0) {
        used[cur] = 1; chain.push(pts[cur]);
        var px = pts[cur][0], py = pts[cur][1], nx = -1;
        for (var rr = 1; rr <= 2 && nx < 0; rr++) for (var dy = -rr; dy <= rr && nx < 0; dy++) for (var dx = -rr; dx <= rr; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== rr) continue;
          var xx = px + dx, yy = py + dy;
          if (xx < 0 || yy < 0 || xx >= cw || yy >= ch) continue;
          var jj = idx[yy * cw + xx];
          if (jj >= 0 && !used[jj]) { nx = jj; break; }
        }
        cur = nx;
      }
      if (chain.length > 8) parts.push({ p: chain.filter(function (_, i) { return i % 2 === 0 || i === chain.length - 1; }).map(function (q) { return [r.left + q[0] * k, r.top + q[1] * k]; }), d: 0 });
    }
    parts.sort(function (x, y) { return y.p.length - x.p.length; });
    parts.forEach(function (c) { c.d = Math.random() * 600; });
    lw = Math.max(.8, r.width / 300);
    return parts.length > 0;
  }

  function burst() {
    burstDone = true;
    pre.classList.add('burst');
    var r = logo.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var n = mobile ? 90 : 170;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = rnd(2.5, mobile ? 9 : 13);
      sparks.push({ x: cx + Math.cos(a) * r.width * .3, y: cy + Math.sin(a) * r.height * .3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rnd(0, 2), life: 0, max: rnd(40, 90), w: rnd(1, 2.4), hue: rnd(20, 48) });
    }
    if (navigator.vibrate && mobile) { try { navigator.vibrate(18); } catch (err) {} }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!t0) t0 = now;
    var t = now - t0;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';

    /* الجمر */
    if (embers.length < (mobile ? 40 : 80) && Math.random() < .6) addEmber();
    for (var i = embers.length - 1; i >= 0; i--) {
      var m = embers[i]; m.life++; m.x += m.vx + Math.sin((m.life + i) * .05) * .35; m.y += m.vy;
      var k = 1 - m.life / m.max;
      if (k <= 0 || m.y < -10) { embers.splice(i, 1); continue; }
      ctx.fillStyle = 'hsla(' + m.hue + ',100%,' + (55 + 15 * k) + '%,' + (k * .8).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 6.283); ctx.fill();
    }

    /* النقش الذهبي: خطوط ضوء ترسم حدود الشعار، وبعدين يتعبّى ذهب */
    var sf = 1 - Math.min(1, Math.max(0, (t - 2000) / 700));
    if (sf > 0) {
      ctx.lineJoin = ctx.lineCap = 'round';
      for (var pass = 0; pass < 2; pass++) {
        ctx.lineWidth = pass ? 1.1 * lw + .4 : 4.5 * lw;
        ctx.strokeStyle = pass ? 'rgba(255,232,180,' + (.95 * sf).toFixed(3) + ')' : 'rgba(255,180,90,' + (.22 * sf).toFixed(3) + ')';
        ctx.beginPath();
        for (var j = 0; j < parts.length; j++) {
          var c = parts[j], n = Math.floor(io3(Math.min(1, Math.max(0, (t - c.d) / T_TRACE))) * c.p.length);
          if (n < 2) continue;
          ctx.moveTo(c.p[0][0], c.p[0][1]);
          for (var i2 = 1; i2 < n; i2++) ctx.lineTo(c.p[i2][0], c.p[i2][1]);
        }
        ctx.stroke();
      }
      /* نجمة ضوء على رأس كل قلم */
      for (var k2 = 0; k2 < Math.min(10, parts.length); k2++) {
        var c2 = parts[k2], q2 = io3(Math.min(1, Math.max(0, (t - c2.d) / T_TRACE)));
        if (q2 <= 0 || q2 >= 1) continue;
        var pt = c2.p[Math.floor(q2 * (c2.p.length - 1))], R = 9 * lw;
        var g = ctx.createRadialGradient(pt[0], pt[1], 0, pt[0], pt[1], R);
        g.addColorStop(0, 'rgba(255,250,230,' + (.9 * sf) + ')'); g.addColorStop(1, 'rgba(255,190,100,0)');
        ctx.fillStyle = g; ctx.fillRect(pt[0] - R, pt[1] - R, R * 2, R * 2);
        ctx.strokeStyle = 'rgba(255,250,230,' + (.7 * sf) + ')'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pt[0] - R * 1.6, pt[1]); ctx.lineTo(pt[0] + R * 1.6, pt[1]); ctx.moveTo(pt[0], pt[1] - R * 1.6); ctx.lineTo(pt[0], pt[1] + R * 1.6); ctx.stroke();
      }
    }
    if (!settledShown && t > T_FORM) { settledShown = true; pre.classList.add('formed'); }
    if (!burstDone && t > T_BURST) burst();

    /* الشرار */
    for (var s = sparks.length - 1; s >= 0; s--) {
      var sp = sparks[s]; sp.life++;
      var px = sp.x, py = sp.y;
      sp.vx *= .965; sp.vy = sp.vy * .965 + .14; sp.x += sp.vx; sp.y += sp.vy;
      var kk = 1 - sp.life / sp.max;
      if (kk <= 0) { sparks.splice(s, 1); continue; }
      ctx.strokeStyle = 'hsla(' + sp.hue + ',100%,' + (60 + 30 * kk) + '%,' + kk.toFixed(3) + ')';
      ctx.lineWidth = sp.w * kk + .3;
      ctx.beginPath(); ctx.moveTo(px - sp.vx * 1.6, py - sp.vy * 1.6); ctx.lineTo(sp.x, sp.y); ctx.stroke();
    }

    var bar = document.getElementById('plBar');
    if (bar) bar.style.transform = 'scaleX(' + Math.min(1, t / T_EXIT).toFixed(3) + ')';
    if (t > T_EXIT && !exiting) exit(false);
  }

  function start() {
    if (!buildTargets()) { pre.classList.remove('cine'); pre.classList.add('lite'); setTimeout(function () { exit(false); }, 900); return; }
    raf = requestAnimationFrame(frame);
  }
  if (logo && logo.complete && logo.naturalWidth) start();
  else if (logo) { logo.addEventListener('load', start, { once: true }); logo.addEventListener('error', function () { exit(true); }, { once: true }); }
  setTimeout(function () { if (!exiting) exit(false); }, 6000);
})();

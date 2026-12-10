/* ==========================================================================
   تاج عدن — intro.js · انميشن الدخول السينمائي «التاج ينصهر ويتشكّل»
   1) ظلام + جمر يتصاعد  2) آلاف الجزيئات الذهبية تتجمع وتشكّل الشعار
   3) انفجار موجة ذهبية + شرار  4) بوابة دائرية تنفتح على الموقع والشعار يطير لمكانه
   - الزيارة الأولى في الجلسة: النسخة الكاملة (~3.2 ثانية). بعدها: نسخة قصيرة.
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
  var T_ASSEMBLE = 1500, T_BURST = 1650, T_EXIT = 3050;
  var t0 = 0, burstDone = false, settledShown = false;
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var ease = function (t) { return 1 - Math.pow(1 - t, 4); };

  /* جمر يتصاعد من الأسفل (نار) */
  function addEmber() {
    embers.push({ x: rnd(0, W), y: H + 10, vx: rnd(-.25, .25), vy: rnd(-1.6, -.6), r: rnd(.6, 2.2), life: 0, max: rnd(90, 200), hue: rnd(18, 42) });
  }
  for (var e = 0; e < (mobile ? 26 : 50); e++) { addEmber(); embers[e].y = rnd(H * .35, H); }

  /* أخذ عينات من بكسلات الشعار لتكوين أهداف الجزيئات */
  function buildTargets() {
    var r = logo.getBoundingClientRect();
    if (!r.width) return false;
    var off = document.createElement('canvas'), ow = Math.round(r.width), oh = Math.round(r.height);
    off.width = ow; off.height = oh;
    var octx = off.getContext('2d');
    try { octx.drawImage(logo, 0, 0, ow, oh); } catch (err) { return false; }
    var data;
    try { data = octx.getImageData(0, 0, ow, oh).data; } catch (err) { return false; }
    var step = mobile ? 4 : 3, max = mobile ? 2600 : 5200, pts = [];
    for (var y = 0; y < oh; y += step) for (var x = 0; x < ow; x += step) {
      var i = (y * ow + x) * 4;
      if (data[i + 3] > 120) pts.push([x, y, data[i], data[i + 1], data[i + 2]]);
    }
    if (!pts.length) return false;
    var keep = pts.length > max ? max / pts.length : 1;
    var cx = W / 2, cy = H / 2;
    pts.forEach(function (p) {
      if (Math.random() > keep) return;
      var tx = r.left + p[0], ty = r.top + p[1];
      var ang = Math.random() * Math.PI * 2, dist = Math.max(W, H) * rnd(.55, 1.05);
      parts.push({
        sx: cx + Math.cos(ang) * dist, sy: cy + Math.sin(ang) * dist,
        cx: cx + Math.cos(ang + 1.4) * dist * .35, cy: cy + Math.sin(ang + 1.4) * dist * .35,
        tx: tx, ty: ty, x: 0, y: 0,
        d: rnd(0, 520) + (Math.hypot(tx - cx, ty - cy) * .9),
        dur: rnd(900, 1250),
        c: 'rgb(' + Math.min(255, p[2] + 30) + ',' + Math.min(255, p[3] + 20) + ',' + p[4] + ')',
        s: rnd(1, step * .62)
      });
    });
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

    /* جزيئات الشعار: منحنى بيزييه من الخارج إلى مكانها */
    if (!settledShown) {
      var allDone = true;
      for (var j = 0; j < parts.length; j++) {
        var p = parts[j], q = (t - p.d * .55) / p.dur;
        if (q < 0) { allDone = false; continue; }
        if (q < 1) allDone = false;
        var e2 = ease(Math.min(1, q)), u = 1 - e2;
        p.x = u * u * p.sx + 2 * u * e2 * p.cx + e2 * e2 * p.tx;
        p.y = u * u * p.sy + 2 * u * e2 * p.cy + e2 * e2 * p.ty;
        ctx.fillStyle = p.c;
        ctx.globalAlpha = Math.min(1, q * 2.2);
        ctx.fillRect(p.x, p.y, p.s, p.s);
        if (q < .92) { ctx.globalAlpha = .18 * (1 - q); ctx.fillRect(p.x - (p.tx - p.x) * .04, p.y - (p.ty - p.y) * .04, p.s, p.s); }
      }
      ctx.globalAlpha = 1;
      if ((allDone && t > 600) || t > T_ASSEMBLE + 650) { settledShown = true; pre.classList.add('formed'); }
    }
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

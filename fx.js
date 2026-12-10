/* ==========================================================================
   تاج عدن — fx.js · محرّك المكوّنات والتأثيرات المتقدمة
   تنفيذ أصلي (Vanilla JS + WebGL) لأنماط مستوحاة من React Bits و OriginKit:
   Silk/Aurora shader · Light Rays · Rotating Text · Decrypted Text · Blur Text
   Magic Bento · Glare Hover · Star Border · Scroll Stack · Command Palette
   + أسئلة شائعة · Lenis smooth scroll · PWA
   يعتمد على window.TajAden (app.js) و window.TAJ_CONFIG (storage-config.js).
   ========================================================================== */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const esc = s => String(s ?? '').replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
  const normAr = s => String(s || '').toLowerCase().replace(/[ً-ٟـ]/g, '').replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  const reducedMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => reducedMQ.matches;
  const finePtr = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const small = () => matchMedia('(max-width:640px)').matches;
  const model = window.TajAden || {};
  const CONFIG = window.TAJ_CONFIG || {};
  const icon = (n, c = '') => `<svg class="i ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const products = () => (model.products || []).filter(p => p && p.published !== false);
  const byId = id => (model.products || []).find(p => p.id === id);
  const isDark = () => document.documentElement.dataset.theme !== 'light';

  /* ------------------------------------------------------------------------
     01 · WebGL shader canvas (Silk للهيرو + Light Rays لقسم الدعوة)
     ------------------------------------------------------------------------ */
  const FRAG = `
precision mediump float;
uniform vec2 uR;uniform float uT;uniform vec2 uM;uniform vec3 uBg,uC1,uC2,uC3;uniform float uMode,uDark;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*uR)/uR.y;
  vec2 m=(uM-.5)*vec2(uR.x/uR.y,1.);
  vec3 col;
  if(uMode<.5){
    vec2 q=p+m*.12;
    float t=uT*.05;
    float f=fbm(q*1.5+vec2(t,-t*.7));
    float g=fbm(q*2.4-vec2(t*.6,t)+f);
    float wave=q.y+.22*sin(q.x*1.8+uT*.18+f*2.2);
    float folds=sin((q.x*1.9+q.y*1.2)*3.2+g*5.5+uT*.3);
    float sheen=pow(.5+.5*folds,7.);
    float band=smoothstep(.75,0.,abs(wave+.08));
    col=mix(uBg,uC1,smoothstep(.35,1.,f)*.62);
    col=mix(col,uC2,band*.38);
    col=mix(col,uC3,sheen*(.1+.32*band));
    float d=length(p-m);
    col=mix(col,uC3,.08*exp(-d*d*6.));
    float vig=smoothstep(1.15,.1,length(p*vec2(.8,1.15)));
    col=mix(uBg,col,vig);
    col+=(h(gl_FragCoord.xy+uT)-.5)*.025;
  }else{
    vec2 o=vec2(m.x*.25,.72);
    vec2 dv=p-o;float ang=atan(dv.x,-dv.y);float dist=length(dv);
    float r1=pow(.5+.5*sin(ang*16.+uT*.35+sin(ang*6.-uT*.25)*1.6),3.);
    float r2=pow(.5+.5*sin(ang*29.-uT*.22),5.);
    float fall=exp(-dist*1.25)*smoothstep(1.35,.05,abs(ang));
    col=mix(uBg,uC2,fall*.55);
    col=mix(col,uC3,(r1*.55+r2*.35)*fall*.65);
    col+=(h(gl_FragCoord.xy+uT)-.5)*.02;
  }
  gl_FragColor=vec4(col,1.);
}`;
  const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const hex = (v, fb) => {
    const s = String(v || '').trim();
    const m = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return fb;
    let x = m[1]; if (x.length === 3) x = x.split('').map(c => c + c).join('');
    return [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16) / 255);
  };
  function palette() {
    const cs = getComputedStyle(document.documentElement), v = k => cs.getPropertyValue(k);
    if (isDark()) return { bg: hex(v('--ink'), [.067, .027, .043]), c1: hex(v('--hero-a'), [.39, .01, .12]), c2: hex(v('--hero-b'), [.5, 0, .125]), c3: hex(v('--hero-c'), [.83, .63, .55]), dark: 1 };
    return { bg: hex(v('--ink'), [1, .976, .969]), c1: hex(v('--hero-a'), [.95, .87, .84]), c2: hex(v('--hero-b'), [.9, .76, .71]), c3: [.66, .28, .3], dark: 0 };
  }
  function shaderCanvas(canvas, mode, host) {
    if (!canvas || !host) return null;
    let gl;
    try { gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power', preserveDrawingBuffer: false }); } catch { gl = null; }
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return null;
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ['uR', 'uT', 'uM', 'uBg', 'uC1', 'uC2', 'uC3', 'uMode', 'uDark'].forEach(k => U[k] = gl.getUniformLocation(pr, k));
    const setPal = () => { const p = palette(); gl.uniform3fv(U.uBg, p.bg); gl.uniform3fv(U.uC1, p.c1); gl.uniform3fv(U.uC2, p.c2); gl.uniform3fv(U.uC3, p.c3); gl.uniform1f(U.uDark, p.dark); };
    gl.uniform1f(U.uMode, mode); setPal();
    const mouse = { x: .5, y: .55, tx: .5, ty: .55 };
    let visible = false, raf = 0, t0 = performance.now(), w = 0, hgt = 0;
    const resize = () => {
      const r = host.getBoundingClientRect(), scale = Math.min(window.devicePixelRatio || 1, 1.5) * (small() ? .55 : .7);
      w = Math.max(2, Math.round(r.width * scale)); hgt = Math.max(2, Math.round(r.height * scale));
      if (canvas.width !== w || canvas.height !== hgt) { canvas.width = w; canvas.height = hgt; gl.viewport(0, 0, w, hgt); }
      gl.uniform2f(U.uR, w, hgt);
    };
    const draw = now => {
      mouse.x += (mouse.tx - mouse.x) * .05; mouse.y += (mouse.ty - mouse.y) * .05;
      gl.uniform1f(U.uT, reduced() ? 8 : (now - t0) / 1000);
      gl.uniform2f(U.uM, mouse.x, mouse.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = now => { raf = 0; if (!visible || document.hidden) return; draw(now); if (!reduced()) raf = requestAnimationFrame(loop); };
    const kick = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop); };
    resize(); draw(performance.now());
    new ResizeObserver(() => { resize(); draw(performance.now()); }).observe(host);
    new IntersectionObserver(es => { visible = es.some(e => e.isIntersecting); kick(); }, { rootMargin: '80px' }).observe(host);
    document.addEventListener('visibilitychange', kick);
    new MutationObserver(() => { setPal(); draw(performance.now()); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (finePtr) host.addEventListener('pointermove', e => { const r = host.getBoundingClientRect(); mouse.tx = (e.clientX - r.left) / r.width; mouse.ty = 1 - (e.clientY - r.top) / r.height; kick(); }, { passive: true });
    gl.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); visible = false; host.classList.remove('has-gl'); });
    return { kick };
  }
  function initShaders() {
    const hero = $('#home');
    if (shaderCanvas($('#heroGL'), 0, hero)) hero.classList.add('has-gl');
    shaderCanvas($('#ctaRays'), 1, $('#ctaBand'));
  }

  /* ------------------------------------------------------------------------
     02 · Rotating Text — كلمة الهيرو الدوّارة (كلمات عربية كاملة بدون تقطيع حروف)
     ------------------------------------------------------------------------ */
  function initRotator() {
    const rot = $('#heroRot'); if (!rot) return;
    const words = (rot.dataset.words || '').split(',').map(s => s.trim()).filter(Boolean);
    if (words.length < 2 || reduced()) return;
    let i = 0, busy = false;
    const measure = text => { const m = document.createElement('span'); m.className = 'rot-word'; m.style.cssText = 'position:absolute;visibility:hidden;animation:none'; m.textContent = text; rot.appendChild(m); const w = m.getBoundingClientRect().width; m.remove(); return w; };
    rot.style.width = measure(words[0]) + 'px';
    const next = () => {
      if (busy || document.hidden || $('#home').classList.contains('is-off')) return;
      busy = true; i = (i + 1) % words.length;
      const cur = rot.querySelector('.rot-word:not(.out)');
      const el = document.createElement('span'); el.className = 'rot-word in'; el.textContent = words[i];
      rot.style.width = measure(words[i]) + 'px';
      if (cur) { cur.classList.remove('in'); cur.classList.add('out'); setTimeout(() => cur.remove(), 460); }
      rot.appendChild(el);
      setTimeout(() => { busy = false; }, 700);
    };
    addEventListener('resize', () => { const c = rot.querySelector('.rot-word:not(.out)'); if (c) rot.style.width = measure(c.textContent) + 'px'; });
    setTimeout(() => setInterval(next, 2600), 1800);
  }

  /* ------------------------------------------------------------------------
     03 · Decrypted Text (للعناوين اللاتينية) + Blur Text (لعناوين الأقسام)
     ------------------------------------------------------------------------ */
  function initTextFx() {
    const io = new IntersectionObserver(es => es.forEach(en => { if (!en.isIntersecting) return; io.unobserve(en.target); en.target._fx && en.target._fx(); }), { threshold: .5 });
    const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*';
    $$('[data-decrypt]').forEach(el => {
      const final = el.textContent; if (!final.trim()) return;
      el.setAttribute('aria-label', final);
      el._fx = () => {
        if (reduced()) return;
        const start = performance.now(), dur = 900;
        const step = now => {
          const k = clamp((now - start) / dur, 0, 1), done = Math.floor(k * final.length);
          let out = '';
          for (let j = 0; j < final.length; j++) { const c = final[j]; out += j < done || c === ' ' || c === '—' ? c : glyphs[(Math.random() * glyphs.length) | 0]; }
          el.textContent = out;
          if (k < 1) requestAnimationFrame(step); else el.textContent = final;
        };
        requestAnimationFrame(step);
      };
      io.observe(el);
    });
    if (reduced()) return;
    $$('.sec-head h2:not(#productTitle)').forEach(h => {
      if (h.querySelector('.bw')) return;
      const target = h;
      const words = target.textContent.trim().split(/\s+/);
      target.innerHTML = words.map((w, k) => `<span class="bw" style="--k:${k}">${esc(w)}</span>`).join(' ');
      h.classList.add('bt');
      h._fx = () => h.classList.add('on');
      io.observe(h);
    });
  }

  /* ------------------------------------------------------------------------
     04 · Magic Bento للفئات + Glare Hover للبطاقات
     ------------------------------------------------------------------------ */
  function decorateCards() {
    const grid = $('#catGrid');
    if (grid) {
      grid.classList.add('bento');
      $$('.catcard', grid).forEach(c => { if (!c.querySelector('.bento-edge')) c.insertAdjacentHTML('beforeend', '<span class="bento-edge" aria-hidden="true"></span>'); });
    }
    $$('.pcard, .ocard').forEach(c => { if (!c.querySelector(':scope > .glare')) c.insertAdjacentHTML('beforeend', '<span class="glare" aria-hidden="true"></span>'); });
  }
  function initBento() {
    decorateCards();
    ['#catGrid', '#pGrid', '#offerList'].forEach(sel => { const el = $(sel); if (el) new MutationObserver(decorateCards).observe(el, { childList: true }); });
    const grid = $('#catGrid'); if (!grid) return;
    if (finePtr) {
      let raf = 0, ev = null;
      const paint = () => {
        raf = 0; if (!ev) return;
        $$('.catcard', grid).forEach(c => { const r = c.getBoundingClientRect(); c.style.setProperty('--gx', (ev.clientX - r.left) + 'px'); c.style.setProperty('--gy', (ev.clientY - r.top) + 'px'); });
      };
      grid.addEventListener('pointermove', e => { ev = e; grid.classList.add('near'); if (!raf) raf = requestAnimationFrame(paint); }, { passive: true });
      grid.addEventListener('pointerleave', () => grid.classList.remove('near'));
    }
    grid.addEventListener('pointerdown', e => {
      const c = e.target.closest('.catcard'); if (!c || reduced()) return;
      const r = c.getBoundingClientRect(), w = document.createElement('span');
      w.className = 'bento-wave'; w.style.left = (e.clientX - r.left) + 'px'; w.style.top = (e.clientY - r.top) + 'px';
      c.appendChild(w); setTimeout(() => w.remove(), 800);
    });
  }

  /* ------------------------------------------------------------------------
     06 · الأسئلة الشائعة (details مع حركة فتح/غلق ناعمة)
     ------------------------------------------------------------------------ */
  function initFaq() {
    const box = $('#faqList'), sec = $('#faq'); if (!box || !sec) return;
    const list = CONFIG.faq || [];
    sec.hidden = !list.length; if (!list.length) return;
    box.innerHTML = list.map((f, i) => `<details class="faq-item rv in" style="--d:${i}"${i === 0 ? ' open' : ''}><summary>${esc(f.q)}</summary><div class="faq-body"><p>${esc(f.a)}</p></div></details>`).join('');
    $$('.faq-item', box).forEach(d => {
      const sum = d.querySelector('summary'), body = d.querySelector('.faq-body');
      sum.addEventListener('click', e => {
        if (reduced() || !body.animate) return;
        e.preventDefault();
        if (d.open) {
          const a = body.animate([{ height: body.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 280, easing: 'cubic-bezier(.22,.61,.36,1)' });
          a.onfinish = () => { d.open = false; };
        } else {
          d.open = true;
          body.animate([{ height: '0px', opacity: 0 }, { height: body.offsetHeight + 'px', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' });
        }
      });
    });
    {
      const ld = document.createElement('script'); ld.type = 'application/ld+json';
      ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: list.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
      document.head.appendChild(ld);
    }
  }

  /* ------------------------------------------------------------------------
     07 · Scroll Stack — بطاقات خطوات الطلب تتراكم أثناء التمرير
     ------------------------------------------------------------------------ */
  function initStack() {
    const cards = $$('#howStack .stack-card'); if (cards.length < 2 || reduced()) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const rects = cards.map(c => c.getBoundingClientRect());
      cards.forEach((c, i) => {
        let depth = 0;
        for (let j = i + 1; j < cards.length; j++) depth += clamp((rects[i].bottom - rects[j].top) / rects[i].height, 0, 1);
        c.style.setProperty('--sc', (1 - depth * .045).toFixed(4));
        c.style.setProperty('--br', (1 - depth * .12).toFixed(3));
      });
    };
    const req = () => { if (!raf) raf = requestAnimationFrame(update); };
    addEventListener('scroll', req, { passive: true }); addEventListener('resize', req); update();
  }

  /* ------------------------------------------------------------------------
     08 · Command Palette — بحث فوري (Ctrl/⌘ K)
     ------------------------------------------------------------------------ */
  const IC_CAT = { kitchen: 'grid', coffee: 'sparkle', cooling: 'box', bakery: 'grid', furniture: 'home', serving: 'sparkle', packaging: 'box', pos: 'list' };
  function initCmdk() {
    const dlg = $('#cmdk'), input = $('#cmdkInput'), listEl = $('#cmdkList');
    if (!dlg || !input || !listEl || typeof dlg.showModal !== 'function') {
      $$('[data-fx="cmdk"]').forEach(b => b.addEventListener('click', () => { location.hash = '#/browse'; setTimeout(() => { const s = $('#search'); if (s) s.focus(); }, 300); }));
      return;
    }
    let items = [], sel = 0, opener = null;
    const sections = [
      { t: 'العروض الخاصة', s: 'عروض لفترة محدودة', go: () => { location.hash = '#/offers'; }, ic: 'tag' },
      { t: 'كل المنتجات', s: 'تصفّح وفلترة', go: () => { location.hash = '#/browse'; }, ic: 'list' },
      { t: 'الأسئلة الشائعة', s: 'الطلب والأسعار والتوصيل', go: () => jump('#faq'), ic: 'alert' },
      { t: 'تواصل معنا', s: 'واتساب وأرقام الطلب', go: () => jump('#contact'), ic: 'phone' },
      { t: 'سلة الطلب', s: 'راجع طلبك وأرسله', go: () => model.openCart && model.openCart(), ic: 'cart' }
    ];
    const jump = sel => { if (location.hash.startsWith('#/')) location.hash = sel; else { const el = $(sel); if (el) (window.__lenis ? window.__lenis.scrollTo(el, { offset: -80 }) : el.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' })); } };
    const hl = (text, q) => { const t = esc(text); if (!q) return t; const i = t.indexOf(esc(q)); return i < 0 ? t : t.slice(0, i) + '<mark>' + t.slice(i, i + esc(q).length) + '</mark>' + t.slice(i + esc(q).length); };
    const score = (fields, nq) => { let best = 0; fields.forEach((f, k) => { const v = normAr(f); if (!v) return; if (v.startsWith(nq)) best = Math.max(best, 100 - k * 10); else if (v.includes(' ' + nq)) best = Math.max(best, 80 - k * 10); else if (v.includes(nq)) best = Math.max(best, 60 - k * 10); }); return best; };
    const build = () => {
      const raw = input.value.trim(), nq = normAr(raw);
      const cats = model.categories || [];
      let res = [];
      const prods = products().map(p => { const c = cats.find(x => x.id === p.cat); return { type: 'منتجات', t: p.name, s: (c ? c.name : '') + (p.offer ? ' · عرض خاص' : ''), ic: p.cat, svg: true, sc: nq ? score([p.name, c && c.name, (p.specs || []).join(' '), p.desc], nq) : (p.offer ? 50 : 0), go: () => model.quickView && model.quickView(p.id) }; });
      const catItems = cats.map(c => ({ type: 'الفئات', t: c.name, s: c.items.join('، '), ic: c.id, svg: true, sc: nq ? score([c.name, c.en, c.items.join(' ')], nq) : 40, go: () => { location.hash = `#/browse/${c.id}`; } }));
      const secs = sections.map(x => ({ type: 'انتقال سريع', ...x, sc: nq ? score([x.t, x.s], nq) : 30 }));
      if (nq) res = [...catItems, ...prods, ...secs].filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 14);
      else res = [...secs, ...catItems.slice(0, 4), ...prods.filter(p => p.sc).slice(0, 4)];
      const groups = [];
      res.forEach(r => { let g = groups.find(x => x.type === r.type); if (!g) groups.push(g = { type: r.type, list: [] }); g.list.push(r); });
      items = groups.flatMap(g => g.list); sel = 0;
      let n = 0;
      listEl.innerHTML = items.length ? groups.map(g => `<li class="cmdk-group" role="presentation">${esc(g.type)}</li>` + g.list.map(r => {
        const k = n++;
        const ic = r.svg ? `<svg class="i" aria-hidden="true"><use href="#i-${IC_CAT[r.ic] || 'grid'}"/></svg>` : icon(r.ic);
        return `<li class="cmdk-opt" role="option" id="cmdk-${k}" data-k="${k}" aria-selected="${k === 0}"><span class="cmdk-ic">${ic}</span><span class="cmdk-t"><b>${hl(r.t, raw)}</b><small>${esc(r.s)}</small></span>${icon('corner', 'go')}</li>`;
      }).join('')).join('') : `<li class="cmdk-empty" role="presentation">لا توجد نتائج لـ «${esc(raw)}». جرّب كلمة أخرى أو <a href="#contact" data-close>اسألنا عبر واتساب</a>.</li>`;
      input.setAttribute('aria-activedescendant', items.length ? 'cmdk-0' : '');
      const st = $('#cmdkStatus'); if (st) st.textContent = raw ? (items.length ? `${items.length} نتيجة` : 'لا توجد نتائج') : '';
    };
    const mark = k => { sel = clamp(k, 0, items.length - 1); $$('.cmdk-opt', listEl).forEach(o => o.setAttribute('aria-selected', String(Number(o.dataset.k) === sel))); const o = $(`#cmdk-${sel}`); if (o) { o.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', o.id); } };
    const choose = k => { const it = items[k]; if (!it) return; close(); setTimeout(() => it.go(), 60); };
    const open = trigger => { if (dlg.open) return; opener = trigger || document.activeElement; input.value = ''; build(); dlg.showModal(); window.__lenis && window.__lenis.stop(); setTimeout(() => input.focus(), 20); };
    const close = () => { if (!dlg.open) return; dlg.close(); };
    dlg.addEventListener('close', () => { window.__lenis && !document.body.classList.contains('lock') && window.__lenis.start(); if (opener && opener.focus) opener.focus({ preventScroll: true }); });
    dlg.addEventListener('click', e => { if (e.target === dlg) close(); const o = e.target.closest('.cmdk-opt'); if (o) choose(Number(o.dataset.k)); if (e.target.closest('[data-close]')) close(); });
    listEl.addEventListener('pointermove', e => { const o = e.target.closest('.cmdk-opt'); if (o && Number(o.dataset.k) !== sel) mark(Number(o.dataset.k)); });
    input.addEventListener('input', build);
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); mark(sel + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); mark(sel - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); choose(sel); }
    });
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K' || e.code === 'KeyK')) {
        if (document.body.classList.contains('route-admin')) return;
        e.preventDefault(); dlg.open ? close() : open();
      } else if (e.key === '/' && !dlg.open && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable && !document.body.classList.contains('route-admin')) { e.preventDefault(); open(); }
    });
    document.addEventListener('click', e => { const b = e.target.closest('[data-fx="cmdk"]'); if (b) { e.preventDefault(); open(b); } });
  }

  /* ------------------------------------------------------------------------
     09 · روابط عامة: للأعلى، واتساب الدعوة، أرقام الفوتر
     ------------------------------------------------------------------------ */
  function initLinks() {
    document.addEventListener('click', e => {
      if (e.target.closest('[data-fx="top"]')) { window.__lenis ? window.__lenis.scrollTo(0) : scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); }
    });
    const wa = $('#ctaWa'); if (wa && model.waLink) wa.href = model.waLink('مرحبًا تاج عدن، أريد عرض سعر لتجهيز مشروعي.');
    const fp = $('#footPhones'), c = CONFIG.contact || {};
    if (fp) {
      const nums = [...new Set([c.whatsapp, c.whatsapp2, c.whatsapp3].filter(Boolean))];
      fp.innerHTML = nums.map(n => { const d = String(n).replace(/\D/g, ''); const pretty = d.startsWith('0') ? `+964 ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7)}` : n; return `<a href="${esc(model.waLink ? model.waLink('', n) : '#contact')}" target="_blank" rel="noreferrer noopener">${icon('whatsapp', 'i-fill')}<span class="num">${esc(pretty)}</span></a>`; }).join('');
    }
  }

  /* ------------------------------------------------------------------------
     10 · Lenis smooth scroll (أجهزة الماوس فقط) + مزامنة مع حالات القفل
     ------------------------------------------------------------------------ */
  function initLenis() {
    if (!finePtr || reduced() || typeof window.Lenis !== 'function') return;
    ['#cart', '#qv', '#cmdk', '#adminRoot', '#menuPanel', '.cmdk-list'].forEach(s => $$(s).forEach(el => el.setAttribute('data-lenis-prevent', '')));
    const lenis = new window.Lenis({ duration: 1.1, easing: t => 1 - Math.pow(1 - t, 4), smoothWheel: true, wheelMultiplier: 1, touchMultiplier: 1 });
    window.__lenis = lenis;
    if (window.gsap && window.ScrollTrigger) { lenis.on('scroll', window.ScrollTrigger.update); window.gsap.ticker.add(t => lenis.raf(t * 1000)); window.gsap.ticker.lagSmoothing(0); }
    else { const raf = t => { lenis.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf); }
    const sync = () => { const b = document.body.classList; (b.contains('lock') || b.contains('preloading') || b.contains('route-admin')) ? lenis.stop() : lenis.start(); };
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] }); sync();
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented) return;
      const href = a.getAttribute('href'); if (href.length < 2 || href.startsWith('#/') || location.hash.startsWith('#/')) return;
      let el = null; try { el = document.querySelector(href); } catch { return; }
      if (!el) return;
      e.preventDefault(); history.pushState(null, '', href); lenis.scrollTo(el, { offset: href === '#home' ? 0 : -80 });
    });
  }

  /* ------------------------------------------------------------------------
     11 · PWA — تثبيت الموقع كتطبيق + عمل بدون إنترنت للملفات الأساسية
     ------------------------------------------------------------------------ */
  function initPwa() {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  function init() {
    const run = (name, fn) => { try { fn(); } catch (err) { console.warn('[fx] ' + name, err); } };
    run('shaders', initShaders);
    run('rotator', initRotator);
    run('bento', initBento);
    run('faq', initFaq);
    run('text', initTextFx);
    run('stack', initStack);
    run('cmdk', initCmdk);
    run('links', initLinks);
    run('lenis', initLenis);
    run('pwa', initPwa);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

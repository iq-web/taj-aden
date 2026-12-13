/* تاج عدن — cloud.js · الربط مع Supabase (نفس الملف بالفروع الثلاثة)
   - يقرأ بيانات الفرع (منتجات، فئات، عروض، إعدادات) من جدول taj_store للجميع.
   - دخول الإدارة بحساب Supabase Auth، والصلاحية حسب جدول taj_admins لكل فرع.
   - الحفظ يرفع الصور الجديدة لـ Storage (taj-images/<الفرع>/) ثم يحدّث بيانات الفرع.
   الإعداد بـ storage-config.js: window.TAJ_SUPABASE = {url, key, branch}            */
(() => {
  'use strict';
  const cfg = window.TAJ_SUPABASE || {};
  const enabled = Boolean(cfg.url && cfg.key && cfg.branch);
  const base = String(cfg.url || '').replace(/\/$/, '');
  const branch = cfg.branch || 'main';
  const SESSION = `taj_sb_session_${branch}`;
  const BUCKET = 'taj-images';

  const readSession = () => { try { return JSON.parse(localStorage.getItem(SESSION) || 'null'); } catch { return null; } };
  const writeSession = s => { try { s ? localStorage.setItem(SESSION, JSON.stringify(s)) : localStorage.removeItem(SESSION); } catch {} };
  const keep = r => ({ access: r.access_token, refresh: r.refresh_token, exp: Date.now() + (Number(r.expires_in) || 3600) * 1000, email: r.user?.email || '', uid: r.user?.id || '' });

  async function call(path, { method = 'GET', body, token, headers = {}, raw = false, timeout = 15000 } = {}) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(base + path, {
        method, signal: ctrl.signal,
        headers: { apikey: cfg.key, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(raw ? {} : { 'Content-Type': 'application/json' }), ...headers },
        body: raw ? body : body === undefined ? undefined : JSON.stringify(body)
      });
      const text = await res.text();
      let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
      if (!res.ok) {
        const msg = data && (data.msg || data.message || data.error_description || data.error);
        const err = new Error(msg || `تعذّر الاتصال بالسيرفر (${res.status}).`);
        err.status = res.status; throw err;
      }
      return data;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('السيرفر ما استجاب. تأكد من الإنترنت وحاول مرة ثانية.');
      if (e instanceof TypeError) throw new Error('ما گدرنا نوصل للسيرفر. تأكد من الإنترنت.');
      throw e;
    } finally { clearTimeout(timer); }
  }

  /* ---------- الجلسة ---------- */
  async function token() {
    const s = readSession();
    if (!s) return '';
    if (Date.now() < s.exp - 60000) return s.access;
    try {
      const r = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh } });
      const next = keep(r); writeSession(next); return next.access;
    } catch { writeSession(null); return ''; }
  }

  async function signIn(email, password) {
    let r;
    try { r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } }); }
    catch (e) { if (e.status === 400 || e.status === 401) throw new Error('البريد أو كلمة المرور غير صحيحة.'); throw e; }
    const s = keep(r);
    const rows = await call(`/rest/v1/taj_admins?select=branch&branch=eq.${encodeURIComponent(branch)}`, { token: s.access });
    if (!Array.isArray(rows) || !rows.length) {
      call('/auth/v1/logout', { method: 'POST', token: s.access }).catch(() => {});
      throw new Error('هذا الحساب ما عنده صلاحية إدارة هذا الفرع.');
    }
    writeSession(s);
    return s;
  }

  async function signOut() {
    const s = readSession();
    writeSession(null);
    if (s) call('/auth/v1/logout', { method: 'POST', token: s.access }).catch(() => {});
  }

  async function changePassword(oldPassword, newPassword) {
    const s = readSession();
    if (!s) throw new Error('انتهت الجلسة. سجّل الدخول مرة ثانية.');
    try { await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: s.email, password: oldPassword } }); }
    catch { throw new Error('كلمة المرور الحالية غير صحيحة.'); }
    await call('/auth/v1/user', { method: 'PUT', token: await token(), body: { password: newPassword } });
  }

  /* ---------- البيانات ---------- */
  async function load() {
    if (!enabled) return null;
    const rows = await call(`/rest/v1/taj_store?select=data,updated_at&branch=eq.${encodeURIComponent(branch)}`, { timeout: 8000 });
    const row = Array.isArray(rows) && rows[0];
    if (!row || !row.data || !Array.isArray(row.data.products)) return null;
    return { ...row.data, updatedAt: row.updated_at };
  }

  async function uploadImage(dataUrl, access) {
    const blob = await (await fetch(dataUrl)).blob();
    const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/jpeg' ? 'jpg' : 'webp';
    const path = `${branch}/${crypto.randomUUID()}.${ext}`;
    await call(`/storage/v1/object/${BUCKET}/${path}`, { method: 'POST', token: access, body: blob, raw: true, headers: { 'Content-Type': blob.type || 'image/webp', 'cache-control': '31536000' }, timeout: 60000 });
    return `${base}/storage/v1/object/public/${BUCKET}/${path}`;
  }

  /* يحفظ بيانات الفرع. يرفع أي صورة data: ويبدّلها برابطها داخل نفس المصفوفة. */
  async function save(state) {
    if (!enabled) throw new Error('الربط مع السيرفر غير مفعّل.');
    const access = await token();
    if (!access) throw new Error('انتهت جلسة الإدارة. سجّل الدخول مرة ثانية.');
    for (const p of state.products) {
      if (!Array.isArray(p.images)) continue;
      for (let i = 0; i < p.images.length; i++) {
        if (String(p.images[i]).startsWith('data:')) p.images[i] = await uploadImage(p.images[i], access);
      }
    }
    const { theme, ...settings } = state.settings || {};
    const data = { products: state.products, categories: state.categories, offers: state.offers, settings, version: 1 };
    const rows = await call(`/rest/v1/taj_store?branch=eq.${encodeURIComponent(branch)}&select=branch`, { method: 'PATCH', token: access, body: { data }, headers: { Prefer: 'return=representation' } });
    if (!Array.isArray(rows) || !rows.length) throw new Error('ما انحفظ: هذا الحساب ما عنده صلاحية تعديل هذا الفرع.');
  }

  window.TajCloud = {
    enabled, branch,
    load, save, signIn, signOut, changePassword,
    hasSession: () => Boolean(readSession()),
    email: () => readSession()?.email || ''
  };
})();

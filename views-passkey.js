/* Twinz Academy — v70: دخول بالبصمة عبر Passkeys بتاعة Supabase (WebAuthn) */

(function () {
  const supported = () => !!(window.PublicKeyCredential && navigator.credentials);
  const skipKey = 'twinz_pk_skip_v2';
  const devKey = 'twinz_pk_device';   // بصمة اتسجلت على الجهاز ده
  const hasDevice = () => localStorage.getItem(devKey) === '1';

  function errMsg(e) {
    const m = String((e && (e.name ? e.name + ' ' : '') + (e.message || e.error_description || '')) || e || '');
    const code = (e && (e.code || e.status || e.errcode)) ? ' [' + (e.code || e.status || e.errcode) + ']' : '';
    try { localStorage.setItem('twinz_pk_err', JSON.stringify({ m: 'passkey: ' + m + code, at: Date.now() })); } catch (x) {}
    if (window.__reportErr && S && S.me) { try { window.__reportErr('passkey: ' + m + code, e && e.stack); } catch (x) {} }
    if (/passkey_disabled|not enabled/i.test(m)) return 'البصمة مش مفعّلة على السيرفر — استخدم الباسورد';
    if (/NotAllowed|not allowed|abort|cancel/i.test(m)) return 'البصمة اتلغت أو الجهاز مش لاقيها — استخدم الباسورد';
    if (/not supported|SecurityError/i.test(m)) return 'المتصفح أو الجهاز مش بيدعم البصمة';
    if (/already|exists/i.test(m)) return 'فيه بصمة مسجّلة قبل كده — سجّلها من إعدادات الجهاز أو كلّم الإدارة';
    console.warn('passkey error:', m);
    return 'تعذر الدخول بالبصمة (' + (m.slice(0, 80) || 'خطأ غير معروف') + ') — استخدم الباسورد';
  }

  async function loginWithPasskey() {
    if (!supported()) { toast('الجهاز أو المتصفح مش بيدعم البصمة', 'bad'); return; }
    try {
      let res = await sb.auth.signInWithPasskey();
      const em = String((res.error && (res.error.name || '') + ' ' + (res.error.message || '')) || '');
      if (res.error && /AuthSessionMissing|session missing/i.test(em)) {
        // جلسة قديمة/ملغية في المتصفح بتمنع البصمة — ننضفها ونجرب تاني مرة واحدة
        try { Object.keys(localStorage).filter(function (k) { return k.indexOf('twinz-auth') === 0; }).forEach(function (k) { localStorage.removeItem(k); }); } catch (x) {}
        try { await sb.auth.signOut({ scope: 'local' }); } catch (x) {}
        res = await sb.auth.signInWithPasskey();
      }
      const data = res.data, error = res.error;
      if (error) { toast(errMsg(error), 'bad'); return; }
      if (!data || !data.session) { toast('مقدرتش أفتح الجلسة — استخدم الباسورد', 'bad'); return; }
      await loadMe();
      showApp();
      toast('أهلاً بيك 👋', 'ok');
    } catch (e) { toast(errMsg(e), 'bad'); }
  }

  async function registerPasskey() {
    if (!supported()) { toast('الجهاز أو المتصفح مش بيدعم البصمة', 'bad'); return; }
    try {
      const { data, error } = await sb.auth.registerPasskey();
      if (error) { toast(errMsg(error), 'bad'); return; }
      localStorage.setItem(devKey, '1');
      toast('البصمة اتسجلت على الجهاز ده — تقدر تدخل بيها من شاشة الدخول', 'ok');
      paint();
    } catch (e) { toast(errMsg(e), 'bad'); }
  }

  function loginBlock() {
    const isLogin = document.body.innerText.indexOf('الدخول للموظفين والإدارة فقط') > -1;
    const old = document.getElementById('pkLoginWrap');
    if (!isLogin) { if (old) old.remove(); return; }
    if (old) return;
    const loginBtn = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'دخول');
    if (!loginBtn) return;
    const wrap = document.createElement('div');
    wrap.id = 'pkLoginWrap';
    wrap.style.marginTop = '10px';
    if (supported()) {
      wrap.innerHTML = '<button type="button" id="pkLogin" class="btn ghost" style="width:100%">🔒 دخول بالبصمة</button>' +
        '<div class="small muted" style="margin-top:6px;text-align:center">من غير باسورد — الباسورد شغال برضه</div>';
    } else {
      wrap.innerHTML = '';
      return;
    }
    loginBtn.parentElement.insertBefore(wrap, loginBtn.nextSibling);
    const pb = document.getElementById('pkLogin');
    if (pb) pb.onclick = loginWithPasskey;
  }

  function offerOnce() {
    if (!S.me || !supported()) return;
    if (hasDevice()) return;
    if (localStorage.getItem(skipKey) === '1') return;
    if (document.getElementById('pkOffer')) return;
    const main = document.getElementById('main');
    if (!main) return;
    const box = document.createElement('div');
    box.id = 'pkOffer';
    box.className = 'card pad';
    box.style.cssText = 'margin:0 0 16px;border:1px solid var(--gold);background:#FFFBF0';
    box.innerHTML = '<div style="font-weight:800;margin-bottom:6px">تحب تدخل بالبصمة المرة الجاية؟</div>' +
      '<div class="small muted" style="margin-bottom:10px">تسجيل البصمة على الجهاز ده يخليك تدخل من غير ما تكتب الباسورد. الباسورد هيفضل شغال دايمًا.</div>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm" id="pkYes">سجّل بصمتك</button>' +
      '<button class="btn ghost sm" id="pkNo">مش دلوقتي</button></div>';
    main.insertBefore(box, main.firstChild);
    const yes = document.getElementById('pkYes'), no = document.getElementById('pkNo');
    if (yes) yes.onclick = async () => { await registerPasskey(); box.remove(); };
    if (no) no.onclick = () => { localStorage.setItem(skipKey, '1'); box.remove(); };
  }

  function paintSettings() { const old = document.getElementById('pkBox'); if (old) old.remove(); }

  function flushPkErr() {
    try {
      const raw = localStorage.getItem('twinz_pk_err');
      if (!raw || !S || !S.me || !window.__reportErr) return;
      const o = JSON.parse(raw);
      localStorage.removeItem('twinz_pk_err');
      if (o && o.m) window.__reportErr(o.m, 'passkey-failure');
    } catch (x) {}
  }

  function paint() { loginBlock(); offerOnce(); paintSettings(); flushPkErr(); }

  window.twinzPasskey = { login: loginWithPasskey, register: registerPasskey, supported };
  window.addEventListener('hashchange', () => setTimeout(paint, 400));
  setTimeout(paint, 1200);
  setInterval(() => { try { paint(); } catch (e) {} }, 3000);
})();

/* Twinz Academy — v70: دخول بالبصمة عبر Passkeys بتاعة Supabase (WebAuthn) */

(function () {
  const supported = () => !!(window.PublicKeyCredential && navigator.credentials);
  const skipKey = 'twinz_pk_skip_v2';

  function errMsg(e) {
    const m = String((e && (e.name ? e.name + ' ' : '') + (e.message || e.error_description || '')) || e || '');
    if (/passkey_disabled|not enabled/i.test(m)) return 'البصمة مش مفعّلة على السيرفر — استخدم الباسورد';
    if (/NotAllowed|not allowed|abort|cancel/i.test(m)) return 'مفيش بصمة متسجلة على الجهاز ده للحساب — استخدم الباسورد وسجّل بصمة من حسابك';
    if (/not supported|SecurityError/i.test(m)) return 'المتصفح أو الجهاز مش بيدعم البصمة';
    console.warn('passkey error:', m);
    return 'تعذر الدخول بالبصمة — استخدم الباسورد وجرب تاني';
  }

  async function loginWithPasskey() {
    if (!supported()) { toast('الجهاز أو المتصفح مش بيدعم البصمة', 'bad'); return; }
    try {
      const { data, error } = await sb.auth.signInWithPasskey();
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
        '<div class="small muted" style="margin-top:6px;text-align:center">من غير باسورد — لو مسجّل بصمة على الجهاز ده</div>';
    } else {
      wrap.innerHTML = '<div class="small muted" style="text-align:center">جهازك مش بيدعم البصمة — سجّل دخول بالباسورد</div>';
    }
    loginBtn.parentElement.insertBefore(wrap, loginBtn.nextSibling);
    const pb = document.getElementById('pkLogin');
    if (pb) pb.onclick = loginWithPasskey;
  }

  function offerOnce() {
    if (!S.me || !supported()) return;
    if (localStorage.getItem(skipKey) === '1') return;
    if (document.getElementById('pkOffer')) return;
    const h = location.hash || '';
    if (h && h.indexOf('/home') === -1 && h !== '#/') return;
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

  async function paintSettings() {
    const onSettings = (location.hash || '').indexOf('/settings') > -1;
    const existing = document.getElementById('pkBox');
    if (!onSettings || !S.me) { if (existing) existing.remove(); return; }
    if (existing || !supported()) return;
    const main = document.getElementById('main');
    if (!main) return;
    let list = [];
    const canList = typeof sb.auth.listPasskeys === 'function';
    if (canList) {
      try {
        const { data } = await sb.auth.listPasskeys();
        list = (data && (data.passkeys || data)) || [];
      } catch (e) { list = []; }
    }
    const items = (Array.isArray(list) ? list : []).map(p =>
      `<div class="li"><div style="flex:1"><div class="name">${esc(p.friendly_name || 'بصمة')}</div>
        <div class="meta">${p.created_at ? new Date(p.created_at).toLocaleDateString('en-CA') : ''}</div></div>
        <button class="btn ghost sm" data-pkdel="${esc(p.id)}" style="color:var(--red)">إزالة</button></div>`).join('');
    const box = document.createElement('div');
    box.id = 'pkBox';
    box.className = 'card pad';
    box.style.marginTop = '16px';
    box.innerHTML = '<div class="card-head"><h2>🔒 الدخول بالبصمة (متقدم)</h2></div>' +
      '<div class="small muted" style="margin-bottom:10px">' +
      (items ? 'البصمات المسجلة على حسابك:' : (canList ? 'مفيش بصمة مسجلة على حسابك. سجّل واحدة عشان تدخل من غير باسورد — الباسورد هيفضل شغال دايمًا.' : 'تقدر تسجّل بصمة على الجهاز ده وتدخل بيها من شاشة الدخول. الباسورد هيفضل شغال دايمًا.')) +
      '</div>' + (items ? '<div class="list" style="margin-bottom:10px">' + items + '</div>' : '') +
      '<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm" id="pkAdd">تسجيل بصمة جديدة</button></div>';
    main.appendChild(box);
    const add = document.getElementById('pkAdd');
    if (add) add.onclick = registerPasskey;
    box.querySelectorAll('[data-pkdel]').forEach(b => {
      b.onclick = async () => {
        if (!confirm('إزالة البصمة دي؟')) return;
        try {
          const { error } = await sb.auth.deletePasskey({ passkeyId: b.dataset.pkdel });
          if (error) throw error;
          toast('البصمة اتشالت', 'ok');
          box.remove();
          paint();
        } catch (e) { toast(errMsg(e), 'bad'); }
      };
    });
  }

  function paint() { loginBlock(); offerOnce(); paintSettings(); }

  window.twinzPasskey = { login: loginWithPasskey, register: registerPasskey, supported };
  window.addEventListener('hashchange', () => setTimeout(paint, 400));
  setTimeout(paint, 1200);
  setInterval(() => { try { paint(); } catch (e) {} }, 3000);
})();

/* Twinz Academy — v63: دخول بالبصمة (WebAuthn PRF) كطريقة إضافية، الباسورد يفضل شغال دايمًا */

(function () {
  const KEY = 'twinz_passkey_v1';
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = (s) => {
    const t = s.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(t + '==='.slice((t.length + 3) % 4));
    const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  };
  const store = {
    get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} },
    clear() { try { localStorage.removeItem(KEY); } catch (e) {} }
  };
  const supported = () => !!(window.PublicKeyCredential && navigator.credentials && window.crypto && crypto.subtle);

  async function deriveKey(prfBytes, salt) {
    const base = await crypto.subtle.importKey('raw', prfBytes, 'HKDF', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'HKDF', hash: 'SHA-256', salt: salt, info: new TextEncoder().encode('twinz-passkey-v1') },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }

  async function register() {
    if (!supported()) return toast('جهازك أو المتصفح مش بيدعم البصمة', 'bad');
    const me = S.me || {};
    const salt = crypto.getRandomValues(new Uint8Array(32));
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    let cred;
    try {
      cred = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'Twinz Academy', id: location.hostname },
          user: { id: new TextEncoder().encode(String(me.id || me.phone || 'owner')), name: String(me.phone || 'user'), displayName: String(me.full_name || 'Twinz') },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
          authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
          timeout: 60000,
          extensions: { prf: { eval: { first: salt } } }
        }
      });
    } catch (e) { return toast('مقدرتش أسجل البصمة: ' + (e.message || e), 'bad'); }
    const ext = cred.getClientExtensionResults ? cred.getClientExtensionResults() : {};
    const prfOut = ext && ext.prf && ext.prf.results && ext.prf.results.first;
    if (!prfOut) {
      store.clear();
      return toast('الجهاز ده مش بيدعم PRF — البصمة مش هتشتغل عليه، استخدم الباسورد', 'bad');
    }
    const { data } = await sb.auth.getSession();
    const refresh = data && data.session && data.session.refresh_token;
    if (!refresh) return toast('مفيش جلسة نشطة', 'bad');
    const key = await deriveKey(new Uint8Array(prfOut), salt);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(refresh));
    store.set({ id: b64(cred.rawId), salt: b64(salt), iv: b64(iv), ct: b64(ct), name: String(me.full_name || ''), at: Date.now() });
    toast('البصمة اتسجلت على الجهاز ده — تقدر تدخل بيها من الشاشة الأولى', 'ok');
    paint();
  }

  async function loginWithPasskey() {
    const rec = store.get();
    if (!rec) return toast('مفيش بصمة مسجلة على الجهاز ده', 'bad');
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    let cred;
    try {
      cred = await navigator.credentials.get({
        publicKey: {
          challenge,
          rpId: location.hostname,
          allowCredentials: [{ type: 'public-key', id: unb64(rec.id) }],
          userVerification: 'required',
          timeout: 60000,
          extensions: { prf: { eval: { first: unb64(rec.salt) } } }
        }
      });
    } catch (e) { return toast('البصمة ما اتقبلتش — استخدم الباسورد', 'bad'); }
    const ext = cred.getClientExtensionResults ? cred.getClientExtensionResults() : {};
    const prfOut = ext && ext.prf && ext.prf.results && ext.prf.results.first;
    if (!prfOut) return toast('الجهاز مش راجع مفتاح PRF — استخدم الباسورد', 'bad');
    const key = await deriveKey(new Uint8Array(prfOut), unb64(rec.salt));
    let refresh;
    try {
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(rec.iv) }, key, unb64(rec.ct));
      refresh = new TextDecoder().decode(pt);
    } catch (e) { return toast('مقدرتش أفتح الجلسة — استخدم الباسورد', 'bad'); }
    const { data, error } = await sb.auth.refreshSession({ refresh_token: refresh });
    if (error || !data || !data.session) return toast('الجلسة انتهت — سجل بالباسورد مرة واحدة', 'bad');
    await loadMe(); showApp();
    toast('أهلاً بيك 👋', 'ok');
  }

  function loginHint() {
    const isLogin = document.body.innerText.indexOf('الدخول للموظفين والإدارة فقط') > -1;
    const old = document.getElementById('pkLoginWrap');
    if (!isLogin) { if (old) old.remove(); return; }
    if (old) return;
    const form = document.querySelector('form') || document.querySelector('#authBox') || document.querySelector('.auth');
    const loginBtn = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'دخول');
    if (!loginBtn) return;
    const rec = store.get();
    const wrap = document.createElement('div');
    wrap.id = 'pkLoginWrap';
    wrap.style.marginTop = '10px';
    if (rec && supported()) {
      wrap.innerHTML = '<button type="button" id="pkLogin" class="btn ghost" style="width:100%">🔒 دخول بالبصمة</button>' +
        '<div class="small muted" style="margin-top:6px;text-align:center">' + esc(rec.name || '') + ' — بصمة مسجلة على الجهاز ده</div>';
    } else {
      wrap.innerHTML = '<div class="small muted" style="text-align:center">سجّل بصمتك من حسابك وتدخل من غير باسورد</div>';
    }
    loginBtn.parentElement.insertBefore(wrap, loginBtn.nextSibling);
    const pb = document.getElementById('pkLogin');
    if (pb) pb.onclick = loginWithPasskey;
  }

  function offerOnce() {
    if (!S.me || store.get() || !supported()) return;
    if (localStorage.getItem('twinz_pk_skip') === '1') return;
    if (document.getElementById('pkOffer')) return;
    if ((location.hash || '').indexOf('/home') === -1 && (location.hash || '') !== '' && (location.hash || '') !== '#/') return;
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
    if (yes) yes.onclick = async () => { await register(); box.remove(); };
    if (no) no.onclick = () => { localStorage.setItem('twinz_pk_skip', '1'); box.remove(); };
  }

  function paintSettings() {
    const onSettings = (location.hash || '').indexOf('/settings') > -1;
    const existing = document.getElementById('pkBox');
    if (!onSettings || !S.me) { if (existing) existing.remove(); return; }
    if (existing || !supported()) return;
    const main = document.getElementById('main');
    if (!main) return;
    const rec = store.get();
    const box = document.createElement('div');
    box.id = 'pkBox';
    box.className = 'card pad';
    box.style.marginTop = '16px';
    box.innerHTML = '<div class="card-head"><h2>🔒 الدخول بالبصمة (متقدم)</h2></div>' +
      '<div class="small muted" style="margin-bottom:10px">' +
      (rec ? 'البصمة مسجلة على الجهاز ده (' + esc(rec.name || '') + '). الباسورد شغال زي ما هو.' : 'سجّل بصمة على الجهاز ده عشان تدخل من غير ما تكتب الباسورد. الباسورد هيفضل شغال دايمًا.') +
      '</div><div class="row" style="gap:8px;flex-wrap:wrap">' +
      '<button class="btn sm" id="pkAdd">' + (rec ? 'تحديث البصمة' : 'تسجيل بصمة') + '</button>' +
      (rec ? '<button class="btn ghost sm" id="pkDel" style="color:var(--red)">إزالة البصمة</button>' : '') +
      '</div>';
    main.appendChild(box);
    const add = document.getElementById('pkAdd');
    if (add) add.onclick = register;
    const del = document.getElementById('pkDel');
    if (del) del.onclick = () => { if (confirm('إزالة البصمة من الجهاز ده؟')) window.twinzPasskey.forget(); };
  }

  function paint() {
    loginHint();
    paintSettings();
    offerOnce();
  }

  window.twinzPasskey = { register, login: loginWithPasskey, supported, has: () => !!store.get(), forget: () => { store.clear(); toast('البصمة اتشالت من الجهاز ده', 'ok'); paint(); } };
  window.addEventListener('hashchange', () => setTimeout(paint, 400));
  setTimeout(paint, 1200);
  setInterval(paint, 3000);
})();

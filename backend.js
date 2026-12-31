/* MY CAPITAL · backend propio en Supabase: login, base de datos en tiempo real, archivos privados.
   Expone la misma interfaz que usa la app (claude.use('db'|'user'|'assets'|'downloads')). */
'use strict';
(() => {
const CFG = window.MC_CONFIG || {};
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
if (!CFG.url || !CFG.anonKey || !window.supabase) { $('#view').innerHTML = '<div class="card empty"><b>Falta configurar la conexión</b></div>'; return; }
const sb = window.supabase.createClient(CFG.url, CFG.anonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'mycapital-auth' } });
window.MC_SB = sb;
let session = null, profile = null;

/* ---------------- acceso ---------------- */
const hideSplash = () => { const sp = document.getElementById('splash'); if (sp) { sp.classList.add('out'); setTimeout(() => sp.remove(), 300); } };
const box = (inner) => { hideSplash(); document.body.classList.add('auth'); $('#view').innerHTML = `<div class="authbox"><div class="authbrand"><img src="logo.png" alt="MY CAPITAL" style="width:210px;height:auto;display:block;margin:0 auto"><small>Inversión inmobiliaria</small></div><div class="card">${inner}</div></div>`; };
/* Instalar la app: en Android, Chrome avisa que se puede instalar (beforeinstallprompt) y aquí se muestra un botón.
   En iPhone no existe ese botón: se explica el paso de Compartir → Agregar a inicio. */
let installEvt = null;
const UA = navigator.userAgent; const isIOS = /iPhone|iPad|iPod/.test(UA); const isAndroid = /Android/.test(UA);
const installed = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const installHtml = () => {
  if (installed()) return '';
  if (installEvt) return '<button type="button" class="btn gold" id="instBtn" style="width:100%;justify-content:center">Instalar la app en este celular</button>';
  if (isIOS && /CriOS|FxiOS|EdgiOS|GSA|Instagram|FBAN|FBAV|WhatsApp/.test(UA)) return '<b>Para instalarla:</b> abre esta liga en <b>Safari</b> (toca los tres puntitos o el ícono de compartir → "Abrir en Safari").';
  if (isIOS) return '<b>Para instalarla:</b> toca <b>Compartir</b> (el cuadro con la flecha, abajo) → <b>"Agregar a inicio"</b>.';
  if (/SamsungBrowser/.test(UA)) return '<b>Para instalarla:</b> toca el menú (☰ abajo) → <b>"Agregar página a"</b> → <b>"Pantalla de inicio"</b>.';
  if (isAndroid) return '<b>Para instalarla:</b> si abriste la liga desde WhatsApp, toca los tres puntitos (⋮) → <b>"Abrir en Chrome"</b>. Ya en Chrome: ⋮ → <b>"Instalar app"</b> o <b>"Agregar a la pantalla principal"</b>.';
  return '';
};
const paintInstall = () => { const el = document.getElementById('instBox'); if (!el) return; const h = installHtml(); el.innerHTML = h; el.style.display = h ? '' : 'none';
  const btn = document.getElementById('instBtn'); if (btn) btn.onclick = async () => { const ev = installEvt; installEvt = null; ev.prompt(); try { await ev.userChoice; } catch (e) {} paintInstall(); }; };
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; paintInstall(); });
window.addEventListener('appinstalled', () => { installEvt = null; paintInstall(); });
const USER_DOMAIN = 'inversionista.mycapitalmx.app'; // usuarios creados por dirección (jattia24 → jattia24@...)
const loginScreen = (msg = '', mode = 'login') => new Promise((resolve) => {
  box(`<h2>${mode === 'signup' ? 'Crear cuenta' : mode === 'reset' ? 'Recuperar contraseña' : 'Iniciar sesión'}</h2>
    ${msg ? `<div class="pend" style="margin-top:12px">${esc(msg)}</div>` : ''}
    <form id="authf" style="display:grid;gap:12px;margin-top:16px">
      ${mode === 'signup' ? '<label class="fl"><span>Nombre</span><input class="inp" name="name" autocomplete="name"></label>' : ''}
      <label class="fl"><span>${mode === 'reset' ? 'Correo' : 'Usuario'}</span><input class="inp" name="email" type="${mode === 'reset' ? 'email' : 'text'}" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="username" placeholder="${mode === 'reset' ? '' : 'Ej. jattia24'}" required></label>
      ${mode !== 'reset' ? `<label class="fl"><span>Contraseña</span><input class="inp" name="password" type="password" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" minlength="8" required></label>` : ''}
      <button class="btn pri" id="authgo" style="justify-content:center">${mode === 'signup' ? 'Crear cuenta' : mode === 'reset' ? 'Enviar liga' : 'Entrar'}</button>
    </form>
    <div class="row small" style="margin-top:14px;justify-content:space-between">
      ${mode !== 'login' ? '<a href="#" data-m="login">Volver a entrar</a>' : '<span class="mut">¿Olvidaste tu contraseña? Pídele a tu asesor de MY CAPITAL que te restablezca el acceso.</span>'}
    </div>
    <div id="instBox" class="pend small" style="margin-top:16px"></div>`);
  paintInstall();
  $('.authbox').addEventListener('click', (e) => { const a = e.target.closest('[data-m]'); if (!a) return; e.preventDefault(); e.stopPropagation(); loginScreen('', a.dataset.m).then(resolve); });
  $('#authf').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); const b = $('#authgo'); b.disabled = true; b.textContent = 'Un momento…';
    const back = location.origin + location.pathname;
    try {
      if (mode === 'signup') {
        const { data, error } = await sb.auth.signUp({ email: f.email.trim(), password: f.password, options: { data: { name: f.name || '' }, emailRedirectTo: back } });
        if (error) throw error;
        if (!data.session) return loginScreen('Cuenta creada. Revisa tu correo para confirmarla y después entra.', 'login').then(resolve);
        session = data.session; return resolve(session);
      }
      if (mode === 'reset') { const { error } = await sb.auth.resetPasswordForEmail(f.email.trim(), { redirectTo: back }); if (error) throw error; return loginScreen('Te enviamos una liga a tu correo para cambiar la contraseña.', 'login').then(resolve); }
      const who = f.email.trim().toLowerCase(); const email = who.includes('@') ? who : `${who.replace(/\s+/g, '')}@${USER_DOMAIN}`;
      const { data, error } = await sb.auth.signInWithPassword({ email, password: f.password });
      if (error) throw error; session = data.session; resolve(session);
    } catch (err) {
      const m = String(err.message || err);
      loginScreen(/Invalid login/i.test(m) ? 'Usuario o contraseña incorrectos.' : /confirm/i.test(m) ? 'Confirma tu correo antes de entrar.' : m, mode).then(resolve);
    }
  });
});
const newPassword = (first = false) => new Promise((resolve) => {
  box(`<h2>${first ? 'Bienvenido a MY CAPITAL' : 'Nueva contraseña'}</h2>${first ? '<p class="mut">Crea tu propia contraseña para entrar de aquí en adelante. Usa al menos 8 caracteres.</p>' : ''}
    <form id="pwf" style="display:grid;gap:12px;margin-top:16px"><label class="fl"><span>Contraseña nueva</span><input class="inp" name="p" type="password" minlength="8" autocomplete="new-password" required></label>
    <label class="fl"><span>Repite la contraseña</span><input class="inp" name="p2" type="password" minlength="8" autocomplete="new-password" required></label>
    <div id="pwe" class="small" style="color:var(--bad)"></div><button class="btn pri" style="justify-content:center">Guardar y entrar</button></form>`);
  $('#pwf').addEventListener('submit', async (e) => { e.preventDefault(); const fd = new FormData(e.target); const p = fd.get('p');
    if (p !== fd.get('p2')) { $('#pwe').textContent = 'Las dos contraseñas no coinciden.'; return; }
    const { data, error } = await sb.auth.updateUser({ password: p, data: { must_change: false } });
    if (error) { $('#pwe').textContent = /same|different/i.test(error.message) ? 'Usa una contraseña distinta a tu fecha de nacimiento.' : error.message; return; }
    if (data && data.user && session) session.user = data.user; resolve(); });
});
/* ---------------- verificación en dos pasos (Supabase MFA, código de 6 dígitos de una app autenticadora) ---------------- */
const mfa = sb.auth.mfa || null;
const mfaGate = async () => {
  if (!mfa || !mfa.getAuthenticatorAssuranceLevel) return;
  const { data: lvl } = await mfa.getAuthenticatorAssuranceLevel();
  if (!lvl || lvl.nextLevel !== 'aal2' || lvl.currentLevel === 'aal2') return;
  const { data: fs } = await mfa.listFactors(); const f = ((fs && fs.totp) || []).find((x) => x.status === 'verified');
  if (!f) return;
  await new Promise((resolve) => {
    const draw = (msg) => {
      box(`<h2>Verificación en dos pasos</h2><p class="mut">Escribe el código de 6 dígitos que muestra tu app autenticadora (Google Authenticator, Authy o la de contraseñas del iPhone).</p>
        ${msg ? `<div class="err" style="margin:8px 0">${esc(msg)}</div>` : ''}
        <form id="mfaf" style="display:grid;gap:12px;margin-top:12px"><input class="inp" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" placeholder="000000" required style="font-size:24px;letter-spacing:6px;text-align:center">
        <button class="btn pri" style="justify-content:center">Entrar</button></form><div class="row small" style="margin-top:14px"><a href="#" id="mfalo">Salir</a></div>`);
      $('#mfalo').onclick = (e) => { e.preventDefault(); sb.auth.signOut().then(() => location.reload()); };
      $('#mfaf').addEventListener('submit', async (e) => { e.preventDefault(); const code = new FormData(e.target).get('code');
        const { error } = await mfa.challengeAndVerify({ factorId: f.id, code }); if (error) draw('Código incorrecto o vencido. Intenta con el código nuevo.'); else resolve(); });
      setTimeout(() => { const i = document.querySelector('#mfaf input'); if (i) i.focus(); }, 50);
    };
    draw('');
  });
  const { data } = await sb.auth.getSession(); session = data.session || session;
};
const ready = (async () => {
  let recovering = false, booted = false;
  sb.auth.onAuthStateChange((ev, s) => { if (ev === 'PASSWORD_RECOVERY') recovering = true; if (ev === 'SIGNED_OUT' && booted) location.reload(); if (s) session = s; });
  // Entrada automática: si hay una sesión guardada, se espera a que se renueve (al abrir la app después de
  // un rato la llave vence y se renueva en segundo plano; con red lenta puede tardar). Solo si de verdad no
  // hay sesión se muestra el login.
  const hasStored = (() => { try { return !!localStorage.getItem('mycapital-auth'); } catch (e) { return false; } })();
  for (let i = 0; i < (hasStored ? 6 : 1); i++) {
    const { data } = await sb.auth.getSession(); session = data.session;
    if (session) break;
    await new Promise((r) => setTimeout(r, 700 + i * 500));
    if (session) break;
  }
  booted = true;
  // Enlace de correo vencido o ya usado: se limpia la dirección y se avisa en el login
  let linkMsg = '';
  if (/error_description=/.test(location.hash)) { const q = new URLSearchParams(location.hash.slice(1)); linkMsg = /expired|invalid/i.test(q.get('error_description') || '') ? 'Ese enlace del correo ya se usó o venció. Entra con tu correo y contraseña.' : (q.get('error_description') || ''); history.replaceState(null, '', location.pathname); }
  if (session && (recovering || /type=(recovery|invite)/.test(location.hash))) { await newPassword(); history.replaceState(null, '', location.pathname); }
  if (!session) session = await loginScreen(linkMsg);
  await mfaGate();
  if (session && session.user && session.user.user_metadata && session.user.user_metadata.must_change) await newPassword(true);
  for (;;) {
    const { data: p } = await sb.from('profiles').select('*').eq('user_id', session.user.id).maybeSingle();
    profile = p;
    if (p && (p.roles || []).length) break;
    box(`<h2>Acceso pendiente</h2><p class="mut">Tu cuenta (${esc(session.user.email)}) ya está creada. Dirección tiene que asignarte un perfil desde Configuración → Usuarios.</p><div class="row"><button class="btn pri" id="rechk">Ya me dieron acceso</button><button class="btn" id="lo">Salir</button></div>`);
    await new Promise((r) => { $('#rechk').onclick = r; $('#lo').onclick = () => sb.auth.signOut(); });
  }
  document.body.classList.remove('auth');
  $('#view').innerHTML = '<div class="loading">Cargando MY CAPITAL…</div>';
  if (location.hash.includes('access_token')) history.replaceState(null, '', location.pathname);
  return true;
})();

/* ---------------- base de datos (colecciones de documentos) ---------------- */
const cache = new Map(), subs = new Map();
const snapOf = (id, data) => ({ id, exists: data !== undefined, data: () => data, metadata: { fromCache: false, hasPendingWrites: false } });
const err = (e) => ({ code: /JWT|auth/i.test(e && e.message) ? 'revoked' : /permission|policy|row-level/i.test(e && e.message) ? 'invalid_argument' : 'unavailable', message: /row-level|policy/i.test(e && e.message) ? 'No tienes permiso para esta operación' : (e && e.message) || String(e) });
const fetchAll = async (col, q = {}) => {
  const out = []; let from = 0;
  for (;;) {
    let r = sb.from('docs').select('id,data').eq('col', col);
    (q.where || []).forEach(([f, op, v]) => { if (op === '==') r = r.eq('data->>' + f, String(v)); else if (op === 'in') r = r.in('data->>' + f, v.map(String)); });
    const { data, error } = await r.range(from, from + 999);
    if (error) throw err(error);
    out.push(...data); if (data.length < 1000) break; from += 1000;
  }
  return out;
};
const notify = (col) => (subs.get(col) || []).forEach((fn) => fn());
let channel = null;
const startRealtime = () => {
  if (channel) return;
  channel = sb.channel('mc-docs').on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, (p) => {
    const row = p.new && p.new.col ? p.new : p.old; if (!row || !cache.has(row.col)) return;
    const m = cache.get(row.col);
    if (p.eventType === 'DELETE') m.delete(p.old.id); else m.set(p.new.id, p.new.data);
    notify(row.col);
  }).subscribe();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') [...cache.keys()].forEach(refresh); });
};
const refresh = async (col) => { try { const rows = await fetchAll(col); cache.set(col, new Map(rows.map((r) => [r.id, r.data]))); notify(col); } catch (e) { console.warn('refresh', col, e); } };
const makeQuery = (col, q = {}) => ({
  where: (f, op, v) => makeQuery(col, { ...q, where: [...(q.where || []), [f, op, v]] }),
  orderBy: () => makeQuery(col, q), limit: () => makeQuery(col, q),
  doc: (id) => docRef(col, id || crypto.randomUUID()),
  get: async () => { const rows = await fetchAll(col, q); const docs = rows.map((r) => snapOf(r.id, r.data)); return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } }; },
  onSnapshot: (next, onErr) => {
    if (!subs.has(col)) subs.set(col, []); startRealtime();
    const emit = () => { const docs = [...(cache.get(col) || new Map()).entries()].map(([id, d]) => snapOf(id, d)); next({ docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false, hasPendingWrites: false }, docChanges: () => [] }); };
    subs.get(col).push(emit);
    fetchAll(col, q).then((rows) => { cache.set(col, new Map(rows.map((r) => [r.id, r.data]))); emit(); }).catch((e) => onErr && onErr(e));
    return () => { const l = subs.get(col) || []; const i = l.indexOf(emit); if (i >= 0) l.splice(i, 1); };
  },
});
const local = (col, id, data) => { if (!cache.has(col)) return; const m = cache.get(col); if (data === undefined) m.delete(id); else m.set(id, data); };
const docRef = (col, id) => ({
  id, path: col + '/' + id,
  get: async () => { const { data, error } = await sb.from('docs').select('data').eq('col', col).eq('id', id).maybeSingle(); if (error) throw err(error); return snapOf(id, data ? data.data : undefined); },
  set: async (data) => { const { error } = await sb.from('docs').upsert({ col, id, data }); if (error) throw err(error); local(col, id, data); },
  delete: async () => { const { error } = await sb.from('docs').delete().eq('col', col).eq('id', id); if (error) throw err(error); local(col, id, undefined); },
});
const bulk = async (col, rows) => { for (let i = 0; i < rows.length; i += 400) { const chunk = rows.slice(i, i + 400).map((r) => ({ col, id: r.id, data: r })); const { error } = await sb.from('docs').upsert(chunk); if (error) throw err(error); chunk.forEach((x) => local(col, x.id, x.data)); } };
const bulkDelete = async (col) => { const { error } = await sb.from('docs').delete().eq('col', col); if (error) throw err(error); if (cache.has(col)) cache.get(col).clear(); };
const db = { bulk, bulkDelete, collection: (c) => makeQuery(c), doc: (path) => { const i = path.indexOf('/'); return docRef(path.slice(0, i), path.slice(i + 1)); } };

/* ---------------- archivos privados ---------------- */
const assets = {
  upload: async (blob) => { const ext = ((blob.name || '').split('.').pop() || (blob.type.split('/')[1] || 'bin')).replace(/[^a-z0-9]/gi, '').slice(0, 8);
    const path = `${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
    const { error } = await sb.storage.from('mycapital').upload(path, blob, { contentType: blob.type || 'application/octet-stream', upsert: false });
    if (error) throw { code: 'unavailable', message: error.message };
    return { id: path, url: '/_blob/' + path, sizeBytes: blob.size, contentType: blob.type }; },
  list: async () => ({ assets: [], usage: {} }),
  delete: async (id) => { await sb.storage.from('mycapital').remove([id]); },
  // Fotos de oportunidades publicadas en mycapital.com.mx (carpeta pública "web"; solo dirección y administración suben).
  webUpload: async (path, blob) => { const { error } = await sb.storage.from('web').upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: true });
    if (error) throw new Error(error.message); return sb.storage.from('web').getPublicUrl(path).data.publicUrl; },
};
// Ligas a archivos firmadas al momento (válidas 1 hora); nada queda público.
const signUrl = async (path) => { const { data, error } = await sb.storage.from('mycapital').createSignedUrl(path, 3600); if (error) throw error; return data.signedUrl; };
document.addEventListener('click', async (e) => { const a = e.target.closest('a[href^="/_blob/"]'); if (!a) return; e.preventDefault(); e.stopPropagation();
  const w = window.open('', '_blank'); try { const u = await signUrl(a.getAttribute('href').slice(7)); if (w) w.location = u; else location.href = u; } catch (x) { if (w) w.close(); U && U.toast ? U.toast('No se pudo abrir el archivo: ' + (x.message || x), true) : null; } }, true);

/* ---------------- descargas ---------------- */
const downloads = { save: async ({ filename, data }) => { const blob = data instanceof Blob ? data : new Blob([data]); const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); return { status: 'saved' }; } };

/* ---------------- interfaz compatible ---------------- */
const user = { id: async () => session.user.id, me: async () => ({ id: session.user.id, name: (profile && profile.name) || session.user.email }) };
window.claude = { use: async (name) => { await ready; return { db, user, downloads, assets }[name] || null; } };
window.MC_STANDALONE = {
  sb, ready,
  get profile() { return profile; }, get session() { return session; },
  signOut: () => sb.auth.signOut(),
  mfa: !mfa ? null : {
    status: async () => { const { data } = await mfa.listFactors(); return ((data && data.totp) || []).filter((f) => f.status === 'verified'); },
    enroll: async () => { const { data: old } = await mfa.listFactors(); for (const f of ((old && old.all) || []).filter((x) => x.status !== 'verified')) await mfa.unenroll({ factorId: f.id });
      const { data, error } = await mfa.enroll({ factorType: 'totp', friendlyName: 'MY CAPITAL ' + new Date().toISOString().slice(0, 10) }); if (error) throw error; return { id: data.id, qr: data.totp.qr_code, secret: data.totp.secret }; },
    verify: async (factorId, code) => { const { error } = await mfa.challengeAndVerify({ factorId, code }); if (error) throw new Error('Código incorrecto o vencido'); },
    remove: async (factorId) => { const { error } = await mfa.unenroll({ factorId }); if (error) throw new Error(/aal2/i.test(error.message) ? 'Vuelve a entrar con tu código antes de quitarla' : error.message); },
  },
  reserve: async (projectId, investorId, units, status, priceC, note, plan) => {
    const { data, error } = await sb.rpc('mc_reserve', { p_project: projectId, p_investor: investorId, p_units: units, p_status: status, p_price: priceC, p_note: note || '', p_plan: plan || '' });
    if (error) throw new Error(error.message.replace(/^.*?: /, ''));
    local('mc_holdings', data.id, data); notify('mc_holdings'); return data;
  },
  profiles: async () => { const { data, error } = await sb.from('profiles').select('*').order('created_at'); if (error) throw error; return data; },
  setProfile: async (userId, patch) => { const { error } = await sb.from('profiles').update(patch).eq('user_id', userId); if (error) throw new Error(error.message); },
  signUrl,
  // Avisos al celular: la llave pública la da la función mc-push; la suscripción queda a nombre de la cuenta.
  createAccess: async (investorId) => { const { data, error } = await sb.functions.invoke('mc-users', { body: { investorId } });
    if (error) { let m = error.message; try { const b = await error.context.json(); if (b && b.error) m = b.error; } catch (e) {} throw new Error(m); }
    if (data && data.error) throw new Error(data.error); return data; },
  // Asistente con IA: manda la pregunta y los datos que este usuario ya puede ver; la función mc-ask llama a Claude.
  ask: async (body) => { const { data, error } = await sb.functions.invoke('mc-ask', { body });
    if (error) { let m = error.message; try { const b = await error.context.json(); if (b && b.error) m = b.error; } catch (e) {} throw new Error(m); }
    if (data && data.error) throw new Error(data.error); return data; },
  pushKey: async () => { const { data, error } = await sb.functions.invoke('mc-push', { method: 'GET' }); if (error) throw new Error(error.message); return data.publicKey; },
  savePush: async (sub) => { const { error } = await sb.from('push_subs').upsert({ endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, ua: navigator.userAgent.slice(0, 200) }); if (error) throw new Error(error.message); },
};
// Fotos privadas: cada <img data-blob> recibe una liga firmada por 1 hora al aparecer en pantalla.
const signed = new Map();
const fillImgs = () => document.querySelectorAll('img[data-blob]:not([src])').forEach((img) => { const p = img.dataset.blob; img.setAttribute('src', 'data:image/gif;base64,R0lGODlhAQABAAAAACw=');
  const c = signed.get(p); const go = c ? Promise.resolve(c) : signUrl(p).then((u) => (signed.set(p, u), u)); go.then((u) => (img.src = u)).catch(() => img.classList.add('broken')); });
new MutationObserver(fillImgs).observe(document.documentElement, { childList: true, subtree: true });
// El service worker solo recibe avisos (no guarda la app en caché: las versiones se controlan con version.txt).
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();

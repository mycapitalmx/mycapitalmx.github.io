/* MY CAPITAL — Portal del inversionista: avances de la plaza con fotos, la plaza en números, avisos e invitaciones.
   Reglas: el inversionista ve todo de las plazas donde participa, nunca nombres ni montos de otros inversionistas.
   En la base lo garantizan los permisos (investor_can_read y mc_project_stats); aquí solo se muestra. */
(function () {
  'use strict';
  const { esc, fmt, pct, fdate, tag, K, st, C } = U;
  const SA = () => window.MC_STANDALONE || null;
  const APP_URL = 'https://mycapitalmx.github.io/';

  /* ---------- Fotos privadas: <img data-blob="ruta"> se firma al mostrarse ---------- */
  U.photo = (path, cls = '') => `<img class="ph ${cls}" data-blob="${esc(path)}" alt="Foto de la plaza" loading="lazy">`;
  // Reduce las fotos del celular (pueden pesar 5–10 MB) a 1600 px antes de subirlas.
  async function shrink(file) {
    if (!/^image\//.test(file.type)) return file;
    try {
      const bmp = await createImageBitmap(file); const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
      cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
      const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.82)); return new File([blob], 'foto.jpg', { type: 'image/jpeg' });
    } catch (e) { return file; }
  }

  /* ---------- Foto de portada de la plaza ----------
     Se guarda reducida (máx. 1600 px, JPEG) dentro del propio proyecto, así la ven los inversionistas sin pasos extra.
     Es la foto de la fachada: no es información privada. */
  async function coverData(file) {
    const bmp = await createImageBitmap(file);
    for (const [max, q] of [[1600, 0.82], [1280, 0.78], [1024, 0.72]]) {
      const k = Math.min(1, max / Math.max(bmp.width, bmp.height)); const cv = document.createElement('canvas');
      cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k); cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
      const url = cv.toDataURL('image/jpeg', q); if (url.length < 700000 || max === 1024) return url;
    }
  }
  U.act('projPhoto', (el) => { U.requireOperate(); const p = Store.get('projects', el.dataset.id);
    U.form({ title: `Foto de ${p.name}`, intro: `<p class="small mut">Es la foto que ven los inversionistas en su portafolio y arriba de la ficha de la plaza. Usa una foto horizontal de la fachada.</p>${p.cover ? `<div style="border-radius:12px;overflow:hidden;aspect-ratio:16/9;margin:10px 0">${U.propArt(p)}</div>` : ''}`,
      fields: [{ id: 'file', label: p.cover ? 'Cambiar por otra foto' : 'Foto', type: 'file', full: true }, ...(p.cover ? [{ id: 'remove', label: '¿Quitar la foto actual?', type: 'select', options: [['', 'No'], ['1', 'Sí, quitarla']], full: true }] : [])],
      submit: 'Guardar',
      onSubmit: async (v) => { const f = document.getElementById('f_file').files[0];
        if (v.remove && !f) { delete p.cover; await Store.put('projects', p); await U.log('Quitó la foto de la plaza', p.name); U.toast('Foto quitada'); return; }
        if (!f) throw new Error('Elige una foto');
        p.cover = await coverData(f); await Store.put('projects', p); await U.log('Cambió la foto de la plaza', p.name); U.toast('Foto guardada'); } });
    setTimeout(() => { const f = document.getElementById('f_file'); if (f) f.accept = 'image/*'; }, 0); });

  /* ---------- La plaza en números (totales, sin datos de otros inversionistas) ---------- */
  const statsCache = {};
  function localStats(pid) {
    const hs = Store.where('holdings', (h) => h.projectId === pid && ['formalizada', 'reservada'].includes(h.status));
    const hid = new Set(hs.map((h) => h.id)); const inst = new Set(Store.where('installments', (i) => hid.has(i.holdingId)).map((i) => i.id));
    const okPay = new Set(Store.where('payments', (p) => p.status === 'conciliado').map((p) => p.id));
    return { committedC: MC.sum(hs, (h) => h.units * h.pricePerUnitC), placedUnits: MC.sum(hs, (h) => h.units), investors: new Set(hs.map((h) => h.investorId)).size,
      receivedC: MC.sum(Store.where('allocations', (a) => inst.has(a.installmentId) && okPay.has(a.paymentId)), (a) => a.amountC),
      paidOutC: MC.sum(Store.where('expenses', (e) => e.projectId === pid && e.status === 'Pagado'), (e) => e.amountC + (e.ivaC || 0)) };
  }
  function stats(pid) {
    // El inversionista no tiene los movimientos de los demás: los totales se los da la base ya sumados.
    // Un director viendo "como inversionista" ya tiene todos los movimientos: se suma aquí mismo.
    const realRoles = ((U.realUser && U.realUser()) || {}).roles || [];
    if (!(SA() && st.role === 'inversionista' && !realRoles.some((r) => ['direccion', 'admin', 'contabilidad', 'asistente'].includes(r)))) return localStats(pid);
    const c = statsCache[pid];
    if (!c) { statsCache[pid] = { loading: true }; SA().sb.rpc('mc_project_stats', { p: pid }).then(({ data, error }) => { statsCache[pid] = error ? { error: error.message } : data; U.render(); }); return null; }
    return c.loading ? null : c;
  }
  U.plazaNumbers = (pid) => {
    const p = Store.get('projects', pid); const s = stats(pid);
    if (!s) return `<div class="card mb"><h3>La plaza en números</h3><p class="mut">Cargando…</p></div>`;
    if (s.error) return `<div class="card mb"><h3>La plaza en números</h3><p class="mut">No se pudieron cargar los totales: ${esc(s.error)}</p></div>`;
    const acq = Object.entries(p.acqCosts || {}); const budget = p.acquisitionC + MC.sum(acq, (x) => x[1]);
    const exAcq = Store.where('expenses', (e) => e.projectId === pid && e.kind === 'adquisicion' && e.status === 'Pagado');
    const toPay = Math.max(0, budget - MC.sum(exAcq, (e) => e.amountC + (e.ivaC || 0)));
    const toCollect = Math.max(0, s.committedC - s.receivedC); const saldo = s.receivedC - s.paidOutC; const bal = saldo + toCollect - toPay;
    const rr = K.rentRoll(pid);
    return `<div class="card mb"><h3>La plaza en números <span class="small mut">Totales de todos los inversionistas</span></h3>
      <div class="grid g3 kcompact">${U.kpi('Precio de compra', fmt(p.acquisitionC))}${U.kpi('Inversión total presupuestada', fmt(budget), 'Precio + gastos de adquisición')}${U.kpi('Renta mensual', fmt(rr.monthlyC), `${pct(rr.physicalOcc, 0)} ocupada`)}
      ${U.kpi('Capital comprometido', fmt(s.committedC), `${s.placedUnits} de ${p.totalUnits} puntos · ${s.investors} inversionistas`)}${U.kpi('Capital recibido', fmt(s.receivedC), s.committedC ? pct((s.receivedC / s.committedC) * 100, 0) + ' de lo comprometido' : '')}${U.kpi('Pagado (propiedad y gastos)', fmt(s.paidOutC))}
      ${U.kpi('Saldo en la cuenta de la plaza', fmt(saldo), 'Recibido − pagado')}${U.kpi('Por cobrar a inversionistas', fmt(toCollect))}${U.kpi('Por pagar de la compra', fmt(toPay))}</div>
      ${acq.length ? `<div class="list mt small"><div><span><b>Presupuesto de compra</b></span><b>${fmt(budget)}</b></div><div><span>Propiedad</span><b>${fmt(p.acquisitionC)}</b></div>${acq.map(([k, v]) => `<div><span>${esc(k)}</span><b>${fmt(v)}</b></div>`).join('')}<div style="border-top:2px solid var(--line)"><span><b>Balance</b> <span class="mut">saldo + por cobrar − por pagar</span></span><b style="color:${bal < 0 ? 'var(--bad)' : 'var(--ok)'}">${fmt(bal)}</b></div></div>` : ''}</div>`;
  };
  U.expensesForInv = (pid) => {
    const ex = Store.where('expenses', (e) => e.projectId === pid).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    if (!ex.length) return '';
    return `<div class="card mb"><h3>Pagos y gastos de la plaza <span class="small mut">${ex.length} movimiento(s)</span></h3>${U.table([{ h: 'Fecha', f: (e) => fdate(e.date) }, { h: 'Concepto', f: (e) => `${esc(e.category)}${e.desc ? `<div class="small mut">${esc(e.desc)}</div>` : ''}` }, { h: 'Importe', n: 1, f: (e) => fmt(e.amountC + (e.ivaC || 0)) }, { h: 'Estado', f: (e) => tag(e.status || 'Por pagar') }], ex, { cls: 'stack' })}</div>`;
  };

  /* ---------- Avances de la plaza ---------- */
  const updatesOf = (pid) => Store.where('updates', (u) => u.projectId === pid && u.kind !== 'documento').sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
  const updCard = (u, opts = {}) => `<article class="upd"><div class="row"><b>${esc(u.title)}</b><span class="sp"></span><span class="small mut">${fdate(u.date)}</span></div>
    ${opts.proj ? `<div class="small mut">${esc(U.projName(u.projectId))}</div>` : ''}${u.body ? `<p>${esc(u.body).replace(/\n/g, '<br>')}</p>` : ''}
    ${(u.photos || []).length ? `<div class="phs">${u.photos.map((x) => `<a href="/_blob/${esc(x)}" class="phlink">${U.photo(x)}</a>`).join('')}</div>` : ''}
    ${opts.admin ? `<div class="row mt"><span class="small mut">Publicó ${esc(U.userName(u.by))}</span><span class="sp"></span><button class="btn sm" data-act="editUpd" data-id="${esc(u.id)}">Editar</button><button class="btn sm ghost" data-act="delUpd" data-id="${esc(u.id)}">Borrar</button></div>` : ''}</article>`;
  U.avancesFeed = (pid) => { const l = updatesOf(pid); return `<div class="card mb"><h3>Avances de la plaza</h3>${l.length ? l.map((u) => updCard(u)).join('') : '<p class="mut">Aún no hay avances publicados.</p>'}</div>`; };
  U.photoStrip = (pid) => { const ph = updatesOf(pid).flatMap((u) => u.photos || []).slice(0, 8); return ph.length ? `<div class="phs strip">${ph.map((x) => `<a href="/_blob/${esc(x)}" class="phlink">${U.photo(x)}</a>`).join('')}</div>` : ''; };
  U.avancesAdmin = (pid) => { const l = updatesOf(pid); const n = new Set(Store.where('holdings', (h) => h.projectId === pid && ['formalizada', 'reservada'].includes(h.status)).map((h) => h.investorId)).size;
    return `<div class="card"><h3>Avances publicados <button class="btn sm pri" data-act="editUpd" data-p="${esc(pid)}">Publicar avance</button></h3><p class="small mut mb">Lo ven los ${n} inversionistas de esta plaza en su app, y les llega un aviso al celular en cuanto lo publicas.</p>${l.length ? l.map((u) => updCard(u, { admin: true })).join('') : '<p class="mut">Sin avances todavía. Publica el primero: escrituración, obra, nuevos inquilinos, fotos de la plaza.</p>'}</div>`; };
  U.act('editUpd', async (el) => {
    U.requireOperate(); const u = el.dataset.id ? Store.get('updates', el.dataset.id) : { projectId: el.dataset.p, date: MC.today(), photos: [] };
    const assets = window.claude && (await window.claude.use('assets').catch(() => null));
    U.form({ title: el.dataset.id ? 'Editar avance' : 'Publicar avance', intro: el.dataset.id ? '' : '<p class="small mut">Al publicarlo, cada inversionista de la plaza recibe un aviso en su celular.</p>',
      fields: [{ id: 'title', label: 'Título', required: true, value: u.title, placeholder: 'Firmamos la escritura', full: true }, { id: 'date', label: 'Fecha', type: 'date', value: u.date, required: true },
        { id: 'body', label: 'Qué pasó', type: 'textarea', value: u.body, full: true }, ...(assets ? [{ id: 'files', label: (u.photos || []).length ? `Agregar fotos (ya tiene ${u.photos.length})` : 'Fotos', type: 'file', full: true }] : [])],
      onSubmit: async (v) => {
        const inp = document.getElementById('f_files'); const files = inp ? [...inp.files] : []; const photos = [...(u.photos || [])];
        for (const f of files) photos.push((await assets.upload(await shrink(f))).id);
        const rec = await Store.put('updates', { ...u, title: v.title, date: v.date, body: v.body, photos, by: u.by || st.userId });
        await U.log(el.dataset.id ? 'Editó avance' : 'Publicó avance', `${U.projName(rec.projectId)} · ${v.title}`); U.toast(el.dataset.id ? 'Avance actualizado' : 'Avance publicado'); } });
    setTimeout(() => { const f = document.getElementById('f_files'); if (f) { f.multiple = true; f.accept = 'image/*'; } }, 0);
  });
  U.act('delUpd', (el) => { U.requireOperate(); const u = Store.get('updates', el.dataset.id);
    U.form({ title: 'Borrar avance', intro: `<p>Se quita "${esc(u.title)}" de la app de los inversionistas. Se puede recuperar desde el Historial de cambios.</p>`, fields: [], submit: 'Borrar', danger: true,
      onSubmit: async () => { await Store.del('updates', u.id); await U.log('Borró avance', `${U.projName(u.projectId)} · ${u.title}`); } }); });

  /* ---------- Avisos ---------- */
  const myNotifs = () => { const id = U.currentInvestor(); return id ? Store.where('notifs', (n) => n.investorId === id).sort((a, b) => (b.at || '').localeCompare(a.at || '')) : []; };
  U.unread = () => myNotifs().filter((n) => !n.read).length;
  U.view('avisos', { title: 'Avisos', render() {
    const l = myNotifs(); const push = pushStatus();
    return `${pushBanner(push)}<div class="card"><h3>Tus avisos ${l.some((n) => !n.read) ? '<button class="btn sm" data-act="readAll">Marcar todo como leído</button>' : ''}</h3><div class="list">${l.map((n) => `<div class="prow ${n.read ? '' : 'unread'}"><span class="ptxt"><b>${esc(n.title)}</b><div>${esc(n.body || '')}</div><div class="small mut">${esc(new Date(n.at).toLocaleString('es-MX'))}</div></span><button class="btn sm pbtn" data-act="openNotif" data-id="${esc(n.id)}">Ver</button></div>`).join('') || '<div class="mut">Aquí te van a llegar los avisos de tus inversiones: aportaciones recibidas, avances de la plaza, distribuciones y documentos.</div>'}</div></div>`; } });
  U.act('openNotif', async (el) => { const n = Store.get('notifs', el.dataset.id); if (!n.read) { n.read = true; await Store.put('notifs', n); } U.go(n.go || 'inicio', n.param || ''); });
  U.act('readAll', async () => { for (const n of myNotifs().filter((x) => !x.read)) { n.read = true; await Store.put('notifs', n, { silent: true }); } U.render(true); });
  U.novedades = (invId) => {
    const pids = [...new Set(K.holdingsOf(invId).map((h) => h.projectId))];
    const ups = Store.where('updates', (u) => pids.includes(u.projectId)).sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 3);
    return `${pushBanner(pushStatus())}${ups.length ? `<div class="card mb"><h3>Novedades de tus plazas</h3>${ups.map((u) => updCard(u, { proj: true })).join('')}</div>` : ''}`;
  };

  /* ---------- Avisos en el celular (Web Push) ---------- */
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent); const installed = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let pushOn = null, keyOk = null;
  function pushStatus() {
    if (!SA()) return 'na';
    // Solo se ofrece cuando el servidor de avisos responde (función mc-push publicada).
    if (keyOk == null) { keyOk = false; SA().pushKey().then((k) => { if (k) { keyOk = true; U.render(); } }).catch(() => {}); }
    if (!keyOk) return 'na';
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return isIOS && !installed() ? 'install' : 'na';
    if (Notification.permission === 'denied') return 'denied';
    if (pushOn == null) { pushOn = false; navigator.serviceWorker.getRegistration('sw.js').then((r) => r && r.pushManager.getSubscription()).then((s) => { if (s) { pushOn = true; U.render(); } }).catch(() => {}); }
    return pushOn ? 'on' : 'off';
  }
  function pushBanner(s) {
    if (st.role !== 'inversionista' && !U.currentInvestor()) return '';
    if (s === 'off') return `<div class="pend mb row"><span style="flex:1"><b>Activa tus avisos</b> para enterarte en tu celular de cada aportación, avance de la plaza y distribución.</span><button class="btn sm gold" data-act="enablePush">Activar avisos</button></div>`;
    if (s === 'install') return `<div class="pend mb"><b>Para recibir avisos en tu iPhone</b> agrega la app a tu pantalla de inicio: toca <b>Compartir</b> (el cuadro con la flecha) → <b>Agregar a inicio</b>, y ábrela desde el ícono de MY CAPITAL.</div>`;
    if (s === 'denied') return `<div class="pend mb">Los avisos están bloqueados. Para activarlos: Ajustes del iPhone → Notificaciones → MY CAPITAL → Permitir notificaciones.</div>`;
    return '';
  }
  const b64u = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const raw = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, (c) => c.charCodeAt(0)); };
  U.act('enablePush', async () => {
    try {
      const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
      const perm = await Notification.requestPermission(); if (perm !== 'granted') { U.toast('No se activaron los avisos', true); U.render(true); return; }
      const key = await SA().pushKey();
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(key) });
      await SA().savePush(sub.toJSON()); pushOn = true; U.toast('Avisos activados'); U.render(true);
    } catch (e) { U.toast('No se pudieron activar los avisos: ' + (e.message || e), true); }
  });

  /* ---------- Invitar al inversionista ---------- */
  let access = null;
  U.appStatus = (i) => {
    if (!SA()) return '—';
    if (access == null) { access = {}; SA().sb.rpc('mc_app_access').then(({ data }) => { access = {}; (data || []).forEach((r) => (access[r.investor_id] = r)); U.render(); }); }
    const a = access[i.id]; if (a) return a.push ? tag('Activa') + '<div class="small mut">con avisos</div>' : tag('Activa');
    return i.invitedAt ? `<span class="tag warn">Invitado</span>` : i.email ? '<span class="tag">Sin invitar</span>' : '<span class="small mut">Falta correo</span>';
  };
  // Acceso del inversionista: lo crea dirección (el inversionista ya no crea su cuenta).
  // Usuario = nombre + primer apellido + día de nacimiento, ej. jattia24. Contraseña inicial = fecha de nacimiento (ddmmaaaa); al entrar crea la suya.
  const cleanTxt = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  U.usernameFor = (name, birth) => { const p = String(name || '').trim().split(/\s+/).filter(Boolean); const d = (String(birth || '').match(/^\d{4}-\d{2}-(\d{2})$/) || [])[1];
    return p.length && d ? cleanTxt(p[0]).slice(0, 1) + cleanTxt(p[1] || '') + d : ''; };
  const welcomeText = (i, user, pass, reset) => `Hola ${(i.name || '').split(' ')[0]}, ${reset ? 'te restablecimos tu acceso a MY CAPITAL.' : 'bienvenido a MY CAPITAL. Ya tienes tu acceso para ver tu inversión desde el celular: tus aportaciones, tu participación, los avances de tu plaza y tus estados de cuenta.'}\n\n1. Abre esta liga: ${APP_URL}\n2. En iPhone toca Compartir y luego "Agregar a inicio" para tenerla como app.\n3. Entra con:\n   Usuario: ${user}\n   Contraseña: tu fecha de nacimiento en 8 números (día, mes y año; ej. 24041999)\n4. La app te pedirá crear tu propia contraseña.\n\nCualquier duda, aquí estamos.`;
  U.act('createAccess', (el) => { U.requireOperate(); const i = Store.get('investors', el.dataset.id); const reset = !!i.username;
    U.form({ title: reset ? `Restablecer acceso de ${i.name}` : `Crear acceso para ${i.name}`,
      intro: reset ? `<p class="small mut">Su usuario sigue siendo <b>${esc(i.username)}</b>. Su contraseña vuelve a ser su fecha de nacimiento (ddmmaaaa) y al entrar la tiene que cambiar.</p>`
        : `<p class="small mut">Se crea su usuario; su contraseña inicial es su fecha de nacimiento (ddmmaaaa). Al entrar la primera vez, la app le pide crear la suya. Solo verá su inversión y sus plazas.</p>`,
      fields: [{ id: 'name', label: 'Nombre y apellido', value: i.name, required: true, full: true, help: 'El usuario usa el primer nombre y el primer apellido.' },
        { id: 'birthDate', label: 'Fecha de nacimiento', type: 'date', value: i.birthDate, required: !reset }, { id: 'phone', label: 'Celular (10 dígitos)', value: i.phone }],
      submit: reset ? 'Restablecer y preparar mensaje' : 'Crear acceso y preparar mensaje',
      onSubmit: async (v) => {
        if (!reset && !U.usernameFor(v.name, v.birthDate)) throw new Error('Falta el nombre o la fecha de nacimiento');
        Object.assign(i, { name: v.name.trim(), birthDate: v.birthDate, phone: v.phone }); await Store.put('investors', i);
        const sa = U.SA(); if (!sa || !sa.createAccess) throw new Error('Esto solo funciona en la app publicada');
        const r = await sa.createAccess(i.id);
        await U.log(r.reset ? 'Restableció acceso de inversionista' : 'Creó acceso de inversionista', `${i.name} · usuario ${r.username}`);
        i.username = r.username; await Store.put('investors', i);
        const txt = welcomeText(i, r.username, r.password, r.reset); const tel = (v.phone || '').replace(/\D/g, '');
        setTimeout(() => U.modal(`<h2>${r.reset ? 'Acceso restablecido' : 'Acceso creado'}</h2><p>Usuario: <b>${esc(r.username)}</b><br>Contraseña inicial: <b>${esc(r.password)}</b> (su fecha de nacimiento)</p>
          <p class="small mut">Mándale este mensaje; al entrar creará la suya.</p><textarea class="inp" id="invTxt" rows="12" readonly>${esc(txt)}</textarea>
          <div class="row mt" style="justify-content:flex-end;gap:8px"><button class="btn" data-act="copyInvite">Copiar mensaje</button>${tel ? `<a class="btn pri" target="_blank" rel="noopener" href="https://wa.me/${tel.length === 10 ? '52' + tel : tel}?text=${encodeURIComponent(txt)}">Mandar por WhatsApp</a>` : ''}</div>`), 50);
      } });
  });
  U.act('inviteInv', (el) => U.acts.createAccess(el));
  U.act('copyInvite', async () => { const t = document.getElementById('invTxt'); try { await navigator.clipboard.writeText(t.value); U.toast('Mensaje copiado'); } catch (e) { t.select(); document.execCommand('copy'); U.toast('Mensaje copiado'); } });
})();

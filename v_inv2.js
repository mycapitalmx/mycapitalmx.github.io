/* MY CAPITAL — Portal del inversionista, etapa 1 (dic-2026):
   mapa de inversiones, ingresos por mes y por año, simulador en pesos, "Me interesa" con monto,
   instrucciones de pago por plaza y documentos de la plaza (contratos, fideicomiso, escrituras, fiscal). */
(function () {
  'use strict';
  const { esc, fmt, fdate, K, st } = U;
  const wrap = (view, fn) => { const d = U.views[view]; const r = d.render; d.render = function (...a) { return fn(r.apply(this, a), ...a); }; };
  const wrapBind = (view, fn) => { const d = U.views[view]; const b = d.bind; d.bind = function (...a) { if (b) b.apply(this, a); fn(...a); }; };
  const myPids = (id) => [...new Set(K.holdingsOf(id).map((h) => h.projectId))];

  /* ---------- Ubicación ---------- */
  // Acepta ligas de Google Maps (…/@19.43,-99.13,17z o …!3d19.43!4d-99.13 o ?q=19.43,-99.13) o "19.43, -99.13".
  U.parseMapsUrl = (s) => {
    s = String(s || '').trim(); let m;
    const ok = (a, b) => { a = +a; b = +b; return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 ? { lat: a, lng: b } : null; };
    if ((m = s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/))) return ok(m[1], m[2]);
    if ((m = s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/))) return ok(m[1], m[2]);
    if ((m = s.match(/[?&](?:q|query|ll|destination)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i))) return ok(m[1], m[2]);
    if ((m = s.match(/^(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)$/))) return ok(m[1], m[2]);
    return null;
  };
  // Ubica un lugar: primero busca coordenadas en lo pegado; si es liga corta (maps.app.goo.gl) o solo texto,
  // busca la dirección en OpenStreetMap con el texto pegado o con la dirección capturada. Devuelve {lat,lng,approx} o null.
  U.isShortMaps = (s) => /maps\.app\.goo\.gl|goo\.gl\/maps/i.test(String(s || ''));
  U.locate = async (pasted, address) => {
    const g = U.parseMapsUrl(pasted); if (g) return { ...g, approx: false };
    const txt = String(pasted || '').replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim();
    for (const q of [txt, String(address || '').trim()].filter((x) => x && /[a-záéíóúñ]{3}/i.test(x))) {
      try { const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=mx&accept-language=es&q=${encodeURIComponent(q)}`).then((x) => x.json());
        if (r && r.length) return { lat: +r[0].lat, lng: +r[0].lon, approx: true }; } catch (e) { /* sin conexión al buscador */ }
    }
    return null;
  };
  const gmaps = (p) => (p.mapsUrl ? p.mapsUrl : p.lat != null && p.lng != null ? `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}` : p.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.address + ' ' + (p.city || ''))}` : '');

  /* ---------- Mapa de inversiones (en Mi portafolio) ---------- */
  const mapCard = (id) => {
    const ps = myPids(id).map((x) => Store.get('projects', x)).filter(Boolean);
    if (!ps.length) return '';
    const withLoc = ps.filter((p) => p.lat != null && p.lng != null);
    return `<div class="card mt"><h3>Mapa de mis inversiones <span class="small mut">${withLoc.length} de ${ps.length} plaza(s) ubicadas</span></h3>
      ${withLoc.length ? '<div id="invMap" style="height:340px;border-radius:14px;overflow:hidden;background:var(--line)"></div>' : '<p class="mut">Tus plazas aún no tienen ubicación capturada.</p>'}
      ${ps.filter((p) => !withLoc.includes(p)).length && withLoc.length ? `<p class="small mut mt">Sin ubicación todavía: ${ps.filter((p) => !withLoc.includes(p)).map((p) => esc(p.name)).join(', ')}</p>` : ''}</div>`;
  };
  wrap('portafolio', (html) => { const id = U.currentInvestor(); return id && U.canSeeInvestor(id) ? html + mapCard(id) : html; });
  wrapBind('portafolio', async () => {
    const el = document.getElementById('invMap'); if (!el) return;
    try {
      if (!document.getElementById('leafletCss')) document.head.insertAdjacentHTML('beforeend', '<link id="leafletCss" rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">');
      await U.loadScript('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js');
      if (!document.body.contains(el)) return;
      const ps = myPids(U.currentInvestor()).map((x) => Store.get('projects', x)).filter((p) => p && p.lat != null && p.lng != null);
      const map = window.L.map(el, { scrollWheelZoom: false, attributionControl: true });
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
      const icon = window.L.divIcon({ className: '', html: '<div style="width:18px;height:18px;border-radius:9px;background:#C49A57;border:3px solid #fff;box-shadow:0 1px 4px #0006"></div>', iconSize: [18, 18], iconAnchor: [9, 9] });
      const pts = ps.map((p) => { window.L.marker([p.lat, p.lng], { icon }).addTo(map).bindPopup(`<b>${esc(p.name)}</b><br>${esc(p.city || '')}<br><a href="#proyecto-${esc(p.id)}" data-go="proyecto" data-p="${esc(p.id)}">Ver plaza</a>`); return [p.lat, p.lng]; });
      if (pts.length === 1) map.setView(pts[0], 14); else map.fitBounds(pts, { padding: [30, 30] });
    } catch (e) { el.innerHTML = '<p class="mut" style="padding:16px">No se pudo cargar el mapa. Revisa tu conexión.</p>'; }
  });

  /* ---------- Ingresos recibidos por mes y por año (en Inicio) ---------- */
  const bars = (data, { h = 170, color = '#2F6B4F' } = {}) => {
    const max = Math.max(1, ...data.map((d) => d.v)); const w = 100 / data.length;
    return `<svg viewBox="0 0 100 ${h / 3}" preserveAspectRatio="none" style="width:100%;height:${h}px;display:block" role="img" aria-label="Gráfica de barras">${data.map((d, i) => { const bh = (d.v / max) * (h / 3 - 2);
      return `<rect x="${i * w + w * 0.18}" y="${h / 3 - bh}" width="${w * 0.64}" height="${Math.max(bh, d.v ? 0.6 : 0)}" rx="0.8" fill="${color}"><title>${esc(d.l)}: ${U.fmtPlain(d.v)}</title></rect>`; }).join('')}</svg>
      <div style="display:grid;grid-template-columns:repeat(${data.length},1fr);font-size:10px;color:var(--mut);text-align:center;margin-top:4px">${data.map((d) => `<span>${esc(d.s)}</span>`).join('')}</div>`;
  };
  const MES = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  let incMode = 'mes';
  const incomeCard = (id) => {
    const rec = K.receivedOf(id); const s = K.invSummary(id);
    if (!K.holdingsOf(id).length) return '';
    if (!rec.length) return `<div class="card mb"><h3>Rentas cobradas</h3><p class="mut" style="margin-bottom:0">Todavía no hay rentas depositadas. Aquí vas a ver cada depósito por mes y por año, separado de la plusvalía estimada.</p></div>`;
    let data;
    if (incMode === 'mes') {
      data = []; for (let i = 11; i >= 0; i--) { const m = MC.addMonths(MC.today().slice(0, 7) + '-01', -i).slice(0, 7); data.push({ k: m, l: U.fper(m), s: MES[+m.slice(5) - 1], v: MC.sum(rec.filter((r) => String(r.date).slice(0, 7) === m), (r) => r.amountC) }); }
    } else {
      const ys = [...new Set(rec.map((r) => String(r.date).slice(0, 4)))].sort(); if (!ys.length) ys.push(MC.today().slice(0, 4));
      data = ys.map((y) => ({ l: y, s: y, v: MC.sum(rec.filter((r) => String(r.date).startsWith(y)), (r) => r.amountC) }));
    }
    const tot = MC.sum(data, (d) => d.v);
    return `<div class="card mb"><h3>Rentas cobradas <span class="seg"><button data-act="incMode" data-k="mes" class="${incMode === 'mes' ? 'on' : ''}">Por mes</button><button data-act="incMode" data-k="anio" class="${incMode === 'anio' ? 'on' : ''}">Por año</button></span></h3>
      <div class="small mut mb">${incMode === 'mes' ? 'Últimos 12 meses' : 'Por año'}: <b style="color:var(--ink)">${fmt(tot)}</b> efectivamente depositados</div>${bars(data)}
      <div class="grid g2 mt small"><div><div class="mut">Dinero recibido (rentas)</div><b>${fmt(s.receivedC)}</b></div><div><div class="mut">Plusvalía estimada (no cobrada)</div><b>${s.plusC == null ? 'Pendiente de valuación' : fmt(s.plusC)}</b></div></div>
      <p class="small mut" style="margin-bottom:0">La plusvalía es una estimación con el último avalúo; solo se vuelve dinero al vender.</p></div>`;
  };
  U.act('incMode', (el) => { incMode = el.dataset.k; U.render(true); });
  wrap('inicio', (html) => { const id = U.currentInvestor(); if (!id || !U.canSeeInvestor(id)) return html; const k = '<div class="card"><h3>Evolución patrimonial'; return html.includes(k) ? html.replace(k, incomeCard(id) + k) : html; });

  /* ---------- Instrucciones de pago (Movimientos) ---------- */
  U.payInstrCard = (id) => {
    const pend = K.holdingsOf(id).map((h) => ({ p: Store.get('projects', h.projectId), s: K.hsum(h) })).filter((x) => x.p && x.s.pendingC > 0);
    const seen = new Set(); const list = pend.filter((x) => !seen.has(x.p.id) && seen.add(x.p.id));
    if (!list.length) return '';
    return `<div class="card mb"><h3>Cómo aportar</h3>${list.map((x) => `<div class="prow"><span class="ptxt"><b>${esc(x.p.name)}</b> · <span class="mut">pendiente ${fmt(MC.sum(pend.filter((y) => y.p.id === x.p.id), (y) => y.s.pendingC))}</span>
      <div class="small" style="white-space:pre-line;margin-top:4px">${x.p.payInstr ? esc(x.p.payInstr) : '<span class="mut">Tu asesor te comparte los datos bancarios de esta plaza.</span>'}</div></span></div>`).join('')}
      <p class="small mut" style="margin-bottom:0">Después de transferir, sube tu comprobante en "Dinero aportado" para que lo conciliemos.</p></div>`;
  };
  wrap('movimientos', (html, ...a) => { const id = U.currentInvestor(); if (!id || !U.canSeeInvestor(id)) return html; const i = html.indexOf('<div class="card">'); return i < 0 ? html : html.slice(0, i) + U.payInstrCard(id) + html.slice(i); });

  /* ---------- Documentos de la plaza ---------- */
  const DOC_CATS = ['Contrato de arrendamiento', 'Fideicomiso', 'Convenio', 'Escritura', 'Comprobante de distribución', 'Documentación fiscal', 'Reporte', 'Otro'];
  const plazaDocs = (pids) => Store.where('updates', (u) => u.kind === 'documento' && pids.includes(u.projectId)).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const docRow = (u, admin) => `<div class="prow"><span class="ptxt"><b style="font-weight:600">${esc(u.title)}</b><div class="small mut">${esc(u.category || 'Documento')} · ${fdate(u.date)}${admin ? '' : ' · ' + esc(U.projName(u.projectId))}</div></span>
    ${u.assetId ? `<a class="btn sm pbtn" href="/_blob/${esc(u.assetId)}" target="_blank" rel="noopener">Abrir</a>` : ''}${admin ? `<button class="btn sm ghost" data-act="delPlazaDoc" data-id="${esc(u.id)}">Quitar</button>` : ''}</div>`;
  wrap('documentos', (html) => {
    const id = U.currentInvestor(); if (!id || !U.canSeeInvestor(id)) return html;
    const docs = plazaDocs(myPids(id)); const groups = {}; docs.forEach((d) => (groups[d.category || 'Otro'] = groups[d.category || 'Otro'] || []).push(d));
    const card = `<div class="card mb"><h3>Documentos de mis plazas</h3>${docs.length ? DOC_CATS.filter((c) => groups[c]).map((c) => `<div class="gl-title" style="padding:10px 0 2px">${esc(c)}</div><div class="list">${groups[c].map((d) => docRow(d)).join('')}</div>`).join('') : '<p class="mut" style="margin-bottom:0">Aquí aparecerán los contratos, el fideicomiso, escrituras y comprobantes que publiquemos de tus plazas.</p>'}</div>`;
    const k = '<div class="card"><h3>Expediente digital'; return html.includes(k) ? html.replace(k, card + k) : html + card;
  });
  // Dirección: sección dentro de "Avances" de cada plaza.
  const prevAdmin = U.avancesAdmin;
  U.avancesAdmin = (pid) => { const docs = plazaDocs([pid]);
    return `<div class="card mb"><h3>Documentos de la plaza <button class="btn sm pri" data-act="addPlazaDoc" data-p="${esc(pid)}">Subir documento</button></h3><p class="small mut mb">Los ven todos los inversionistas de esta plaza en "Documentos", y les llega un aviso. No subas aquí nada de un solo inversionista: eso va en su expediente.</p>
      ${docs.length ? `<div class="list">${docs.map((d) => docRow(d, true)).join('')}</div>` : '<p class="mut">Sin documentos todavía.</p>'}</div>` + prevAdmin(pid); };
  U.act('addPlazaDoc', async (el) => {
    U.requireOperate(); const assets = window.claude && (await window.claude.use('assets').catch(() => null));
    if (!assets) return U.toast('La carga de archivos solo funciona en la app publicada.');
    U.form({ title: 'Subir documento de la plaza', intro: `<p class="small mut">${esc(U.projName(el.dataset.p))} · lo verán todos los inversionistas de la plaza.</p>`,
      fields: [{ id: 'category', label: 'Tipo', type: 'select', options: DOC_CATS }, { id: 'title', label: 'Nombre del documento', required: true, placeholder: 'Contrato de arrendamiento OXXO 2026', full: true }, { id: 'date', label: 'Fecha', type: 'date', value: MC.today(), required: true }, { id: 'file', label: 'Archivo (PDF o imagen)', type: 'file', full: true }],
      submit: 'Publicar',
      onSubmit: async (v) => { const f = document.getElementById('f_file').files[0]; if (!f) throw new Error('Elige el archivo');
        if (f.size > 25 * 1024 * 1024) throw new Error('El archivo pesa más de 25 MB');
        const up = await assets.upload(f);
        await Store.put('updates', { projectId: el.dataset.p, kind: 'documento', category: v.category, title: v.title, date: v.date, body: '', photos: [], assetId: up.id, by: st.userId });
        await U.log('Publicó documento de plaza', `${U.projName(el.dataset.p)} · ${v.title}`); U.toast('Documento publicado'); } });
  });
  U.act('delPlazaDoc', (el) => { U.requireOperate(); const u = Store.get('updates', el.dataset.id);
    U.form({ title: 'Quitar documento', intro: `<p>Se quita "${esc(u.title)}" de la app de los inversionistas. Se puede recuperar desde el Historial de cambios.</p>`, fields: [], submit: 'Quitar', danger: true,
      onSubmit: async () => { await Store.del('updates', u.id); await U.log('Quitó documento de plaza', `${U.projName(u.projectId)} · ${u.title}`); } }); });

  /* ---------- Oportunidades: simulador en pesos y "Me interesa" con monto ---------- */
  wrapBind('oportunidades', (oid) => {
    const pts = document.getElementById('simPts'); if (!oid || !pts || document.getElementById('simAmt')) return;
    const o = Store.get('opps', oid); const p = o && Store.get('projects', o.projectId); if (!p || !p.unitPriceC) return;
    const row = pts.closest('.row'); const lab = document.createElement('label'); lab.className = 'fl'; lab.style.cssText = 'flex:1 1 100%';
    lab.innerHTML = `<span>¿Cuánto quieres invertir? (MXN)</span><input class="inp" id="simAmt" type="number" inputmode="decimal" min="0" step="1000" placeholder="${(p.unitPriceC / 100) * (p.minUnits || 1)}"><span class="small mut" id="simAmtHint"></span>`;
    row.style.flexWrap = 'wrap'; row.insertBefore(lab, row.firstChild);
    const amt = document.getElementById('simAmt'); const hint = document.getElementById('simAmtHint');
    amt.addEventListener('input', () => { const c = MC.toC(amt.value || 0); const n = Math.floor(c / p.unitPriceC); const max = +pts.max || n; const u = Math.max(0, Math.min(n, max));
      pts.value = u; pts.dispatchEvent(new Event('input'));
      hint.textContent = !c ? '' : n < (p.minUnits || 1) ? `El mínimo es ${p.minUnits || 1} punto(s) = ${U.fmtPlain((p.minUnits || 1) * p.unitPriceC)}` : `${u} punto(s) = ${U.fmtPlain(u * p.unitPriceC)}${n > max ? ` (solo quedan ${max} disponibles)` : c - u * p.unitPriceC > 0 ? ` · sobran ${U.fmtPlain(c - u * p.unitPriceC)}` : ''}`; });
    amt.addEventListener('change', () => Store.put('oppEvents', { oppId: oid, investorId: U.currentInvestor(), type: 'simulación', at: new Date().toISOString(), amountC: MC.toC(amt.value || 0) }, { silent: true }));
  });
  const prevOppEv = U.acts.oppEv;
  U.act('oppEv', (el) => {
    if (el.dataset.k !== 'me_interesa') return prevOppEv(el);
    const o = Store.get('opps', el.dataset.o); const invId = U.currentInvestor(); const typed = document.getElementById('simAmt');
    U.form({ title: `Me interesa: ${o.name}`, intro: '<p class="small mut">No es un compromiso de inversión. Solo le avisa a tu asesor para que te contacte.</p>',
      fields: [{ id: 'amount', label: 'Monto tentativo (MXN, opcional)', type: 'number', step: '1000', value: typed && typed.value ? typed.value : '' }, { id: 'note', label: 'Comentario (opcional)', type: 'textarea', full: true, placeholder: '¿Prefieres que te llamen o te escriban?' }],
      submit: 'Enviar',
      onSubmit: async (v) => { await Store.put('oppEvents', { oppId: o.id, investorId: invId, type: 'me_interesa', at: new Date().toISOString(), amountC: v.amount ? MC.toC(v.amount) : 0, note: v.note || '' });
        U.toast('Listo. Tu asesor te contactará.'); } });
  });
})();

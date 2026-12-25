/* MY CAPITAL — Portal del inversionista */
(function () {
  'use strict';
  const { esc, fmt, pct, fdate, fper, tag, K, st } = U;
  const deny = () => '<div class="card empty"><h2 style="font-family:var(--sans)">Acceso denegado</h2><p>Esta información pertenece a otro titular.</p></div>';
  const noInv = () => `<div class="card empty">Este usuario no tiene un expediente de inversionista vinculado.</div>`;
  const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'; };

  /* ---------- Inicio ---------- */
  const RANGES = [['1M', 1], ['3M', 3], ['6M', 6], ['1A', 12], ['3A', 36], ['5A', 60], ['Todo', 0]];
  let range = 0, metric = 'value';
  U.view('inicio', {
    title: 'Inicio',
    render() {
      const id = U.currentInvestor(); if (!id) return noInv(); if (!U.canSeeInvestor(id)) return deny();
      const iv = Store.get('investors', id); const s = K.invSummary(id);
      const first = (iv.name || '').split(' ')[0];
      return `<div class="row mb">${U.investorPicker()}</div>
      <section class="hero"><div><div class="hi">${greet()}, ${esc(first)}</div>
        <div class="mut" style="margin-top:6px">Valor estimado de tu patrimonio en MY CAPITAL</div>
        <div class="big">${s.valueC == null ? '<span style="font-size:22px">Pendiente de valuación</span>' : fmt(s.valueC)}</div>
        <div class="mut">${s.pendingValuations ? `${s.pendingValuations} participación(es) pendiente(s) de valuación · ` : ''}Corte al ${fdate(MC.today())}</div>
        <div class="row mt"><button class="btn gold sm" data-go="portafolio">Ver portafolio</button><button class="btn sm" style="background:#ffffff14;color:#fff;border-color:#ffffff30" data-go="estado">Estado de cuenta</button></div></div>
        <div class="pills">
          <div class="pill"><span class="mut small">Rentas recibidas</span><b>${fmt(s.receivedC)}</b></div>
          <div class="pill"><span class="mut small">Ingreso mensual estimado</span><b>${fmt(s.monthlyEstC)}</b></div>
          <div class="pill"><span class="mut small">Rendimiento anual por rentas</span><b>${pct(s.annualYieldPct)}</b></div>
          <div class="pill"><span class="mut small">Capital pendiente de aportar</span><b>${fmt(s.pendingC)}</b></div>
        </div></section>
      ${U.novedades(id)}
      <div class="grid g4 mb">
        ${U.kpi('Monto de inversión', fmt(s.committedC), `${s.projects} proyecto(s)`)}
        ${U.kpi('Capital aportado', fmt(s.paidC), s.committedC ? pct((s.paidC / s.committedC) * 100, 0) + ' de la inversión' : '')}
        ${U.kpi('Plusvalía estimada', s.plusC == null ? fmt(null) : fmt(s.plusC), 'Sobre capital aportado valuado')}
        ${U.kpi('Rendimiento acumulado', pct(s.totalReturnPct), 'Rentas + plusvalía / aportado')}
        ${U.kpi('Última distribución', s.lastReceived ? fmt(s.lastReceived.amountC) : '—', s.lastReceived ? fdate(s.lastReceived.date) + ' · ' + esc(U.projName(s.lastReceived.projectId)) : '')}
        ${U.kpi('Próxima distribución prevista', s.monthlyEstC ? fmt(s.monthlyEstC) : '—', 'Estimación con el último cierre; no garantizada')}
        ${U.kpi('Próxima aportación', s.nextContribution ? fmt(s.nextContribution.amountC) : 'Sin pendientes', s.nextContribution ? fdate(s.nextContribution.due) + ' · ' + esc(U.projName(s.nextContribution.projectId)) : '')}
        ${U.kpi('TIR con fechas', s.irr == null ? '<span class="tag warn">Pendiente</span>' : pct(s.irr), s.irr == null ? 'Requiere valuación de todas tus participaciones' : 'Flujos reales + valor estimado')}
      </div>
      ${s.overdueC ? `<div class="pend mb" style="border-color:var(--bad)">Tienes aportaciones vencidas por ${fmt(s.overdueC)}. <a href="#movimientos" data-go="movimientos">Ver detalle</a></div>` : ''}
      ${s.pendingDistC ? `<div class="pend mb">Distribuciones aprobadas pendientes de recibir: <b>${fmt(s.pendingDistC)}</b></div>` : ''}
      <div class="card"><h3>Evolución patrimonial <span class="row"><span class="seg" id="metricSeg">${[['value', 'Valor estimado'], ['contributed', 'Capital aportado'], ['rents', 'Rentas acumuladas'], ['plus', 'Plusvalía'], ['total', 'Rendimiento total']].map(([k, l]) => `<button data-act="metric" data-k="${k}" class="${metric === k ? 'on' : ''}">${l}</button>`).join('')}</span>
        <span class="seg">${RANGES.map(([l, n]) => `<button data-act="range" data-n="${n}" class="${range === n ? 'on' : ''}">${l}</button>`).join('')}</span></span></h3>
        <div id="evo">${evo(id)}</div>
        <p class="small mut">Cada valuación incluye fecha, fuente y metodología (ver detalle de cada proyecto). Proyectos sin avalúo se grafican a costo y se marcan como pendientes de valuación.</p></div>`;
    },
  });
  function evo(id) {
    let s = K.series(id); if (range) s = s.slice(-range - 1);
    const lab = (d) => U.fper(d.slice(0, 7));
    const colors = { value: '#B6824B', contributed: '#606060', rents: '#2F6B4F', plus: '#2D5A8A', total: '#1A293E' };
    const names = { value: 'Valor estimado', contributed: 'Capital aportado', rents: 'Rentas acumuladas', plus: 'Plusvalía', total: 'Rendimiento total' };
    const ser = [{ name: names[metric], color: colors[metric], pts: s.map((p) => ({ x: lab(p.date), y: p[metric] })) }];
    if (metric === 'value') ser.push({ name: 'Capital aportado', color: '#9AA3AF', dash: true, w: 1.5, pts: s.map((p) => ({ x: lab(p.date), y: p.contributed })) });
    return U.lineChart(ser);
  }
  U.act('range', (el) => { range = +el.dataset.n; U.render(); });
  U.act('metric', (el) => { metric = el.dataset.k; U.render(); });

  /* ---------- Portafolio ---------- */
  U.view('portafolio', {
    title: 'Mi portafolio',
    render() {
      const id = U.currentInvestor(); if (!id) return noInv(); if (!U.canSeeInvestor(id)) return deny();
      const byP = {}; K.holdingsOf(id).forEach((h) => (byP[h.projectId] = byP[h.projectId] || []).push(h));
      const cards = Object.entries(byP).map(([pid, hs]) => {
        const p = Store.get('projects', pid); const units = MC.sum(hs, (h) => h.units);
        const invested = MC.sum(hs, (h) => K.hsum(h).paidC); const committed = MC.sum(hs, (h) => h.units * h.pricePerUnitC);
        const vals = hs.map((h) => K.holdingValue(h)); const value = vals.some((v) => v.valueC == null) ? null : MC.sum(vals, (v) => v.valueC);
        const rr = K.rentRoll(pid); const lines = K.distsOf(id).filter((l) => l.projectId === pid); const lastP = lines.map((l) => l.period).sort().pop();
        const monthly = MC.sum(lines.filter((l) => l.period === lastP), (l) => l.netC);
        const rec12 = MC.sum(K.receivedOf(id).filter((r) => r.projectId === pid && r.date > MC.addMonths(MC.today(), -12)), (r) => r.amountC);
        return `<article class="pcard" data-go="proyecto" data-p="${esc(pid)}" tabindex="0"><div class="pimg">${U.propArt(p)}</div><div class="b">
          <div class="row"><b style="font-size:16px">${esc(p.name)}</b><span class="sp"></span>${tag(p.status)}</div><div class="small mut">${esc(p.city)} · ${esc(p.type)}</div>
          <div class="grid g2 mt small" style="gap:10px">
            <div><div class="mut">Participación</div><b>${units} pts · ${pct((units / p.totalUnits) * 100, 2)}</b></div>
            <div><div class="mut">Capital invertido</div><b>${fmt(invested)}</b>${invested < committed ? `<div class="mut">de ${fmt(committed)}</div>` : ''}</div>
            <div><div class="mut">Valor estimado</div><b>${value == null ? '<span class="tag warn">Pendiente de valuación</span>' : fmt(value)}</b></div>
            <div><div class="mut">Rendimiento 12m</div><b>${pct(invested ? (rec12 / invested) * 100 : null)}</b></div>
            <div><div class="mut">Distribución mensual</div><b>${monthly ? fmt(monthly) : '—'}</b></div>
            <div><div class="mut">Ocupación</div><b>${pct(rr.physicalOcc, 0)}</b></div>
          </div></div></article>`;
      });
      return `<div class="row mb">${U.investorPicker()}</div>${cards.length ? `<div class="grid g3">${cards.join('')}</div>` : '<div class="card empty">Aún no tienes participaciones.</div>'}`;
    },
  });

  /* ---------- Detalle de proyecto (vista del inversionista) ---------- */
  U.view('proyecto', {
    title: (pid) => U.projName(pid),
    render(pid) {
      const p = Store.get('projects', pid); if (!p) return '<div class="card empty">Proyecto no encontrado</div>';
      const id = U.currentInvestor();
      const hs = K.holdingsOf(id).filter((h) => h.projectId === pid);
      if (st.role === 'inversionista' && !hs.length) return deny();
      const rr = K.rentRoll(pid); const v = K.valuationAt(p);
      const leases = Store.where('leases', (l) => l.propertyId === pid);
      const rows = hs.map((h) => ({ h, s: K.hsum(h) }));
      const lines = K.distsOf(id).filter((l) => l.projectId === pid).sort((a, b) => b.period.localeCompare(a.period));
      const map = `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=16/${p.lat}/${p.lng}`;
      // Ficha al estilo iPhone: foto arriba, título grande y dos pestañas (Resumen / Inquilinos).
      // Los números internos de la plaza (precio de compra, capital total, saldos, gastos) NO se muestran al inversionista.
      const tab = plazaTab[pid] || 'resumen'; const back = U.internal() && st.role !== 'inversionista' ? 'proyectos' : 'portafolio';
      const tabs = [['resumen', 'Resumen'], ['inquilinos', 'Inquilinos']];
      const resumen = `${rows.length ? rows.map(({ h, s }) => `<div class="gl-title">Tu participación</div><div class="glist">
          <div><span>Puntos</span><b>${h.units} de ${p.totalUnits || 100}</b></div><div><span>Monto de inversión</span><b>${fmt(s.committedC)}</b></div>
          <div><span>Aportado</span><b>${fmt(s.paidC)} · ${pct(s.pctPaid, 0)}</b></div><div><span>Pendiente</span><b style="${s.pendingC ? 'color:var(--bad)' : ''}">${fmt(s.pendingC)}</b></div>
          ${s.overdueC ? `<div><span>Vencido</span><b style="color:var(--bad)">${fmt(s.overdueC)}</b></div>` : ''}</div>`).join('') : ''}
        <div class="gl-title">La plaza</div><div class="glist">
          <div><span>Superficie rentable</span><b>${(p.gla || 0).toLocaleString('es-MX')} m²</b></div><div><span>Ocupación</span><b>${pct(rr.physicalOcc, 1)}</b></div>
          <div><span>Inquilinos</span><b>${leases.length}</b></div><div><span>Renta mensual</span><b>${fmt(rr.monthlyC)}</b></div>
          <div><span>Vigencia promedio</span><b>${rr.waltYears.toFixed(1)} años</b></div><div><span>Última valuación</span><b>${v ? fmt(v.valueC) : 'Sin avalúo'}</b></div></div>
        ${U.avancesFeed(pid)}
        <div class="card mb"><h3>Calendario de aportaciones</h3>${U.table([{ h: 'Vence', f: (r) => fdate(r.due) }, { h: 'Concepto', f: (r) => esc(r.kind) }, { h: 'Importe', n: 1, f: (r) => fmt(r.amountC) }, { h: 'Estado', f: (r) => tag(r.status) }], rows.flatMap((x) => x.s.rows))}</div>
        <div class="card mb"><h3>Historial de distribuciones</h3>${U.table([{ h: 'Periodo', f: (l) => fper(l.period) }, { h: 'Aprobada', n: 1, f: (l) => fmt(l.netC) }, { h: 'Recibida', n: 1, f: (l) => fmt(MC.distPaymentStatus(l).paidC) }, { h: 'Estado', f: (l) => tag(MC.distPaymentStatus(l).status) }], lines.slice(0, 12))}</div>`;
      const sorted = leases.slice().sort((a, b) => b.rentC - a.rentC);
      const inquilinos = `<div class="gl-title">${leases.length} inquilino(s) · ${fmt(rr.monthlyC)} al mes</div><div class="glist">${sorted.map((l) => `<div class="tenant"><span class="ini">${esc((l.tenant || '?').slice(0, 1))}</span>
          <span style="flex:1;min-width:0"><b style="font-weight:600">${esc(l.tenant)}</b><div class="small mut">${(l.areaM2 || 0).toLocaleString('es-MX')} m² · vence ${fdate(l.end)}${l.forcedEnd ? ` · forzoso ${fdate(l.forcedEnd)}` : ''}</div></span><b>${fmt(l.rentC)}</b></div>`).join('') || '<div class="mut">Sin contratos registrados.</div>'}</div>`;
      return `<div class="row mb" style="justify-content:flex-end">${U.investorPicker()}</div>
      <div class="phero">${U.propArt(p).replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" ')}<button class="back" data-go="${back}" aria-label="Regresar"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button></div>
      <div class="psheet">
        <div style="padding:0 4px 14px"><h2>${esc(p.name)}</h2><div class="row" style="gap:8px;margin-top:6px">${tag(p.status)}<span class="mut">${esc(p.city || '')}</span><span class="sp"></span><a class="small" href="${esc(map)}" target="_blank" rel="noopener">Ver en mapa ↗</a></div>
          ${p.desc ? `<p class="mut" style="margin:10px 0 0">${esc(p.desc)}</p>` : ''}</div>
        <div class="tabs mb" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-act="plazaTab" data-p="${esc(pid)}" data-k="${k}">${l}</button>`).join('')}</div>
        ${tab === 'inquilinos' ? inquilinos : resumen}
      </div>`;
    },
  });

  const plazaTab = {};
  U.act('plazaTab', (el) => { plazaTab[el.dataset.p] = el.dataset.k; U.render(true); });

  /* ---------- Movimientos ---------- */
  let movTab = 'in';
  U.view('movimientos', {
    title: 'Movimientos',
    render() {
      const id = U.currentInvestor(); if (!id) return noInv(); if (!U.canSeeInvestor(id)) return deny();
      const pays = Store.where('payments', (p) => p.investorId === id).sort((a, b) => b.date.localeCompare(a.date));
      const rec = K.distsOf(id).sort((a, b) => b.period.localeCompare(a.period));
      const allRows = K.holdingsOf(id).flatMap((h) => K.hsum(h).rows.map((r) => ({ ...r, projectId: h.projectId })));
      const tabs = `<div class="tabs"><button data-act="movtab" data-k="in" class="${movTab === 'in' ? 'on' : ''}">Dinero aportado</button><button data-act="movtab" data-k="out" class="${movTab === 'out' ? 'on' : ''}">Dinero recibido</button><button data-act="movtab" data-k="cal" class="${movTab === 'cal' ? 'on' : ''}">Calendario</button></div>`;
      let body;
      if (movTab === 'in') {
        body = `<div class="row mb"><span class="small mut">Subir un comprobante no significa que el dinero fue recibido: queda "En revisión" hasta que administración concilia.</span><span class="sp"></span><button class="btn pri sm" data-act="uploadProof">Subir comprobante</button></div>` +
          U.table([{ h: 'Fecha', f: (p) => fdate(p.date) }, { h: 'Proyecto', f: (p) => esc([...new Set(Store.where('allocations', (a) => a.paymentId === p.id).map((a) => { const i = Store.get('installments', a.installmentId); const h = i && Store.get('holdings', i.holdingId); return h ? U.projName(h.projectId) : ''; }))].join(', ') || 'Por aplicar') }, { h: 'Concepto', f: (p) => esc(p.ref || '') + `<div class="small mut">${esc(p.source || '')}</div>` }, { h: 'Importe', n: 1, f: (p) => fmt(p.amountC) }, { h: 'Estado', f: (p) => tag(p.status) }], pays);
      } else if (movTab === 'out') {
        body = U.table([{ h: 'Periodo', f: (l) => fper(l.period) }, { h: 'Proyecto', f: (l) => esc(U.projName(l.projectId)) }, { h: 'Derecho', n: 1, f: (l) => pct(l.econPct, 2) }, { h: 'Aprobada', n: 1, f: (l) => fmt(l.netC, 1) }, { h: 'Recibida', n: 1, f: (l) => fmt(MC.distPaymentStatus(l).paidC, 1) }, { h: 'Por recibir', n: 1, f: (l) => fmt(MC.distPaymentStatus(l).pendingC, 1) }, { h: 'Estado', f: (l) => tag(MC.distPaymentStatus(l).status) }], rec);
      } else {
        body = U.table([{ h: 'Vence', f: (r) => fdate(r.due) }, { h: 'Proyecto', f: (r) => esc(U.projName(r.projectId)) }, { h: 'Concepto', f: (r) => esc(r.kind) }, { h: 'Importe', n: 1, f: (r) => fmt(r.amountC) }, { h: 'Abonado', n: 1, f: (r) => fmt(r.paidC) }, { h: 'Saldo', n: 1, f: (r) => fmt(r.balanceC) }, { h: 'Estado', f: (r) => tag(r.status) }], allRows.sort((a, b) => a.due.localeCompare(b.due)));
      }
      return `<div class="row mb">${U.investorPicker()}</div><div class="card">${tabs}${body}</div>`;
    },
  });
  U.act('movtab', (el) => { movTab = el.dataset.k; U.render(); });
  U.act('uploadProof', async () => {
    const id = U.currentInvestor(); const open = K.holdingsOf(id).flatMap((h) => K.hsum(h).rows.filter((r) => r.balanceC > 0).map((r) => ({ ...r, projectId: h.projectId })));
    const assets = window.claude && (await window.claude.use('assets').catch(() => null));
    U.form({ title: 'Subir comprobante de pago', intro: '<p class="small mut">Tu pago quedará en revisión. Administración lo concilia contra el estado de cuenta bancario.</p>',
      fields: [{ id: 'amount', label: 'Importe (MXN)', type: 'number', step: '0.01', required: true }, { id: 'date', label: 'Fecha del pago', type: 'date', value: MC.today(), required: true },
        { id: 'inst', label: 'Aplicar a', type: 'select', options: [['auto', 'Cuotas más antiguas primero'], ...open.map((r) => [r.id, `${U.projName(r.projectId)} · ${r.kind} · ${U.fmtPlain(r.balanceC)}`])] },
        { id: 'ref', label: 'Referencia / clave de rastreo', required: true }, { id: 'file', label: assets ? 'Archivo del comprobante (PDF o imagen)' : 'Archivo del comprobante', type: 'file', full: true, help: assets ? '' : 'La carga de archivos se activa en la versión publicada para usuarios con permiso de edición.' }],
      submit: 'Enviar a revisión',
      onSubmit: async (v) => {
        let assetId = null; const f = document.getElementById('f_file').files[0];
        if (f && assets) { const up = await assets.upload(f); assetId = up.id; }
        const pay = await Store.put('payments', { investorId: id, date: v.date, amountC: MC.toC(v.amount), status: 'en_revision', ref: v.ref, source: 'Comprobante subido por el inversionista', assetId });
        const rows = v.inst === 'auto' ? open : open.filter((r) => r.id === v.inst).concat(open.filter((r) => r.id !== v.inst));
        const ap = MC.applyPayment(pay.amountC, rows);
        for (const a of ap.allocations) await Store.put('allocations', { paymentId: pay.id, installmentId: a.installmentId, amountC: a.amountC, investorId: id });
        if (ap.creditC) pay.creditC = ap.creditC, await Store.put('payments', pay);
        await U.log('Comprobante subido', `${U.invName(id)} · ${U.fmtPlain(pay.amountC)} · ${v.ref}`);
        U.toast('Comprobante enviado. Estado: En revisión');
      } });
  });

  /* ---------- Documentos ---------- */
  U.view('documentos', {
    title: 'Documentos',
    render() {
      const id = U.currentInvestor(); if (!id) return noInv(); if (!U.canSeeInvestor(id)) return deny();
      const iv = Store.get('investors', id);
      const docs = Store.where('docs', (d) => d.investorId === id && U.canSeeInvestor(d.investorId));
      const required = iv.type === 'moral' ? ['Acta constitutiva', 'Poder del representante', 'Identificación del representante', 'Constancia de situación fiscal', 'Carátula bancaria', 'Contrato de adhesión']
        : ['Identificación oficial', 'CURP', 'Constancia de situación fiscal', 'Acta de nacimiento', 'Carátula bancaria', 'Contrato de adhesión'];
      const missing = required.filter((r) => !docs.some((d) => d.type === r && d.status !== 'Rechazado'));
      return `<div class="row mb">${U.investorPicker()}<span class="sp"></span><button class="btn pri sm" data-act="addDoc">Agregar documento</button></div>
        ${missing.length ? `<div class="pend mb"><b>Te falta entregar:</b> ${missing.map(esc).join(' · ')}</div>` : ''}
        <div class="card"><h3>Expediente digital <span class="small mut">Requisitos para persona ${iv.type === 'moral' ? 'moral' : 'física'} (configurables)</span></h3>
        ${U.table([{ h: 'Documento', f: (d) => esc(d.type) + (d.assetId ? ` · <a href="/_blob/${esc(d.assetId)}" target="_blank" rel="noopener">abrir</a>` : '') }, { h: 'Versión', n: 1, f: (d) => 'v' + d.version }, { h: 'Vigencia', f: (d) => d.expires ? fdate(d.expires) + (MC.daysBetween(MC.today(), d.expires) < 0 ? ' ' + tag('Vencido') : '') : 'Sin vencimiento' }, { h: 'Revisión', f: (d) => tag(d.status) }, { h: 'Comentarios', f: (d) => esc(d.comments || '') },
          ...(U.internal() ? [{ h: '', f: (d) => `<button class="btn sm" data-act="reviewDoc" data-id="${esc(d.id)}">Revisar</button>` }] : [])], docs.sort((a, b) => a.type.localeCompare(b.type)))}</div>`;
    },
  });
  U.act('addDoc', async () => {
    const id = U.currentInvestor(); const assets = window.claude && (await window.claude.use('assets').catch(() => null));
    U.form({ title: 'Agregar documento', fields: [{ id: 'type', label: 'Tipo', type: 'select', options: ['Identificación oficial', 'Pasaporte', 'INE', 'CURP', 'Constancia de situación fiscal', 'Acta de nacimiento', 'Acta de matrimonio', 'Identificación del cónyuge', 'Carátula bancaria', 'Contrato de adhesión', 'Anexo', 'Comprobante de pago', 'Escritura', 'Constancia de participación', 'Documento del fideicomiso', 'Acta constitutiva', 'Poder del representante', 'Otro'] },
      { id: 'expires', label: 'Vigencia (opcional)', type: 'date' }, { id: 'file', label: 'Archivo', type: 'file', full: true, help: assets ? 'Se guarda en almacenamiento privado del artifact.' : 'Carga de archivos disponible para usuarios con permiso de edición en la versión publicada.' }],
      onSubmit: async (v) => {
        const f = document.getElementById('f_file').files[0]; let assetId = null; if (f && assets) assetId = (await assets.upload(f)).id;
        const prev = Store.where('docs', (d) => d.investorId === id && d.type === v.type).sort((a, b) => b.version - a.version)[0];
        await Store.put('docs', { investorId: id, type: v.type, expires: v.expires || null, version: prev ? prev.version + 1 : 1, status: 'Pendiente', comments: '', assetId, previous: prev ? prev.id : null });
        await U.log('Documento agregado', `${U.invName(id)} · ${v.type}`); U.toast('Documento agregado; queda pendiente de revisión');
      } });
  });
  U.act('reviewDoc', (el) => {
    const d = Store.get('docs', el.dataset.id);
    U.form({ title: 'Revisar documento', fields: [{ id: 'status', label: 'Estado', type: 'select', options: ['Pendiente', 'Aprobado', 'Rechazado'], value: d.status }, { id: 'expires', label: 'Vigencia', type: 'date', value: d.expires || '' }, { id: 'comments', label: 'Comentarios', type: 'textarea', value: d.comments, full: true }],
      onSubmit: async (v) => { Object.assign(d, v, { reviewedBy: st.userId }); await Store.put('docs', d); await U.log('Documento revisado', `${U.invName(d.investorId)} · ${d.type} → ${v.status}`); } });
  });

  /* ---------- Oportunidades ---------- */
  U.view('oportunidades', {
    title: 'Oportunidades',
    render(oid) {
      const id = U.currentInvestor();
      const opps = Store.where('opps', (o) => o.status === 'Publicada' && (o.audience === 'todos' || (o.audienceIds || []).includes(id)));
      if (oid) return oppDetail(Store.get('opps', oid), id);
      return `<div class="row mb">${U.investorPicker()}</div>` + (opps.length ? `<div class="grid g2">${opps.map((o) => { const p = Store.get('projects', o.projectId); const ct = U.K.cap(p);
        return `<article class="pcard" data-go="oportunidades" data-p="${esc(o.id)}" tabindex="0"><div class="pimg">${U.propArt(p)}</div><div class="b"><div class="row"><b style="font-size:17px">${esc(o.name)}</b><span class="sp"></span><span class="tag info">${ct.available} pts disponibles</span></div>
          <p class="mut small">${esc(o.headline)}</p><div class="grid g3 small"><div><div class="mut">Valor por punto</div><b>${fmt(p.unitPriceC)}</b></div><div><div class="mut">Rend. proyectado</div><b>${pct(o.projectedYieldPct)}</b></div><div><div class="mut">Mínimo</div><b>${p.minUnits || 1} pts</b></div></div></div></article>`; }).join('')}</div>` : '<div class="card empty">No hay oportunidades publicadas para ti en este momento.</div>');
    },
  });
  const opened = new Set();
  function oppDetail(o, invId) {
    if (!o) return '<div class="card empty">Oportunidad no encontrada</div>';
    const p = Store.get('projects', o.projectId); const ct = U.K.cap(p);
    if (!opened.has(o.id + invId)) { opened.add(o.id + invId); Store.put('oppEvents', { oppId: o.id, investorId: invId, type: 'abrió', at: new Date().toISOString() }, { silent: true }); }
    const leases = Store.where('leases', (l) => l.propertyId === p.id);
    return `<div class="row mb"><button class="btn sm ghost" data-go="oportunidades">← Oportunidades</button></div>
    <div class="card mb" style="padding:0;overflow:hidden"><div style="height:210px">${U.propArt(p)}</div><div style="padding:20px"><h2 style="font:600 30px var(--sans)">${esc(o.name)}</h2><p class="mut">${esc(o.headline)} ${esc(p.desc)}</p>
      <div class="row"><button class="btn gold" data-act="oppEv" data-k="me_interesa" data-o="${esc(o.id)}">Me interesa</button><button class="btn" data-act="oppEv" data-k="info" data-o="${esc(o.id)}">Solicitar información</button><button class="btn" data-act="oppReserve" data-o="${esc(o.id)}">Solicitar apartado</button><button class="btn" data-act="oppEv" data-k="asesor" data-o="${esc(o.id)}">Contactar a mi asesor</button></div></div></div>
    <div class="grid g4 mb">${U.kpi('Precio de adquisición', fmt(o.priceC))}${U.kpi('Inversión total', fmt(o.totalInvestmentC))}${U.kpi('Valor por punto', fmt(p.unitPriceC), `1 pt = ${pct(100 / p.totalUnits, 2)}`)}${U.kpi('Disponibles', `${ct.available} de ${ct.total} pts`, `Mínimo ${p.minUnits || 1} pts`)}
      ${U.kpi('Renta mensual', fmt(o.monthlyRentC))}${U.kpi('Gastos mensuales', fmt(o.expensesMonthlyC))}${U.kpi('Rendimiento proyectado', pct(o.projectedYieldPct), 'Objetivo, no garantizado')}${U.kpi('Inicio de rentas', esc(o.rentStartLabel))}</div>
    <div class="grid g2"><div class="card"><h3>Simulador personalizado</h3><div class="row"><label class="fl" style="flex:1"><span>Puntos</span><input class="inp" id="simPts" type="number" min="${p.minUnits || 1}" max="${ct.available}" value="${p.minUnits || 1}"></label><label class="fl" style="flex:1"><span>Rendimiento anual</span><input class="inp" id="simRate" type="number" step="0.1" value="${o.projectedYieldPct}"></label></div><div id="simOut" class="mt"></div>
      <p class="small mut">Calendario: ${esc(o.schedule)}</p></div>
      <div class="card"><h3>Riesgos</h3><ul>${(o.risks || []).map((r) => `<li>${esc(r)}</li>`).join('')}</ul><h3 class="mt">Inquilinos</h3>${U.table([{ h: 'Inquilino', f: (l) => esc(l.tenant) }, { h: 'Renta', n: 1, f: (l) => fmt(l.rentC) }, { h: 'Plazo', f: (l) => fdate(l.end) }], leases)}
      ${U.pending('Presentación descargable y videos', 'se habilitan al subir los archivos del proyecto.')}</div></div>`;
  }
  const simCalc = () => { const pts = +document.getElementById('simPts').value || 0; const rate = +document.getElementById('simRate').value || 0; const o = Store.get('opps', st.param); const p = Store.get('projects', o.projectId);
    const inv = pts * p.unitPriceC; document.getElementById('simOut').innerHTML = `<div class="list"><div><span>Inversión</span><b>${fmt(inv)}</b></div><div><span>Participación</span><b>${pct((pts / p.totalUnits) * 100, 2)}</b></div><div><span>Ingreso mensual estimado</span><b>${fmt(MC.monthlyIncomeC(inv, rate), 1)}</b></div><div><span>Ingreso anual estimado</span><b>${fmt(Math.round((inv * rate) / 100))}</b></div></div><p class="small mut">Ingreso uniforme = capital × rendimiento ÷ 12. Antes de impuestos. Proyección, no garantía.</p>`; };
  const prevBind = U.views.oportunidades;
  prevBind.bind = (oid) => { if (!oid) return; const a = document.getElementById('simPts'), b = document.getElementById('simRate'); if (!a) return; simCalc(); a.addEventListener('input', simCalc); b.addEventListener('input', simCalc);
    a.addEventListener('change', () => Store.put('oppEvents', { oppId: oid, investorId: U.currentInvestor(), type: 'simulación', at: new Date().toISOString(), units: +a.value }, { silent: true })); };
  U.act('oppEv', async (el) => {
    const invId = U.currentInvestor(); const k = el.dataset.k; const o = Store.get('opps', el.dataset.o);
    await Store.put('oppEvents', { oppId: o.id, investorId: invId, type: k, at: new Date().toISOString() });
    if (k !== 'me_interesa') {
      const n = Store.all('tickets').length + 1;
      await Store.put('tickets', { folio: 'MC-' + String(n).padStart(4, '0'), investorId: invId, subject: (k === 'info' ? 'Solicitud de información: ' : 'Contactar asesor: ') + o.name, status: 'Nuevo', owner: (Store.get('investors', invId) || {}).commercialOwner || 'Comercial', date: MC.today(), messages: [] });
    }
    U.toast(k === 'me_interesa' ? 'Registramos tu interés. Tu asesor te contactará.' : 'Solicitud creada; puedes darle seguimiento en Solicitudes.');
  });
  U.act('oppReserve', (el) => {
    const o = Store.get('opps', el.dataset.o); const p = Store.get('projects', o.projectId); const invId = U.currentInvestor();
    U.form({ title: 'Solicitar apartado', intro: `<p class="small mut">Se verifica disponibilidad en el momento. El apartado queda como reserva y requiere confirmación de administración.</p>`,
      fields: [{ id: 'units', label: 'Puntos', type: 'number', min: p.minUnits || 1, value: p.minUnits || 1, required: true }],
      submit: 'Solicitar apartado',
      onSubmit: async (v) => U.reserve(p, invId, v.units, 'Solicitud del inversionista') });
  });
  /* Reserva protegida: candado por proyecto + relectura + validación de inventario */
  U.reserve = async (p, invId, units, note) => {
    const h = await Store.reserve(p, invId, +units, 'reservada', p.unitPriceC, note, '', () => MC.canReserve(p, Store.all('holdings'), units));
    await Store.put('oppEvents', { oppId: 'o_' + p.id, investorId: invId, type: 'apartado', at: new Date().toISOString(), units: +units });
    await U.log('Reserva de participaciones', `${U.invName(invId)} · ${p.name} · ${units} pts a ${U.fmtPlain(p.unitPriceC)}`);
    U.toast(`Apartado registrado: ${units} pts. Pendiente de confirmación.`); return h;
  };

  /* ---------- Simulador de libertad financiera ---------- */
  const simDefaults = { available: 3000000, invested: 0, targetMonthly: 100000, ratePct: 10, annualContribution: 600000, inflationPct: 4, reinvestPct: 100, taxPct: 0, years: 20 };
  let sim = { ...simDefaults };
  U.view('simulador', {
    title: 'Simulador',
    render() {
      const id = U.currentInvestor(); if (id && !sim._init) { sim.invested = Math.round(K.invSummary(id).paidC / 100); sim._init = true; }
      const F = [['available', 'Capital disponible'], ['invested', 'Capital actualmente invertido'], ['targetMonthly', 'Ingreso mensual deseado (de hoy)'], ['ratePct', 'Rendimiento anual estimado (%)'], ['annualContribution', 'Aportaciones futuras por año'], ['inflationPct', 'Inflación estimada (%)'], ['reinvestPct', 'Porcentaje de reinversión (%)'], ['taxPct', 'Impuestos sobre rentas (%)']];
      return `<div class="grid" style="grid-template-columns:minmax(0,340px) minmax(0,1fr)" id="simGrid"><div class="card"><h3>Tus datos</h3><div class="grid" style="gap:10px">${F.map(([k, l]) => `<label class="fl"><span>${l}</span><input class="inp" type="number" inputmode="decimal" id="s_${k}" data-sim="${k}" value="${sim[k]}"></label>`).join('')}
        <label class="fl"><span>Horizonte</span><div class="seg">${[5, 10, 15, 20, 30].map((y) => `<button data-act="simYears" data-y="${y}" class="${sim.years === y ? 'on' : ''}">${y} años</button>`).join('')}</div></label></div></div>
        <div id="simRes"></div></div><style>@media(max-width:900px){#simGrid{grid-template-columns:minmax(0,1fr)!important}#simGrid .card>.grid{grid-template-columns:repeat(2,minmax(0,1fr))}#simGrid .card>.grid>label:last-child{grid-column:1/-1}}</style>`;
    },
    bind() { document.querySelectorAll('[data-sim]').forEach((el) => el.addEventListener('input', () => { sim[el.dataset.sim] = +el.value || 0; drawSim(); })); drawSim(); },
  });
  U.act('simYears', (el) => { sim.years = +el.dataset.y; document.querySelectorAll('[data-act=simYears]').forEach((b) => b.classList.toggle('on', b === el)); drawSim(); });
  function drawSim() {
    const r = MC.freedom(sim); const b = r.scenarios.Base; const C = MC.toC;
    const table = [[50000], [100000], [250000], [500000], [1000000]].map(([m]) => `<div><span>${U.fmt(C(m))} mensuales</span><b>${U.fmt(C(MC.capitalNeeded(m, sim.ratePct, sim.taxPct)))}</b></div>`).join('');
    document.getElementById('simRes').innerHTML = `<div class="grid g3 mb">${U.kpi('Capital necesario para tu meta', U.fmt(C(r.capitalNeeded)), `Al ${pct(sim.ratePct)} ${sim.taxPct ? 'neto de impuestos' : 'bruto'}`)}${U.kpi('Capital adicional requerido', U.fmt(C(r.additionalNeeded)))}${U.kpi('Tiempo estimado (escenario base)', b.goalYear ? b.goalYear + ' años' : `Más de ${sim.years} años`, 'Meta ajustada por inflación')}
      ${U.kpi('Ingreso mensual hoy', U.fmt(C(r.monthlyNow)))}${U.kpi(`Ingreso mensual en ${sim.years} años`, U.fmt(C(b.final.monthlyNet)), `Equivale a ${U.fmt(C(b.final.monthlyReal))} de hoy`)}${U.kpi(`Patrimonio en ${sim.years} años`, U.fmt(C(b.final.nominal)), `Valor real: ${U.fmt(C(b.final.real))}`)}</div>
      <div class="card mb"><h3>Evolución patrimonial por escenario</h3>${U.lineChart([['Conservador', '#9AA3AF'], ['Base', '#1A293E'], ['Optimista', '#B6824B']].map(([n, c]) => ({ name: `${n} (${pct(r.scenarios[n].ratePct)})`, color: c, pts: r.scenarios[n].series.map((p) => ({ x: 'Año ' + p.year, y: C(p.nominal) })) })).concat([{ name: 'Base en valor real', color: '#2F6B4F', dash: true, w: 1.5, pts: b.series.map((p) => ({ x: 'Año ' + p.year, y: C(p.real) })) }]))}</div>
      <div class="grid g2"><div class="card"><h3>Efecto de reinvertir las rentas</h3>${(() => { const no = MC.freedom({ ...sim, reinvestPct: 0 }).scenarios.Base.final; return `<div class="list"><div><span>Reinvirtiendo ${sim.reinvestPct}%</span><b>${U.fmt(C(b.final.nominal))}</b></div><div><span>Sin reinvertir</span><b>${U.fmt(C(no.nominal))}</b></div><div><span>Rentas cobradas sin reinvertir</span><b>${U.fmt(C(no.received))}</b></div></div>`; })()}</div>
      <div class="card"><h3>Referencia al ${pct(sim.ratePct)} uniforme</h3><div class="list">${table}</div></div></div>
      <p class="small mut mt">Proyección ilustrativa con rendimiento uniforme; no es una garantía ni asesoría financiera. Valor real = nominal ÷ (1 + inflación)^años.</p>`;
  }

  /* ---------- Estado de cuenta ---------- */
  // Estado de cuenta: un mes, o un rango de meses; todas las plazas (consolidado) o una sola.
  const est = { from: null, to: null, pid: '' };
  const stmtArgs = (el) => [el.dataset.p, el.dataset.to || el.dataset.p, el.dataset.pid || ''];
  const stmtLabel = (from, to, pid) => (from === to ? fper(from) : `${fper(from)} a ${fper(to)}`) + (pid ? ' · ' + U.projName(pid) : '');
  U.view('estado', {
    title: 'Estado de cuenta',
    render(per) {
      const id = U.currentInvestor(); if (!id) return noInv(); if (!U.canSeeInvestor(id)) return deny();
      const last = MC.addMonths(MC.today(), -1).slice(0, 7);
      if (per) { est.from = per; est.to = per; }
      const from = est.from || last, to = est.to && est.to >= from ? est.to : from, pid = est.pid;
      const r = U.statement(id, from, to, pid);
      const first = K.holdingsOf(id).map((h) => (h.date || h.createdAt || '').slice(0, 7)).filter(Boolean).sort()[0] || MC.addMonths(MC.today(), -12).slice(0, 7);
      const months = []; for (let m = MC.today().slice(0, 7); m >= first && months.length < 120; m = MC.addMonths(m + '-01', -1).slice(0, 7)) months.push(m);
      const pids = [...new Set(K.holdingsOf(id).map((h) => h.projectId))];
      const opt = (sel, m) => `<option value="${m}" ${m === sel ? 'selected' : ''}>${fper(m)}</option>`;
      const dl = `data-p="${from}" data-to="${to}" data-pid="${esc(pid)}"`;
      return `<div class="row mb" style="gap:8px;flex-wrap:wrap">${U.investorPicker()}
          <label class="small mut" style="display:flex;gap:6px;align-items:center">Desde <select class="sel" data-chg="estFrom" style="width:auto">${months.map((m) => opt(from, m)).join('')}</select></label>
          <label class="small mut" style="display:flex;gap:6px;align-items:center">Hasta <select class="sel" data-chg="estTo" style="width:auto">${months.filter((m) => m >= from).map((m) => opt(to, m)).join('')}</select></label>
          ${pids.length > 1 ? `<select class="sel" data-chg="estPid" style="width:auto"><option value="">Todas mis plazas (consolidado)</option>${pids.map((x) => `<option value="${esc(x)}" ${x === pid ? 'selected' : ''}>${esc(U.projName(x))}</option>`).join('')}</select>` : ''}
          <span class="sp"></span><button class="btn sm" data-act="stmtXlsx" ${dl}>Excel</button><button class="btn sm pri" data-act="stmtPdf" ${dl}>PDF</button>${U.internal() ? `<button class="btn sm gold" data-act="stmtWa" data-inv="${esc(id)}" ${dl}>WhatsApp</button>` : ''}</div>
      <div class="card" style="max-width:860px"><div class="row"><div><div style="font:600 22px var(--sans);letter-spacing:.06em">MY CAPITAL</div><div class="small mut">Estado de cuenta · ${esc(stmtLabel(from, to, pid))}</div></div><span class="sp"></span><div class="small mut" style="text-align:right">${esc(r.name)}<br>Corte: ${fdate(r.asOf)}</div></div>
        <div class="grid g2 mt">${r.questions.map(([q, a, s]) => `<div class="card" style="background:var(--soft);border:0"><div class="small mut">${q}</div><div style="font-size:22px;font-weight:700;margin-top:4px">${a}</div><div class="small mut">${s || ''}</div></div>`).join('')}</div>
        <h3 class="mt">Acontecimientos relevantes</h3><ul>${r.events.map((e) => `<li>${esc(e)}</li>`).join('') || '<li class="mut">Sin acontecimientos registrados</li>'}</ul>
        <h3 class="mt">Anexo · Distribuciones del periodo</h3>${U.table([{ h: 'Mes', f: (l) => fper(l.period) }, { h: 'Proyecto', f: (l) => esc(U.projName(l.projectId)) }, { h: 'Derecho', n: 1, f: (l) => pct(l.econPct, 2) }, { h: 'Aprobada', n: 1, f: (l) => fmt(l.netC, 1) }, { h: 'Recibida', n: 1, f: (l) => fmt(MC.distPaymentStatus(l).paidC, 1) }, { h: 'Por recibir', n: 1, f: (l) => fmt(MC.distPaymentStatus(l).pendingC, 1) }], r.lines, { cls: 'stack' })}
        <h3 class="mt">Anexo · Aportaciones</h3>${U.table([{ h: 'Proyecto', f: (x) => esc(U.projName(x.projectId)) }, { h: 'Monto de inversión', n: 1, f: (x) => fmt(x.s.committedC) }, { h: 'Aportado', n: 1, f: (x) => fmt(x.s.paidC) }, { h: 'Pendiente', n: 1, f: (x) => fmt(x.s.pendingC) }, { h: 'Vencido', n: 1, f: (x) => fmt(x.s.overdueC) }], r.holdings, { cls: 'stack' })}
        <p class="small mut mt">Los importes provienen del motor financiero central: coinciden con el portal, el Excel y el PDF al mismo corte.</p></div>`;
    },
  });
  U.act('chg_period', (el) => U.go('estado', el.value));
  U.act('chg_estFrom', (el) => { est.from = el.value; if (!est.to || est.to < el.value) est.to = el.value; U.render(true); });
  U.act('chg_estTo', (el) => { est.to = el.value; if (!est.from) est.from = el.value; U.render(true); });
  U.act('chg_estPid', (el) => { est.pid = el.value; U.render(true); });
  U.statement = (id, from, to = from, pid = '') => {
    const [y, m] = to.split('-').map(Number); const asOf = MC.fmtD(new Date(y, m, 0)); const iv = Store.get('investors', id);
    const inP = (x) => !pid || x === pid;
    const lines = K.distsOf(id).filter((l) => l.period >= from && l.period <= to && inP(l.projectId)).sort((a, b) => a.period.localeCompare(b.period));
    const s = K.invSummary(id, MC.today());
    const recRange = MC.sum(lines, (l) => MC.distPaymentStatus(l).paidC);
    const holdings = K.holdingsOf(id).filter((h) => inP(h.projectId)).map((h) => ({ projectId: h.projectId, s: K.hsum(h) }));
    const due = MC.sum(holdings, (x) => x.s.overdueC + x.s.dueThisMonthC);
    const pendingDist = MC.sum(K.distsOf(id).filter((l) => inP(l.projectId)), (l) => MC.distPaymentStatus(l).pendingC);
    const receivedAll = MC.sum(K.distsOf(id).filter((l) => inP(l.projectId)), (l) => MC.distPaymentStatus(l).paidC);
    const events = [];
    lines.forEach((l) => events.push(`${fper(l.period)} · ${U.projName(l.projectId)}: distribución ${MC.distPaymentStatus(l).status.toLowerCase()} por ${U.fmtPlain(l.netC)}.`));
    Store.all('projects').forEach((p) => { if (inP(p.id) && K.holdingsOf(id).some((h) => h.projectId === p.id)) K.rentRoll(p.id).alerts.filter((a) => a.days <= 90).forEach((a) => events.push(`${p.name}: el contrato de ${a.tenant} vence el ${fdate(a.end)}.`)); });
    const lbl = from === to ? `En ${fper(from)}` : `De ${fper(from)} a ${fper(to)}`;
    return { name: iv.name, asOf, lines, holdings, events, label: stmtLabel(from, to, pid),
      questions: [['¿Cuánto recibí?', fmt(recRange, 1), `${lbl} · acumulado ${U.fmtPlain(receivedAll, false)}`], ['¿Cuánto me falta por recibir?', fmt(pendingDist, 1), 'Distribuciones aprobadas no pagadas'],
        ['¿Cuánto debo aportar?', fmt(due), s.nextContribution ? `Próxima: ${fdate(s.nextContribution.due)}` : 'Sin aportaciones pendientes'], ['¿Cómo está funcionando mi inversión?', pct(s.annualYieldPct), `Rendimiento anual por rentas · ${s.projects} proyecto(s)`]],
      raw: { recMonth: recRange, pending: pendingDist, due, yieldPct: s.annualYieldPct, received: receivedAll } };
  };
  U.act('stmtXlsx', async (el) => {
    const id = U.currentInvestor(); const r = U.statement(id, ...stmtArgs(el));
    await U.xlsx(`Estado de cuenta ${r.name} ${r.label}.xlsx`, [
      { name: 'Resumen', cols: [{ h: 'Concepto', x: (x) => x[0] }, { h: 'Importe MXN', x: (x) => x[1] }], rows: [['Recibido en el periodo', r.raw.recMonth / 100], ['Por recibir', r.raw.pending / 100], ['Por aportar', r.raw.due / 100], ['Rendimiento anual por rentas %', r.raw.yieldPct == null ? 'Pendiente' : +r.raw.yieldPct.toFixed(2)], ['Rentas recibidas acumuladas', r.raw.received / 100]] },
      { name: 'Distribuciones', cols: [{ h: 'Proyecto', x: (l) => U.projName(l.projectId) }, { h: 'Derecho %', x: (l) => l.econPct }, { h: 'Aprobada', x: (l) => l.netC / 100 }, { h: 'Recibida', x: (l) => MC.distPaymentStatus(l).paidC / 100 }, { h: 'Por recibir', x: (l) => MC.distPaymentStatus(l).pendingC / 100 }], rows: r.lines },
      { name: 'Aportaciones', cols: [{ h: 'Proyecto', x: (x) => U.projName(x.projectId) }, { h: 'Monto de inversión', x: (x) => x.s.committedC / 100 }, { h: 'Aportado', x: (x) => x.s.paidC / 100 }, { h: 'Pendiente', x: (x) => x.s.pendingC / 100 }, { h: 'Vencido', x: (x) => x.s.overdueC / 100 }], rows: r.holdings }]);
  });
  /* Estado de cuenta en PDF: formato oficial de MY CAPITAL (el que usan los socios en Excel):
     una hoja por plaza con participación, monto de participación, cada abono con su saldo, total abonado y saldo al corte. */
  const MESC = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const dCorte = (iso) => { const [y, m, d] = iso.split('-'); return `${d}-${MESC[+m - 1]}-${y}`; };
  const dMov = (iso) => { const [y, m, d] = String(iso).slice(0, 10).split('-'); return `${d}/${m}/${y}`; };
  const money = (c) => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  // Abonos conciliados que se aplicaron a esta participación, hasta la fecha de corte.
  U.capitalMoves = (h, asOf) => {
    const insts = new Set(Store.where('installments', (i) => i.holdingId === h.id).map((i) => i.id)); const byPay = new Map();
    Store.where('allocations', (a) => insts.has(a.installmentId)).forEach((a) => byPay.set(a.paymentId, (byPay.get(a.paymentId) || 0) + a.amountC));
    return [...byPay].map(([pid, amt]) => ({ p: Store.get('payments', pid), amountC: amt })).filter((x) => x.p && x.p.status === 'conciliado' && String(x.p.date).slice(0, 10) <= asOf)
      .map((x) => ({ date: String(x.p.date).slice(0, 10), amountC: x.amountC, concept: 'Abono' })).sort((a, b) => a.date.localeCompare(b.date));
  };
  U.statementPdf = async (id, from, to, pid) => {
    await U.loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    const iv = Store.get('investors', id); const today = MC.today();
    const [ty, tm] = to.split('-').map(Number); const endOfTo = MC.fmtD(new Date(ty, tm, 0)); const asOf = endOfTo < today ? endOfTo : today;
    const hs = K.holdingsOf(id).filter((h) => (!pid || h.projectId === pid) && ['formalizada', 'reservada'].includes(h.status));
    if (!hs.length) throw new Error('Este inversionista no tiene participaciones en esa plaza');
    const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'letter', orientation: 'landscape' });
    const NAVY = [19, 41, 75], GOLD = [181, 137, 62], DARK = [13, 46, 66], ZEBRA = [238, 242, 245], L = 47, R = 730;
    hs.forEach((h, n) => {
      if (n) doc.addPage();
      const p = Store.get('projects', h.projectId) || {}; const s = K.hsum(h); const total = p.totalUnits || 0;
      const pctv = total ? (h.units / total) * 100 : 0; const pctTxt = (Math.round(pctv * 100) / 100).toString() + '%';
      doc.setFont('helvetica', 'bold'); doc.setFontSize(21); doc.setTextColor(...NAVY); doc.text('ESTADO DE CUENTA', L, 106);
      doc.setFillColor(...GOLD); doc.rect(L - 2, 142, R - L + 2, 8, 'F');
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(30, 30, 30); doc.text('FECHA DE CORTE', L, 166); doc.text(dCorte(asOf), R, 166, { align: 'right' });
      const cols = [[L, 'INVERSIONISTA', iv.name], [262, 'PROYECTO', p.name || ''], [418, 'PARTICIPACIÓN', pctTxt], [575, 'MONTO DE PARTICIPACIÓN', money(s.committedC)]];
      cols.forEach(([x, k, v]) => { doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...GOLD); doc.text(k, x, 209); doc.setTextColor(...NAVY); const mw = x === L ? 200 : 138; let fs = 13; while (fs > 9 && doc.getStringUnitWidth(String(v)) * fs > mw) fs -= 0.5; doc.setFontSize(fs); doc.text(String(v), x, 236); });
      let y = 272; doc.setFillColor(...NAVY); doc.rect(L - 2, y, R - L + 2, 30, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(255, 255, 255);
      [['CONCEPTO', 153], ['FECHA', 339], ['MONTO DEL MOVIMIENTO', 496], ['SALDO', 650]].forEach(([t, x]) => doc.text(t, x, y + 19, { align: 'center' }));
      y += 30; const moves = U.capitalMoves(h, asOf); let bal = s.committedC; const RH = 22.5;
      const rows = Math.max(8, moves.length);
      for (let i = 0; i < rows; i++) {
        if (y + RH > 500) { doc.addPage(); y = 60; }
        if (i % 2 === 1) { doc.setFillColor(...ZEBRA); doc.rect(L - 2, y, R - L + 2, RH, 'F'); }
        const m = moves[i];
        if (m) { bal -= m.amountC; doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(30, 30, 30);
          doc.text(m.concept, L, y + 15); doc.text(dMov(m.date), 417, y + 15, { align: 'right' }); doc.text(money(m.amountC), 572, y + 15, { align: 'right' }); doc.text(money(bal), R - 1, y + 15, { align: 'right' }); }
        y += RH;
      }
      y += 24; if (y > 520) { doc.addPage(); y = 60; }
      const paid = MC.sum(moves, (m) => m.amountC);
      doc.setFillColor(...DARK); doc.rect(L - 2, y, R - L + 2, 25, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(255, 255, 255);
      doc.text('TOTAL ABONADO', L, y + 16); doc.text(money(paid), R - 1, y + 16, { align: 'right' }); y += 25;
      doc.setFillColor(...GOLD); doc.rect(L - 2, y, R - L + 2, 25, 'F'); doc.setFont('helvetica', 'normal');
      doc.text('SALDO AL CORTE', L, y + 16); doc.text(money(s.committedC - paid), R - 1, y + 16, { align: 'right' }); y += 25;
      doc.setFontSize(8); doc.setTextColor(110, 118, 130); doc.text('Importes en MXN  |  Información confidencial', L, y + 16);
    });
    const label = hs.length === 1 ? (Store.get('projects', hs[0].projectId) || {}).name : 'Consolidado';
    return { blob: doc.output('blob'), name: `Estado de cuenta ${iv.name} ${label} ${dCorte(asOf)}.pdf`, investor: iv, asOf };
  };
  U.act('stmtPdf', async (el) => {
    const id = U.currentInvestor(); const [from, to, pid] = stmtArgs(el);
    try { const r = await U.statementPdf(id, from, to, pid); await U.download(r.name, r.blob); } catch (e) { U.toast(e.message); }
  });
  // Enviar el estado de cuenta por WhatsApp: en el celular abre "Compartir" con el PDF ya adjunto (eliges el chat);
  // en computadora baja el PDF y abre el chat del inversionista para que lo arrastres.
  const waPhone = (t) => { let d = String(t || '').replace(/\D/g, ''); if (d.length === 10) d = '52' + d; return d.length >= 11 ? d : ''; };
  U.act('stmtWa', async (el) => {
    if (!U.internal()) return;
    const id = el.dataset.inv || U.currentInvestor(); const last = MC.addMonths(MC.today(), -1).slice(0, 7);
    const from = el.dataset.p || last, to = el.dataset.to || MC.today().slice(0, 7), pid = el.dataset.pid || '';
    let r; try { r = await U.statementPdf(id, from, to, pid); } catch (e) { return U.toast(e.message); }
    const first = (r.investor.name || '').split(' ')[0]; const text = `Hola ${first}, te compartimos tu estado de cuenta de MY CAPITAL con corte al ${dCorte(r.asOf)}. También lo puedes consultar cuando quieras en tu app: https://mycapitalmx.github.io/`;
    const file = new File([r.blob], r.name, { type: 'application/pdf' });
    await U.log('Envió estado de cuenta por WhatsApp', `${r.investor.name} · corte ${dCorte(r.asOf)}`);
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text, title: r.name }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    await U.download(r.name, r.blob);
    const ph = waPhone(r.investor.phone);
    window.open(`https://wa.me/${ph}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    U.toast(ph ? 'Se bajó el PDF y se abrió su chat: adjúntalo ahí.' : 'Se bajó el PDF. Este inversionista no tiene celular capturado: elige el chat en WhatsApp.');
  });

  /* ---------- Solicitudes ---------- */
  U.view('solicitudes', {
    title: 'Solicitudes',
    render(tid) {
      const inv = st.role === 'inversionista' ? U.currentInvestor() : null;
      const list = Store.where('tickets', (t) => !inv || t.investorId === inv).sort((a, b) => (b.folio || '').localeCompare(a.folio || ''));
      if (tid) { const tk = Store.get('tickets', tid); if (!tk || (inv && tk.investorId !== inv)) return deny();
        return `<div class="row mb"><button class="btn sm ghost" data-go="solicitudes">← Solicitudes</button></div><div class="card" style="max-width:760px"><div class="row"><b>${esc(tk.folio)} · ${esc(tk.subject)}</b><span class="sp"></span>${tag(tk.status)}</div><div class="small mut">${esc(U.invName(tk.investorId))} · Responsable: ${esc(tk.owner)} · ${fdate(tk.date)}</div>
        <div class="chat mt">${(tk.messages || []).map((m) => `<div class="msg ${m.from === 'inv' ? (inv ? 'me' : '') : (inv ? '' : 'me')}">${esc(m.text)}<div class="small" style="opacity:.7">${esc(m.at || '')}</div></div>`).join('') || '<p class="mut">Sin mensajes</p>'}</div>
        <form class="row mt" id="tkf"><input class="inp" id="tkm" placeholder="Escribe un mensaje" style="flex:1"><button class="btn pri">Enviar</button>${!inv ? `<select class="sel" id="tks" style="width:auto">${['Nuevo', 'En proceso', 'Resuelto'].map((s) => `<option ${s === tk.status ? 'selected' : ''}>${s}</option>`).join('')}</select>` : ''}</form></div>`; }
      return `<div class="row mb"><span class="sp"></span>${inv ? '<button class="btn pri sm" data-act="newTicket">Nueva solicitud</button>' : ''}</div><div class="card">${U.table([{ h: 'Folio', f: (t) => esc(t.folio) }, { h: 'Asunto', f: (t) => esc(t.subject) }, ...(inv ? [] : [{ h: 'Inversionista', f: (t) => esc(U.invName(t.investorId)) }]), { h: 'Responsable', f: (t) => esc(t.owner) }, { h: 'Fecha', f: (t) => fdate(t.date) }, { h: 'Estado', f: (t) => tag(t.status) }], list.map((t) => ({ ...t, _id: t.id })), { click: 'openTicket' })}</div>`;
    },
    bind(tid) { const f = document.getElementById('tkf'); if (!f) return; f.addEventListener('submit', async (e) => { e.preventDefault(); const tk = Store.get('tickets', tid); const txt = document.getElementById('tkm').value.trim(); const sEl = document.getElementById('tks');
      if (txt) tk.messages = [...(tk.messages || []), { from: st.role === 'inversionista' ? 'inv' : 'mc', text: txt, at: new Date().toLocaleString('es-MX') }]; if (sEl) tk.status = sEl.value; document.getElementById('tkm').value = ''; document.activeElement.blur(); await Store.put('tickets', tk); }); },
  });
  U.act('openTicket', (el) => U.go('solicitudes', el.dataset.id));
  U.act('newTicket', () => U.form({ title: 'Nueva solicitud', fields: [{ id: 'subject', label: 'Asunto', required: true, full: true }, { id: 'text', label: 'Detalle', type: 'textarea', full: true }],
    onSubmit: async (v) => { const n = Store.all('tickets').length + 1; const inv = U.currentInvestor(); await Store.put('tickets', { folio: 'MC-' + String(n).padStart(4, '0'), investorId: inv, subject: v.subject, status: 'Nuevo', owner: (Store.get('investors', inv) || {}).adminOwner || 'Administración', date: MC.today(), messages: v.text ? [{ from: 'inv', text: v.text, at: new Date().toLocaleString('es-MX') }] : [] }); U.toast('Solicitud creada'); } }));
})();

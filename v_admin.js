/* MY CAPITAL — Portal administrativo */
(function () {
  'use strict';
  const { esc, fmt, mm, pct, fdate, fper, tag, K, st, C } = U;
  const sel = (id, opts, val) => `<select class="sel" data-chg="${id}" style="width:auto">${opts.map(([v, l]) => `<option value="${esc(v)}" ${v === val ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const projOpts = () => [['', 'Todos los proyectos'], ...Store.all('projects').map((p) => [p.id, p.name])];
  let fProj = '';
  U.act('chg_fProj', (el) => { fProj = el.value; U.render(); });
  const requireInternal = () => { if (!U.internal()) throw new Error('Operación no autorizada para tu perfil'); };

  /* ---------- Panel administrativo ---------- */
  U.view('admin', {
    title: 'Panel',
    render() {
      const ps = Store.all('projects').filter((p) => !fProj || p.id === fProj);
      let target = 0, committed = 0, paid = 0, overdue = 0, avail = 0, reserved = 0, formal = 0, rentDue = 0;
      ps.forEach((p) => { const ct = MC.capTable(p, Store.all('holdings')); target += (ct.total - ct.own) * p.unitPriceC; avail += ct.available; reserved += ct.reserved; formal += ct.formal;
        const cap = K.projectCapital(p.id); committed += cap.committedC; paid += cap.paidC; overdue += cap.overdueC; rentDue += K.rentRoll(p.id).monthlyC; });
      const ym = MC.today().slice(0, 7);
      const exp = Store.where('expenses', (e) => e.date.startsWith(ym) && (!fProj || e.projectId === fProj));
      const distPend = MC.sum(Store.where('distlines', (l) => (!fProj || l.projectId === fProj)), (l) => MC.distPaymentStatus(l).pendingC);
      const rentsIn = MC.sum(Store.where('banktx', (b) => b.date && b.date.startsWith(ym) && b.class === 'renta'), (b) => b.amountC);
      const alerts = K.alerts();
      const docsPend = Store.where('docs', (d) => d.status === 'Pendiente').length;
      const reserves = MC.sum(Store.where('closings', (c) => !fProj || c.projectId === fProj), (c) => c.reserveC);
      return `<div class="row mb">${sel('fProj', projOpts(), fProj)}<span class="small mut">Corte: ${fdate(MC.today())}</span></div>
      <div class="grid g4 mb">${U.kpi('Capital objetivo', mm(target), 'Puntos comercializables × precio de lista')}${U.kpi('Capital comprometido', mm(committed))}${U.kpi('Capital recibido', mm(paid), pct(committed ? (paid / committed) * 100 : 0, 0) + ' del comprometido')}${U.kpi('Capital vencido', fmt(overdue), 'Ver aportaciones')}
        ${U.kpi('Participaciones', `${formal} / ${reserved} / ${avail}`, 'Formalizadas / reservadas / disponibles')}${U.kpi('Rentas por cobrar (mes)', fmt(rentDue), `Identificadas en bancos: ${U.fmtPlain(rentsIn, false)}`)}${U.kpi('Gastos del mes', fmt(MC.sum(exp, (e) => e.amountC)), `${exp.filter((e) => e.status === 'Por pagar').length} por pagar`)}${U.kpi('Distribuciones pendientes', fmt(distPend), 'Aprobadas no pagadas')}
        ${U.kpi('Reservas acumuladas', fmt(reserves))}${U.kpi('Documentos por revisar', String(docsPend))}${U.kpi('Depósitos sin identificar', String(Store.where('banktx', (b) => b.status === 'Sin identificar').length))}${U.kpi('Aprobaciones pendientes', String(Store.where('closings', (c) => c.status === 'Pendiente de autorización').length + Store.where('holdings', (h) => h.status === 'reservada').length), 'Cierres + apartados')}</div>
      <div class="grid g2"><div class="card"><h3>Alertas importantes <span class="small mut">${alerts.length}</span></h3><div class="list">${alerts.slice(0, 12).map((a) => `<div><span>${tag(a.lvl === 'bad' ? 'Vencido' : 'Pendiente')} ${esc(a.text)}</span><span class="row">${a.amt ? fmt(a.amt) : ''}<button class="btn sm ghost" data-go="${a.go}">Ir</button></span></div>`).join('') || '<div class="mut">Sin alertas</div>'}</div></div>
      <div class="card"><h3>Proyectos</h3>${U.table([{ h: 'Proyecto', f: (p) => `<b>${esc(p.name)}</b><div class="small mut">${esc(p.status)}</div>` }, { h: 'Levantado', f: (p) => { const c = K.projectCapital(p.id); const tot = (p.totalUnits - (p.ownUnits || 0)) * p.unitPriceC; return `<div class="bar"><i style="width:${Math.min(100, (c.committedC / tot) * 100)}%"></i></div><div class="small mut">${pct((c.committedC / tot) * 100, 0)} comprometido</div>`; } }, { h: 'Ocupación', n: 1, f: (p) => pct(K.rentRoll(p.id).physicalOcc, 0) }], ps.map((p) => ({ ...p, _id: p.id })), { click: 'openProj' })}</div></div>`;
    },
  });
  U.act('openProj', (el) => U.go('proyectos', el.dataset.id));

  /* ---------- Inversionistas ---------- */
  let q = '';
  U.view('inversionistas', {
    title: 'Inversionistas',
    render(id) {
      if (id) return invDetail(id);
      const list = Store.all('investors').filter((i) => !q || (i.name + i.email + i.rfc).toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));
      return `<div class="row mb"><input class="inp" id="invq" placeholder="Buscar por nombre, correo o RFC" value="${esc(q)}" style="max-width:340px" data-chg="invq"><span class="sp"></span><button class="btn sm" data-act="invXlsx">Excel</button><button class="btn pri sm" data-act="editInv">Nuevo inversionista</button></div>
      <div class="card">${U.table([{ h: 'Nombre o razón social', f: (i) => `<b>${esc(i.name)}</b><div class="small mut">${esc(i.email)} · ${i.type === 'moral' ? 'Persona moral' : 'Persona física'}${i.partner ? ' · Socio' : ''}</div>` }, { h: 'Proyectos', n: 1, f: (i) => K.invSummary(i.id).projects }, { h: 'Comprometido', n: 1, f: (i) => fmt(K.invSummary(i.id).committedC) }, { h: 'Pendiente', n: 1, f: (i) => fmt(K.invSummary(i.id).pendingC) }, { h: 'Vencido', n: 1, f: (i) => { const v = K.invSummary(i.id).overdueC; return v ? `<span style="color:var(--bad)">${fmt(v)}</span>` : '—'; } }, { h: 'App', f: (i) => U.appStatus(i) }, { h: 'Responsable', f: (i) => esc(i.commercialOwner || '') }], list.map((i) => ({ ...i, _id: i.id })), { click: 'openInv' })}</div>`;
    },
  });
  U.act('chg_invq', (el) => { q = el.value; U.render(); });
  U.act('openInv', (el) => U.go('inversionistas', el.dataset.id));
  U.act('invXlsx', () => U.xlsx('Inversionistas.xlsx', [{ name: 'Inversionistas', cols: [{ h: 'Nombre', x: (i) => i.name }, { h: 'Tipo', x: (i) => i.type }, { h: 'RFC', x: (i) => i.rfc }, { h: 'Correo', x: (i) => i.email }, { h: 'Comprometido', x: (i) => K.invSummary(i.id).committedC / 100 }, { h: 'Aportado', x: (i) => K.invSummary(i.id).paidC / 100 }, { h: 'Pendiente', x: (i) => K.invSummary(i.id).pendingC / 100 }, { h: 'Vencido', x: (i) => K.invSummary(i.id).overdueC / 100 }, { h: 'Rentas recibidas', x: (i) => K.invSummary(i.id).receivedC / 100 }], rows: Store.all('investors') }]));
  function invDetail(id) {
    const i = Store.get('investors', id); if (!i) return '<div class="card empty">No encontrado</div>'; const s = K.invSummary(id);
    const comms = Store.where('crm', (c) => c.investorId === id);
    return `<div class="row mb"><button class="btn sm ghost" data-go="inversionistas">← Inversionistas</button><span class="sp"></span><button class="btn sm gold" data-act="createAccess" data-id="${esc(id)}">${Store.get('investors', id).username ? 'Restablecer acceso' : 'Crear acceso y bienvenida'}</button><button class="btn sm" data-act="stmtWa" data-inv="${esc(id)}">Estado de cuenta por WhatsApp</button><button class="btn sm" data-act="viewAsInv" data-id="${esc(id)}">Ver su portal</button><button class="btn sm" data-act="editInv" data-id="${esc(id)}">Editar</button><button class="btn sm" data-act="changeBank" data-id="${esc(id)}">Cambiar cuenta bancaria</button></div>
    <div class="card mb"><div class="row"><h2 style="font:600 28px var(--sans)">${esc(i.name)}</h2><span class="sp"></span>${i.partner ? '<span class="tag info">Socio</span>' : ''}</div><div class="grid g4 small mt">
      <div><div class="mut">RFC</div>${esc(i.rfc)}</div><div><div class="mut">Correo</div>${esc(i.email)}</div><div><div class="mut">Teléfono</div>${esc(i.phone)}</div><div><div class="mut">Cuenta autorizada</div>${esc(i.bank || '—')}${i.bankPending ? ' ' + tag('Pendiente de autorización') : ''}</div>
      <div><div class="mut">Responsable comercial</div>${esc(i.commercialOwner || '—')}</div><div><div class="mut">Responsable administrativo</div>${esc(i.adminOwner || '—')}</div><div><div class="mut">Tipo</div>${i.type === 'moral' ? 'Persona moral' : 'Persona física'}</div><div><div class="mut">Notas internas</div>${esc(i.notes || '—')}</div></div></div>
    <div class="grid g4 mb">${U.kpi('Comprometido', fmt(s.committedC))}${U.kpi('Aportado', fmt(s.paidC))}${U.kpi('Pendiente', fmt(s.pendingC), s.overdueC ? `Vencido ${U.fmtPlain(s.overdueC, false)}` : '')}${U.kpi('Rentas recibidas', fmt(s.receivedC))}</div>
    <div class="card mb"><h3>Participaciones</h3>${U.table([{ h: 'Proyecto', f: (h) => esc(U.projName(h.projectId)) }, { h: 'Fecha', f: (h) => fdate(h.date) }, { h: 'Puntos', n: 1, f: (h) => h.units }, { h: 'Precio pactado', n: 1, f: (h) => fmt(h.pricePerUnitC) }, { h: 'Pagado', n: 1, f: (h) => pct(K.hsum(h).pctPaid, 0) }, { h: 'Estado', f: (h) => tag(h.status) }], Store.where('holdings', (h) => h.investorId === id))}</div>
    <div class="card"><h3>Historial de comunicaciones</h3>${comms.length ? '' : '<p class="mut small">Sin registros. Las comunicaciones se registran desde CRM.</p>'}</div>`;
  }
  U.act('viewAsInv', (el) => { st.viewAs = el.dataset.id; U.go('inicio'); });
  U.act('editInv', (el) => {
    requireInternal(); const i = el.dataset.id ? Store.get('investors', el.dataset.id) : { type: 'fisica' };
    U.form({ title: el.dataset.id ? 'Editar inversionista' : 'Nuevo inversionista', fields: [{ id: 'name', label: 'Nombre completo o razón social', value: i.name, required: true, full: true }, { id: 'type', label: 'Tipo', type: 'select', options: [['fisica', 'Persona física'], ['moral', 'Persona moral']], value: i.type },
      { id: 'rfc', label: 'RFC', value: i.rfc }, { id: 'curp', label: 'CURP (persona física)', value: i.curp }, { id: 'birthDate', label: 'Fecha de nacimiento', type: 'date', value: i.birthDate, help: 'Con el día se arma su usuario de la app (ej. jattia24).' }, { id: 'email', label: 'Correo', type: 'email', value: i.email }, { id: 'phone', label: 'Celular (10 dígitos)', value: i.phone }, { id: 'address', label: 'Domicilio', value: i.address, full: true },
      { id: 'commercialOwner', label: 'Responsable comercial', value: i.commercialOwner }, { id: 'adminOwner', label: 'Responsable administrativo', value: i.adminOwner }, { id: 'notes', label: 'Notas internas', type: 'textarea', value: i.notes, full: true }],
      onSubmit: async (v) => { const rec = Object.assign(i, v); if (!el.dataset.id) rec.bank = ''; await Store.put('investors', rec); await U.log(el.dataset.id ? 'Editó inversionista' : 'Alta de inversionista', v.name); U.toast('Guardado'); } });
  });
  /* Cambio de cuenta bancaria: requiere segunda aprobación por otro usuario */
  U.act('changeBank', (el) => {
    requireInternal(); const i = Store.get('investors', el.dataset.id);
    const revalidate = async () => { for (const l of Store.where('distlines', (l) => l.investorId === i.id && l.approval === 'Aprobada' && MC.distPaymentStatus(l).pendingC > 0)) { l.approval = 'Pendiente de autorización'; l.revalidate = 'Cambio de cuenta bancaria'; await Store.put('distlines', l); } };
    if (!U.dual() && !i.bankPending) {
      U.requireOperate();
      return U.form({ title: 'Cambiar cuenta bancaria', intro: `<p class="small mut">Cuenta actual: <b>${esc(i.bank || 'sin cuenta')}</b>. El cambio queda en el Historial de cambios con tu nombre. Las distribuciones aprobadas que falten de pagar a esta persona vuelven a autorización.</p>`,
        fields: [{ id: 'bank', label: 'Banco y cuenta (últimos 4 dígitos)', required: true, placeholder: 'BBVA ···1234' }, { id: 'verification', label: 'Verificación realizada', type: 'select', options: ['Llamada al número registrado', 'Carta firmada + carátula bancaria', 'Videollamada con identificación'] }],
        onSubmit: async (v) => { const old = i.bank; i.bank = v.bank; i.bankVerification = v.verification; await Store.put('investors', i); await revalidate(); await U.log('Cambió cuenta bancaria', `${i.name}: ${old || '—'} → ${v.bank} (${v.verification})`); U.toast('Cuenta actualizada'); } });
    }
    if (i.bankPending) {
      U.requireOperate();
      if (i.bankPending.requestedBy === st.userId) throw new Error('El cambio lo solicitaste tú; debe aprobarlo otro usuario autorizado.');
      return U.form({ title: 'Aprobar cambio de cuenta', intro: `<p>Nueva cuenta solicitada por ${esc(U.userName(i.bankPending.requestedBy))}: <b>${esc(i.bankPending.bank)}</b>. Verificación: ${esc(i.bankPending.verification)}</p>`, fields: [{ id: 'ok', label: 'Decisión', type: 'select', options: [['si', 'Aprobar'], ['no', 'Rechazar']] }],
        onSubmit: async (v) => { const old = i.bank; if (v.ok === 'si') i.bank = i.bankPending.bank; const req = i.bankPending; i.bankPending = null; await Store.put('investors', i); await U.log('Cambio de cuenta bancaria ' + (v.ok === 'si' ? 'aprobado' : 'rechazado'), `${i.name}: ${old} → ${req.bank}`);
          // Cierres ya autorizados que pagarían a esta cuenta requieren nueva validación
          if (v.ok === 'si') for (const l of Store.where('distlines', (l) => l.investorId === i.id && l.approval === 'Aprobada' && MC.distPaymentStatus(l).pendingC > 0)) { l.approval = 'Pendiente de autorización'; l.revalidate = 'Cambio de cuenta bancaria'; await Store.put('distlines', l); }
          U.toast('Listo'); } });
    }
    U.form({ title: 'Solicitar cambio de cuenta bancaria', intro: '<p class="small mut">Requiere verificación adicional y la aprobación de un segundo usuario. Las distribuciones aprobadas pendientes de pago volverán a autorización.</p>',
      fields: [{ id: 'bank', label: 'Banco y cuenta (últimos 4 dígitos)', required: true, placeholder: 'BBVA ···1234' }, { id: 'verification', label: 'Verificación realizada', type: 'select', options: ['Llamada al número registrado', 'Carta firmada + carátula bancaria', 'Videollamada con identificación'] }],
      onSubmit: async (v) => { i.bankPending = { ...v, requestedBy: st.userId, at: new Date().toISOString() }; await Store.put('investors', i); await U.log('Solicitó cambio de cuenta bancaria', i.name); U.toast('Solicitud registrada; falta segunda aprobación'); } });
  });

  /* ---------- Proyectos ---------- */
  let ptab = 'resumen';
  U.view('proyectos', {
    title: (id) => (id ? U.projName(id) : 'Proyectos'),
    render(id) {
      if (id) return projAdmin(id);
      return `<div class="row mb"><span class="sp"></span><button class="btn pri sm" data-act="editProj">Nuevo proyecto</button></div><div class="grid g3">${Store.all('projects').map((p) => { const c = K.projectCapital(p.id); const ct = MC.capTable(p, Store.all('holdings')); const v = K.valuationAt(p);
        return `<article class="pcard" data-act="openProj" data-id="${esc(p.id)}" tabindex="0"><div class="pimg">${U.propArt(p)}</div><div class="b"><div class="row"><b>${esc(p.name)}</b><span class="sp"></span>${tag(p.status)}</div><div class="small mut">${esc(p.vehicle)}</div>
          <div class="grid g2 small mt" style="gap:8px"><div><div class="mut">Inversión total</div><b>${mm(p.acquisitionC + MC.sum(Object.values(p.acqCosts || {})))}</b></div><div><div class="mut">Valuación</div><b>${v ? mm(v.valueC) : '<span class="tag warn">Pendiente</span>'}</b></div>
          <div><div class="mut">Puntos disp.</div><b>${ct.available} de ${ct.total}</b></div><div><div class="mut">Capital recibido</div><b>${mm(c.paidC)}</b></div></div></div></article>`; }).join('')}</div>`;
    },
  });
  function projAdmin(id) {
    const p = Store.get('projects', id); if (!p) return '<div class="card empty">No encontrado</div>';
    const T = [['resumen', 'Resumen'], ['cap', 'Participaciones'], ['aport', 'Aportaciones'], ['rent', 'Rent roll'], ['gastos', 'Gastos y presupuesto'], ['avances', 'Avances'], ['val', 'Avalúos']];
    const head = `<div class="row mb"><button class="btn sm ghost" data-go="proyectos">← Proyectos</button><span class="sp"></span><button class="btn sm gold" data-act="projPhoto" data-id="${esc(id)}">Foto de la plaza</button><button class="btn sm" data-go="proyecto" data-p="${esc(id)}">Vista del inversionista</button><button class="btn sm" data-act="editProj" data-id="${esc(id)}">Editar</button></div>
      <div class="tabs">${T.map(([k, l]) => `<button data-act="ptab" data-k="${k}" class="${ptab === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const ct = MC.capTable(p, Store.all('holdings'));
    if (ptab === 'resumen') {
      const costs = Object.entries(p.acqCosts || {}); const total = p.acquisitionC + MC.sum(costs, (c) => c[1]); const rr = K.rentRoll(id); const cap = K.projectCapital(id);
      return head + `<div class="grid g4 mb">${U.kpi('Inversión total', fmt(total))}${U.kpi('Capital por levantar', fmt(ct.available * p.unitPriceC), `${ct.available} pts disponibles`)}${U.kpi('Renta mensual', fmt(rr.monthlyC), `NOI anual aprox. ${U.fmtPlain(rr.annualC - (p.budgetOpexC || 0), false)}`)}${U.kpi('CAP sobre inversión', pct(total ? ((rr.annualC - (p.budgetOpexC || 0)) / total) * 100 : null, 2), 'NOI ÷ costo total')}</div>
        ${(() => { const ex = Store.where('expenses', (e) => e.projectId === id); const acqEx = ex.filter((e) => e.kind === 'adquisicion'); if (!acqEx.length && !/adquisici/i.test(p.status)) return '';
          const received = MC.sum(Store.where('payments', (x) => x.status === 'conciliado' && K.holdingsOf(x.investorId).some((h) => h.projectId === id)).filter((x) => Store.where('allocations', (al) => al.paymentId === x.id).some((al) => { const i = Store.get('installments', al.installmentId); const h = i && Store.get('holdings', i.holdingId); return h && h.projectId === id; })), (x) => x.amountC);
          const paidOut = MC.sum(ex.filter((e) => e.status === 'Pagado'), (e) => e.amountC); const budget = total; const paidAcq = MC.sum(acqEx.filter((e) => e.status === 'Pagado'), (e) => e.amountC);
          const toPay = Math.max(0, budget - paidAcq); const bal = received - paidOut + cap.pendingC - toPay;
          return `<div class="card mb"><h3>Balance de la adquisición <span class="small mut">Mismo cálculo que tu Excel</span></h3><div class="grid g3">${U.kpi('Dinero recibido de inversionistas', fmt(received, 1))}${U.kpi('Pagado (propiedad y gastos)', fmt(paidOut, 1))}${U.kpi('Saldo en cuenta', fmt(received - paidOut, 1))}${U.kpi('(+) Pendiente por cobrar', fmt(cap.pendingC, 1), 'Aportaciones pendientes')}${U.kpi('(−) Pendiente por pagar', fmt(toPay, 1), 'Presupuesto de compra no pagado')}${U.kpi('(=) Balance', `<span style="color:${bal < 0 ? 'var(--bad)' : 'var(--ok)'}">${fmt(bal, 1)}</span>`, bal < 0 ? 'Faltante: hay que colocar puntos o ajustar calendario' : 'Alcanza con lo pendiente')}</div></div>`; })()}
        <div class="grid g2"><div class="card"><h3>Datos generales</h3><div class="list"><div><span>Tipo</span><b>${esc(p.type)}</b></div><div><span>Vehículo jurídico</span><b>${esc(p.vehicle)}</b></div><div><span>Cuenta autorizada</span><b>${esc(p.bank || '—')}</b></div><div><span>Dirección</span><b>${esc(p.address)}, ${esc(p.city)}</b></div><div><span>Coordenadas</span><b>${p.lat}, ${p.lng}</b></div><div><span>Escrituración</span><b>${fdate(p.deedDate)}</b></div><div><span>Inicio de rentas</span><b>${fdate(p.rentStart)}</b></div><div><span>Valor por punto vigente</span><b>${fmt(p.unitPriceC)}</b></div></div></div>
        <div class="card"><h3>Costo de adquisición</h3><div class="list"><div><span>Valor de adquisición</span><b>${fmt(p.acquisitionC)}</b></div>${costs.map(([k, v]) => `<div><span>${esc(k)}</span><b>${fmt(v)}</b></div>`).join('')}<div><span><b>Total</b></span><b>${fmt(total)}</b></div></div>
        <h3 class="mt">Capital</h3><div class="list"><div><span>Comprometido</span><b>${fmt(cap.committedC)}</b></div><div><span>Recibido</span><b>${fmt(cap.paidC)}</b></div><div><span>Vencido</span><b>${fmt(cap.overdueC)}</b></div></div></div></div>`;
    }
    if (ptab === 'cap') {
      const hs = ct.holdings.slice().sort((a, b) => b.units - a.units);
      return head + `<div class="grid g4 mb">${U.kpi('Total de puntos', String(ct.total), `1 pt = ${pct(ct.unitPct, 2)}`)}${U.kpi('Propios de MY CAPITAL', String(ct.own))}${U.kpi('Formalizados / reservados', `${ct.formal} / ${ct.reserved}`)}${U.kpi('Disponibles', String(ct.available))}</div>
        <div class="card"><h3>Cuadro de participaciones <span class="row"><button class="btn sm" data-act="addHolding" data-id="${esc(id)}">Registrar compra</button></span></h3>
        ${U.table([{ h: 'Titular', f: (h) => esc(U.invName(h.investorId)) }, { h: 'Fecha', f: (h) => fdate(h.date) }, { h: 'Puntos', n: 1, f: (h) => h.units }, { h: 'Jurídico', n: 1, f: (h) => pct(h.units * ct.unitPct, 2) }, { h: 'Derecho económico', n: 1, f: (h) => pct(h.econPct != null ? h.econPct : h.units * ct.unitPct, 2) }, { h: 'Pagado', n: 1, f: (h) => pct(K.hsum(h).pctPaid, 0) }, { h: 'Precio pactado', n: 1, f: (h) => fmt(h.pricePerUnitC) }, { h: 'Pendiente', n: 1, f: (h) => fmt(K.hsum(h).pendingC) }, { h: 'Estado', f: (h) => tag(h.status) },
          { h: '', f: (h) => h.status === 'reservada' ? `<button class="btn sm" data-act="confirmRes" data-id="${esc(h.id)}">Confirmar</button> <button class="btn sm ghost" data-act="cancelRes" data-id="${esc(h.id)}">Cancelar</button>` : `<button class="btn sm ghost" data-act="transferH" data-id="${esc(h.id)}">Ceder</button>` }], hs, { cls: 'scroll' })}
        <p class="small mut">Participación jurídica, derecho económico y porcentaje pagado se manejan por separado. El precio pactado se conserva aunque cambie el precio de lista. Derechos de voto: conforme al documento jurídico (pendiente de configurar).</p></div>`;
    }
    if (ptab === 'aport') {
      const rows = ct.holdings.flatMap((h) => K.hsum(h).rows.map((r) => ({ ...r, investorId: h.investorId })));
      return head + `<div class="card">${U.table([{ h: 'Vence', f: (r) => fdate(r.due) }, { h: 'Inversionista', f: (r) => esc(U.invName(r.investorId)) }, { h: 'Concepto', f: (r) => esc(r.kind) }, { h: 'Importe', n: 1, f: (r) => fmt(r.amountC) }, { h: 'Saldo', n: 1, f: (r) => fmt(r.balanceC) }, { h: 'Estado', f: (r) => tag(r.status) }], rows.sort((a, b) => a.due.localeCompare(b.due)), { cls: 'scroll' })}</div>`;
    }
    if (ptab === 'rent') return head + rentRollCard(id);
    if (ptab === 'gastos') return head + expensesCard(id);
    if (ptab === 'avances') return head + U.avancesAdmin(id);
    if (ptab === 'val') return head + `<div class="card"><h3>Avalúos históricos <button class="btn sm" data-act="addVal" data-id="${esc(id)}">Registrar avalúo</button></h3>${U.table([{ h: 'Fecha', f: (v) => fdate(v.date) }, { h: 'Valor', n: 1, f: (v) => fmt(v.valueC) }, { h: 'Fuente', f: (v) => esc(v.source) }, { h: 'Metodología', f: (v) => esc(v.method) }], (p.valuations || []).slice().sort((a, b) => b.date.localeCompare(a.date)), { empty: 'Sin avalúos: el valor se mostrará como "pendiente de valuación".' })}</div>`;
    return head;
  }
  U.act('ptab', (el) => { ptab = el.dataset.k; U.render(); });
  U.act('editProj', (el) => {
    U.requireOperate(); const p = el.dataset.id ? Store.get('projects', el.dataset.id) : { totalUnits: 100, ownUnits: 0, status: 'En análisis', valuations: [], acqCosts: {}, hue: Store.all('projects').length };
    const STATUSES = ['En análisis', 'En negociación', 'En revisión jurídica', 'En levantamiento de capital', 'En proceso de adquisición', 'En construcción', 'En adecuaciones', 'En operación', 'En proceso de venta', 'Vendido', 'Cerrado'];
    U.form({ title: el.dataset.id ? 'Editar proyecto' : 'Nuevo proyecto', fields: [{ id: 'name', label: 'Nombre', value: p.name, required: true }, { id: 'alias', label: 'Alias', value: p.alias }, { id: 'type', label: 'Tipo de inmueble', value: p.type, required: true }, { id: 'status', label: 'Estado', type: 'select', options: STATUSES, value: p.status },
      { id: 'city', label: 'Ciudad', value: p.city }, { id: 'address', label: 'Dirección', value: p.address }, { id: 'lat', label: 'Latitud', type: 'number', step: 'any', value: p.lat }, { id: 'lng', label: 'Longitud', type: 'number', step: 'any', value: p.lng }, { id: 'mapsUrl', label: 'Liga de Google Maps (opcional)', value: p.mapsUrl || '', full: true, help: 'Pega la liga del lugar y saco latitud y longitud solas. Con eso sale en el mapa del inversionista.' },
      { id: 'vehicle', label: 'Vehículo jurídico / fideicomiso', value: p.vehicle }, { id: 'bank', label: 'Cuenta bancaria autorizada', value: p.bank }, { id: 'totalUnits', label: 'Total de puntos', type: 'number', value: p.totalUnits, required: true }, { id: 'ownUnits', label: 'Puntos propios de MY CAPITAL', type: 'number', value: p.ownUnits },
      { id: 'unitPrice', label: 'Precio de lista por punto (MXN)', type: 'number', step: '0.01', value: p.unitPriceC ? p.unitPriceC / 100 : '', required: true, help: 'Cambiarlo no modifica compras anteriores.' }, { id: 'minUnits', label: 'Mínimo de puntos', type: 'number', value: p.minUnits || 1 },
      { id: 'acq', label: 'Valor de adquisición (MXN)', type: 'number', step: '0.01', value: p.acquisitionC ? p.acquisitionC / 100 : '' }, { id: 'gla', label: 'Superficie rentable (m²)', type: 'number', value: p.gla }, { id: 'deedDate', label: 'Fecha de escrituración', type: 'date', value: p.deedDate }, { id: 'rentStart', label: 'Inicio de rentas', type: 'date', value: p.rentStart }, { id: 'desc', label: 'Descripción', type: 'textarea', value: p.desc, full: true }, { id: 'payInstr', label: 'Instrucciones de pago para inversionistas', type: 'textarea', value: p.payInstr, full: true, help: 'Banco, titular, CLABE y referencia. Lo ven los inversionistas de esta plaza al aportar.' }],
      onSubmit: async (v) => {
        if (v.mapsUrl) { const link = (String(v.mapsUrl).match(/https?:\/\/\S+/) || [])[0];
          const g = await U.locate(v.mapsUrl, [v.address, v.city].filter(Boolean).join(', '));
          if (g) { v.lat = g.lat; v.lng = g.lng; if (g.approx) U.toast('Ubiqué la plaza por su dirección (aproximado). Revisa el punto en el mapa.'); }
          else if (v.lat === '' || v.lat == null) U.toast('Guardé la liga. Para el punto en el mapa escribe la dirección completa o pega las coordenadas.');
          if (link) v.mapsUrl = link; else delete v.mapsUrl; } else delete v.mapsUrl; v.lat = v.lat === '' || v.lat == null ? null : +v.lat; v.lng = v.lng === '' || v.lng == null ? null : +v.lng;
        const sold = MC.capTable({ ...p, id: p.id }, Store.all('holdings')); if (p.id && v.totalUnits < sold.formal + sold.reserved + (v.ownUnits || 0)) throw new Error('El total de puntos no puede ser menor a lo ya vendido o reservado');
        const priceHist = p.unitPriceC && p.unitPriceC !== C(v.unitPrice) ? [...(p.priceHistory || []), { date: MC.today(), fromC: p.unitPriceC, toC: C(v.unitPrice), by: st.userId }] : p.priceHistory || [];
        Object.assign(p, { ...v, unitPriceC: C(v.unitPrice), acquisitionC: C(v.acq), priceHistory: priceHist }); delete p.unitPrice; delete p.acq;
        await Store.put('projects', p); await U.log(el.dataset.id ? 'Editó proyecto' : 'Alta de proyecto', v.name + (priceHist.length ? ` · precio de lista ${U.fmtPlain(p.unitPriceC)}` : '')); U.toast('Proyecto guardado');
      } });
  });
  U.act('addHolding', (el) => {
    U.requireOperate(); const p = Store.get('projects', el.dataset.id);
    U.form({ title: 'Registrar compra de participaciones', intro: `<p class="small mut">Disponibles: ${MC.capTable(p, Store.all('holdings')).available} pts · precio de lista ${U.fmtPlain(p.unitPriceC)}</p>`,
      fields: [{ id: 'inv', label: 'Inversionista', type: 'select', options: Store.all('investors').map((i) => [i.id, i.name]) }, { id: 'units', label: 'Puntos', type: 'number', required: true, min: 1 }, { id: 'price', label: 'Precio pactado por punto', type: 'number', step: '0.01', value: p.unitPriceC / 100 },
        { id: 'plan', label: 'Plan de aportaciones', type: 'select', options: [['unico', 'Pago único'], ['enganche', 'Enganche + mensualidades'], ['iguales', 'Exhibiciones iguales mensuales']] }, { id: 'down', label: 'Enganche (%)', type: 'number', value: 30 }, { id: 'months', label: 'Número de mensualidades / exhibiciones', type: 'number', value: 4 }, { id: 'start', label: 'Primer vencimiento', type: 'date', value: MC.today() },
        { id: 'status', label: 'Estado', type: 'select', options: [['reservada', 'Reservada (requiere confirmación)'], ['formalizada', 'Formalizada']] }],
      onSubmit: async (v) => {
        const h = await Store.reserve(p, v.inv, v.units, v.status, C(v.price), 'Registro administrativo', v.plan, () => MC.canReserve(p, Store.all('holdings'), v.units));
        const total = v.units * h.pricePerUnitC;
        const sch = v.plan === 'unico' ? MC.schedule({ totalC: total, months: 0, start: v.start, holdingId: h.id })
          : v.plan === 'iguales' ? MC.allocateExact(total, Array(Math.max(1, v.months)).fill(1)).map((a, i) => ({ holdingId: h.id, due: MC.addMonths(v.start, i), amountC: a, kind: `Exhibición ${i + 1}/${v.months}` }))
            : MC.schedule({ totalC: total, downPct: v.down, months: v.months, start: v.start, holdingId: h.id });
        for (const s of sch) await Store.put('installments', { ...s, investorId: v.inv }, { silent: true });
        await U.log('Compra de participaciones', `${U.invName(v.inv)} · ${p.name} · ${v.units} pts · ${U.fmtPlain(total)} · ${sch.length} cuotas`); U.toast('Compra registrada con su calendario');
      } });
  });
  U.act('confirmRes', async (el) => { U.requireOperate(); const h = Store.get('holdings', el.dataset.id); const p = Store.get('projects', h.projectId);
    h.status = 'formalizada'; h.confirmedBy = st.userId; await Store.put('holdings', h);
    if (!Store.where('installments', (i) => i.holdingId === h.id).length) for (const s of MC.schedule({ totalC: h.units * h.pricePerUnitC, downPct: 30, months: 6, start: MC.today(), holdingId: h.id })) await Store.put('installments', { ...s, investorId: h.investorId }, { silent: true });
    await U.log('Confirmó apartado', `${U.invName(h.investorId)} · ${p.name} · ${h.units} pts`); U.toast('Apartado confirmado y calendario generado'); });
  U.act('cancelRes', async (el) => { U.requireOperate(); const h = Store.get('holdings', el.dataset.id); h.status = 'cancelada'; await Store.put('holdings', h); await U.log('Canceló apartado', `${U.invName(h.investorId)} · ${h.units} pts`); });
  U.act('transferH', (el) => { U.requireOperate(); const h = Store.get('holdings', el.dataset.id);
    U.form({ title: 'Ceder participación', intro: '<p class="small mut">La cesión cierra los derechos del cedente en la fecha efectiva. Las distribuciones históricas no se modifican.</p>', fields: [{ id: 'to', label: 'Cesionario', type: 'select', options: Store.all('investors').filter((i) => i.id !== h.investorId).map((i) => [i.id, i.name]) }, { id: 'units', label: 'Puntos a ceder', type: 'number', value: h.units, required: true }, { id: 'eff', label: 'Fecha efectiva', type: 'date', value: MC.today(), required: true }],
      onSubmit: async (v) => { const tr = MC.transfer(h, v.to, v.units, v.eff, Store.uid('h')); await Store.put('holdings', tr.closed); for (const c of tr.created) await Store.put('holdings', c); await U.log('Cesión de participación', `${U.invName(h.investorId)} → ${U.invName(v.to)} · ${v.units} pts · ${v.eff}`); U.toast('Cesión registrada'); } }); });
  U.act('addVal', (el) => { U.requireOperate(); const p = Store.get('projects', el.dataset.id);
    U.form({ title: 'Registrar avalúo', fields: [{ id: 'date', label: 'Fecha', type: 'date', value: MC.today(), required: true }, { id: 'value', label: 'Valor (MXN)', type: 'number', step: '0.01', required: true }, { id: 'source', label: 'Fuente', required: true, placeholder: 'Perito, avalúo bancario…' }, { id: 'method', label: 'Metodología', required: true, placeholder: 'Capitalización de rentas, comparables…' }],
      onSubmit: async (v) => { p.valuations = [...(p.valuations || []), { date: v.date, valueC: C(v.value), source: v.source, method: v.method, by: st.userId }]; await Store.put('projects', p); await U.log('Registró avalúo', `${p.name} · ${U.fmtPlain(C(v.value))}`); } }); });

  /* ---------- Aportaciones (global) ---------- */
  let aFilter = 'abiertas', aLimit = 150;
  U.act('aMore', () => { aLimit += 300; U.render(); });
  U.view('aportaciones', {
    title: 'Aportaciones',
    render() {
      const all = Store.where('holdings', (h) => h.status === 'formalizada' || h.status === 'reservada').filter((h) => !fProj || h.projectId === fProj).flatMap((h) => K.hsum(h).rows.map((r) => ({ ...r, investorId: h.investorId, projectId: h.projectId })));
      const rows = all.filter((r) => aFilter === 'todas' || (aFilter === 'abiertas' ? r.balanceC > 0 : r.status === aFilter)).sort((a, b) => a.due.localeCompare(b.due));
      const review = Store.where('payments', (p) => p.status === 'en_revision');
      const tot = (f) => MC.sum(all.filter(f), (r) => r.balanceC);
      return `<div class="grid g4 mb">${U.kpi('Total comprometido', fmt(MC.sum(all, (r) => r.amountC)))}${U.kpi('Total abonado', fmt(MC.sum(all, (r) => r.paidC)))}${U.kpi('Saldo pendiente', fmt(tot(() => true)))}${U.kpi('Saldo vencido', fmt(tot((r) => r.status === 'Vencido')))}</div>
      ${review.length ? `<div class="card mb"><h3>Comprobantes en revisión <span class="small mut">No cuentan como pagados hasta conciliar</span></h3>${U.table([{ h: 'Fecha', f: (p) => fdate(p.date) }, { h: 'Inversionista', f: (p) => esc(U.invName(p.investorId)) }, { h: 'Referencia', f: (p) => esc(p.ref) }, { h: 'Importe', n: 1, f: (p) => fmt(p.amountC) }, { h: '', f: (p) => `<button class="btn sm pri" data-act="reconcilePay" data-id="${esc(p.id)}">Conciliar</button> <button class="btn sm ghost" data-act="rejectPay" data-id="${esc(p.id)}">Rechazar</button>` }], review)}</div>` : ''}
      <div class="card"><h3><span class="row">${sel('fProj', projOpts(), fProj)}${sel('aFilter', [['abiertas', 'Con saldo'], ['Vencido', 'Vencidas'], ['Próximo a vencer', 'Próximas a vencer'], ['Parcialmente pagado', 'Parciales'], ['En revisión', 'En revisión'], ['Liquidado', 'Liquidadas'], ['todas', 'Todas']], aFilter)}</span>
        <span class="row"><button class="btn sm" data-act="aportXlsx">Excel</button><button class="btn sm" data-act="payHistory">Depósitos registrados</button><button class="btn pri sm" data-act="regPay">Registrar depósito</button></span></h3>
      ${U.table([{ h: 'Vence', f: (r) => fdate(r.due) + (r.status === 'Vencido' ? `<div class="small" style="color:var(--bad)">${MC.daysBetween(r.due, MC.today())} días de atraso</div>` : '') }, { h: 'Inversionista', f: (r) => esc(U.invName(r.investorId)) }, { h: 'Proyecto', f: (r) => esc(U.projName(r.projectId)) }, { h: 'Concepto', f: (r) => esc(r.kind) }, { h: 'Importe', n: 1, f: (r) => fmt(r.amountC) }, { h: 'Abonado', n: 1, f: (r) => fmt(r.paidC) }, { h: 'Saldo', n: 1, f: (r) => fmt(r.balanceC) }, { h: 'Estado', f: (r) => tag(r.status) }], rows.slice(0, aLimit), { cls: 'scroll', empty: 'Sin aportaciones en este filtro' })}${rows.length > aLimit ? `<div class="row mt"><span class="small mut">Mostrando ${aLimit} de ${rows.length}</span><button class="btn sm" data-act="aMore">Mostrar más</button></div>` : ''}</div>`;
    },
  });
  U.act('chg_aFilter', (el) => { aFilter = el.value; U.render(); });
  U.act('aportXlsx', () => { const rows = Store.where('holdings', (h) => h.status === 'formalizada').flatMap((h) => K.hsum(h).rows.map((r) => ({ ...r, investorId: h.investorId, projectId: h.projectId })));
    U.xlsx('Aportaciones.xlsx', [{ name: 'Cobranza', cols: [{ h: 'Vence', x: (r) => r.due }, { h: 'Inversionista', x: (r) => U.invName(r.investorId) }, { h: 'Proyecto', x: (r) => U.projName(r.projectId) }, { h: 'Concepto', x: (r) => r.kind }, { h: 'Importe', x: (r) => r.amountC / 100 }, { h: 'Abonado', x: (r) => r.paidC / 100 }, { h: 'Saldo', x: (r) => r.balanceC / 100 }, { h: 'Estado', x: (r) => r.status }], rows }]); });
  U.act('regPay', () => {
    requireInternal();
    U.form({ title: 'Registrar depósito de inversionista', intro: '<p class="small mut">Se aplica a las cuotas abiertas más antiguas (o a la que elijas). Un depósito puede cubrir varias cuotas; el excedente queda como saldo a favor.</p>',
      fields: [{ id: 'inv', label: 'Inversionista', type: 'select', options: Store.all('investors').sort((a, b) => a.name.localeCompare(b.name)).map((i) => [i.id, i.name]) }, { id: 'proj', label: 'Proyecto', type: 'select', options: [['', 'Cualquiera (más antiguas primero)'], ...Store.all('projects').map((p) => [p.id, p.name])] },
        { id: 'amount', label: 'Importe (MXN)', type: 'number', step: '0.01', required: true }, { id: 'date', label: 'Fecha valor', type: 'date', value: MC.today(), required: true }, { id: 'ref', label: 'Referencia bancaria', required: true }, { id: 'status', label: 'Estado', type: 'select', options: U.canOperate() ? [['conciliado', 'Conciliado contra banco'], ['en_revision', 'En revisión']] : [['en_revision', 'En revisión (lo concilia un director)']] }],
      onSubmit: async (v) => {
        if (Store.where('payments', (p) => p.investorId === v.inv && p.ref === v.ref && p.amountC === C(v.amount) && p.date === v.date && p.status !== 'revertido').length) throw new Error('Ya existe un depósito con la misma referencia, fecha e importe');
        const open = K.holdingsOf(v.inv).filter((h) => !v.proj || h.projectId === v.proj).flatMap((h) => K.hsum(h).rows);
        const pay = await Store.put('payments', { investorId: v.inv, date: v.date, amountC: C(v.amount), status: v.status, ref: v.ref, source: 'Registro administrativo', by: st.userId });
        const ap = MC.applyPayment(pay.amountC, open);
        for (const a of ap.allocations) await Store.put('allocations', { paymentId: pay.id, installmentId: a.installmentId, amountC: a.amountC, investorId: v.inv }, { silent: true });
        if (ap.creditC) { pay.creditC = ap.creditC; await Store.put('payments', pay); }
        await U.log('Registró depósito', `${U.invName(v.inv)} · ${U.fmtPlain(pay.amountC)} · ${v.ref} · ${ap.allocations.length} cuota(s)${ap.creditC ? ' · saldo a favor ' + U.fmtPlain(ap.creditC) : ''}`);
        U.toast(ap.creditC ? `Aplicado. Excedente sin aplicar: ${U.fmtPlain(ap.creditC)}` : 'Depósito aplicado');
      } });
  });
  U.act('reconcilePay', async (el) => { U.requireOperate(); const p = Store.get('payments', el.dataset.id); p.status = 'conciliado'; p.reconciledBy = st.userId; await Store.put('payments', p); await U.log('Concilió comprobante', `${U.invName(p.investorId)} · ${U.fmtPlain(p.amountC)}`); U.toast('Conciliado: ahora cuenta como pagado'); });
  U.act('rejectPay', async (el) => { U.requireOperate(); const p = Store.get('payments', el.dataset.id); p.status = 'revertido'; p.note = 'Rechazado en revisión'; await Store.put('payments', p); await U.log('Rechazó comprobante', `${U.invName(p.investorId)} · ${U.fmtPlain(p.amountC)}`); });
  U.act('payHistory', () => {
    const list = Store.all('payments').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60);
    U.modal(`<h2>Depósitos registrados</h2><p class="small mut">Una devolución bancaria revierte el depósito y reabre el saldo de las cuotas. Las correcciones se hacen con movimientos compensatorios, nunca borrando.</p>${U.table([{ h: 'Fecha', f: (p) => fdate(p.date) }, { h: 'Inversionista', f: (p) => esc(U.invName(p.investorId)) }, { h: 'Importe', n: 1, f: (p) => fmt(p.amountC) }, { h: 'Estado', f: (p) => tag(p.status) }, { h: '', f: (p) => p.status === 'conciliado' ? `<button class="btn sm ghost" data-act="reversePay" data-id="${esc(p.id)}">Devolución</button>` : '' }], list, { cls: 'scroll' })}<div class="row mt" style="justify-content:flex-end"><button class="btn" data-act="close">Cerrar</button></div>`);
  });
  U.act('reversePay', async (el) => { U.requireOperate(); const p = Store.get('payments', el.dataset.id); p.status = 'revertido'; p.note = 'Devolución bancaria ' + MC.today(); await Store.put('payments', p); await U.log('Devolución bancaria', `${U.invName(p.investorId)} · ${U.fmtPlain(p.amountC)} · saldo reabierto`); U.close(); U.toast('Devolución registrada; el saldo se reabrió'); });

  /* ---------- Rentas y contratos ---------- */
  function rentRollCard(pid) {
    const leases = Store.where('leases', (l) => !pid || l.propertyId === pid); const p = pid && Store.get('projects', pid);
    const rr = pid ? K.rentRoll(pid) : null;
    return `${rr ? `<div class="grid g4 mb">${U.kpi('Ocupación física', pct(rr.physicalOcc), `${rr.leasedM2} de ${rr.gla} m²`)}${U.kpi('Renta promedio', fmt(rr.avgRentM2C, 1) + '/m²')}${U.kpi('Concentración', rr.concentration ? pct(rr.concentration.pct) : '—', rr.concentration ? esc(rr.concentration.tenant) : '')}${U.kpi('Vigencia ponderada (WALT)', rr.waltYears.toFixed(1) + ' años')}
      ${U.kpi('Ingreso mensual', fmt(rr.monthlyC))}${U.kpi('Ingreso anual', fmt(rr.annualC))}${U.kpi('Depósitos en garantía', fmt(rr.depositsHeldC), 'Separados de ingresos operativos')}${U.kpi('Ocupación económica', '<span class="tag warn">Pendiente</span>', 'Falta renta de mercado de áreas vacías')}</div>` : ''}
    <div class="card"><h3>Rent roll ${p ? '· ' + esc(p.name) : ''}<button class="btn sm pri" data-act="addLease" data-id="${esc(pid || '')}">Nuevo contrato</button></h3>
    ${U.table([...(pid ? [] : [{ h: 'Inmueble', f: (l) => esc(U.projName(l.propertyId)) }]), { h: 'Inquilino', f: (l) => `<b>${esc(l.tenant)}</b><div class="small mut">${esc(l.legal || '')} · ${esc(l.use || '')}</div>` }, { h: 'm²', n: 1, f: (l) => l.areaM2.toLocaleString('es-MX') }, { h: 'Renta base', n: 1, f: (l) => fmt(l.rentC) }, { h: '$/m²', n: 1, f: (l) => fmt(Math.round(l.rentC / l.areaM2)) }, { h: 'Mantenimiento', n: 1, f: (l) => fmt(l.maintC) },
      { h: 'Total + IVA', n: 1, f: (l) => fmt(Math.round((l.rentC + l.maintC) * 1.16)) }, { h: 'Garantía', n: 1, f: (l) => fmt(l.depositC) }, { h: 'Vigencia', f: (l) => `${fdate(l.start)} → ${fdate(l.end)}${l.forcedEnd ? `<div class="small mut">Forzoso hasta ${fdate(l.forcedEnd)}</div>` : ''}${MC.daysBetween(MC.today(), l.end) <= 180 ? `<div class="small" style="color:var(--warn)">Vence en ${MC.daysBetween(MC.today(), l.end)} días</div>` : ''}` },
      { h: 'Incremento', f: (l) => esc(l.increaseType === 'INPC' ? 'INPC (mes ' + l.increaseMonth + ')' : `${l.increasePct}% fijo`) + ` <button class="btn sm ghost" data-act="calcInc" data-id="${esc(l.id)}">Calcular</button>` }], leases, { cls: 'scroll' })}</div>`;
  }
  U.view('contratos', { title: 'Rentas y contratos', render() {
    const ps = Store.all('projects'); const alerts = ps.flatMap((p) => K.rentRoll(p.id).alerts.map((a) => ({ ...a, project: p.name })));
    return `${alerts.length ? `<div class="card mb"><h3>Vencimientos y renovaciones (alertas a 180, 90, 60 y 30 días)</h3>${U.table([{ h: 'Inmueble', f: (a) => esc(a.project) }, { h: 'Inquilino', f: (a) => esc(a.tenant) }, { h: 'Vence', f: (a) => fdate(a.end) }, { h: 'Días', n: 1, f: (a) => a.days }, { h: 'Alerta', f: (a) => tag(a.bucket <= 60 ? 'Vencido' : 'Próximo a vencer').replace(/>[^<]+</, `>${a.bucket} días<`) }], alerts)}</div>` : ''}${rentRollCard('')}`; } });
  U.act('addLease', (el) => { requireInternal();
    U.form({ title: 'Nuevo contrato de arrendamiento', fields: [{ id: 'pid', label: 'Inmueble', type: 'select', options: Store.all('projects').map((p) => [p.id, p.name]), value: el.dataset.id }, { id: 'tenant', label: 'Nombre comercial', required: true }, { id: 'legal', label: 'Razón social' }, { id: 'use', label: 'Giro' },
      { id: 'area', label: 'Superficie (m²)', type: 'number', required: true }, { id: 'rent', label: 'Renta base mensual', type: 'number', step: '0.01', required: true }, { id: 'maint', label: 'Mantenimiento mensual', type: 'number', step: '0.01', value: 0 }, { id: 'deposit', label: 'Depósito en garantía', type: 'number', step: '0.01', value: 0 },
      { id: 'start', label: 'Inicio', type: 'date', required: true }, { id: 'end', label: 'Terminación', type: 'date', required: true }, { id: 'forced', label: 'Periodo forzoso (meses)', type: 'number' }, { id: 'grace', label: 'Meses de gracia', type: 'number', value: 0 },
      { id: 'incType', label: 'Tipo de incremento', type: 'select', options: ['INPC', 'Porcentaje fijo', 'Porcentaje variable', 'Condición especial'] }, { id: 'incPct', label: 'Porcentaje (si aplica)', type: 'number', step: '0.01' }, { id: 'incMonth', label: 'Mes de incremento (01-12)' }, { id: 'cap', label: 'Tope de incremento (%)', type: 'number', step: '0.01' }, { id: 'exit', label: 'Cláusulas de salida y garantías', type: 'textarea', full: true }],
      onSubmit: async (v) => { if (v.end <= v.start) throw new Error('La terminación debe ser posterior al inicio'); await Store.put('leases', { propertyId: v.pid, tenant: v.tenant, legal: v.legal, use: v.use, areaM2: v.area, rentC: C(v.rent), maintC: C(v.maint || 0), depositC: C(v.deposit || 0), start: v.start, end: v.end, forcedMonths: v.forced, graceMonths: v.grace, increaseType: v.incType, increasePct: v.incPct, increaseMonth: v.incMonth, capPct: v.cap, exitClauses: v.exit, status: 'vigente' });
        await U.log('Alta de contrato', `${v.tenant} · ${U.projName(v.pid)}`); U.toast('Contrato registrado'); } }); });
  U.act('calcInc', (el) => { const l = Store.get('leases', el.dataset.id);
    U.form({ title: 'Calcular incremento · ' + l.tenant, intro: '<p class="small mut">Si falta el índice aplicable, el cálculo queda pendiente de revisión: no se inventa.</p>', fields: l.increaseType === 'INPC' ? [{ id: 'base', label: 'INPC mes base', type: 'number', step: 'any' }, { id: 'nw', label: 'INPC mes aplicable', type: 'number', step: 'any' }, { id: 'cap', label: 'Tope (%)', type: 'number', step: 'any', value: l.capPct }] : [{ id: 'pct', label: 'Porcentaje', type: 'number', step: 'any', value: l.increasePct }],
      submit: 'Calcular', onSubmit: (v) => { const r = l.increaseType === 'INPC' ? MC.inpcIncrease(l.rentC, v.base, v.nw, v.cap) : { pending: v.pct == null, pct: v.pct, newRentC: Math.round(l.rentC * (1 + (v.pct || 0) / 100)) };
        document.getElementById('mferr').innerHTML = r.pending ? `<span class="tag warn">Pendiente de revisión</span> ${esc(r.reason || 'Falta porcentaje')}` : `<span style="color:var(--ok)">Incremento ${r.pct.toFixed(4)}%${r.capped ? ' (topado)' : ''} → nueva renta ${U.fmtPlain(r.newRentC)}</span>`; return false; } }); });

  /* ---------- Gastos ---------- */
  function expensesCard(pid) {
    const ex = Store.where('expenses', (e) => !pid || e.projectId === pid).sort((a, b) => b.date.localeCompare(a.date));
    const ym = MC.today().slice(0, 7); const byCat = {};
    ex.filter((e) => e.date.startsWith(ym)).forEach((e) => { const k = e.category; byCat[k] = byCat[k] || { real: 0, budget: 0 }; byCat[k].real += e.amountC; byCat[k].budget += e.budgetMonthlyC || 0; });
    const kinds = { adquisicion: 'Gastos de adquisición', opex: 'Operativo', capex: 'Inversión de capital', financiero: 'Obligación financiera', corporativo: 'Corporativo MY CAPITAL' };
    return `<div class="grid g2 mb"><div class="card"><h3>Presupuesto vs real · ${fper(ym)}</h3>${Object.keys(byCat).length ? U.bars(Object.entries(byCat).map(([k, v]) => ({ label: `${k}${v.budget ? ` · ppto ${U.fmtPlain(v.budget, false)}` : ''}`, valueHtml: fmt(v.real) + (v.budget && v.real > v.budget ? ` <span class="tag bad">+${pct(((v.real - v.budget) / v.budget) * 100, 0)}</span>` : ''), pct: v.budget ? (v.real / v.budget) * 100 : 100, color: v.budget && v.real > v.budget ? 'var(--bad)' : '' }))) : '<p class="mut">Sin gastos este mes</p>'}</div>
      <div class="card"><h3>Separación</h3><div class="list">${Object.entries(kinds).map(([k, l]) => `<div><span>${l}</span><b>${fmt(MC.sum(ex.filter((e) => (e.kind || 'opex') === k), (e) => e.amountC))}</b></div>`).join('')}</div><p class="small mut">Las comisiones de administración de MY CAPITAL se marcan como intercompañía para no duplicarlas en el portal de socios.</p></div></div>
    <div class="card"><h3>Movimientos <span class="row"><button class="btn sm" data-act="expXlsx">Excel</button><button class="btn sm pri" data-act="addExp" data-id="${esc(pid || '')}">Registrar gasto</button></span></h3>${U.table([{ h: 'Fecha', f: (e) => fdate(e.date) }, ...(pid ? [] : [{ h: 'Proyecto', f: (e) => esc(U.projName(e.projectId)) }]), { h: 'Categoría', f: (e) => esc(e.category) + (e.intercompany ? ' <span class="tag info">Intercompañía</span>' : '') }, { h: 'Proveedor', f: (e) => esc(e.supplier) }, { h: 'Importe', n: 1, f: (e) => fmt(e.amountC) }, { h: 'IVA', n: 1, f: (e) => fmt(e.ivaC) }, { h: 'Autorizó', f: (e) => e.approvedBy ? esc(U.userName(e.approvedBy)) : (U.canOperate() ? `<button class="btn sm gold" data-act="approveExp" data-id="${esc(e.id)}">Autorizar</button>` : tag('Pendiente')) }, { h: 'Pago', f: (e) => tag(e.status) }], ex, { cls: 'scroll' })}</div>`;
  }
  U.view('gastos', { title: 'Gastos', render: () => `<div class="row mb">${sel('fProj', projOpts(), fProj)}</div>` + expensesCard(fProj) });
  U.act('expXlsx', () => U.xlsx('Gastos.xlsx', [{ name: 'Gastos', cols: [{ h: 'Fecha', x: (e) => e.date }, { h: 'Proyecto', x: (e) => U.projName(e.projectId) }, { h: 'Categoría', x: (e) => e.category }, { h: 'Tipo', x: (e) => e.kind }, { h: 'Proveedor', x: (e) => e.supplier }, { h: 'Importe', x: (e) => e.amountC / 100 }, { h: 'IVA', x: (e) => e.ivaC / 100 }, { h: 'Presupuesto mensual', x: (e) => (e.budgetMonthlyC || 0) / 100 }, { h: 'Estado', x: (e) => e.status }], rows: Store.all('expenses') }]));
  U.act('approveExp', async (el) => { U.requireOperate(); const e = Store.get('expenses', el.dataset.id); if (U.dual() && e.preparedBy === st.userId) throw new Error('Quien captura el gasto no puede autorizarlo'); e.approvedBy = st.userId; await Store.put('expenses', e); await U.log('Autorizó gasto', `${U.projName(e.projectId)} · ${e.category} · ${U.fmtPlain(e.amountC)}`); U.toast('Gasto autorizado'); });
  U.act('addExp', (el) => { requireInternal();
    const CATS = ['Predial', 'Seguros', 'Mantenimiento', 'Seguridad', 'Limpieza', 'Electricidad', 'Agua', 'Reparaciones', 'Administración', 'Honorarios legales', 'Honorarios contables', 'Comisiones fiduciarias', 'Gastos bancarios', 'Remodelaciones', 'Gastos extraordinarios', 'Reservas', 'Impuestos', 'Servicio de deuda'];
    U.form({ title: 'Registrar gasto', fields: [{ id: 'pid', label: 'Proyecto', type: 'select', options: Store.all('projects').map((p) => [p.id, p.name]), value: el.dataset.id }, { id: 'date', label: 'Fecha', type: 'date', value: MC.today(), required: true }, { id: 'category', label: 'Categoría', type: 'select', options: CATS }, { id: 'kind', label: 'Clasificación', type: 'select', options: [['opex', 'Operativo'], ['capex', 'Inversión de capital'], ['financiero', 'Obligación financiera'], ['corporativo', 'Corporativo MY CAPITAL']] },
      { id: 'supplier', label: 'Proveedor', required: true }, { id: 'amount', label: 'Importe sin IVA', type: 'number', step: '0.01', required: true }, { id: 'iva', label: 'IVA', type: 'number', step: '0.01' }, { id: 'budget', label: 'Presupuesto mensual de la categoría', type: 'number', step: '0.01' }, { id: 'status', label: 'Estado de pago', type: 'select', options: ['Por pagar', 'Pagado'] }, { id: 'intercompany', label: '¿Es comisión de MY CAPITAL?', type: 'select', options: [['', 'No'], ['1', 'Sí (intercompañía)']] }, { id: 'desc', label: 'Descripción', full: true, help: 'La ven los inversionistas de esta plaza: no pongas nombres de inversionistas.' }],
      onSubmit: async (v) => { const e = await Store.put('expenses', { projectId: v.pid, date: v.date, category: v.category, kind: v.kind, supplier: v.supplier, amountC: C(v.amount), ivaC: C(v.iva == null ? v.amount * 0.16 : v.iva), budgetMonthlyC: v.budget ? C(v.budget) : 0, status: v.status, intercompany: !!v.intercompany, desc: v.desc, preparedBy: st.userId, approvedBy: U.dual() ? null : st.userId });
        await U.log('Registró gasto', `${U.projName(v.pid)} · ${v.category} · ${U.fmtPlain(e.amountC)}`); U.toast(U.dual() ? 'Gasto registrado (pendiente de autorización)' : 'Gasto registrado'); } }); });

  /* ---------- Conciliación bancaria ---------- */
  let preview = null;
  U.view('conciliacion', {
    title: 'Conciliación',
    render() {
      const imports = Store.all('imports').sort((a, b) => b.at.localeCompare(a.at));
      const unid = Store.where('banktx', (b) => b.status === 'Sin identificar');
      return `<div class="card mb"><h3>Importar estado de cuenta</h3><div class="grid g3"><label class="fl"><span>Cuenta</span><select class="sel" id="bkAcc">${Store.all('projects').map((p) => `<option value="${esc(p.id)}">${esc(p.name)} · ${esc(p.bank || '')}</option>`).join('')}</select></label>
        <label class="fl"><span>Archivo CSV o Excel</span><input class="inp" type="file" id="bkFile" accept=".csv,.txt,.xlsx,.xls"></label><div class="row" style="align-items:end"><button class="btn" data-act="bkSample">Usar archivo de ejemplo</button></div></div>
        <p class="small mut">El archivo original se conserva sin modificar. Antes de importar verás la vista previa. Reimportar el mismo archivo no duplica movimientos. PDF: pendiente (etapa 3).</p></div>
      ${preview ? previewCard() : ''}
      <div class="grid g2"><div class="card"><h3>Movimientos sin identificar <span class="small mut">${unid.length}</span></h3>${U.table([{ h: 'Fecha', f: (b) => fdate(b.date) }, { h: 'Descripción', f: (b) => esc(b.desc) + `<div class="small mut">${esc(b.ref)}</div>` }, { h: 'Importe', n: 1, f: (b) => fmt(b.amountC, 1) }, { h: '', f: (b) => `<button class="btn sm" data-act="assignTx" data-id="${esc(b.id)}">Asignar</button>` }], unid)}</div>
      <div class="card"><h3>Historial de importaciones</h3>${U.table([{ h: 'Fecha', f: (i) => fdate(i.at.slice(0, 10)) }, { h: 'Archivo', f: (i) => esc(i.filename) + (i.assetId ? ` · <a href="/_blob/${esc(i.assetId)}" target="_blank" rel="noopener">original</a>` : '') }, { h: 'Nuevos', n: 1, f: (i) => i.added }, { h: 'Duplicados omitidos', n: 1, f: (i) => i.dupes }], imports)}</div></div>`;
    },
    bind() { const f = document.getElementById('bkFile'); f && f.addEventListener('change', async () => { const file = f.files[0]; if (!file) return;
      let text; if (/\.xlsx?$/i.test(file.name)) { await U.loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'); const wb = XLSX.read(await file.arrayBuffer()); text = XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]]); } else text = await file.text();
      buildPreview(text, file.name, file); }); },
  });
  function buildPreview(text, filename, file) {
    const acc = document.getElementById('bkAcc').value;
    const norm = MC.normalizeStatement(MC.parseCSV(text), acc);
    const existing = new Set(Store.all('banktx').map((b) => b.fingerprint));
    const ctx = { openInstallments: K.openInstallments(), leases: Store.where('leases', (l) => l.propertyId === acc) };
    preview = { acc, filename, file, issues: norm.issues, items: norm.items.map((it) => ({ ...it, dup: existing.has(it.fingerprint), cls: MC.classify(it, ctx) })) };
    U.render();
  }
  function previewCard() {
    const ok = preview.items.filter((i) => !i.dup && !i.problems.length), dup = preview.items.filter((i) => i.dup), bad = preview.items.filter((i) => i.problems.length);
    return `<div class="card mb"><h3>Vista previa · ${esc(preview.filename)} <span class="row"><span class="tag ok">${ok.length} nuevos</span><span class="tag">${dup.length} ya importados</span><span class="tag bad">${bad.length} con inconsistencias</span></span></h3>
      ${preview.issues.map((i) => `<div class="pend mb">${esc(i)}</div>`).join('')}
      ${U.table([{ h: 'Línea', n: 1, f: (i) => i.line }, { h: 'Fecha', f: (i) => fdate(i.date) }, { h: 'Descripción', f: (i) => esc(i.desc) + `<div class="small mut">${esc(i.ref)}</div>` }, { h: 'Importe', n: 1, f: (i) => fmt(i.amountC, 1) },
        { h: 'Clasificación propuesta', f: (i) => i.dup ? tag('Duplicado') : i.problems.length ? `<span class="tag bad">${esc(i.problems.join(', '))}</span>` : i.cls.best ? `${esc(i.cls.best.label)} ${i.cls.ambiguous ? '<span class="tag warn">Revisar</span>' : `<span class="tag ok">${Math.round(i.cls.best.score * 100)}%</span>`}` : '<span class="tag warn">Sin identificar</span>' }], preview.items, { cls: 'scroll' })}
      <div class="row mt" style="justify-content:flex-end"><button class="btn ghost" data-act="bkCancel">Descartar</button><button class="btn pri" data-act="bkImport" ${ok.length ? '' : 'disabled'}>Importar ${ok.length} movimientos</button></div></div>`;
  }
  U.act('bkSample', () => buildPreview(window.SAMPLE_CSV(), 'estado-ejemplo.csv', null));
  U.act('bkCancel', () => { preview = null; U.render(); });
  U.act('bkImport', async () => {
    U.requireOperate(); const pv = preview; let assetId = null;
    const assets = window.claude && (await window.claude.use('assets').catch(() => null)); if (pv.file && assets) try { assetId = (await assets.upload(pv.file)).id; } catch (e) { console.warn(e); }
    const imp = await Store.put('imports', { at: new Date().toISOString(), filename: pv.filename, account: pv.acc, by: st.userId, assetId, added: 0, dupes: 0 });
    const existing = new Set(Store.all('banktx').map((b) => b.fingerprint)); let added = 0, dupes = 0;
    for (const it of pv.items) {
      if (it.problems.length) continue; if (existing.has(it.fingerprint)) { dupes++; continue; }
      const best = it.cls.best; const auto = best && !it.cls.ambiguous;
      await Store.put('banktx', { id: 'bt_' + it.fingerprint, fingerprint: it.fingerprint, account: pv.acc, date: it.date, desc: it.desc, ref: it.ref, amountC: it.amountC, importId: imp.id, line: it.line, class: auto ? best.type : null, suggestion: best ? best.label : null, targetId: auto ? best.targetId : null, status: auto && best.type !== 'aportacion' ? 'Identificado' : 'Sin identificar' }, { silent: true });
      existing.add(it.fingerprint); added++;
    }
    imp.added = added; imp.dupes = dupes; await Store.put('imports', imp);
    await U.log('Importó estado de cuenta', `${pv.filename} · ${added} nuevos · ${dupes} duplicados omitidos`);
    preview = null; U.toast(`Importados ${added}; omitidos ${dupes} ya existentes`); U.render();
  });
  U.act('assignTx', (el) => { U.requireOperate(); const b = Store.get('banktx', el.dataset.id); const open = K.openInstallments();
    U.form({ title: 'Asignar movimiento', intro: `<p>${fdate(b.date)} · ${esc(b.desc)} · <b>${U.fmtPlain(b.amountC)}</b>${b.suggestion ? `<br><span class="small mut">Sugerencia: ${esc(b.suggestion)}</span>` : ''}</p>`,
      fields: [{ id: 'type', label: 'Tipo', type: 'select', options: [['aportacion', 'Aportación de inversionista'], ['renta', 'Pago de renta'], ['garantia', 'Depósito en garantía (restringido)'], ['gasto', 'Gasto'], ['otro', 'Otro']] }, { id: 'inv', label: 'Inversionista (si es aportación)', type: 'select', options: [['', '—'], ...Store.all('investors').map((i) => [i.id, i.name])] }, { id: 'note', label: 'Nota', full: true }],
      onSubmit: async (v) => {
        if (v.type === 'aportacion') { if (!v.inv) throw new Error('Elige el inversionista');
          const pay = await Store.put('payments', { investorId: v.inv, date: b.date, amountC: b.amountC, status: 'conciliado', ref: b.ref || b.desc, source: 'Estado de cuenta', bankTxId: b.id });
          const ap = MC.applyPayment(b.amountC, K.holdingsOf(v.inv).flatMap((h) => K.hsum(h).rows)); for (const a of ap.allocations) await Store.put('allocations', { paymentId: pay.id, installmentId: a.installmentId, amountC: a.amountC, investorId: v.inv }, { silent: true });
          if (ap.creditC) { pay.creditC = ap.creditC; await Store.put('payments', pay); } }
        Object.assign(b, { class: v.type, status: 'Identificado', note: v.note, assignedBy: st.userId }); await Store.put('banktx', b); await U.log('Asignó movimiento bancario', `${U.fmtPlain(b.amountC)} → ${v.type}`); U.toast('Movimiento conciliado'); } }); });

  /* ---------- Cierre mensual ---------- */
  let cProj = '', cPer = '';
  U.view('cierre', {
    title: 'Cierre mensual',
    render() {
      const ps = Store.all('projects').filter((p) => K.rentRoll(p.id).monthlyC > 0 || Store.where('closings', (c) => c.projectId === p.id).length);
      if (!cProj && ps[0]) cProj = ps[0].id; if (!cPer) cPer = MC.addMonths(MC.today(), -1).slice(0, 7);
      const p = Store.get('projects', cProj); if (!p) return '<div class="card empty">No hay proyectos en operación</div>';
      const cl = Store.get('closings', `cl_${cProj}_${cPer}`);
      const hist = Store.where('closings', (c) => c.projectId === cProj).sort((a, b) => b.period.localeCompare(a.period));
      const head = `<div class="row mb">${sel('cProj', ps.map((x) => [x.id, x.name]), cProj)}<input class="inp" type="month" value="${cPer}" data-chg="cPer" style="width:auto"></div>`;
      const body = cl ? closingView(cl, p) : closingDraft(p, cPer);
      return head + body + `<div class="card mt"><h3>Cierres anteriores</h3>${U.table([{ h: 'Periodo', f: (c) => fper(c.period) }, { h: 'Disponible', n: 1, f: (c) => fmt(c.distributableC) }, { h: 'Preparó', f: (c) => esc(U.userName(c.preparedBy)) }, { h: 'Autorizó', f: (c) => esc(U.userName(c.approvedBy)) }, { h: 'Estado', f: (c) => tag(c.status) }], hist.map((c) => ({ ...c, _id: c.period })), { click: 'pickPer' })}</div>`;
    },
  });
  U.act('chg_cProj', (el) => { cProj = el.value; U.render(); });
  U.act('chg_cPer', (el) => { cPer = el.value; el.blur(); U.render(); });
  U.act('pickPer', (el) => { cPer = el.dataset.id; U.render(); });
  const STEPS = ['Conciliar bancos', 'Confirmar ingresos', 'Confirmar gastos', 'Revisar rentas pendientes', 'Separar depósitos de garantía', 'Revisar impuestos', 'Revisar reservas', 'Revisar retenciones individuales'];
  function closingDraft(p, per) {
    const rents = K.rentRoll(p.id, per + '-28').monthlyC + MC.sum(Store.where('leases', (l) => l.propertyId === p.id), (l) => l.maintC || 0);
    const exp = MC.sum(Store.where('expenses', (e) => e.projectId === p.id && e.date.startsWith(per) && e.status === 'Pagado'), (e) => e.amountC);
    const rights = MC.economicRights(p, Store.all('holdings'), per + '-28'); const own = (p.ownUnits || 0) * (100 / p.totalUnits);
    const v = MC.validateRights(rights, own ? [{ pct: own, reason: 'Participación propia de MY CAPITAL' }] : []);
    return `<div class="grid g2"><div class="card"><h3>Preparar cierre de ${fper(per)}</h3><form id="clf" class="grid" style="gap:10px">
      ${[['rents', 'Rentas y mantenimiento cobrados', rents], ['guarantee', 'Depósitos de garantía recibidos', 0], ['expenses', 'Gastos pagados', exp], ['bankEnd', 'Saldo bancario final (del estado de cuenta)', rents - exp], ['reserve', 'Reserva aprobada', Math.round(rents * 0.04)], ['taxes', 'Impuestos por pagar', 0]].map(([k, l, d]) => `<label class="fl"><span>${l}</span><input class="inp" type="number" step="0.01" id="cl_${k}" value="${(d / 100).toFixed(2)}"></label>`).join('')}
      <div class="grid g2 small">${STEPS.map((s, i) => `<label class="row" style="gap:6px"><input type="checkbox" id="ck${i}"> ${s}</label>`).join('')}</div>
      ${v.ok ? '' : `<div class="pend" style="border-color:var(--bad)">${esc(v.reason)}</div>`}
      ${U.canOperate() ? '<button class="btn pri" type="submit">Calcular y preparar</button>' : '<div class="pend">El cierre lo prepara un director.</div>'}</form></div>
      <div class="card"><h3>Derechos económicos vigentes</h3>${U.table([{ h: 'Titular', f: (r) => esc(U.invName(r.investorId)) }, { h: 'Derecho', n: 1, f: (r) => pct(r.econPct, 4) }], rights)}<p class="small mut">${own ? `Participación propia de MY CAPITAL: ${pct(own, 2)} (explicada). ` : ''}Suma identificada: ${pct(v.totalPct, 4)}.</p></div></div>`;
  }
  U.views.cierre.bind = () => { const f = document.getElementById('clf'); if (!f) return; f.addEventListener('submit', async (e) => {
    e.preventDefault(); try { U.requireOperate();
      const val = (k) => C(+document.getElementById('cl_' + k).value || 0); const p = Store.get('projects', cProj);
      const checks = STEPS.map((_, i) => document.getElementById('ck' + i).checked); if (checks.some((c) => !c)) throw new Error('Completa todos los pasos de la lista antes de preparar el cierre');
      const rights = MC.economicRights(p, Store.all('holdings'), cPer + '-28'); const own = (p.ownUnits || 0) * (100 / p.totalUnits);
      const v = MC.validateRights(rights, own ? [{ pct: own }] : []); if (!v.ok) throw new Error(v.reason);
      const c = MC.closing({ bankEndC: val('bankEnd'), guaranteeDepositsC: val('guarantee'), reserveC: val('reserve'), taxesC: val('taxes') });
      const id = `cl_${cProj}_${cPer}`;
      await Store.put('closings', { id, projectId: cProj, period: cPer, rentsC: val('rents'), guaranteeC: val('guarantee'), expensesC: val('expenses'), bankEndC: val('bankEnd'), reserveC: val('reserve'), taxesC: val('taxes'), distributableC: c.distributableC, lines: c.lines, status: 'Pendiente de autorización', preparedBy: st.userId, checklist: checks });
      // la parte de MY CAPITAL (propia) se calcula pero se registra como línea de tesorería
      for (const ln of MC.distribute(c.distributableC, rights)) await Store.put('distlines', { id: `${id}_${ln.investorId}`, closingId: id, projectId: cProj, period: cPer, investorId: ln.investorId, econPct: ln.econPct, grossC: ln.grossC, withholdingC: 0, netC: ln.netC, approval: 'Pendiente de autorización', payments: [] }, { silent: true });
      await U.log('Preparó cierre mensual', `${p.name} · ${cPer} · disponible ${U.fmtPlain(c.distributableC)}`); U.toast(U.dual() ? 'Cierre preparado. Requiere autorización de otro director.' : 'Cierre preparado. Ya lo puedes autorizar.');
    } catch (err) { U.toast(err.message, true); } }); };
  function closingView(cl, p) {
    const lines = Store.where('distlines', (l) => l.closingId === cl.id).sort((a, b) => b.netC - a.netC);
    const calc = cl.lines || MC.closing({ bankEndC: cl.bankEndC, guaranteeDepositsC: cl.guaranteeC, reserveC: cl.reserveC, taxesC: cl.taxesC }).lines;
    const canAp = MC.canApprove(cl, st.userId, { dual: U.dual() });
    const totPaid = MC.sum(lines, (l) => MC.distPaymentStatus(l).paidC);
    return `<div class="grid g2 w"><div class="card"><h3>Cierre ${fper(cl.period)} ${tag(cl.status)}</h3>
      <div class="list" style="background:var(--soft);border-radius:12px;padding:4px 14px">${[['Rentas cobradas', cl.rentsC], ['Depósitos de garantía recibidos', cl.guaranteeC], ['Gastos pagados', -cl.expensesC]].filter((x) => x[1] != null).map(([l, v]) => `<div><span>${esc(l)}</span><b>${fmt(v, 1)}</b></div>`).join('')}
        ${calc.map(([l, v], k) => `<div style="${k === 0 ? 'border-top:2px solid var(--line)' : ''}"><span>${esc(l)}</span><b>${fmt(v, 1)}</b></div>`).join('')}
        <div style="border-top:2px solid var(--ink)"><span><b>Flujo disponible para distribuir</b></span><b style="color:var(--gold2)">${fmt(cl.distributableC, 1)}</b></div></div>
      <div class="list mt small"><div><span>Preparó</span><b>${esc(U.userName(cl.preparedBy))}</b></div><div><span>Autorizó</span><b>${esc(U.userName(cl.approvedBy))}</b></div><div><span>Pagado a inversionistas</span><b>${fmt(totPaid)}</b></div><div><span>Saldo bancario restante estimado</span><b>${fmt(cl.bankEndC - totPaid)}</b></div></div>
      ${cl.status === 'Pendiente de autorización' ? `<div class="row mt">${!U.canOperate() ? '<div class="pend">Pendiente de que lo autorice un director.</div>' : canAp.ok ? `<button class="btn gold" data-act="approveCl" data-id="${esc(cl.id)}">Autorizar distribución</button><button class="btn ghost" data-act="rejectCl" data-id="${esc(cl.id)}">Rechazar</button>` : `<div class="pend">${esc(canAp.reason)}. Lo tiene que autorizar otro director.</div>`}</div>` : ''}
      <p class="small mut">El cierre financiero del inmueble está separado del estado de pago de las distribuciones: calcular o autorizar no significa pagado.</p></div>
      <div class="card"><h3>Distribución por inversionista <button class="btn sm" data-act="payInstr" data-id="${esc(cl.id)}" ${cl.status === 'Autorizado' ? '' : 'disabled'}>Instrucciones de pago</button></h3>${U.table([{ h: 'Titular', f: (l) => esc(U.invName(l.investorId)) + (l.revalidate ? `<div class="small" style="color:var(--warn)">Revalidar: ${esc(l.revalidate)}</div>` : '') }, { h: 'Derecho', n: 1, f: (l) => pct(l.econPct, 2) }, { h: 'Aprobada', n: 1, f: (l) => fmt(l.netC, 1) }, { h: 'Recibida', n: 1, f: (l) => fmt(MC.distPaymentStatus(l).paidC, 1) }, { h: 'Pendiente', n: 1, f: (l) => fmt(MC.distPaymentStatus(l).pendingC, 1) }, { h: 'Estado', f: (l) => tag(MC.distPaymentStatus(l).status) },
        { h: '', f: (l) => l.approval === 'Aprobada' && MC.distPaymentStatus(l).pendingC > 0 ? `<button class="btn sm" data-act="payDist" data-id="${esc(l.id)}">Registrar pago</button>` : '' }], lines, { cls: 'scroll' })}</div></div>`;
  }
  U.act('approveCl', async (el) => { U.requireOperate(); const cl = Store.get('closings', el.dataset.id); const chk = MC.canApprove(cl, st.userId, { dual: U.dual() }); if (!chk.ok) throw new Error(chk.reason);
    cl.status = 'Autorizado'; cl.approvedBy = st.userId; cl.approvedAt = new Date().toISOString(); await Store.put('closings', cl);
    for (const l of Store.where('distlines', (l) => l.closingId === cl.id)) { l.approval = 'Aprobada'; l.revalidate = null; await Store.put('distlines', l, { silent: true }); }
    await U.log('Autorizó cierre', `${U.projName(cl.projectId)} · ${cl.period} · ${U.fmtPlain(cl.distributableC)}`); U.toast('Distribución autorizada. Aún no está pagada.'); U.render(); });
  U.act('rejectCl', async (el) => { const cl = Store.get('closings', el.dataset.id); cl.status = 'Rechazado'; await Store.put('closings', cl); for (const l of Store.where('distlines', (l) => l.closingId === cl.id)) { l.approval = 'Rechazada'; await Store.put('distlines', l, { silent: true }); } await U.log('Rechazó cierre', cl.id); U.render(); });
  U.act('payDist', (el) => { U.requireOperate(); const l = Store.get('distlines', el.dataset.id); const s = MC.distPaymentStatus(l);
    U.form({ title: 'Registrar pago efectivamente realizado', intro: `<p>${esc(U.invName(l.investorId))} · Aprobada ${U.fmtPlain(s.approvedC)} · Pendiente <b>${U.fmtPlain(s.pendingC)}</b></p><p class="small mut">La app no ejecuta transferencias: solo registra pagos ya realizados en el banco.</p>`, fields: [{ id: 'amount', label: 'Importe pagado', type: 'number', step: '0.01', value: s.pendingC / 100, required: true }, { id: 'date', label: 'Fecha', type: 'date', value: MC.today(), required: true }, { id: 'ref', label: 'Referencia SPEI', required: true }],
      onSubmit: async (v) => { if (C(v.amount) > s.pendingC) throw new Error('El pago excede el saldo pendiente'); l.payments = [...(l.payments || []), { date: v.date, amountC: C(v.amount), ref: v.ref, by: st.userId }]; await Store.put('distlines', l); await U.log('Registró pago de distribución', `${U.invName(l.investorId)} · ${U.fmtPlain(C(v.amount))} · ${v.ref}`); U.toast(`Pago registrado. Pendiente: ${U.fmtPlain(MC.distPaymentStatus(l).pendingC)}`); } }); });
  U.act('payInstr', async (el) => { const lines = Store.where('distlines', (l) => l.closingId === el.dataset.id && l.approval === 'Aprobada');
    await U.xlsx(`Instrucciones de pago ${el.dataset.id}.xlsx`, [{ name: 'Instrucciones', cols: [{ h: 'Beneficiario', x: (l) => U.invName(l.investorId) }, { h: 'Cuenta autorizada', x: (l) => (Store.get('investors', l.investorId) || {}).bank || '' }, { h: 'Importe', x: (l) => MC.distPaymentStatus(l).pendingC / 100 }, { h: 'Concepto', x: (l) => `Distribución ${l.period} ${U.projName(l.projectId)}` }], rows: lines.filter((l) => MC.distPaymentStatus(l).pendingC > 0) }]); });

  /* ---------- CRM ---------- */
  let crmQ = '', crmStatus = '';
  const CRM_ST = ['Prospecto nuevo', 'Contactado', 'Información enviada', 'Interesado', 'En negociación', 'Apartado solicitado', 'Documentación pendiente', 'Formalizado', 'Inversionista activo', 'Sin interés actualmente', 'Seguimiento futuro'];
  const CRM_PRESETS = [['Enviados', (c) => (c.sentProjects || []).length], ['Respondieron', (c) => c.responded], ['Interesados', (c) => ['Interesado', 'En negociación', 'Apartado solicitado'].includes(c.status)], ['Más de $5 M', (c) => c.capacityC > C(5e6)], ['Para nueva oportunidad', (c) => !['Sin interés actualmente'].includes(c.status) && c.capacityC >= C(2e6)]];
  let crmPreset = -1;
  U.view('crm', {
    title: 'CRM comercial',
    render() {
      let list = Store.all('crm').filter((c) => (!crmStatus || c.status === crmStatus) && (!crmQ || (c.name + c.owner + c.referredBy + c.preferences).toLowerCase().includes(crmQ.toLowerCase())));
      if (crmPreset >= 0) list = list.filter(CRM_PRESETS[crmPreset][1]);
      const funnel = CRM_ST.map((s) => [s, Store.where('crm', (c) => c.status === s).length]).filter((x) => x[1]);
      return `<div class="card mb"><h3>Preguntas rápidas</h3><div class="row">${CRM_PRESETS.map(([l], i) => `<button class="chip" data-act="crmPreset" data-i="${i}" style="${crmPreset === i ? 'border-color:var(--gold);color:var(--gold2)' : ''}">${l}</button>`).join('')}${crmPreset >= 0 ? '<button class="chip" data-act="crmPreset" data-i="-1">Quitar filtro</button>' : ''}</div><div class="row mt small">${funnel.map(([s, n]) => `<span class="tag">${esc(s)}: ${n}</span>`).join('')}</div></div>
      <div class="card"><h3><span class="row"><input class="inp" placeholder="Buscar" value="${esc(crmQ)}" data-chg="crmQ" style="width:200px">${sel('crmStatus', [['', 'Todos los estados'], ...CRM_ST.map((s) => [s, s])], crmStatus)}</span><button class="btn pri sm" data-act="editCrm">Nuevo prospecto</button></h3>
      ${U.table([{ h: 'Prospecto', f: (c) => `<b>${esc(c.name)}</b>${c.source === 'Página web' ? ' <span class="tag" style="background:#EAF4EE;color:#2F7D4F">Página web</span>' : ''}<div class="small mut">${esc(c.phone || c.email || '')}${c.referredBy ? ` · Referido por ${esc(c.referredBy)}` : ''}</div>${c.webAnswers ? `<div class="small mut">${['monto', 'plazo', 'cuando', 'experiencia'].map((k) => c.webAnswers[k]).filter(Boolean).map(esc).join(' · ')}${c.webAnswers.mensaje ? ` · “${esc(c.webAnswers.mensaje.slice(0, 80))}”` : ''}</div>` : ''}` }, { h: 'Responsable', f: (c) => esc(c.owner) }, { h: 'Cat.', f: (c) => esc(c.category || '') }, { h: 'Capacidad', n: 1, f: (c) => (c.capacityC ? fmt(c.capacityC) : '—') }, { h: 'Proyectos enviados', f: (c) => (c.sentProjects || []).map((p) => esc(U.projName(p))).join(', ') || '—' }, { h: 'Respondió', f: (c) => (c.responded ? 'Sí' : 'No') }, { h: 'Próximo seguimiento', f: (c) => fdate(c.nextFollowUp) }, { h: 'Estado', f: (c) => tag(c.status) }, { h: 'Oportunidades', f: (c) => { const x = U.webAccessOf && U.webAccessOf(c.id); return `<button class="btn sm" data-act="crmAccess" data-id="${esc(c.id)}">${x ? (x.views ? 'Liga · la vio' : 'Liga · enviada') : 'Liga privada'}</button>`; } }], list.map((c) => ({ ...c, _id: c.id })), { click: 'editCrm', cls: 'scroll' })}</div>`;
    },
  });
  U.act('crmPreset', (el) => { crmPreset = +el.dataset.i; U.render(); });
  U.act('chg_crmQ', (el) => { crmQ = el.value; U.render(); });
  U.act('chg_crmStatus', (el) => { crmStatus = el.value; U.render(); });
  U.act('editCrm', (el) => { const c = el.dataset.id ? Store.get('crm', el.dataset.id) : { status: 'Prospecto nuevo', sentProjects: [] };
    U.form({ title: el.dataset.id ? c.name : 'Nuevo prospecto', fields: [{ id: 'name', label: 'Nombre', value: c.name, required: true }, { id: 'phone', label: 'Teléfono', value: c.phone }, { id: 'email', label: 'Correo', value: c.email }, { id: 'owner', label: 'Responsable', value: c.owner || U.me().name }, { id: 'referredBy', label: 'Referido por', value: c.referredBy },
      { id: 'cap', label: 'Capacidad de inversión estimada', type: 'number', value: c.capacityC ? c.capacityC / 100 : '' }, { id: 'status', label: 'Estado', type: 'select', options: CRM_ST, value: c.status }, { id: 'sent', label: 'Proyecto enviado (agregar)', type: 'select', options: [['', '—'], ...Store.all('projects').map((p) => [p.id, p.name])] }, { id: 'responded', label: '¿Respondió?', type: 'select', options: [['', 'No'], ['1', 'Sí']], value: c.responded ? '1' : '' },
      { id: 'interest', label: 'Monto de interés', type: 'number', value: c.interestC ? c.interestC / 100 : '' }, { id: 'next', label: 'Próximo seguimiento', type: 'date', value: c.nextFollowUp }, { id: 'pref', label: 'Preferencias', value: c.preferences }, { id: 'obj', label: 'Objeciones', value: c.objections, full: true }, { id: 'notes', label: 'Notas internas', type: 'textarea', value: c.notes, full: true }],
      onSubmit: async (v) => { Object.assign(c, { name: v.name, phone: v.phone, email: v.email, owner: v.owner, referredBy: v.referredBy, capacityC: C(v.cap || 0), status: v.status, responded: !!v.responded, interestC: C(v.interest || 0), nextFollowUp: v.next, preferences: v.pref, objections: v.obj, notes: v.notes });
        if (v.sent && !c.sentProjects.includes(v.sent)) c.sentProjects = [...c.sentProjects, v.sent]; c.contactDate = c.contactDate || MC.today(); await Store.put('crm', c); await U.log('CRM', `${v.name} → ${v.status}`); } }); });

  /* ---------- Oportunidades (administración) ---------- */
  U.view('opsadmin', {
    title: 'Oportunidades',
    render() {
      const opps = Store.all('opps');
      return `<div class="row mb"><span class="sp"></span><button class="btn pri sm" data-act="newOpp">Publicar oportunidad</button></div>` + opps.map((o) => {
        const ev = Store.where('oppEvents', (e) => e.oppId === o.id); const cnt = (t) => new Set(ev.filter((e) => e.type === t).map((e) => e.investorId)).size;
        const recipients = o.audience === 'todos' ? Store.all('investors').length : (o.audienceIds || []).length;
        const p = Store.get('projects', o.projectId); const ct = U.K.cap(p);
        return `<div class="card mb"><h3>${esc(o.name)} ${tag(o.status)}<span class="row"><button class="btn sm" data-act="toggleOpp" data-id="${esc(o.id)}">${o.status === 'Publicada' ? 'Pausar' : 'Publicar'}</button></span></h3>
          <div class="grid g4 mb">${U.kpi('Recibieron', String(recipients), o.audience === 'todos' ? 'Todos los inversionistas autorizados' : 'Perfiles seleccionados')}${U.kpi('Abrieron', String(cnt('abrió')), 'Cuando existe evidencia')}${U.kpi('Mostraron interés', String(cnt('me_interesa')))}${U.kpi('Solicitaron apartado', String(cnt('apartado')), `${ct.reserved} pts reservados · ${ct.available} disponibles`)}</div>
          ${U.table([{ h: 'Inversionista', f: (e) => esc(U.invName(e.investorId)) }, { h: 'Acción', f: (e) => esc({ abrió: 'Abrió', me_interesa: 'Me interesa', simulación: 'Simuló', apartado: 'Solicitó apartado', info: 'Pidió información', asesor: 'Contactar asesor' }[e.type] || e.type) + (e.amountC ? ` · ${U.fmtPlain(e.amountC)}` : '') + (e.note ? `<div class="small mut">${esc(e.note)}</div>` : '') }, { h: 'Fecha', f: (e) => fdate(String(e.at).slice(0, 10)) }], ev.sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 15))}</div>`;
      }).join('') || '<div class="card empty">Sin oportunidades</div>';
    },
  });
  U.act('toggleOpp', async (el) => { U.requireOperate(); const o = Store.get('opps', el.dataset.id); const first = o.status !== 'Publicada' && !o.everPublished; o.status = o.status === 'Publicada' ? 'Pausada' : 'Publicada'; if (o.status === 'Publicada') o.everPublished = true; await Store.put('opps', o); await U.log('Oportunidad ' + o.status.toLowerCase(), o.name); if (first) U.toast('Publicada. A los inversionistas les llega el aviso.'); });
  U.act('newOpp', () => U.requireOperate() || U.form({ title: 'Publicar oportunidad', fields: [{ id: 'pid', label: 'Proyecto', type: 'select', options: Store.all('projects').map((p) => [p.id, p.name]) }, { id: 'headline', label: 'Frase principal', required: true, full: true }, { id: 'yield', label: 'Rendimiento proyectado (%)', type: 'number', step: '0.1', required: true }, { id: 'rent', label: 'Renta mensual', type: 'number' }, { id: 'exp', label: 'Gastos mensuales', type: 'number' },
    { id: 'aud', label: 'Audiencia', type: 'select', options: [['todos', 'Todos los inversionistas autorizados'], ['sel', 'Solo socios (ejemplo de perfil)']] }, { id: 'schedule', label: 'Calendario de aportaciones', full: true }, { id: 'risks', label: 'Riesgos (uno por línea)', type: 'textarea', full: true }],
    onSubmit: async (v) => { const p = Store.get('projects', v.pid); await Store.put('opps', { id: 'o_' + p.id.replace(/^p_/, '') + '_' + Date.now().toString(36), projectId: p.id, name: p.name, status: 'Publicada', audience: v.aud === 'todos' ? 'todos' : 'sel', audienceIds: v.aud === 'sel' ? Store.where('investors', (i) => i.partner).map((i) => i.id) : [], headline: v.headline, priceC: p.acquisitionC, totalInvestmentC: p.acquisitionC + MC.sum(Object.values(p.acqCosts || {})), monthlyRentC: C(v.rent || 0), expensesMonthlyC: C(v.exp || 0), projectedYieldPct: v.yield, rentStartLabel: fdate(p.rentStart), risks: (v.risks || '').split('\n').filter(Boolean), schedule: v.schedule, publishedAt: MC.today() });
      await U.log('Publicó oportunidad', p.name); U.toast('Oportunidad publicada'); } }));
})();

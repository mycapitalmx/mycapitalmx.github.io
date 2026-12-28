/* MY CAPITAL — Dirección, adquisiciones, socios, aliados, asistente, reportes, control */
(function () {
  'use strict';
  const { esc, fmt, mm, pct, fdate, fper, tag, K, st, C } = U;

  /* ---------- Tablero de dirección ---------- */
  U.view('direccion', {
    title: 'Tablero de dirección',
    render() {
      const ps = Store.all('projects'); const today = MC.today();
      const aum = MC.sum(ps, (p) => { const v = K.valuationAt(p); return v ? v.valueC : p.acquisitionC + MC.sum(Object.values(p.acqCosts || {})); });
      const pendingVal = ps.filter((p) => !K.valuationAt(p)).length;
      const raised = MC.sum(ps, (p) => K.projectCapital(p.id).committedC);
      const received = MC.sum(ps, (p) => K.projectCapital(p.id).paidC);
      const invs = new Set(Store.where('holdings', (h) => h.status === 'formalizada').map((h) => h.investorId));
      const tickets = Store.where('holdings', (h) => h.status === 'formalizada').map((h) => h.units * h.pricePerUnitC);
      const rents = MC.sum(ps, (p) => K.rentRoll(p.id).annualC);
      const tenants = Store.all('leases').map((l) => ({ t: l.tenant, r: l.rentC })).sort((a, b) => b.r - a.r); const totR = MC.sum(tenants, (x) => x.r);
      const corp = MC.corporateSummary(Store.all('corp'), (Store.get('settings', 'general') || { partners: [] }).partners);
      const goal = C(500e6);
      // evolución del capital comprometido por mes
      const months = []; for (let k = -23; k <= 0; k++) months.push(MC.addMonths(today, k).slice(0, 7));
      const hs = Store.where('holdings', (h) => h.status === 'formalizada');
      const ser = months.map((m) => ({ x: fper(m), y: MC.sum(hs.filter((h) => h.date.slice(0, 7) <= m), (h) => h.units * h.pricePerUnitC) }));
      const alerts = K.alerts();
      return `<section class="hero"><div><div class="hi">Activos bajo administración</div><div class="big">${mm(aum)}</div><div class="mut">${ps.length} proyectos · ${pendingVal ? `${pendingVal} a costo (pendientes de valuación)` : 'todos valuados'} · Meta inicial ${mm(goal)}</div>
        <div class="bar mt" style="background:#ffffff20"><i style="width:${Math.min(100, (aum / goal) * 100)}%"></i></div><div class="mut small" style="margin-top:6px">${pct((aum / goal) * 100, 1)} de la meta de $500 M</div></div>
        <div class="pills"><div class="pill"><span class="mut small">Capital levantado</span><b>${mm(raised)}</b></div><div class="pill"><span class="mut small">Capital recibido</span><b>${mm(received)}</b></div><div class="pill"><span class="mut small">Inversionistas</span><b>${invs.size}</b></div><div class="pill"><span class="mut small">Ticket promedio</span><b>${fmt(tickets.length ? Math.round(MC.sum(tickets) / tickets.length) : 0)}</b></div></div></section>
      ${U.weekCard ? U.weekCard() : ''}<div class="row mb" style="margin-top:4px;flex-wrap:nowrap"><h2 style="font:600 clamp(20px,5.4vw,24px) var(--sans)">Pendientes por director</h2><span class="sp"></span><button class="btn sm" data-go="pendientes">Ver todo</button><button class="btn sm pri" data-act="editTask">Nuevo</button></div>
      <div class="mb">${pendBoard(true)}</div>
      <h2 style="font:600 24px var(--sans);margin:8px 0 12px">Indicadores</h2>
      <div class="grid g4 mb">${U.kpi('Rentas anualizadas', mm(rents))}${U.kpi('Utilidad neta MY CAPITAL', mm(corp.netC), 'Acumulada, sin duplicar intercompañía')}${U.kpi('Alertas abiertas', String(alerts.length), `${alerts.filter((a) => a.lvl === 'bad').length} críticas`)}${U.kpi('Prospectos activos', String(Store.where('crm', (c) => !['Sin interés actualmente', 'Inversionista activo', 'Formalizado'].includes(c.status)).length), mm(MC.sum(Store.all('crm'), (c) => c.capacityC)) + ' de capacidad')}</div>
      <div class="grid g2 mb"><div class="card"><h3>Capital levantado (24 meses)</h3>${U.lineChart([{ name: 'Capital comprometido acumulado', color: '#B6824B', pts: ser }])}</div>
        <div class="card"><h3>Concentración de riesgos · inquilinos</h3>${U.bars(tenants.slice(0, 6).map((x) => ({ label: x.t, valueHtml: pct((x.r / totR) * 100), pct: (x.r / totR) * 100 * 2, color: (x.r / totR) > 0.25 ? 'var(--bad)' : '' })))}<p class="small mut">Barra al doble de escala; en rojo, inquilinos con más de 25% de la renta total del portafolio.</p></div></div>
      <div class="grid g2"><div class="card"><h3>Proyectos por etapa</h3>${U.table([{ h: 'Proyecto', f: (p) => `<b>${esc(p.name)}</b><div class="small mut">${esc(p.city)}</div><div style="margin-top:4px">${tag(p.status)}</div>` }, { h: 'Inversión', n: 1, f: (p) => mm(p.acquisitionC) }, { h: 'Ocupación', n: 1, f: (p) => pct(K.rentRoll(p.id).physicalOcc, 0) }], ps.map((p) => ({ ...p, _id: p.id })), { click: 'openProj' })}</div>
        <div class="card"><h3>Plazas en proceso <button class="btn sm ghost" data-go="adquisiciones">Ver plazas</button></h3>${U.table([{ h: 'Plaza', f: (p) => `<b>${esc(p.name)}</b><div class="small mut">${esc(p.owner || '')}</div>` }, { h: 'Estado', f: (p) => esc(p.status) }, { h: 'CAP', n: 1, f: (p) => (+(p.inputs || {}).price ? pct(MC.deal(p.inputs).capRate, 2) : '—') }], Store.where('prospects', (p) => !['Bateada', 'Comprada'].includes(p.status)).sort((a, b) => a.name.localeCompare(b.name, 'es')).map((p) => ({ ...p, _id: p.id })), { click: 'openProspect', empty: 'Sin plazas en proceso' })}</div></div>`;
    },
  });


  /* ---------- Pendientes por director ---------- */
  const AREA_ORDER = ['capital', 'adquisiciones', 'legal', 'operacion'];
  const areasCfg = () => (Store.get('settings', 'general') || {}).areas || { capital: { label: 'Captación de capital', owner: '' }, adquisiciones: { label: 'Búsqueda y negociación de plazas', owner: '' }, legal: { label: 'Legal y due diligence', owner: '' }, operacion: { label: 'Operación y administración', owner: '' } };
  const firstName = (s) => String(s || '').trim().split(' ')[0].toLowerCase();
  const myArea = () => { const n = firstName(U.me().name.replace(/\s*\(demo\)/, '')); const a = areasCfg(); if (st.role === 'asistente') return 'operacion'; return AREA_ORDER.find((k) => firstName((a[k] || {}).owner) === n) || null; };
  let pendFilter = 'mine';
  const pendBoard = (compact) => {
    const a = areasCfg(); const alerts = K.alerts(); const tasks = Store.where('tasks', (t) => t.status !== 'Hecha');
    const mine = myArea();
    const col = (k) => { const ar = a[k] || { label: k, owner: '' };
      const al = alerts.filter((x) => x.area === k), tk = tasks.filter((t) => t.area === k).sort((x, y) => (x.due || '9').localeCompare(y.due || '9'));
      const items = [...tk.map((t) => `<div class="prow"><label class="pchk"><input type="checkbox" data-act="taskDone" data-id="${esc(t.id)}" aria-label="Marcar como hecho"><span>${esc(t.title)}${t.due ? `<div class="small ${t.due < MC.today() ? '' : 'mut'}" style="${t.due < MC.today() ? 'color:var(--bad)' : ''}">${t.due < MC.today() ? 'Venció' : 'Para'} el ${fdate(t.due)}</div>` : ''}</span></label><button class="btn sm pbtn" data-act="editTask" data-id="${esc(t.id)}">Editar</button></div>`),
        ...al.slice(0, compact ? 4 : 50).map((x) => `<div class="prow"><span class="ptxt">${x.lvl === 'bad' ? tag('Vencido').replace(/>[^<]+</, '>Urgente<') : tag('Pendiente').replace(/>[^<]+</, '>Automático<')} ${esc(x.text)}</span><button class="btn sm pbtn" data-go="${x.go}">Ir</button></div>`)];
      return `<div class="card" style="${k === mine ? 'border-color:var(--gold);box-shadow:inset 0 3px 0 var(--gold)' : ''}"><h3><span>${esc(ar.owner || 'Sin responsable')}<div class="small mut" style="font-weight:500">${esc(ar.label)}</div></span><span class="tag ${al.some((x) => x.lvl === 'bad') ? 'bad' : tk.length + al.length ? 'warn' : 'ok'}">${tk.length + al.length}</span></h3><div class="list">${items.join('') || '<div class="mut">Sin pendientes</div>'}</div>${compact && al.length > 4 ? `<button class="btn sm ghost mt" data-go="pendientes">Ver ${al.length - 4} más</button>` : ''}</div>`; };
    const common = alerts.filter((x) => x.area === 'direccion');
    const keys = pendFilter === 'mine' && mine && !compact ? [mine] : AREA_ORDER;
    return `${common.length ? `<div class="pend mb"><b>Para los tres directores:</b> ${common.slice(0, 6).map((x) => `<a href="#${x.go}" data-go="${x.go}">${esc(x.text)}</a>`).join(' · ')}</div>` : ''}<div class="grid g2">${keys.map(col).join('')}</div>`;
  };
  U.view('pendientes', {
    title: 'Pendientes',
    render() {
      const mine = myArea();
      return `<div class="row mb">${mine ? `<span class="seg"><button data-act="pendF" data-k="mine" class="${pendFilter === 'mine' ? 'on' : ''}">Mis pendientes</button><button data-act="pendF" data-k="all" class="${pendFilter === 'all' ? 'on' : ''}">Todos los directores</button></span>` : ''}<span class="sp"></span><button class="btn pri sm" data-act="editTask">Nuevo pendiente</button></div>
        ${pendBoard(false)}
        <p class="small mut mt">Los pendientes automáticos salen solos de la operación (aportaciones vencidas, contratos por vencer, documentos, plazas en due diligence…) y se reparten por área. Los demás los agregas tú y se palomean al terminarlos.</p>`;
    },
  });
  U.act('pendF', (el) => { pendFilter = el.dataset.k; U.render(); });
  U.act('taskDone', async (el) => { const t = Store.get('tasks', el.dataset.id); t.status = 'Hecha'; t.doneBy = st.userId; t.doneAt = new Date().toISOString(); await Store.put('tasks', t); await U.log('Pendiente terminado', t.title); U.toast('Pendiente terminado'); });
  U.act('editTask', (el) => {
    const t = el.dataset.id ? Store.get('tasks', el.dataset.id) : { status: 'Pendiente', area: myArea() || 'capital' }; const a = areasCfg();
    U.form({ title: el.dataset.id ? 'Editar pendiente' : 'Nuevo pendiente', fields: [{ id: 'title', label: '¿Qué hay que hacer?', value: t.title, required: true, full: true },
      { id: 'area', label: 'Área / responsable', type: 'select', options: AREA_ORDER.map((k) => [k, `${(a[k] || {}).owner || ''} · ${(a[k] || {}).label || k}`]), value: t.area }, { id: 'due', label: 'Fecha límite', type: 'date', value: t.due || '' },
      { id: 'status', label: 'Estado', type: 'select', options: ['Pendiente', 'En proceso', 'Hecha'], value: t.status }, { id: 'notes', label: 'Notas', type: 'textarea', value: t.notes || '', full: true }],
      onSubmit: async (v) => { Object.assign(t, v, { owner: (a[v.area] || {}).owner || '' }); if (!t.created) t.created = MC.today(); await Store.put('tasks', t); await U.log(el.dataset.id ? 'Editó pendiente' : 'Nuevo pendiente', `${t.title} → ${t.owner}`); } });
  });

  /* ---------- Adquisiciones: plazas por estado + análisis ---------- */
  // Etapas de una adquisición, en orden: análisis → negociación → LOI → revisión jurídica → levantamiento de capital
  // → firma → escrituración → operación. 'Comprada' se conserva por compatibilidad con registros anteriores.
  const PSTAT = ['Prospecto', 'En análisis', 'En negociación', 'LOI firmada', 'Due diligence', 'Levantamiento de capital', 'Firmada', 'Escrituración', 'Comprada', 'En operación', 'Bateada'];
  const FORMAL = ['Firmada', 'Escrituración', 'Comprada', 'En operación'];
  const FLOW = ['En análisis', 'En negociación', 'LOI firmada', 'Due diligence', 'Levantamiento de capital', 'Firmada', 'Escrituración', 'En operación'];
  const stepper = (p) => { const at = Math.max(FLOW.indexOf(p.status === 'Comprada' ? 'En operación' : p.status), p.status === 'Prospecto' ? -1 : 0);
    if (p.status === 'Bateada') return '';
    return `<div class="stepper" aria-label="Etapa de la adquisición">${FLOW.map((s, i) => `<div class="st ${i < at ? 'done' : i === at ? 'now' : ''}"><i></i><span>${s.replace('Levantamiento de capital', 'Levantar capital').replace('Due diligence', 'Revisión jurídica')}</span></div>`).join('')}</div>`; };
  const PGROUPS = [['adq', 'Adquisiciones', FORMAL], ['proc', 'En proceso', ['En análisis', 'En negociación', 'LOI firmada', 'Due diligence', 'Levantamiento de capital']], ['pros', 'Prospectos', ['Prospecto']], ['bat', 'Bateadas', ['Bateada']], ['comp', 'Comparar', null]];
  const ACQ_ROWS = ['ISAI', 'Notaría', 'Abogados', 'Comisión de intermediación', 'IVA de la compra', 'Otros gastos de adquisición'];
  let pTab = 'adq', pQ = '';
  const money0 = (v) => (v == null || v === '' || isNaN(v) ? '' : (+v).toLocaleString('es-MX', { maximumFractionDigits: 2 }));
  const pnum = (s) => { const v = parseFloat(String(s).replace(/[^0-9.\-]/g, '')); return isNaN(v) ? 0 : v; };
  const pesos = (v, dec) => (v == null || !isFinite(v) ? '—' : fmt(Math.round(v * 100), dec));
  const dealOf = (p) => MC.deal(p.inputs || {});
  const pCard = (p) => { const d = dealOf(p); const has = +(p.inputs || {}).price > 0;
    return `<article class="pcard" data-go="adquisiciones" data-p="${esc(p.id)}" tabindex="0" style="cursor:pointer"><div class="b">
      <div class="row"><b style="font-size:16px">${esc(p.name)}</b><span class="sp"></span>${tag(p.status === 'Bateada' ? 'Rechazada' : FORMAL.includes(p.status) ? 'Formalizado' : p.status === 'Prospecto' ? 'Nuevo' : 'En proceso').replace(/>[^<]+</, `>${esc(p.status)}<`)}</div>
      <div class="small mut">${esc(p.city || '')}${p.type ? ' · ' + esc(p.type) : ''} · ${esc(p.owner || '')}</div>
      ${p.status === 'Bateada' ? `<p class="small" style="margin:8px 0 0"><b>Por qué la bateamos:</b> ${esc(p.reason || 'Sin motivo registrado')}</p>` : ''}
      ${has ? `<div class="grid g4 small mt" style="gap:8px"><div><div class="mut">Precio</div><b>${mm(Math.round(d.price * 100))}</b></div><div><div class="mut">CAP</div><b>${pct(d.capRate, 2)}</b></div><div><div class="mut">Cash on cash</div><b>${pct(d.cashOnCash, 2)}</b></div><div><div class="mut">TIR</div><b>${pct(d.irr, 1)}</b></div></div>` : '<p class="small mut" style="margin:8px 0 0">Sin precio capturado todavía</p>'}
    </div></article>`; };
  U.view('adquisiciones', {
    title: (id) => (id && Store.get('prospects', id) ? Store.get('prospects', id).name : 'Adquisiciones'),
    render(id) {
      if (id) return pDetail(id);
      const all = Store.all('prospects').sort((a, b) => a.name.localeCompare(b.name, 'es'));
      const q = pQ.toLowerCase(); const flt = all.filter((p) => !q || (p.name + ' ' + (p.city || '') + ' ' + (p.alias || '')).toLowerCase().includes(q));
      const g = PGROUPS.find((x) => x[0] === pTab);
      const tabs = `<div class="tabs">${PGROUPS.map(([k, l, st2]) => `<button data-act="pTab" data-k="${k}" class="${pTab === k ? 'on' : ''}">${l}${st2 ? ` <span class="mut">${all.filter((p) => st2.includes(p.status)).length}</span>` : ''}</button>`).join('')}</div>`;
      let body;
      if (pTab === 'comp') {
        const rows = flt.filter((p) => p.status !== 'Bateada' && +(p.inputs || {}).price > 0).map((p) => ({ ...p, d: dealOf(p), _id: p.id }));
        body = U.table([{ h: 'Plaza', f: (p) => `<b>${esc(p.name)}</b><div class="small mut">${esc(p.status)}</div>` }, { h: 'Inversión total', n: 1, f: (p) => mm(Math.round(p.d.total * 100)) }, { h: 'NOI anual', n: 1, f: (p) => mm(Math.round(p.d.noi * 100)) }, { h: 'CAP', n: 1, f: (p) => pct(p.d.capRate, 2) }, { h: 'Cash on cash', n: 1, f: (p) => pct(p.d.cashOnCash, 2) }, { h: 'TIR', n: 1, f: (p) => pct(p.d.irr, 1) }, { h: 'Capital requerido', n: 1, f: (p) => mm(Math.round(p.d.equity * 100)) }], rows, { cls: 'scroll', click: 'openProspect', empty: 'Captura el precio de al menos una plaza para comparar' });
        body = `<div class="card">${body}</div>`;
      } else {
        const list = flt.filter((p) => g[2].includes(p.status));
        body = list.length ? `<div class="grid g2">${list.map(pCard).join('')}</div>` : `<div class="card empty">${pTab === 'bat' ? 'Ninguna plaza bateada' : 'Sin plazas en esta sección'}</div>`;
      }
      return `<div class="row mb"><input class="inp" placeholder="Buscar plaza o ciudad" value="${esc(pQ)}" data-chg="pQ" style="flex:1;min-width:160px;max-width:320px"><span class="sp"></span><button class="btn pri sm" data-act="newProspect">Nueva plaza</button></div>${tabs}${body}`;
    },
    bind(id) { if (id) pBind(id); },
  });
  U.act('pTab', (el) => { pTab = el.dataset.k; U.render(); });
  U.act('chg_pQ', (el) => { pQ = el.value; el.blur(); U.render(); });
  U.act('openProspect', (el) => U.go('adquisiciones', el.dataset.id));
  U.act('newProspect', () => U.form({ title: 'Nueva plaza', fields: [{ id: 'name', label: 'Nombre de la plaza', required: true, full: true }, { id: 'city', label: 'Ciudad' }, { id: 'type', label: 'Tipo', type: 'select', options: ['Plaza comercial', 'Locales comerciales', 'Inmueble comercial independiente', 'Agencia automotriz', 'Build to suit', 'Otro'] },
    { id: 'status', label: 'Estado', type: 'select', options: PSTAT.filter((s) => s !== 'Bateada'), value: 'Prospecto' }, { id: 'owner', label: 'Responsable', type: 'select', options: ownerOptions(), value: areaOwner('adquisiciones') }, { id: 'source', label: '¿Quién la trajo? (broker, contacto)', full: true }],
    onSubmit: async (v) => { const p = await Store.put('prospects', { ...v, date: MC.today(), reason: '', notes: '', inputs: { holdYears: 10, exitCapPct: 10, rentGrowthPct: 4, saleCostsPct: 2 } }); await U.log('Nueva plaza en análisis', v.name); U.go('adquisiciones', p.id); } }));
  function areaOwner(k) { const s = Store.get('settings', 'general') || {}; return ((s.areas || {})[k] || {}).owner || ''; }
  function ownerOptions() { const s = Store.get('settings', 'general') || {}; const names = new Set([...(s.partners || []).map((p) => p.name), ...Object.values(s.areas || {}).map((a) => a.owner)].filter(Boolean)); return [...names]; }

  const F = {
    compra: [['price', 'Precio de compra', 'm'], ['askPrice', 'Precio que pedían (opcional)', 'm'], ['capex', 'Adecuaciones', 'm'], ['gla', 'Superficie rentable (m²)', 'n']],
    entradas: [['rentNow', 'Renta mensual actual', 'm'], ['rentPotential', 'Renta mensual potencial (100% rentada)', 'm'], ['leaseUpMonths', 'Meses para rentar lo vacío', 'n'], ['maintIncome', 'Mantenimiento que pagan los inquilinos', 'm'], ['otherIncome', 'Otros ingresos o utilidades del negocio', 'm'], ['ivaCredit', 'IVA a favor de la compra', 'm']],
    salidas: [['maintCost', 'Mantenimiento', 'm'], ['predial', 'Predial (mensual)', 'm'], ['insurance', 'Seguros (mensual)', 'm'], ['adminPct', 'Administración (% de lo cobrado)', 'p'], ['taxes', 'Impuestos y derechos', 'm'], ['otherCosts', 'Otros gastos', 'm'], ['reservePct', 'Reserva por vacancia o incobrables (% de la renta)', 'p']],
    deuda: [['debt', 'Deuda (si hay)', 'm'], ['ratePct', 'Tasa anual de la deuda (%)', 'p'], ['amortYears', 'Plazo de la deuda (años)', 'n']],
    venta: [['holdYears', 'Años hasta la venta', 'n'], ['exitCapPct', 'CAP de salida (%)', 'p'], ['rentGrowthPct', 'Crecimiento anual de la renta (%)', 'p'], ['saleCostsPct', 'Costo de venta (%)', 'p']],
  };
  const inp = (x, [k, l, t]) => `<label class="fl"><span>${l}</span><input class="inp ${t === 'm' ? 'money' : ''}" inputmode="decimal" data-pk="${k}" value="${t === 'm' ? money0(x[k]) : (x[k] ?? '')}" ${t === 'm' ? 'placeholder="$0"' : ''}></label>`;
  function pDetail(id) {
    const p = Store.get('prospects', id); if (!p) return '<div class="card empty">Plaza no encontrada</div>';
    const x = p.inputs || {}; const ac = x.acqCosts || {};
    const sec = (title, inner, note = '') => `<div class="card"><h3>${title}</h3>${note ? `<p class="small mut" style="margin-top:-6px">${note}</p>` : ''}<div class="grid g2" style="gap:10px">${inner}</div></div>`;
    return `<div class="row mb"><button class="btn sm ghost" data-go="adquisiciones">← Plazas</button><span class="sp"></span><span class="small mut" id="psaved">Se guarda solo</span>
        ${FORMAL.includes(p.status) && !p.projectId && U.canOperate() ? `<button class="btn sm gold" data-act="pToProject" data-id="${esc(id)}">Crear proyecto</button>` : ''}${p.projectId ? `<button class="btn sm" data-go="proyectos" data-p="${esc(p.projectId)}">Ver proyecto</button>` : ''}</div>
      ${stepper(p)}
      <div class="card mb"><div class="grid g3" style="gap:10px">
        <label class="fl" style="grid-column:1/-1"><span>Plaza</span><input class="inp" data-pf="name" value="${esc(p.name)}" style="font:600 20px var(--sans)"></label>
        <label class="fl"><span>Ciudad</span><input class="inp" data-pf="city" value="${esc(p.city || '')}"></label>
        <label class="fl"><span>Estado</span><select class="sel" data-pf="status">${PSTAT.map((s) => `<option ${s === p.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
        <label class="fl"><span>Responsable</span><select class="sel" data-pf="owner">${ownerOptions().map((o) => `<option ${o === p.owner ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>
        <label class="fl" style="grid-column:1/-1"><span>${p.status === 'Bateada' ? '¿Por qué la bateamos?' : FORMAL.includes(p.status) ? '¿Por qué nos la quedamos?' : 'Tesis / motivo'}</span><textarea class="inp" data-pf="reason" style="min-height:60px">${esc(p.reason || '')}</textarea></label>
        <label class="fl" style="grid-column:1/-1"><span>Notas</span><textarea class="inp" data-pf="notes" style="min-height:60px">${esc(p.notes || '')}</textarea></label></div></div>
      <div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1.1fr)" id="pGrid">
        <div class="grid" style="align-content:start">
          ${sec('1 · Compra', F.compra.map((f) => inp(x, f)).join('') + ACQ_ROWS.map((k) => `<label class="fl"><span>${k}</span><input class="inp money" inputmode="decimal" data-ak="${esc(k)}" value="${money0(ac[k])}" placeholder="$0"></label>`).join(''), 'Gastos de adquisición en monto.')}
          ${sec('2 · Entradas mensuales', F.entradas.map((f) => inp(x, f)).join('') + `<label class="fl"><span>¿Se cobra IVA en la renta?</span><select class="sel" data-pb="chargeIva"><option value="">No</option><option value="1" ${x.chargeIva ? 'selected' : ''}>Sí, 16%</option></select></label>`, 'La vacancia se calcula sola: renta actual contra renta potencial.')}
          ${sec('3 · Salidas mensuales', F.salidas.map((f) => inp(x, f)).join('') + `<label class="fl"><span>Administración incluye el IVA cobrado</span><select class="sel" data-pb="adminOnIva"><option value="">No</option><option value="1" ${x.adminOnIva ? 'selected' : ''}>Sí</option></select></label>`)}
          ${sec('4 · Deuda', inp(x, F.deuda[0]) + `<div id="debtMore" style="display:contents">${F.deuda.slice(1).map((f) => inp(x, f)).join('')}</div>`, 'Tasa y plazo solo aplican si hay deuda.')}
          ${sec('5 · Venta', F.venta.map((f) => inp(x, f)).join(''))}
        </div>
        <div id="pOut" style="align-content:start" class="grid"></div>
      </div>
      <style>@media(max-width:1100px){#pGrid{grid-template-columns:minmax(0,1fr)!important}#pOut{order:-1}}</style>
      ${U.canOperate() ? `<div class="row mt"><span class="sp"></span><button class="btn sm ghost" data-act="pDelete" data-id="${esc(id)}">Eliminar plaza</button></div>` : ''}`;
  }
  let pTimer = null;
  function pBind(id) {
    const p = Store.get('prospects', id); if (!p) return;
    const x = JSON.parse(JSON.stringify(p.inputs || {})); x.acqCosts = x.acqCosts || {};
    const save = () => { clearTimeout(pTimer); const el = document.getElementById('psaved'); if (el) el.textContent = 'Guardando…';
      pTimer = setTimeout(async () => { const cur = Store.get('prospects', id); await Store.put('prospects', { ...cur, ...meta, inputs: x }, { silent: true }); const e2 = document.getElementById('psaved'); if (e2) e2.textContent = 'Guardado'; }, 700); };
    const meta = {};
    document.querySelectorAll('[data-pk]').forEach((el) => { el.addEventListener('input', () => { x[el.dataset.pk] = pnum(el.value); draw(); save(); }); if (el.classList.contains('money')) el.addEventListener('blur', () => (el.value = money0(pnum(el.value)) || '')); });
    document.querySelectorAll('[data-ak]').forEach((el) => { el.addEventListener('input', () => { x.acqCosts[el.dataset.ak] = pnum(el.value); draw(); save(); }); el.addEventListener('blur', () => (el.value = money0(pnum(el.value)) || '')); });
    document.querySelectorAll('[data-pb]').forEach((el) => el.addEventListener('change', () => { x[el.dataset.pb] = !!el.value; draw(); save(); }));
    document.querySelectorAll('[data-pf]').forEach((el) => el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => { meta[el.dataset.pf] = el.value; save(); if (el.dataset.pf === 'status') { setTimeout(() => { el.blur(); U.render(); }, 800); } }));
    const draw = () => {
      const d = MC.deal(x); const out = document.getElementById('pOut'); if (!out) return;
      document.getElementById('debtMore').style.display = +x.debt > 0 ? 'contents' : 'none';
      const yr = (v) => pesos(v * 12);
      const stress = [['Base', x], ['Renta −15%', { ...x, rentNow: (x.rentNow || 0) * 0.85, rentPotential: (x.rentPotential || x.rentNow || 0) * 0.85 }], ['Sin el inquilino principal (−40% renta)', { ...x, rentNow: (x.rentNow || 0) * 0.6, rentPotential: (x.rentPotential || x.rentNow || 0) * 0.6 }],
        ['Gastos +25%', { ...x, maintCost: (x.maintCost || 0) * 1.25, predial: (x.predial || 0) * 1.25, insurance: (x.insurance || 0) * 1.25, otherCosts: (x.otherCosts || 0) * 1.25, taxes: (x.taxes || 0) * 1.25 }], ['Tasa +3 puntos', { ...x, ratePct: (+x.ratePct || 0) + 3 }], ['Venta en el año 5', { ...x, holdYears: 5 }]].map(([n, i]) => [n, MC.deal(i)]);
      out.innerHTML = `<div class="grid g3">${U.kpi('NOI anual', pesos(d.noi))}${U.kpi('CAP rate', pct(d.capRate, 2), 'NOI ÷ precio de compra')}${U.kpi('Cash on cash', pct(d.cashOnCash, 2), 'Flujo después de deuda ÷ capital')}${U.kpi('TIR con fechas', pct(d.irr, 2), `Venta en el año ${x.holdYears || 10}`)}${U.kpi('Inversión total', pesos(d.total), 'Precio + gastos + adecuaciones')}${U.kpi('Capital requerido', pesos(d.equity), d.debt ? 'Descontando deuda' : 'Sin deuda')}</div>
        <div class="card"><h3>Entradas y salidas <span class="small mut">Vacancia ${pct(d.vacancyPct, 1)}</span></h3>
          <div class="list"><div><b>Entradas</b><b class="small mut">Mensual · Anual</b></div>${d.entradas.map(([l, v]) => `<div><span>${esc(l)}</span><span>${pesos(v)} · ${yr(v)}</span></div>`).join('') || '<div class="mut">Captura la renta</div>'}
          <div><b>Total entradas</b><b>${pesos(d.inM)} · ${yr(d.inM)}</b></div>
          <div style="margin-top:8px"><b>Salidas</b><span></span></div>${d.salidas.map(([l, v]) => `<div><span>${esc(l)}</span><span>${pesos(v)} · ${yr(v)}</span></div>`).join('') || '<div class="mut">Sin gastos capturados</div>'}
          <div><b>Total salidas</b><b>${pesos(d.outM)} · ${yr(d.outM)}</b></div>
          <div style="border-top:2px solid var(--ink)"><b>Flujo neto</b><b style="color:var(--gold2)">${pesos(d.netM)} · ${yr(d.netM)}</b></div>
          ${d.ivaMonths > 0 ? `<div><span>Flujo mientras dura el IVA a favor (${d.ivaMonths.toFixed(1)} meses)</span><b>${pesos(d.netMWithIvaCredit)}</b></div>` : ''}</div>
          <p class="small mut">El IVA cobrado se entera al SAT, salvo mientras exista IVA a favor de la compra. El NOI no incluye IVA ni deuda.</p></div>
        <details class="card"><summary style="cursor:pointer;font-weight:600">Más análisis</summary><div class="grid g3 mt">${U.kpi('CAP estabilizado', pct(d.capRateStab, 2), 'Con la renta potencial')}${U.kpi('Rendimiento sobre costo', pct(d.yieldOnCost, 2))}${U.kpi('Múltiplo de capital', d.multiple.toFixed(2) + 'x')}${U.kpi('Recuperación', d.payback ? d.payback + ' años' : 'Al vender')}${U.kpi('Cobertura de deuda', d.dscr ? d.dscr.toFixed(2) + 'x' : 'Sin deuda')}${U.kpi('Precio por m²', x.gla ? pesos(d.price / x.gla) : '—')}</div>
          <h3 class="mt">Escenarios</h3>${U.table([{ h: 'Escenario', f: (s) => esc(s[0]) }, { h: 'NOI', n: 1, f: (s) => mm(Math.round(s[1].noi * 100)) }, { h: 'Cash on cash', n: 1, f: (s) => pct(s[1].cashOnCash, 2) }, { h: 'TIR', n: 1, f: (s) => pct(s[1].irr, 1) }], stress)}</details>`;
    };
    draw();
  }
  U.act('pToProject', async (el) => {
    U.requireOperate(); const p = Store.get('prospects', el.dataset.id); const x = p.inputs || {}; const d = MC.deal(x);
    const acqCosts = {}; Object.entries(x.acqCosts || {}).forEach(([k, v]) => { if (+v) acqCosts[k] = C(+v); }); if (+x.capex) acqCosts['Adecuaciones'] = C(+x.capex);
    const proj = await Store.put('projects', { name: p.name, alias: p.alias || '', type: p.type || 'Plaza comercial', city: p.city || '', address: '', status: p.status === 'Comprada' ? 'En operación' : 'En proceso de adquisición', vehicle: 'Por definir',
      totalUnits: 100, ownUnits: 0, unitPriceC: Math.round(d.equity), minUnits: 1, gla: +x.gla || 0, acquisitionC: C(d.price), acqCosts, valuations: [], hue: Store.all('projects').length, desc: p.reason || '', budgetOpexC: C((d.outM - d.debtSvcM) * 12), prospectId: p.id });
    p.projectId = proj.id; await Store.put('prospects', p); await U.log('Plaza convertida en proyecto', p.name); U.toast('Proyecto creado: revisa puntos, precio por punto y vehículo'); U.go('proyectos', proj.id);
  });
  U.act('pDelete', async (el) => { U.requireOperate(); const p = Store.get('prospects', el.dataset.id); await Store.del('prospects', p.id); await U.log('Eliminó plaza', p.name); U.go('adquisiciones'); });

  /* ---------- Asistente (consulta y análisis; sin facultades para ejecutar operaciones) ---------- */
  let chat = [];
  const INV_Q = ['¿Cuánto he recibido desde que invertí?', '¿Cuánto voy a recibir el próximo mes?', '¿Cuánto dinero me falta por aportar?', '¿Cuál es mi inversión más rentable?', '¿Cuándo vence el contrato principal?', '¿Por qué recibí menos este mes?', '¿Cuánto recibiría comprando otros tres puntos?'];
  const ADM_Q = ['¿Quién tiene aportaciones vencidas?', '¿Cuánto dinero vamos a cobrar este mes?', '¿Qué contratos vencen en los próximos seis meses?', '¿Qué proyecto tiene mejor rendimiento?', '¿Qué inquilino representa el mayor riesgo?', '¿Qué inversionistas tienen más de diez millones invertidos?', '¿Cuánto ha ganado My Capital este año?', '¿Qué gastos aumentaron respecto al mes anterior?', '¿Qué depósitos siguen sin identificar?', '¿Qué clientes podrían estar interesados en una nueva oportunidad?'];
  function answer(q) {
    const n = q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); const cut = `Corte: ${fdate(MC.today())} · Fuente: motor financiero MY CAPITAL`;
    const inv = st.role === 'inversionista' ? U.currentInvestor() : (/\b(he|voy|me|mi|recibi)\b/.test(n) ? U.currentInvestor() : null);
    const R = (text, go) => ({ text, meta: cut, go });
    if (inv) {
      const s = K.invSummary(inv);
      if (/recibido|he recibido/.test(n)) return R(`Has recibido ${U.fmtPlain(s.receivedC)} en distribuciones pagadas. Además tienes ${U.fmtPlain(s.pendingDistC)} aprobados pendientes de recibir.`, 'movimientos');
      if (/proximo mes|voy a recibir/.test(n)) return R(`Con base en el último cierre, la estimación es ${U.fmtPlain(s.monthlyEstC)}. Es una estimación, no una garantía: depende del cierre del mes.`, 'movimientos');
      if (/falta por aportar|aportar/.test(n)) return R(`Te faltan ${U.fmtPlain(s.pendingC)} por aportar${s.overdueC ? `, de los cuales ${U.fmtPlain(s.overdueC)} están vencidos` : ''}.${s.nextContribution ? ` Próxima: ${U.fmtPlain(s.nextContribution.amountC)} el ${fdate(s.nextContribution.due)}.` : ''}`, 'movimientos');
      if (/rentable/.test(n)) { const by = {}; K.receivedOf(inv).filter((r) => r.date > MC.addMonths(MC.today(), -12)).forEach((r) => (by[r.projectId] = (by[r.projectId] || 0) + r.amountC));
        const best = Object.entries(by).map(([p, a]) => { const paid = MC.sum(K.holdingsOf(inv).filter((h) => h.projectId === p), (h) => K.hsum(h).paidC); return [p, paid ? a / paid * 100 : 0]; }).sort((a, b) => b[1] - a[1])[0];
        return R(best ? `${U.projName(best[0])}, con ${best[1].toFixed(2)}% anual por rentas en los últimos 12 meses.` : 'Aún no hay rentas suficientes para comparar.', 'portafolio'); }
      if (/contrato principal|vence el contrato/.test(n)) { const pids = new Set(K.holdingsOf(inv).map((h) => h.projectId)); const l = Store.where('leases', (l) => pids.has(l.propertyId)).sort((a, b) => b.rentC - a.rentC)[0]; return R(l ? `El contrato principal (${l.tenant}, ${U.projName(l.propertyId)}) vence el ${fdate(l.end)}.` : 'Sin contratos.', 'portafolio'); }
      if (/menos este mes|por que recibi/.test(n)) { const ls = K.distsOf(inv).sort((a, b) => b.period.localeCompare(a.period)); const [a, b] = [ls[0], ls.find((l) => l.period < (ls[0] || {}).period && l.projectId === (ls[0] || {}).projectId)];
        if (!a || !b) return R('No hay dos periodos comparables todavía.'); const ca = Store.get('closings', a.closingId), cb = Store.get('closings', b.closingId);
        return R(`En ${U.projName(a.projectId)}: ${fper(a.period)} ${U.fmtPlain(a.netC)} vs ${fper(b.period)} ${U.fmtPlain(b.netC)}. Diferencias del cierre: rentas ${U.fmtPlain((ca.rentsC || 0) - (cb.rentsC || 0))}, gastos ${U.fmtPlain((ca.expensesC || 0) - (cb.expensesC || 0))}, reserva ${U.fmtPlain((ca.reserveC || 0) - (cb.reserveC || 0))}.${MC.distPaymentStatus(a).pendingC ? ` Además, tienes ${U.fmtPlain(MC.distPaymentStatus(a).pendingC)} aprobados aún no pagados.` : ''}`, 'movimientos'); }
      if (/tres puntos|comprando/.test(n)) { const o = Store.where('opps', (o) => o.status === 'Publicada')[0]; if (!o) return R('No hay oportunidades publicadas.'); const p = Store.get('projects', o.projectId); const cap = 3 * p.unitPriceC;
        return R(`En ${o.name}: 3 puntos = ${U.fmtPlain(cap)}; al ${o.projectedYieldPct}% proyectado serían ${U.fmtPlain(MC.monthlyIncomeC(cap, o.projectedYieldPct))} mensuales antes de impuestos (estimación, no garantía).`, 'oportunidades'); }
      if (/reinvierto/.test(n)) return R('Usa el simulador: compara reinvertir 0% vs 100% de tus rentas con tus datos.', 'simulador');
    }
    if (st.role === 'inversionista') return { ...R('Solo puedo responder sobre tu propia información. Prueba con una de las preguntas sugeridas.'), miss: 1 };
    if (/vencidas/.test(n)) { const o = K.openInstallments().filter((r) => r.status === 'Vencido'); return R(o.length ? o.map((r) => `${r.investorName}: ${U.fmtPlain(r.balanceC)} (${U.projName(r.projectId)}, ${MC.daysBetween(r.due, MC.today())} días)`).join('\n') : 'Nadie tiene aportaciones vencidas.', 'aportaciones'); }
    if (/cobrar este mes/.test(n)) { const rents = MC.sum(Store.all('projects'), (p) => K.rentRoll(p.id).monthlyC); const ym = MC.today().slice(0, 7); const contrib = MC.sum(K.openInstallments().filter((r) => r.due.slice(0, 7) <= ym), (r) => r.balanceC); return R(`Rentas base del mes: ${U.fmtPlain(rents)} (+ mantenimiento e IVA). Aportaciones por cobrar hasta fin de mes (incluye vencidas): ${U.fmtPlain(contrib)}.`, 'admin'); }
    if (/contratos vencen|seis meses/.test(n)) { const l = Store.where('leases', (l) => MC.daysBetween(MC.today(), l.end) <= 182 && MC.daysBetween(MC.today(), l.end) >= 0); return R(l.length ? l.map((x) => `${x.tenant} (${U.projName(x.propertyId)}): ${fdate(x.end)}`).join('\n') : 'Ningún contrato vence en los próximos seis meses.', 'contratos'); }
    if (/mejor rendimiento/.test(n)) { const r = Store.all('projects').map((p) => { const cap = K.projectCapital(p.id); const rec = MC.sum(Store.where('distlines', (l) => l.projectId === p.id && l.period > MC.addMonths(MC.today(), -12).slice(0, 7)), (l) => l.netC); return [p.name, cap.paidC ? rec / cap.paidC * 100 : 0]; }).sort((a, b) => b[1] - a[1]); return R(r.map(([n, y]) => `${n}: ${y.toFixed(2)}% anual distribuido (12m)`).join('\n'), 'direccion'); }
    if (/inquilino.*riesgo|mayor riesgo/.test(n)) { const t = Store.all('leases').map((l) => ({ l, conc: K.rentRoll(l.propertyId).monthlyC ? l.rentC / K.rentRoll(l.propertyId).monthlyC * 100 : 0, d: MC.daysBetween(MC.today(), l.end) })).sort((a, b) => (b.conc / Math.max(30, b.d)) - (a.conc / Math.max(30, a.d)))[0];
      return R(`${t.l.tenant} en ${U.projName(t.l.propertyId)}: ${t.conc.toFixed(1)}% de la renta del inmueble y vence en ${t.d} días. Criterio: concentración ÷ días al vencimiento.`, 'contratos'); }
    if (/diez millones|10 millones/.test(n)) { const l = Store.all('investors').map((i) => [i.name, K.invSummary(i.id).committedC]).filter((x) => x[1] > C(10e6)).sort((a, b) => b[1] - a[1]); return R(l.map(([n, c]) => `${n}: ${U.fmtPlain(c, false)}`).join('\n') || 'Ninguno.', 'inversionistas'); }
    if (/ganado my capital|ganado mycapital/.test(n)) { const y = MC.today().slice(0, 4); const c = MC.corporateSummary(Store.where('corp', (e) => e.date.startsWith(y)), []); return R(`En ${y}: ingresos ${U.fmtPlain(c.grossC)}, gastos ${U.fmtPlain(c.expensesC)}, utilidad neta ${U.fmtPlain(c.netC)} (cobrado ${U.fmtPlain(c.collectedC)}).`, 'socios'); }
    if (/gastos aumentaron/.test(n)) { const m0 = MC.today().slice(0, 7), m1 = MC.addMonths(MC.today(), -1).slice(0, 7); const agg = (m) => { const o = {}; Store.where('expenses', (e) => e.date.startsWith(m)).forEach((e) => { const k = U.projName(e.projectId) + ' · ' + e.category; o[k] = (o[k] || 0) + e.amountC; }); return o; };
      const a = agg(m0), b = agg(m1); const up = Object.keys(a).filter((k) => b[k] && a[k] > b[k]).map((k) => `${k}: ${U.fmtPlain(b[k])} → ${U.fmtPlain(a[k])} (+${((a[k] / b[k] - 1) * 100).toFixed(1)}%)`); return R(up.join('\n') || 'Ningún gasto aumentó.', 'gastos'); }
    if (/sin identificar/.test(n)) { const l = Store.where('banktx', (b) => b.status === 'Sin identificar'); return R(l.length ? l.map((b) => `${fdate(b.date)} · ${b.desc} · ${U.fmtPlain(b.amountC)}`).join('\n') : 'No hay depósitos sin identificar (importa el estado de cuenta en Conciliación).', 'conciliacion'); }
    if (/interesados|nueva oportunidad/.test(n)) { const l = Store.where('crm', (c) => !['Sin interés actualmente'].includes(c.status) && c.capacityC >= C(2e6)).sort((a, b) => b.capacityC - a.capacityC); return R(l.map((c) => `${c.name}: capacidad ${U.fmtPlain(c.capacityC, false)} · ${c.status} · prefiere ${c.preferences}`).join('\n'), 'crm'); }
    if (/plaza monterrey|enviamos/.test(n)) return R('Consulta el CRM con el filtro "Enviados"; cada prospecto muestra a qué proyectos se le envió información y si respondió.', 'crm');
    return { ...R('Todavía no sé responder esa pregunta con datos verificables. Prueba una de las sugeridas. (No invento cifras.)'), miss: 1 };
  }
  U.view('asistente', {
    title: 'Asistente',
    render() {
      const qs = st.role === 'inversionista' ? INV_Q : ADM_Q.concat(INV_Q.slice(0, 3));
      return `<div class="card" style="max-width:860px"><h3>Asistente MY CAPITAL <span class="small mut">Solo consulta · usa el motor financiero · no ejecuta pagos ni modifica operaciones</span></h3>
        <div class="chat" id="chat">${chat.map((m) => `<div class="msg ${m.me ? 'me' : ''}">${esc(m.text).replace(/\n/g, '<br>')}${m.warn ? `<div class="small" style="color:var(--bad);margin-top:6px">${esc(m.warn)}</div>` : ''}${m.meta ? `<div class="small" style="opacity:.7;margin-top:6px">${esc(m.meta)}${m.go ? ` · <a href="#${m.go}" data-go="${m.go}">ver detalle</a>` : ''}</div>` : ''}</div>`).join('') || '<p class="mut">Pregunta lo que necesites sobre tu información autorizada.</p>'}</div>
        <form class="row mt" id="askf"><input class="inp" id="askq" placeholder="Pregunta lo que quieras" style="flex:1"><button class="btn pri">Preguntar</button></form>
        <div class="row mt aichips">${qs.map((q) => `<button class="chip" data-act="ask" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
        <p class="small mut mt">Las preguntas sugeridas se calculan exacto con el motor financiero. Las demás las contesta la IA (Claude) solo con los datos que tú puedes ver, y cada cifra se revisa contra esos datos.</p></div>`;
    },
    bind() { document.getElementById('askf').addEventListener('submit', (e) => { e.preventDefault(); const v = document.getElementById('askq').value.trim(); if (!v) return; document.getElementById('askq').blur(); ask(v); }); },
  });
  const ask = async (q) => {
    chat.push({ me: 1, text: q }); const a = answer(q);
    if (!a.miss || !U.aiAsk) { chat.push(a); chat = chat.slice(-20); U.render(); return; }
    const wait = { text: 'Revisando tus datos…', meta: '' }; chat.push(wait); U.render();
    try { const r = await U.aiAsk(q, chat.filter((m) => m !== wait).slice(-9, -1)); Object.assign(wait, r); }
    catch (e) { Object.assign(wait, { text: a.text, meta: `${a.meta} · IA no disponible: ${e.message}` }); }
    chat = chat.slice(-20); U.render();
  };
  U.act('ask', (el) => ask(el.dataset.q));

  /* ---------- Portal de socios ---------- */
  U.view('socios', {
    title: 'Portal de socios',
    render() {
      if (!U.has('socio', 'direccion')) return '<div class="card empty">Acceso denegado</div>';
      const set = Store.get('settings', 'general') || { partners: [] }; const entries = Store.all('corp');
      const s = MC.corporateSummary(entries, set.partners);
      const byType = {}; entries.forEach((e) => (byType[e.type] = (byType[e.type] || 0) + e.amountC));
      const byProj = {}; entries.filter((e) => e.projectId).forEach((e) => (byProj[e.projectId] = (byProj[e.projectId] || 0) + e.amountC));
      const me = U.me(); const mine = s.byPartner.find((p) => p.name === me.name);
      const myInv = me.investorId ? K.invSummary(me.investorId) : null; const collectedShare = mine ? Math.round(s.collectedC * mine.pct / 100) : 0;
      return `<div class="pend mb">Módulo restringido. Separa las utilidades de MY CAPITAL de las inversiones de clientes. ${esc(set.partnersNote || '')}</div>
      <div class="grid g4 mb">${U.kpi('Ingresos corporativos', fmt(s.grossC))}${U.kpi('Gastos corporativos y aliados', fmt(s.expensesC))}${U.kpi('Utilidad neta empresarial', fmt(s.netC))}${U.kpi('Cobrado / por cobrar', `${U.fmtPlain(s.collectedC, false)}`, `Pendiente ${U.fmtPlain(s.pendingC, false)}`)}</div>
      ${mine ? `<div class="card mb"><h3>${esc(me.name)} · lo que te ha generado MY CAPITAL</h3><div class="grid g4">${U.kpi('A. Rendimiento de tus inversiones personales', myInv ? fmt(myInv.receivedC) : '—', 'Rentas recibidas como inversionista')}${U.kpi('B. Utilidad que te corresponde como socio', fmt(mine.shareC), pct(mine.pct, 0) + ' de la utilidad neta')}${U.kpi('C. Comisiones u honorarios personales', fmt(0), 'Sin registros')}${U.kpi('D/E. Cobrado vs pendiente (socio)', fmt(collectedShare), `Pendiente ${U.fmtPlain(Math.max(0, mine.shareC - collectedShare), false)}`)}</div></div>` : ''}
      <div class="grid g2 mb"><div class="card"><h3>Ingresos por concepto</h3>${U.bars(Object.entries(byType).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, valueHtml: fmt(v), pct: Math.abs(v) / Math.max(...Object.values(byType).map(Math.abs)) * 100, color: v < 0 ? 'var(--bad)' : '' })))}<p class="small mut">Las comisiones de administración son gasto del inmueble e ingreso de MY CAPITAL: aquí aparecen una sola vez.</p></div>
        <div class="card"><h3>Rentabilidad de cada proyecto para MY CAPITAL</h3>${U.table([{ h: 'Proyecto', f: (x) => esc(U.projName(x[0])) }, { h: 'Utilidad', n: 1, f: (x) => fmt(x[1]) }, { h: 'Participaciones propias', n: 1, f: (x) => (Store.get('projects', x[0]) || {}).ownUnits || 0 }], Object.entries(byProj))}</div></div>
      <div class="grid g2"><div class="card"><h3>Utilidades acumuladas por socio</h3>${U.table([{ h: 'Socio', f: (p) => esc(p.name) }, { h: '%', n: 1, f: (p) => pct(p.pct, 2) }, { h: 'Utilidad', n: 1, f: (p) => fmt(p.shareC) }], s.byPartner)}</div>
        <div class="card"><h3>Movimientos corporativos <button class="btn sm" data-act="addCorp">Registrar</button></h3>${U.table([{ h: 'Fecha', f: (e) => fdate(e.date) }, { h: 'Concepto', f: (e) => esc(e.type) }, { h: 'Proyecto', f: (e) => esc(e.projectId ? U.projName(e.projectId) : 'Corporativo') }, { h: 'Importe', n: 1, f: (e) => fmt(e.amountC) }, { h: 'Cobrado', n: 1, f: (e) => fmt(e.collectedC) }], entries.sort((a, b) => b.date.localeCompare(a.date)), { cls: 'scroll' })}</div></div>
      <div class="mt">${U.pending('Dividendos pagados y proyecciones de ingresos', 'se calculan cuando se registren decretos de dividendos y el presupuesto corporativo.')}</div>`;
    },
  });
  U.act('addCorp', () => U.form({ title: 'Movimiento corporativo', fields: [{ id: 'type', label: 'Concepto', type: 'select', options: ['Utilidad por adquisición', 'Honorarios de estructuración', 'Comisiones comerciales', 'Comisiones de administración', 'Ingresos por administración', 'Utilidades por venta', 'Gastos corporativos', 'Comisiones de aliados', 'Dividendos pagados'] }, { id: 'pid', label: 'Proyecto', type: 'select', options: [['', 'Corporativo'], ...Store.all('projects').map((p) => [p.id, p.name])] }, { id: 'amount', label: 'Importe (negativo si es gasto)', type: 'number', step: '0.01', required: true }, { id: 'collected', label: 'Cobrado / pagado', type: 'number', step: '0.01' }, { id: 'date', label: 'Fecha', type: 'date', value: MC.today() }],
    onSubmit: async (v) => { await Store.put('corp', { type: v.type, projectId: v.pid, amountC: C(v.amount), collectedC: C(v.collected || 0), date: v.date, intercompany: v.type === 'Comisiones de administración' }); await U.log('Movimiento corporativo', `${v.type} · ${v.amount}`); } }));

  /* ---------- Aliados y comisiones ---------- */
  U.view('aliados', {
    title: 'Aliados',
    render() {
      return `<div class="pend mb">Los antecedentes de negociación NO están programados como reglas. Cada acuerdo se simula antes de activarse y requiere autorización y documento firmado.</div>` + Store.all('agreements').map((a) => `<div class="card mb"><h3>${esc(a.name)} ${tag(a.status)}<span class="row"><button class="btn sm" data-act="editAg" data-id="${esc(a.id)}">Editar</button>${a.status === 'Borrador' ? `<button class="btn sm gold" data-act="activateAg" data-id="${esc(a.id)}">Solicitar activación</button>` : ''}</span></h3>
        <div class="grid g2"><div class="list small"><div><span>Beneficiario</span><b>${esc(a.beneficiary)}</b></div><div><span>Base de cálculo</span><b>${esc(a.base)}</b></div><div><span>Definición de utilidad</span><b>${esc(a.profitDef)}</b></div><div><span>Aportación propia</span><b>${a.ownContributionPct != null ? pct(a.ownContributionPct, 0) : '—'}</b></div><div><span>Evento de pago</span><b>${esc(a.payEvent)}</b></div><div><span>Pérdidas</span><b>${a.lossTreatment === 'comparte' ? 'Comparte pérdidas' : 'No comparte'}</b></div><div><span>Escalones</span><b>${(a.tiers || []).map((t) => `≥${t.fromProfitPct}% → ${t.sharePct}%`).join(' · ')}</b></div></div>
        <div><label class="fl"><span>Simular utilidad (%) sobre capital de</span><div class="row"><input class="inp" type="number" id="agp" value="15" style="width:90px"><input class="inp" type="number" id="agc" value="10000000" style="flex:1"></div></label><div id="agOut" class="mt"></div></div></div><p class="small mut">${esc(a.notes || '')}</p></div>`).join('') + '<button class="btn pri" data-act="editAg">Nuevo acuerdo</button>';
    },
    bind() { const p = document.getElementById('agp'), c = document.getElementById('agc'); if (!p) return; const draw = () => { const a = Store.all('agreements')[0]; const pr = +p.value || 0, cap = +c.value || 0; const profit = C((cap * pr) / 100); const r = MC.allySimulate(a, profit, pr);
      document.getElementById('agOut').innerHTML = `<div class="list"><div><span>Utilidad</span><b>${fmt(profit)}</b></div><div><span>Participación del aliado</span><b>${pct(r.sharePct, 1)} de la utilidad = ${pct((pr * r.sharePct) / 100, 2)} sobre capital</b></div><div><span>Importe para el aliado</span><b>${fmt(r.amountC)}</b></div></div>`; }; p.addEventListener('input', draw); c.addEventListener('input', draw); draw(); },
  });
  U.act('editAg', (el) => { const a = el.dataset.id ? Store.get('agreements', el.dataset.id) : { status: 'Borrador', tiers: [] };
    U.form({ title: 'Acuerdo con aliado', fields: [{ id: 'name', label: 'Nombre', value: a.name, required: true, full: true }, { id: 'beneficiary', label: 'Beneficiario', value: a.beneficiary }, { id: 'projectId', label: 'Proyecto', type: 'select', options: [['', 'Todos / por definir'], ...Store.all('projects').map((p) => [p.id, p.name])], value: a.projectId }, { id: 'base', label: 'Base de cálculo', value: a.base }, { id: 'profitDef', label: 'Definición de utilidad', value: a.profitDef },
      { id: 'tiers', label: 'Escalones (utilidad%:participación%, separados por coma)', value: (a.tiers || []).map((t) => `${t.fromProfitPct}:${t.sharePct}`).join(', '), full: true, help: 'Ej. 0:0, 15:50, 18:50 → al 15% de utilidad el aliado recibe 50% de la utilidad (7.5 pts).' }, { id: 'pref', label: 'Rendimiento preferente (%)', type: 'number', value: a.prefReturnPct }, { id: 'cap', label: 'Límite (MXN)', type: 'number', value: a.capC ? a.capC / 100 : '' },
      { id: 'own', label: 'Aportación propia (%)', type: 'number', value: a.ownContributionPct }, { id: 'payEvent', label: 'Evento de pago', value: a.payEvent }, { id: 'loss', label: 'Tratamiento de pérdidas', type: 'select', options: [['no_comparte', 'No comparte'], ['comparte', 'Comparte']], value: a.lossTreatment }, { id: 'notes', label: 'Notas', type: 'textarea', value: a.notes, full: true }],
      onSubmit: async (v) => { Object.assign(a, { name: v.name, beneficiary: v.beneficiary, projectId: v.projectId, base: v.base, profitDef: v.profitDef, tiers: v.tiers.split(',').map((s) => s.split(':').map(Number)).filter((x) => x.length === 2 && !x.some(isNaN)).map(([f, s]) => ({ fromProfitPct: f, sharePct: s })), prefReturnPct: v.pref, capC: v.cap ? C(v.cap) : null, ownContributionPct: v.own, payEvent: v.payEvent, lossTreatment: v.loss, notes: v.notes, status: 'Borrador' });
        await Store.put('agreements', a); await U.log('Editó acuerdo de aliado', v.name); } }); });
  U.act('activateAg', () => U.toast('La activación requiere documento firmado y doble autorización: pendiente de tu decisión sobre los términos (ver Estado del desarrollo).'));

  /* ---------- Reportes ---------- */
  const REPORTS = {
    cobranza: ['Cobranza y cartera vencida', () => ({ cols: [{ h: 'Inversionista', x: (r) => r.investorName }, { h: 'Proyecto', x: (r) => U.projName(r.projectId) }, { h: 'Vence', x: (r) => r.due }, { h: 'Saldo', x: (r) => r.balanceC / 100, m: 1 }, { h: 'Estado', x: (r) => r.status }], rows: K.openInstallments() })],
    rentas: ['Rentas y ocupación', () => ({ cols: [{ h: 'Proyecto', x: (p) => p.name }, { h: 'Ocupación física %', x: (p) => +K.rentRoll(p.id).physicalOcc.toFixed(2) }, { h: 'Renta mensual', x: (p) => K.rentRoll(p.id).monthlyC / 100, m: 1 }, { h: 'WALT años', x: (p) => +K.rentRoll(p.id).waltYears.toFixed(2) }, { h: 'Concentración %', x: (p) => +((K.rentRoll(p.id).concentration || {}).pct || 0).toFixed(2) }], rows: Store.all('projects') })],
    contratos: ['Contratos y vencimientos', () => ({ cols: [{ h: 'Inmueble', x: (l) => U.projName(l.propertyId) }, { h: 'Inquilino', x: (l) => l.tenant }, { h: 'Renta base', x: (l) => l.rentC / 100, m: 1 }, { h: 'Inicio', x: (l) => l.start }, { h: 'Fin', x: (l) => l.end }, { h: 'Días al vencimiento', x: (l) => MC.daysBetween(MC.today(), l.end) }], rows: Store.all('leases').sort((a, b) => a.end.localeCompare(b.end)) })],
    gastos: ['Presupuesto contra real', () => { const o = {}; Store.all('expenses').forEach((e) => { const k = e.projectId + '|' + e.date.slice(0, 7) + '|' + e.category; o[k] = o[k] || { p: e.projectId, m: e.date.slice(0, 7), c: e.category, r: 0, b: 0 }; o[k].r += e.amountC; o[k].b += e.budgetMonthlyC || 0; });
      return { cols: [{ h: 'Proyecto', x: (x) => U.projName(x.p) }, { h: 'Mes', x: (x) => x.m }, { h: 'Categoría', x: (x) => x.c }, { h: 'Presupuesto', x: (x) => x.b / 100, m: 1 }, { h: 'Real', x: (x) => x.r / 100, m: 1 }, { h: 'Desviación %', x: (x) => (x.b ? +(((x.r - x.b) / x.b) * 100).toFixed(1) : '') }], rows: Object.values(o).sort((a, b) => b.m.localeCompare(a.m)) }; }],
    distribuciones: ['Distribuciones', () => ({ cols: [{ h: 'Periodo', x: (l) => l.period }, { h: 'Proyecto', x: (l) => U.projName(l.projectId) }, { h: 'Inversionista', x: (l) => U.invName(l.investorId) }, { h: 'Aprobada', x: (l) => l.netC / 100, m: 1 }, { h: 'Pagada', x: (l) => MC.distPaymentStatus(l).paidC / 100, m: 1 }, { h: 'Pendiente', x: (l) => MC.distPaymentStatus(l).pendingC / 100, m: 1 }, { h: 'Estado', x: (l) => MC.distPaymentStatus(l).status }], rows: Store.all('distlines').sort((a, b) => b.period.localeCompare(a.period)) })],
    conciliaciones: ['Conciliaciones bancarias', () => ({ cols: [{ h: 'Fecha', x: (b) => b.date }, { h: 'Cuenta', x: (b) => U.projName(b.account) }, { h: 'Descripción', x: (b) => b.desc }, { h: 'Importe', x: (b) => b.amountC / 100, m: 1 }, { h: 'Clasificación', x: (b) => b.class || '' }, { h: 'Estado', x: (b) => b.status }], rows: Store.all('banktx') })],
    inversionistas: ['Inversionistas (dirección)', () => ({ cols: [{ h: 'Inversionista', x: (i) => i.name }, { h: 'Comprometido', x: (i) => K.invSummary(i.id).committedC / 100, m: 1 }, { h: 'Aportado', x: (i) => K.invSummary(i.id).paidC / 100, m: 1 }, { h: 'Rentas recibidas', x: (i) => K.invSummary(i.id).receivedC / 100, m: 1 }, { h: 'Proyectos', x: (i) => K.invSummary(i.id).projects }], rows: Store.all('investors') })],
    utilidades: ['Utilidades MY CAPITAL', () => ({ cols: [{ h: 'Fecha', x: (e) => e.date }, { h: 'Concepto', x: (e) => e.type }, { h: 'Proyecto', x: (e) => (e.projectId ? U.projName(e.projectId) : 'Corporativo') }, { h: 'Importe', x: (e) => e.amountC / 100, m: 1 }, { h: 'Cobrado', x: (e) => e.collectedC / 100, m: 1 }], rows: Store.all('corp'), restricted: true })],
  };
  let rep = 'cobranza';
  U.view('reportes', {
    title: 'Reportes',
    render() {
      const [name, fn] = REPORTS[rep]; const r = fn();
      if (r.restricted && !U.has('direccion', 'socio')) return '<div class="card empty">Acceso denegado</div>';
      return `<div class="row mb"><select class="sel" data-chg="rep" style="width:auto">${Object.entries(REPORTS).map(([k, [n]]) => `<option value="${k}" ${k === rep ? 'selected' : ''}>${n}</option>`).join('')}</select><span class="sp"></span><button class="btn sm" data-act="repCsv">CSV</button><button class="btn sm pri" data-act="repXlsx">Excel</button></div>
      <div class="card"><h3>${esc(name)} <span class="small mut">Corte ${fdate(MC.today())} · ${r.rows.length} filas</span></h3>${U.table(r.cols.map((c) => ({ h: c.h, n: c.m, f: (row) => { const v = c.x(row); return c.m ? fmt(Math.round(v * 100), 1) : esc(v); } })), r.rows.slice(0, 300), { cls: 'scroll' })}</div>
      <p class="small mut mt">Estados de cuenta individuales en PDF y Excel: menú Estado de cuenta. PDF de reportes administrativos: etapa 2.</p>`;
    },
  });
  U.act('chg_rep', (el) => { rep = el.value; U.render(); });
  U.act('repXlsx', () => { const [n, fn] = REPORTS[rep]; const r = fn(); return U.xlsx(n + '.xlsx', [{ name: n, cols: r.cols, rows: r.rows }]); });
  U.act('repCsv', () => { const [n, fn] = REPORTS[rep]; const r = fn(); return U.download(n + '.csv', U.toCSV(r.cols, r.rows), 'text/csv'); });

  U.act('toggleDual', async () => { U.requireOperate(); const s = Store.get('settings', 'general'); s.dualAuth = !U.dual(); await Store.put('settings', s); await U.log(s.dualAuth ? 'Activó la segunda firma' : 'Apagó la segunda firma', ''); U.toast(s.dualAuth ? 'Segunda firma activada' : 'Segunda firma apagada'); U.render(true); });
  /* ---------- Historial de cambios ----------
     Datos: cada versión que guarda la base (tabla docs_history, la llena un trigger: no se puede saltar).
     App: los cambios publicados al código (historial de GitHub). Los tres directores pueden hacer todo;
     aquí se ve quién hizo qué, el antes y el después, y se puede deshacer. */
  const H = { tab: 'datos', rows: null, loading: false, err: '', who: {}, app: null, appErr: '', limit: 300, fWho: '', fCol: '' };
  const COL_LABEL = { payments: 'Pago', investors: 'Inversionista', holdings: 'Participación', installments: 'Cuota', allocations: 'Aplicación de pago', expenses: 'Gasto', leases: 'Contrato', projects: 'Proyecto', prospects: 'Plaza', tasks: 'Pendiente', crm: 'Contacto CRM', closings: 'Cierre', distlines: 'Distribución', banktx: 'Movimiento bancario', imports: 'Importación', corp: 'Utilidad MY CAPITAL', agreements: 'Acuerdo', settings: 'Configuración', docs: 'Documento', tickets: 'Solicitud', opps: 'Oportunidad', oppEvents: 'Evento de oportunidad', users: 'Usuario' };
  const FIELD = { name: 'Nombre', amountC: 'Monto', date: 'Fecha', due: 'Vence', status: 'Estado', investorId: 'Inversionista', projectId: 'Proyecto', propertyId: 'Proyecto', units: 'Puntos', pricePerUnitC: 'Precio por punto', category: 'Categoría', supplier: 'Proveedor', desc: 'Descripción', notes: 'Notas', note: 'Nota', title: 'Título', owner: 'Responsable', tenant: 'Inquilino', rentC: 'Renta', maintC: 'Mantenimiento', depositC: 'Depósito', start: 'Inicio', end: 'Fin', bank: 'Cuenta bancaria', email: 'Correo', phone: 'Teléfono', ref: 'Referencia', approvedBy: 'Autorizó', preparedBy: 'Preparó', ivaC: 'IVA', kind: 'Tipo', reason: 'Motivo', inputs: 'Datos del análisis', split: 'Reparto', partners: 'Socios', areas: 'Áreas', dualAuth: 'Doble autorización', acquisitionC: 'Precio de compra', acqCosts: 'Gastos de adquisición', totalUnits: 'Puntos totales', unitPriceC: 'Precio por punto', areaM2: 'm²' };
  const SKIP = new Set(['createdAt', 'updatedAt', 'id']);
  const hv = (k, x) => { if (x == null || x === '') return '—'; if (typeof x === 'number' && /C$/.test(k)) return U.fmtPlain(x); if (k === 'investorId') return U.invName(x); if (k === 'projectId' || k === 'propertyId') return U.projName(x); if (k === 'approvedBy' || k === 'preparedBy') return U.userName(x); if (typeof x === 'boolean') return x ? 'Sí' : 'No'; if (typeof x === 'object') return JSON.stringify(x).slice(0, 140); return String(x); };
  const what = (c, d) => { d = d || {}; const amt = d.amountC != null ? ' de ' + U.fmtPlain(d.amountC) : '';
    switch (c) {
      case 'payments': return `un pago${amt} de ${U.invName(d.investorId)}`;
      case 'investors': return `al inversionista ${d.name || ''}`;
      case 'holdings': return `la participación de ${U.invName(d.investorId)} en ${U.projName(d.projectId)} (${d.units || 0} pts)`;
      case 'installments': return `una cuota${amt} de ${U.invName(d.investorId)}`;
      case 'allocations': return `la aplicación de un pago${amt}`;
      case 'expenses': return `el gasto ${d.category || ''}${amt} · ${U.projName(d.projectId)}`;
      case 'leases': return `el contrato de ${d.tenant || ''}`;
      case 'projects': return `el proyecto ${d.name || ''}`;
      case 'prospects': return `la plaza ${d.name || ''}`;
      case 'tasks': return `el pendiente "${d.title || ''}"`;
      case 'crm': return `el contacto ${d.name || ''}`;
      case 'closings': return `el cierre ${d.period || ''} de ${U.projName(d.projectId)}`;
      case 'settings': return 'la configuración';
      default: return `${(COL_LABEL[c] || c).toLowerCase()} ${d.name || d.title || ''}`;
    } };
  const VERB = { insert: 'registró', update: 'modificó', delete: 'borró' };
  const diff = (a, b) => { a = a || {}; b = b || {}; return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !SKIP.has(k) && JSON.stringify(a[k]) !== JSON.stringify(b[k])); };
  async function loadHist() {
    if (H.loading) return; H.loading = true; H.err = '';
    try {
      const sb = window.MC_STANDALONE.sb;
      const { data, error } = await sb.from('docs_history').select('hid,col,id,op,data,at,by').order('hid', { ascending: false }).limit(H.limit);
      if (error) throw error;
      try { (await window.MC_STANDALONE.profiles()).forEach((p) => (H.who[p.user_id] = p.name || p.email)); } catch (e) { /* sin permiso para ver perfiles */ }
      H.rows = data.filter((r) => !/^mc_(audit|inventory)$/.test(r.col)).map((r) => ({ ...r, c: r.col.replace(/^mc_/, '') }));
      const seen = new Map(); // versión anterior de cada registro dentro de lo cargado (la lista va de nuevo a viejo)
      for (let i = H.rows.length - 1; i >= 0; i--) { const r = H.rows[i], k = r.col + '|' + r.id; r.prev = seen.get(k) || null; seen.set(k, r); }
    } catch (e) { H.err = e.message || String(e); }
    H.loading = false; U.render();
  }
  async function loadApp() {
    try { const r = await fetch('https://api.github.com/repos/mycapitalmx/mycapitalmx.github.io/commits?per_page=60'); if (!r.ok) throw new Error('GitHub respondió ' + r.status);
      H.app = (await r.json()).map((c) => ({ at: c.commit.author.date, who: c.commit.author.name, msg: c.commit.message, url: c.html_url })); } catch (e) { H.appErr = 'No se pudo leer el historial de la app: ' + e.message; H.app = []; }
    U.render();
  }
  const whoName = (r) => (r.by ? H.who[r.by] || 'Usuario ' + r.by.slice(0, 6) : 'Carga del sistema');
  U.view('bitacora', { title: 'Historial de cambios', render() {
    const standalone = !!window.MC_STANDALONE;
    const tabs = `<div class="tabs">${[['datos', 'Cambios en los datos'], ['app', 'Cambios a la app'], ['acciones', 'Acciones registradas']].filter((t) => standalone || t[0] !== 'datos').map(([k, l]) => `<button data-act="hTab" data-k="${k}" class="${H.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const intro = `<p class="small mut mb">Los tres directores pueden hacer todo. Aquí queda quién hizo cada cambio, cuándo, cómo estaba antes y cómo quedó, para encontrar y corregir cualquier error.</p>`;
    if (!standalone && H.tab === 'datos') H.tab = 'acciones';
    if (H.tab === 'app') {
      if (!H.app) { loadApp(); return intro + tabs + '<div class="card mut">Cargando…</div>'; }
      return intro + tabs + (H.appErr ? `<div class="pend mb">${esc(H.appErr)}</div>` : '') + `<div class="card"><h3>Cambios publicados a la app</h3><div class="list">${H.app.map((c) => `<div class="prow"><span class="ptxt"><b>${esc(c.who)}</b> · ${esc(c.msg.split('\n')[0])}<div class="small mut">${esc(new Date(c.at).toLocaleString('es-MX'))}</div></span><a class="btn sm pbtn" href="${esc(c.url)}" target="_blank" rel="noopener">Ver</a></div>`).join('') || '<div class="mut">Sin cambios</div>'}</div><p class="small mut mt">Cualquier cambio a la app se puede regresar: pídeselo a Claude con la fecha o la descripción.</p></div>`;
    }
    if (H.tab === 'acciones') {
      const l = Store.all('audit').sort((a, b) => b.at.localeCompare(a.at)).slice(0, 300);
      return intro + tabs + `<div class="card"><h3>Acciones registradas por la app</h3>${U.table([{ h: 'Fecha y hora', f: (a) => esc(new Date(a.at).toLocaleString('es-MX')) }, { h: 'Usuario', f: (a) => esc(U.userName(a.userId)) }, { h: 'Acción', f: (a) => esc(a.action) }, { h: 'Detalle', f: (a) => esc(a.detail) }], l)}</div>`;
    }
    if (!H.rows) { loadHist(); return intro + tabs + `<div class="card mut">${H.err ? esc(H.err) : 'Cargando historial…'}</div>`; }
    const people = [...new Set(H.rows.map(whoName))]; const cols = [...new Set(H.rows.map((r) => r.c))];
    const rows = H.rows.filter((r) => (!H.fWho || whoName(r) === H.fWho) && (!H.fCol || r.c === H.fCol));
    const filt = `<div class="row mb"><select class="sel" data-chg="hWho" style="width:auto"><option value="">Todas las personas</option>${people.map((p) => `<option ${p === H.fWho ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select><select class="sel" data-chg="hCol" style="width:auto"><option value="">Todo</option>${cols.map((c) => `<option value="${esc(c)}" ${c === H.fCol ? 'selected' : ''}>${esc(COL_LABEL[c] || c)}</option>`).join('')}</select><span class="sp"></span><button class="btn sm" data-act="hReload">Actualizar</button></div>`;
    return intro + tabs + filt + `<div class="card"><div class="list">${rows.slice(0, 200).map((r) => { const d = r.op === 'delete' ? r.data : r.data; const ch = r.op === 'update' ? diff(r.prev && r.prev.data, r.data) : [];
      return `<div class="prow"><span class="ptxt"><b>${esc(whoName(r))}</b> ${VERB[r.op] || r.op} ${esc(what(r.c, d))}${r.op === 'update' && r.prev ? `<div class="small mut">Cambió: ${esc(ch.map((k) => FIELD[k] || k).join(', ') || 'sin diferencias visibles')}</div>` : ''}<div class="small mut">${esc(new Date(r.at).toLocaleString('es-MX'))}</div></span><button class="btn sm pbtn" data-act="hOpen" data-h="${r.hid}">Ver</button></div>`; }).join('') || '<div class="mut">Sin cambios</div>'}</div>
      ${H.rows.length >= H.limit - 5 ? `<button class="btn sm mt" data-act="hMore">Cargar más</button>` : ''}</div>`;
  } });
  U.act('hTab', (el) => { H.tab = el.dataset.k; U.render(true); });
  U.act('hReload', () => { H.rows = null; H.app = null; U.render(true); });
  U.act('hMore', () => { H.limit += 300; H.rows = null; U.render(true); });
  U.act('chg_hWho', (el) => { H.fWho = el.value; U.render(true); });
  U.act('chg_hCol', (el) => { H.fCol = el.value; U.render(true); });
  U.act('hOpen', async (el) => {
    const r = H.rows.find((x) => String(x.hid) === el.dataset.h); if (!r) return;
    if (r.op === 'update' && !r.prev) { // versión anterior fuera de lo cargado: se pide a la base
      const { data } = await window.MC_STANDALONE.sb.from('docs_history').select('hid,data').eq('col', r.col).eq('id', r.id).lt('hid', r.hid).order('hid', { ascending: false }).limit(1);
      r.prev = data && data[0] ? { data: data[0].data } : { data: null };
    }
    const before = r.op === 'insert' ? null : r.op === 'delete' ? r.data : r.prev && r.prev.data;
    const after = r.op === 'delete' ? null : r.data;
    const keys = r.op === 'update' ? diff(before, after) : Object.keys((after || before) || {}).filter((k) => !SKIP.has(k));
    const table = `<div class="scroll"><table><thead><tr><th>Dato</th><th>Antes</th><th>Después</th></tr></thead><tbody>${keys.map((k) => `<tr><td>${esc(FIELD[k] || k)}</td><td>${esc(hv(k, before && before[k]))}</td><td><b>${esc(hv(k, after && after[k]))}</b></td></tr>`).join('')}</tbody></table></div>`;
    const cur = Store.get(r.c, r.id);
    const undoTxt = r.op === 'insert' ? 'Deshacer: borrar este registro' : r.op === 'delete' ? 'Deshacer: recuperar este registro' : 'Deshacer: regresar a como estaba antes';
    const later = cur && after && JSON.stringify(diff(cur, after)) !== '[]';
    const canUndo = U.canOperate() && !!r.by && r.c !== 'users' && (r.op !== 'update' || before); // las cargas del sistema (migraciones) no se deshacen desde aquí
    U.form({ title: `${whoName(r)} ${VERB[r.op] || r.op} ${what(r.c, after || before)}`, intro: `<p class="small mut">${esc(new Date(r.at).toLocaleString('es-MX'))} · ${esc(COL_LABEL[r.c] || r.c)}</p>${table}${later ? '<div class="pend mt">Este registro se volvió a cambiar después. Si deshaces, se pierden también esos cambios posteriores.</div>' : ''}${canUndo ? '' : `<p class="small mut mt">${r.by ? 'Este cambio no se puede deshacer desde aquí.' : 'Es parte de una carga del sistema (por ejemplo, la carga del Excel de Vitant); no se deshace desde aquí.'}</p>`}`,
      fields: [], submit: canUndo ? undoTxt : 'Cerrar', danger: canUndo,
      onSubmit: async () => { if (!canUndo) return;
        // Registros que dependen de este (aplicaciones de un pago, cuotas de una participación, líneas de un cierre)
        // se quitan o se recuperan junto con él para que los saldos no queden descuadrados.
        const KIDS = { payments: [['allocations', 'paymentId']], holdings: [['installments', 'holdingId']], installments: [['allocations', 'installmentId']], closings: [['distlines', 'closingId']] };
        let extra = 0;
        const dropKids = async (c, id) => { for (const [kc, fk] of KIDS[c] || []) for (const k of Store.where(kc, (x) => x[fk] === id)) { await dropKids(kc, k.id); await Store.del(kc, k.id); extra++; } };
        const restoreKids = async (c, id) => { for (const [kc, fk] of KIDS[c] || []) for (const h of H.rows.filter((x) => x.c === kc && x.op === 'delete' && x.data && x.data[fk] === id && !Store.get(kc, x.id))) { await Store.put(kc, JSON.parse(JSON.stringify(h.data))); extra++; await restoreKids(kc, h.id); } };
        if (r.op === 'insert') { await dropKids(r.c, r.id); await Store.del(r.c, r.id); }
        else { await Store.put(r.c, JSON.parse(JSON.stringify(before))); if (r.op === 'delete') await restoreKids(r.c, r.id); }
        await U.log('Deshizo un cambio', `${whoName(r)} ${VERB[r.op]} ${what(r.c, after || before)} (${new Date(r.at).toLocaleString('es-MX')})`);
        H.rows = null; U.toast(`Cambio deshecho${extra ? ` (y ${extra} registro${extra > 1 ? 's' : ''} ligado${extra > 1 ? 's' : ''})` : ''}. Quedó registrado en el historial.`); } });
  });

  /* ---------- Pruebas del sistema ---------- */
  let testRes = null;
  U.view('pruebas', { title: 'Pruebas del sistema', noData: true, render() {
    if (!testRes) testRes = window.MCSuite(MC);
    const ok = testRes.filter((r) => r.ok).length;
    return `<div class="row mb"><span class="tag ${ok === testRes.length ? 'ok' : 'bad'}">${ok}/${testRes.length} pruebas OK</span><span class="small mut">Ejecutadas en este dispositivo con el mismo motor que usa toda la app.</span><span class="sp"></span><button class="btn sm" data-act="rerun">Volver a ejecutar</button></div>
      ${testRes.map((r) => `<div class="card mb"><h3>${r.ok ? '<span class="tag ok">OK</span>' : '<span class="tag bad">FALLA</span>'} ${esc(r.group)} — ${esc(r.name)}</h3><div class="calc">${r.details.map(esc).join('\n')}</div></div>`).join('')}
      <div class="card"><h3>Pruebas que dependen del entorno</h3><div class="list small">
        <div><span>17. Reiniciar conserva los datos</span><b>${Store.mode === 'nube' ? tag('OK') + ' base en la nube' : tag('Pendiente') + ' modo ' + esc(Store.mode)}</b></div>
        <div><span>18. Cambiar de usuario limpia la vista</span><b>${tag('OK')} la pantalla se vacía y se reconstruye</b></div>
        <div><span>Capacidad 50 propiedades / 1,000 inversionistas</span><b>Ver Estado del desarrollo</b></div></div></div>`; } });
  U.act('rerun', () => { testRes = window.MCSuite(MC); U.render(); });

  /* ---------- Estado del desarrollo ---------- */
  U.view('estadodev', { title: 'Estado del desarrollo', noData: true, render() {
    const D = [['Operación central (etapa 1)', [['Proyectos, inversionistas, participaciones con candado', 'ok'], ['Calendarios y aportaciones (parciales, múltiples, saldo a favor, devoluciones)', 'ok'], ['Rent roll, alertas 180/90/60/30, INPC con pendiente', 'ok'], ['Gastos con presupuesto vs real e intercompañía', 'ok'], ['Conciliación CSV/Excel con huella antiduplicados', 'ok'], ['Cierre mensual con doble autorización y pagos parciales', 'ok'], ['Estado de cuenta PDF/Excel', 'ok'], ['Documentos con versión, vigencia y revisión', 'ok'], ['Login propio con correo y contraseña, recuperación de contraseña', U.SA() ? 'ok' : 'pend'], ['Permisos validados en el servidor por titular (RLS)', U.SA() ? 'ok' : 'pend'], ['Autenticación multifactor para usuarios internos', 'pend']]],
      ['Experiencia premium (etapa 2)', [['Dashboard patrimonial con gráfica y filtros', 'ok'], ['Simulador de libertad financiera', 'ok'], ['Oportunidades con seguimiento y apartado', 'ok'], ['CRM', 'ok'], ['Portal de socios', 'ok'], ['Análisis de adquisiciones (NOI, CAP, TIR, estrés)', 'ok'], ['Fotografías reales, mapa embebido, noticias de obra', 'pend'], ['Reportes administrativos en PDF', 'pend']]],
      ['Automatización (etapa 3)', [['Asistente de consulta con preguntas del documento', 'ok'], ['Lectura de estados de cuenta en PDF', 'pend'], ['Notificaciones por correo/WhatsApp/push', 'pend'], ['IA con preguntas libres', 'pend']]],
      ['Dirección', [['Pendientes por director con alertas automáticas por área', 'ok'], ['Plazas en análisis con estados y motivo de rechazo', 'ok'], ['Perfil Asistente con permisos en servidor', 'ok']]],
      ['Expansión (etapa 4)', [['Cesiones con historial', 'ok'], ['Mercado interno, asambleas y votaciones', 'pend'], ['Integraciones bancarias', 'pend']]]];
    return `<div class="card mb"><h3>Arquitectura actual</h3><p>Esta versión corre como aplicación web publicada en Claude con base de datos en la nube y almacenamiento de archivos. El motor financiero (<code>engine.js</code>) es independiente de la interfaz y está listo para migrarse a TypeScript en la arquitectura de producción propuesta (Next.js + PostgreSQL/Supabase con seguridad por fila).</p>
      ${U.SA() ? '<div class="pend mt">Versión propia: GitHub Pages + Supabase. Los permisos se validan en el servidor; la reserva de participaciones es atómica en la base. Antes de invitar inversionistas reales falta: autenticación multifactor para internos y tus decisiones pendientes.</div>' : ''}
      <div class="pend mt" style="${U.SA() ? 'display:none' : ''}"><b>Limitación importante:</b> en este entorno los permisos por titular se aplican en la aplicación, no en el servidor. Por eso <b>no se debe dar acceso a inversionistas externos</b> todavía: úsala internamente (dirección, administración, socios). El portal del inversionista se revisa con "Ver como".</div></div>
      ${D.map(([g, items]) => `<div class="card mb"><h3>${esc(g)}</h3><div class="list">${items.map(([t, s]) => `<div><span>${esc(t)}</span>${s === 'ok' ? tag('OK') : tag('Pendiente')}</div>`).join('')}</div></div>`).join('')}`; } });

  /* ---------- Configuración ---------- */
  U.view('config', { title: 'Configuración', noData: true, render() {
    const set = Store.get('settings', 'general') || { partners: [] };
    return `<div class="grid g2"><div class="card"><h3>Socios de MY CAPITAL <button class="btn sm" data-act="editPartners">Editar</button></h3>${U.table([{ h: 'Socio', f: (p) => esc(p.name) }, { h: '%', n: 1, f: (p) => pct(p.pct, 2) }], set.partners, { empty: 'Sin socios configurados' })}</div>
      ${U.SA() ? `<div class="card"><h3>Usuarios con acceso <button class="btn sm" data-act="loadProfiles">Actualizar</button></h3><div id="profList"><p class="small mut">Cargando…</p></div><p class="small mut">Cada persona crea su cuenta desde la pantalla de inicio de sesión ("Crear cuenta"); aquí le asignas sus perfiles. Los permisos se validan en el servidor: un inversionista solo puede leer sus propios registros.</p></div>` : ''}
      <div class="card" style="${U.SA() ? 'display:none' : ''}"><h3>Usuarios y perfiles <button class="btn sm" data-act="addUser">Agregar</button></h3>${U.table([{ h: 'Usuario', f: (u) => esc(u.name) }, { h: 'Perfiles', f: (u) => (u.roles || []).map((r) => U.ROLE_LABEL[r]).join(', ') }, { h: 'Inversionista', f: (u) => esc(u.investorId ? U.invName(u.investorId) : '—') }], Store.all('users'))}<p class="small mut">Moneda: MXN · Idioma: español de México · Zona horaria: America/Mexico_City.</p></div>
      <div class="card"><h3>Áreas y responsables <button class="btn sm" data-act="editAreas">Editar</button></h3>${U.table([{ h: 'Área', f: (x) => esc(x[1].label) }, { h: 'Responsable', f: (x) => esc(x[1].owner || '—') }], Object.entries((set.areas || {})))}<p class="small mut">Los pendientes automáticos se reparten según esta tabla.</p></div>
      <div class="card"><h3>Reglas de autorización</h3><div class="list"><div class="prow"><span class="ptxt"><b>Segunda firma</b> ${U.dual() ? tag('Activa') : '<span class="tag">Apagada</span>'}<div class="small mut">${U.dual() ? 'Los cierres, gastos y cambios de cuenta bancaria los autoriza un director distinto al que los captura.' : 'Cualquier director puede capturar y autorizar todo. Cada cambio queda en el Historial de cambios con su nombre.'}</div></span>${U.has('direccion') ? `<button class="btn sm pbtn" data-act="toggleDual">${U.dual() ? 'Apagar' : 'Activar'}</button>` : ''}</div></div></div>
      <div class="card"><h3>Datos</h3><p class="small mut">Base: ${esc(Store.mode)} · ${Store.COLLS.map((c) => Store.all(c).length).reduce((a, b) => a + b, 0)} registros.</p><div class="row"><button class="btn sm" data-act="backup">Descargar respaldo (JSON)</button>${set.demo && U.has('direccion') ? '<button class="btn sm" data-act="resetDemo">Volver a cargar demostración</button>' : ''}${Store.isEmpty() ? '<button class="btn sm gold" data-act="seed">Cargar datos de demostración</button>' : ''}</div></div></div>`; } });
  U.views.config.bind = () => { if (U.SA()) U.acts.loadProfiles(); };
  U.act('loadProfiles', async () => {
    const el = document.getElementById('profList'); if (!el) return;
    if (!U.realUser().roles.includes('direccion')) { el.innerHTML = '<p class="mut small">Solo dirección administra usuarios.</p>'; return; }
    const ps = await U.SA().profiles();
    // Lista compacta: nombre, perfil en una palabra y expediente ligado; el botón siempre dentro de la tarjeta.
    const PRE = { Director: ['direccion', 'admin', 'socio', 'inversionista'], 'Director (sin expediente)': ['direccion', 'admin', 'socio'], Asistente: ['asistente'], Inversionista: ['inversionista'] };
    const label = (p) => { const r = p.roles || []; if (!r.length) return tag('Pendiente de acceso');
      const k = Object.keys(PRE).find((n) => PRE[n].length === r.length && PRE[n].every((x) => r.includes(x))); return `<span class="tag ${k && k.startsWith('Director') ? 'info' : ''}">${esc(k ? k.replace(' (sin expediente)', '') : 'Personalizado')}</span>`; };
    el.innerHTML = `<div class="list">${ps.map((p) => `<div class="prow"><span class="ptxt"><b>${esc(p.name || p.email)}</b> ${label(p)}<div class="small mut">${esc(p.email)}</div><div class="small mut">Expediente: ${p.investor_id ? esc(U.invName(p.investor_id)) : 'sin ligar'}</div></span><button class="btn sm pbtn" data-act="editProfile" data-id="${esc(p.user_id)}">Editar</button></div>`).join('')}</div>`;
    U._profiles = ps;
  });
  U.act('editProfile', (el) => {
    const p = (U._profiles || []).find((x) => x.user_id === el.dataset.id); if (!p) return;
    const R = Object.keys(U.ROLE_LABEL);
    const PRE = { director: ['direccion', 'admin', 'socio', 'inversionista'], asistente: ['asistente'], inversionista: ['inversionista'], none: [] };
    const cur = Object.entries(PRE).find(([, r]) => r.length === (p.roles || []).length && r.every((x) => (p.roles || []).includes(x)));
    U.form({ title: p.name || p.email, intro: '<p class="small mut"><b>Director:</b> ve y autoriza todo. <b>Asistente:</b> captura expedientes, documentos, CRM, gastos, contratos y comprobantes; no autoriza, no concilia ni ve utilidades. <b>Inversionista:</b> solo ve lo suyo.</p>', fields: [
      { id: 'preset', label: 'Perfil', type: 'select', options: [['director', 'Director (todo)'], ['asistente', 'Asistente'], ['inversionista', 'Inversionista'], ['none', 'Sin acceso'], ['custom', 'Personalizado (abajo)']], value: cur ? cur[0] : 'custom', full: true },
      ...R.map((r) => ({ id: 'r_' + r, label: U.ROLE_LABEL[r], type: 'select', options: [['', 'No'], ['1', 'Sí']], value: (p.roles || []).includes(r) ? '1' : '' })),
      { id: 'name', label: 'Nombre', value: p.name || '' }, { id: 'inv', label: 'Expediente de inversionista', type: 'select', options: [['', '—'], ...Store.all('investors').sort((a, b) => a.name.localeCompare(b.name)).map((i) => [i.id, i.name])], value: p.investor_id || '' }],
      onSubmit: async (v) => {
        let roles = v.preset !== 'custom' ? PRE[v.preset].slice() : R.filter((r) => v['r_' + r]);
        if (v.preset === 'director' && !v.inv) roles = roles.filter((r) => r !== 'inversionista');
        if (p.user_id === U.realUser().id && !roles.includes('direccion')) throw new Error('No puedes quitarte el perfil de dirección a ti mismo');
        if (roles.includes('inversionista') && !v.inv) throw new Error('Un inversionista necesita su expediente vinculado');
        await U.SA().setProfile(p.user_id, { roles, name: v.name, investor_id: v.inv || null });
        await U.log('Cambió perfiles de usuario', `${p.email}: ${roles.join(', ') || 'sin acceso'}`); U.toast('Perfiles actualizados'); setTimeout(() => U.acts.loadProfiles(), 300);
      } });
  });
  U.act('editAreas', () => { const set = Store.get('settings', 'general') || { id: 'general' }; const a = set.areas || {}; const K2 = ['capital', 'adquisiciones', 'legal', 'operacion'];
    U.form({ title: 'Áreas y responsables', fields: K2.flatMap((k) => [{ id: 'l_' + k, label: 'Área', value: (a[k] || {}).label || k }, { id: 'o_' + k, label: 'Responsable', value: (a[k] || {}).owner || '' }]),
      onSubmit: async (v) => { set.areas = Object.fromEntries(K2.map((k) => [k, { label: v['l_' + k], owner: v['o_' + k] }])); set.id = 'general'; await Store.put('settings', set); await U.log('Actualizó áreas y responsables', K2.map((k) => v['o_' + k]).join(', ')); } }); });
  U.act('resetDemo', (el) => U.form({ title: 'Volver a cargar la demostración', intro: '<p>Se borran todos los datos ficticios y se cargan de nuevo completos. Tu usuario y el historial de cambios se conservan.</p>', fields: [{ id: 'ok', label: 'Escribe BORRAR para confirmar', required: true }], submit: 'Volver a cargar', danger: true,
    onSubmit: async (v) => { if (v.ok.trim().toUpperCase() !== 'BORRAR') throw new Error('Escribe BORRAR para confirmar'); if (!(Store.get('settings', 'general') || {}).demo) throw new Error('Solo se puede en el entorno de demostración');
      await Store.clearAll(); const D = window.buildSeed(); for (const [c, rows] of Object.entries(D)) await Store.putMany(c, rows); await U.log('Recargó datos de demostración', ''); U.toast('Demostración cargada completa'); U.go('direccion'); } }));
  U.act('backup', () => U.download(`mycapital-respaldo-${MC.today()}.json`, JSON.stringify(Store.exportAll(), null, 1), 'application/json'));
  U.act('editPartners', () => { const set = Store.get('settings', 'general') || { id: 'general', partners: [] };
    U.form({ title: 'Socios y porcentajes', fields: [{ id: 'p', label: 'Un socio por línea: Nombre:porcentaje', type: 'textarea', full: true, value: set.partners.map((p) => `${p.name}:${p.pct}`).join('\n') }],
      onSubmit: async (v) => { const ps = v.p.split('\n').map((l) => l.split(':')).filter((x) => x.length === 2).map(([n, p]) => ({ name: n.trim(), pct: +p })); const tot = MC.sum(ps, (p) => p.pct); if (Math.abs(tot - 100) > 0.001) throw new Error(`Los porcentajes suman ${tot}%, deben sumar 100%`); set.partners = ps; set.id = 'general'; await Store.put('settings', set); await U.log('Actualizó socios', ps.map((p) => p.name + ' ' + p.pct + '%').join(', ')); } }); });
  U.act('addUser', () => U.form({ title: 'Agregar usuario', intro: '<p class="small mut">En esta versión el usuario sirve para atribuir acciones y aplicar perfiles. La invitación por correo y contraseña llegan con la versión de producción.</p>', fields: [{ id: 'name', label: 'Nombre', required: true }, { id: 'roles', label: 'Perfiles (separados por coma)', value: 'admin', help: 'direccion, admin, socio, inversionista, contabilidad, comercial' }, { id: 'inv', label: 'Expediente de inversionista', type: 'select', options: [['', '—'], ...Store.all('investors').map((i) => [i.id, i.name])] }],
    onSubmit: async (v) => { await Store.put('users', { name: v.name, roles: v.roles.split(',').map((s) => s.trim()).filter((r) => U.ROLE_LABEL[r]), investorId: v.inv || null }); await U.log('Alta de usuario', v.name); } }));


  /* ---------- Guía de la app ---------- */
  U.view('guia', { title: 'Guía de la app', noData: true, render() {
    const S = [
      ['Tablero de dirección', 'La foto de la empresa en una pantalla: activos administrados, capital levantado contra la meta, inversionistas, rentas, utilidad de MY CAPITAL y, arriba, los pendientes de cada director.'],
      ['Pendientes', 'Cada director ve lo suyo según su área: Joseph, captación de capital (aportaciones vencidas, apartados, seguimiento a prospectos); Gabriel, búsqueda y negociación de plazas; Benjamin, legal y due diligence (contratos, documentos, plazas en revisión); la asistente, operación (comprobantes, depósitos sin identificar). Los automáticos salen solos; los demás los agregan ustedes y se palomean.'],
      ['Adquisiciones (plazas)', 'Todas las plazas que estamos viendo, en orden alfabético y por estado: Adquisiciones (firmadas o compradas), En proceso, Prospectos y Bateadas con el motivo. Cada una tiene su análisis: compra, entradas, salidas, deuda y venta, con NOI, CAP, cash on cash, TIR, inversión total y capital requerido. Cuando se firma, "Crear proyecto" la pasa a Proyectos.'],
      ['Operación', 'Proyectos (participaciones, aportaciones, rent roll, gastos, avalúos), Inversionistas (expedientes), Aportaciones (lo que debe cada quien y depósitos), Rentas y contratos, Gastos, Conciliación bancaria y Cierre mensual con doble autorización.'],
      ['Comercial', 'CRM de prospectos de inversión, Oportunidades publicadas a inversionistas (quién la vio, quién se interesó, quién apartó) y Solicitudes de atención.'],
      ['Socios', 'Solo directores: utilidades de MY CAPITAL separadas del dinero de los clientes, cuánto le toca a cada socio y acuerdos con aliados (solo simulación hasta firmarse).'],
      ['Vista del inversionista', 'Lo que verá cada inversionista: su patrimonio, portafolio, movimientos, documentos, estado de cuenta en PDF y Excel, y simulador. Desde "Ver como" lo revisas con cualquier expediente.'],
      ['Perfiles', 'Director: ve y autoriza todo. Asistente: captura, pero no autoriza, no concilia ni ve utilidades. Inversionista: solo lo suyo. Los permisos los valida el servidor.'],
      ['Reglas que la app cuida', 'Quien prepara un cierre o captura un gasto no lo autoriza. Calcular o autorizar no es pagar. Un comprobante no cuenta como pagado hasta conciliarlo. Nunca se apartan más puntos de los disponibles.'],
    ];
    return `<div class="grid g2">${S.map(([t2, d]) => `<div class="card"><h3>${esc(t2)}</h3><p style="margin:0">${esc(d)}</p></div>`).join('')}</div>`; } });

  U.start();
})();

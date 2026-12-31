/* MY CAPITAL — núcleo de la interfaz: utilidades, cálculos compartidos, navegación, permisos. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = MC.toC;
  const fmt = (c, dec) => c == null || Number.isNaN(c) ? '<span class="tag warn">Pendiente</span>'
    : `<span class="amt">${c < 0 ? '−' : ''}$${(Math.abs(c) / 100).toLocaleString('es-MX', { minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: dec ? 2 : 0 })}</span>`;
  const fmtPlain = (c, dec = true) => (c < 0 ? '-' : '') + '$' + (Math.abs(c) / 100).toLocaleString('es-MX', { minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: dec ? 2 : 0 });
  const mm = (c) => c == null ? '—' : `<span class="amt">$${(c / 1e8).toLocaleString('es-MX', { maximumFractionDigits: 1 })} M</span>`;
  const pct = (x, d = 1) => (x == null || !isFinite(x) ? '—' : x.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%');
  const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const fdate = (s) => { if (!s) return '—'; const d = MC.parseD(s); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
  const fper = (p) => { if (!p) return '—'; const [y, m] = p.split('-'); return `${MONTHS[+m - 1]} ${y}`; };
  const TAGS = { ok: ['Liquidado', 'Pagada', 'Conciliado', 'conciliado', 'Aprobado', 'Autorizado', 'En operación', 'Aprobada', 'vigente', 'Formalizado', 'Inversionista activo', 'formalizada', 'Publicada', 'Pagado', 'Resuelto', 'OK'],
    warn: ['Próximo a vencer', 'Parcialmente pagado', 'Parcialmente pagada', 'En revisión', 'en_revision', 'Pendiente de autorización', 'Pendiente', 'reservada', 'Por pagar', 'En levantamiento de capital', 'En proceso', 'Borrador', 'Apartado solicitado', 'En negociación', 'Interesado'],
    bad: ['Vencido', 'Rechazado', 'Rechazada', 'Revertido', 'revertido', 'Devuelta', 'Duplicado'], info: ['Programado', 'Calculada', 'Estimada', 'Nuevo', 'Prospecto nuevo', 'Información enviada', 'Contactado'] };
  const tag = (s) => { const k = Object.keys(TAGS).find((k) => TAGS[k].includes(s)); const label = { en_revision: 'En revisión', conciliado: 'Conciliado', revertido: 'Revertido', formalizada: 'Formalizada', reservada: 'Reservada', vigente: 'Vigente' }[s] || s; return `<span class="tag ${k || ''}">${esc(label)}</span>`; };
  const ICONS = { bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0', camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8', home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', swap: 'M7 7h13l-3-3M17 17H4l3 3', doc: 'M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6',
    star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z', chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2', chat: 'M4 5h16v11H8l-4 4z', help: 'M12 18h.01M9.1 9a3 3 0 1 1 4.2 2.7c-.8.4-1.3 1.1-1.3 2v.3',
    users: 'M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM22 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8', building: 'M4 21V5l8-3v19M12 8h8v13M8 9h.01M8 13h.01M8 17h.01M16 12h.01M16 16h.01M2 21h20',
    coins: 'M8 8a6 3 0 1 0 12 0 6 3 0 0 0-12 0zM8 8v4c0 1.7 2.7 3 6 3s6-1.3 6-3V8M4 14c0 1.7 2.7 3 6 3M4 10v8c0 1.7 2.7 3 6 3', key: 'M15 7a4 4 0 1 1-3.5 6L4 20.5V17h3v-3h3l1.5-1.5',
    bank: 'M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 21h18', lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4', target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01', search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3', check: 'M20 6L9 17l-5-5', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
    receipt: 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6' };
  const icon = (n) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ICONS.grid}"/></svg>`;

  /* ---------- Estado de la sesión (preferencias locales del dispositivo) ---------- */
  const pref = (() => { try { return JSON.parse(localStorage.getItem('mc.prefs') || '{}'); } catch (e) { return {}; } })();
  const savePref = () => { try { localStorage.setItem('mc.prefs', JSON.stringify(pref)); } catch (e) { } };
  const st = { userId: pref.userId || 'u_joseph', role: pref.role || 'direccion', hide: !!pref.hide, theme: pref.theme || '', lang: pref.lang || 'es', viewAs: null, view: '', param: '' };

  const ROLE_LABEL = { direccion: 'Dirección general', admin: 'Administración', socio: 'Socios', inversionista: 'Inversionista', contabilidad: 'Contabilidad y auditoría', comercial: 'Comercial y aliados', asistente: 'Asistente' };
  const T = { en: { 'Inicio': 'Home', 'Mi portafolio': 'My portfolio', 'Movimientos': 'Transactions', 'Documentos': 'Documents', 'Oportunidades': 'Opportunities', 'Simulador': 'Simulator', 'Asistente': 'Assistant', 'Solicitudes': 'Requests', 'Estado de cuenta': 'Statement',
    'Panel': 'Dashboard', 'Inversionistas': 'Investors', 'Proyectos': 'Projects', 'Aportaciones': 'Contributions', 'Rentas y contratos': 'Leases', 'Gastos': 'Expenses', 'Conciliación': 'Reconciliation', 'Cierre mensual': 'Monthly close', 'CRM comercial': 'CRM', 'Reportes': 'Reports', 'Bitácora': 'Audit log',
    'Tablero de dirección': 'Executive board', 'Adquisiciones': 'Acquisitions', 'Portal de socios': 'Partners', 'Aliados': 'Allies', 'Pruebas del sistema': 'System tests', 'Estado del desarrollo': 'Build status', 'Configuración': 'Settings' } };
  const t = (s) => (st.lang === 'en' && T.en[s]) || s;

  const U = window.U = { $, esc, C, fmt, fmtPlain, mm, pct, fdate, fper, tag, icon, st, t, views: {}, acts: {}, ROLE_LABEL };
  /* Identidad: en la app propia el usuario es el que inició sesión; sus perfiles vienen del servidor. */
  U.SA = () => window.MC_STANDALONE || null;
  U.realUser = () => { const sa = U.SA(); if (!sa || !sa.session) return null; const p = sa.profile || {}; const doc = Store.get('users', sa.session.user.id);
    return { id: sa.session.user.id, name: (doc && doc.name) || p.name || p.email || sa.session.user.email, roles: (doc && doc.roles) || p.roles || [], investorId: (doc && doc.investorId) || p.investor_id || null, real: true }; };
  U.canSimulate = () => { const r = U.realUser(); return !!(r && r.roles.includes('direccion') && (Store.get('settings', 'general') || {}).demo); };
  U.me = () => {
    const r = U.realUser();
    if (r) { if (st.userId && st.userId !== r.id && U.canSimulate()) { const d = Store.get('users', st.userId); if (d) return d; } return r; }
    return Store.get('users', st.userId) || { id: st.userId, name: 'Usuario', roles: ['direccion'] };
  };
  U.has = (...roles) => roles.includes(st.role);
  U.internal = () => U.has('direccion', 'admin', 'contabilidad', 'asistente');
  /* Autorizar, conciliar, apartar y confirmar: solo dirección (el servidor también lo valida) */
  U.canOperate = () => U.has('direccion', 'admin');
  U.requireOperate = () => { if (!U.canOperate()) throw new Error('Esta operación la autoriza un director'); };
  U.invName = (id) => (Store.get('investors', id) || {}).name || id;
  U.projName = (id) => (Store.get('projects', id) || {}).name || '—';
  U.userName = (id) => (id === 'excel' ? 'Importado del Excel' : (Store.get('users', id) || {}).name || id || '—');
  U.view = (name, def) => (U.views[name] = def);
  U.act = (name, fn) => (U.acts[name] = fn);
  U.log = (action, detail) => Store.log(st.userId, action, detail);
  // Doble autorización (segunda firma). Apagada por decisión de los socios: los tres directores pueden hacer todo
  // y cada cambio queda en el Historial de cambios con quién lo hizo, antes y después.
  U.dual = () => ((Store.get('settings', 'general') || {}).dualAuth === true);

  /* Inversionista activo: el propio si el perfil es inversionista; si es interno, el que se elija en "Ver como". */
  U.currentInvestor = () => {
    if (st.role === 'inversionista') return U.me().investorId || null;
    return st.viewAs || U.me().investorId || (Store.all('investors')[0] || {}).id;
  };
  /* Regla de acceso a registros de un titular (se aplica antes de pintar cualquier dato). */
  U.canSeeInvestor = (invId) => U.internal() || U.has('socio') || (st.role === 'inversionista' && U.me().investorId === invId);

  /* ---------- Cálculos compartidos (todos vía motor) ---------- */
  const K = U.K = {};
  K.holdingsOf = (invId) => Store.where('holdings', (h) => h.investorId === invId && h.status !== 'cancelada' && h.status !== 'cedida');
  /* Índices para que los cálculos escalen a miles de registros */
  K.idx = () => cached('idx', () => {
    const byHolding = new Map(), allocByInst = new Map();
    Store.all('installments').forEach((i) => { if (!byHolding.has(i.holdingId)) byHolding.set(i.holdingId, []); byHolding.get(i.holdingId).push(i); });
    Store.all('allocations').forEach((a) => { if (!allocByInst.has(a.installmentId)) allocByInst.set(a.installmentId, []); allocByInst.get(a.installmentId).push(a); });
    return { byHolding, allocByInst, payments: Store.all('payments') };
  });
  K.hsum = (h, asOf) => cached('h|' + h.id + '|' + (asOf || '') + '|' + h.status, () => { const ix = K.idx(); const insts = ix.byHolding.get(h.id) || [];
    const allocs = insts.flatMap((i) => ix.allocByInst.get(i.id) || []); const pids = new Set(allocs.map((a) => a.paymentId));
    return MC.holdingSummary(h, insts, allocs, ix.payments.filter((p) => pids.has(p.id)), asOf); });
  K.valuationAt = (p, date = MC.today()) => (p.valuations || []).filter((v) => v.date <= date).sort((a, b) => b.date.localeCompare(a.date))[0] || null;
  K.paidOnHoldingAt = (h, date) => cached('p|' + h.id + '|' + date, () => {
    const ix = K.idx(); const pm = cached('pm', () => new Map(ix.payments.map((p) => [p.id, p])));
    return MC.sum((ix.byHolding.get(h.id) || []).flatMap((i) => ix.allocByInst.get(i.id) || []).filter((a) => { const p = pm.get(a.paymentId); return p && p.status === 'conciliado' && p.date <= date; }), (a) => a.amountC);
  });
  K.cap = (p) => { if (U.internal() || U.has('socio')) return MC.capTable(p, Store.all('holdings'));
    const inv = Store.get('inventory', p.id); return inv ? { total: inv.total, own: inv.own, formal: inv.formal, reserved: inv.reserved, available: inv.available, unitPct: inv.total ? 100 / inv.total : 0, holdings: [] } : MC.capTable(p, Store.all('holdings')); };
  K.distsOf = (invId) => Store.where('distlines', (l) => l.investorId === invId);
  K.receivedOf = (invId) => K.distsOf(invId).flatMap((l) => (l.payments || []).map((p) => ({ ...p, projectId: l.projectId, period: l.period })));
  K.contribOf = (invId) => Store.where('payments', (p) => p.investorId === invId && p.status === 'conciliado');
  K.holdingValue = (h, date = MC.today()) => {
    const p = Store.get('projects', h.projectId); if (!p) return { valueC: null };
    const v = K.valuationAt(p, date); if (!v) return { valueC: null, pending: true };
    const committed = h.units * h.pricePerUnitC; const paid = K.paidOnHoldingAt(h, date);
    const share = (h.units / p.totalUnits);
    return { valueC: Math.round(v.valueC * share * (committed ? Math.min(1, paid / committed) : 0)), valuation: v, fullValueC: Math.round(v.valueC * share) };
  };
  const memo = new Map(); K.clear = () => memo.clear();
  const cached = (key, fn) => { if (!memo.has(key)) memo.set(key, fn()); return memo.get(key); };
  K.invSummary = (invId, asOf = MC.today()) => cached('inv|' + invId + '|' + asOf, () => invSummary(invId, asOf));
  const invSummary = (invId, asOf) => {
    const hs = K.holdingsOf(invId);
    let committed = 0, paid = 0, overdue = 0, value = 0, costOfValued = 0, pendingVal = 0, next = null;
    hs.forEach((h) => {
      const s = K.hsum(h, asOf); committed += s.committedC; paid += s.paidC; overdue += s.overdueC;
      if (s.next && (!next || s.next.due < next.due)) next = { ...s.next, projectId: h.projectId };
      const hv = K.holdingValue(h, asOf);
      if (hv.valueC == null) pendingVal++; else { value += hv.valueC; costOfValued += K.paidOnHoldingAt(h, asOf); }
    });
    const rec = K.receivedOf(invId).filter((p) => p.date <= asOf);
    const received = MC.sum(rec, (p) => p.amountC);
    const y1 = MC.addMonths(asOf, -12);
    const rec12 = MC.sum(rec.filter((p) => p.date > y1), (p) => p.amountC);
    const lines = K.distsOf(invId);
    const pendingDist = MC.sum(lines.filter((l) => l.approval === 'Aprobada'), (l) => MC.distPaymentStatus(l).pendingC);
    const lastRec = rec.sort((a, b) => b.date.localeCompare(a.date))[0] || null;
    const lastPeriod = lines.map((l) => l.period).sort().pop();
    const monthlyEst = MC.sum(lines.filter((l) => l.period === lastPeriod), (l) => l.netC);
    const plus = pendingVal === hs.length ? null : value - costOfValued;
    return { holdings: hs, committedC: committed, paidC: paid, pendingC: committed - paid, overdueC: overdue, valueC: pendingVal === hs.length && hs.length ? null : value, plusC: plus, pendingValuations: pendingVal,
      receivedC: received, received12C: rec12, pendingDistC: pendingDist, totalReturnPct: paid ? (((received + (plus || 0)) / paid) * 100) : null, annualYieldPct: paid ? MC.simpleRentYield(rec12, paid) : null,
      monthlyEstC: monthlyEst, lastReceived: lastRec, nextContribution: next, projects: new Set(hs.map((h) => h.projectId)).size,
      irr: MC.investorIrr(K.contribOf(invId).filter((p) => p.date <= asOf), rec, pendingVal ? null : value, asOf) };
  };
  K.series = (invId) => {
    const pays = K.contribOf(invId); const rec = K.receivedOf(invId);
    const first = [pays.map((p) => p.date), rec.map((r) => r.date)].flat().sort()[0];
    if (!first) return [];
    const out = []; let d = first.slice(0, 8) + '01'; const end = MC.today();
    while (d <= end) {
      const eom = MC.fmtD(new Date(MC.parseD(d).getFullYear(), MC.parseD(d).getMonth() + 1, 0)); const at = eom > end ? end : eom;
      const contributed = MC.sum(pays.filter((p) => p.date <= at), (p) => p.amountC);
      const rents = MC.sum(rec.filter((p) => p.date <= at), (p) => p.amountC);
      let value = 0; K.holdingsOf(invId).forEach((h) => { const hv = K.holdingValue(h, at); value += hv.valueC == null ? K.paidOnHoldingAt(h, at) : hv.valueC; });
      out.push({ date: at, contributed, rents, value, plus: value - contributed, total: value + rents - contributed });
      d = MC.addMonths(d, 1);
    }
    return out;
  };
  K.rentRoll = (pid, asOf) => { const p = Store.get('projects', pid); return MC.rentRoll(Store.where('leases', (l) => l.propertyId === pid), p ? p.gla : 0, asOf); };
  K.projectCapital = (pid) => {
    const hs = Store.where('holdings', (h) => h.projectId === pid && h.status !== 'cancelada' && h.status !== 'cedida');
    let committed = 0, paid = 0, overdue = 0;
    hs.forEach((h) => { const s = K.hsum(h); committed += s.committedC; paid += s.paidC; overdue += s.overdueC; });
    return { committedC: committed, paidC: paid, pendingC: committed - paid, overdueC: overdue, investors: new Set(hs.map((h) => h.investorId)).size };
  };
  K.openInstallments = () => {
    const out = [];
    Store.where('holdings', (h) => h.status === 'formalizada' || h.status === 'reservada').forEach((h) => {
      K.hsum(h).rows.filter((r) => r.balanceC > 0).forEach((r) => out.push({ ...r, investorId: h.investorId, investorName: U.invName(h.investorId), projectId: h.projectId }));
    });
    return out.sort((a, b) => a.due.localeCompare(b.due));
  };
  K.alerts = () => {
    const a = []; const today = MC.today();
    K.openInstallments().filter((r) => r.status === 'Vencido').forEach((r) => a.push({ lvl: 'bad', area: 'capital', text: `Aportación vencida · ${r.investorName} · ${U.projName(r.projectId)}`, amt: r.balanceC, go: 'aportaciones' }));
    Store.all('projects').forEach((p) => K.rentRoll(p.id).alerts.forEach((x) => a.push({ lvl: x.days <= 60 ? 'bad' : 'warn', area: 'legal', text: `Contrato vence en ${x.days} días · ${x.tenant} · ${p.name}`, go: 'contratos' })));
    Store.where('docs', (d) => d.expires && MC.daysBetween(today, d.expires) <= 30).forEach((d) => a.push({ lvl: MC.daysBetween(today, d.expires) < 0 ? 'bad' : 'warn', area: 'legal', text: `${d.type} ${MC.daysBetween(today, d.expires) < 0 ? 'vencido' : 'por vencer'} · ${U.invName(d.investorId)}`, go: 'documentos' }));
    (U.rentRows ? U.rentRows() : []).filter((r) => r.s.status === 'Vencido').forEach((r) => a.push({ lvl: 'bad', area: 'operacion', text: `Renta vencida · ${r.c.tenant} · ${r.s.daysLate} días`, amt: r.s.balanceC, go: 'cobranza' }));
    Store.where('oppEvents', (e) => e.type === 'me_interesa' && MC.daysBetween(String(e.at).slice(0, 10), MC.today()) <= 14).forEach((e) => { const o = Store.get('opps', e.oppId); a.push({ lvl: 'warn', area: 'capital', text: `Interesado · ${U.invName(e.investorId)} · ${o ? o.name : ''}${e.amountC ? ' · ' + U.fmtPlain(e.amountC) : ''}`, amt: e.amountC || 0, go: 'opsadmin' }); });
    Store.where('payments', (p) => p.status === 'en_revision').forEach((p) => a.push({ lvl: 'warn', area: 'operacion', text: `Comprobante por revisar · ${U.invName(p.investorId)}`, amt: p.amountC, go: 'aportaciones' }));
    Store.where('closings', (c) => c.status === 'Pendiente de autorización').forEach((c) => a.push({ lvl: 'warn', area: 'direccion', text: `Cierre por autorizar · ${U.projName(c.projectId)} · ${fper(c.period)}`, go: 'cierre' }));
    Store.where('banktx', (b) => b.status === 'Sin identificar').forEach((b) => a.push({ lvl: 'warn', area: 'operacion', text: `Depósito sin identificar · ${fdate(b.date)}`, amt: b.amountC, go: 'conciliacion' }));
    K.openInstallments().filter((r) => r.toDefine).forEach((r) => a.push({ lvl: 'warn', area: 'capital', text: `Calendario por definir · ${r.investorName} · ${U.projName(r.projectId)}`, amt: r.balanceC, go: 'aportaciones' }));
    Store.where('holdings', (h) => h.status === 'reservada').forEach((h) => a.push({ lvl: 'warn', area: 'capital', text: `Apartado por confirmar · ${U.invName(h.investorId)} · ${h.units} pts ${U.projName(h.projectId)}`, go: 'proyectos' }));
    Store.where('crm', (c) => c.source === 'Página web' && c.status === 'Prospecto nuevo').forEach((c) => a.push({ lvl: 'warn', area: 'capital', text: `Nuevo prospecto desde la página · ${c.name}`, go: 'crm' }));
    Store.where('crm', (c) => c.nextFollowUp && c.nextFollowUp <= today && !['Sin interés actualmente', 'Inversionista activo', 'Formalizado'].includes(c.status)).forEach((c) => a.push({ lvl: 'warn', area: 'capital', text: `Seguimiento a prospecto · ${c.name}`, go: 'crm' }));
    Store.where('prospects', (p) => p.status === 'Due diligence').forEach((p) => a.push({ lvl: 'warn', area: 'legal', text: `Due diligence en curso · ${p.name}`, go: 'adquisiciones' }));
    Store.where('prospects', (p) => ['Prospecto', 'En análisis', 'En negociación'].includes(p.status) && !(p.inputs && +p.inputs.price)).forEach((p) => a.push({ lvl: 'warn', area: 'adquisiciones', text: `Plaza sin precio para analizar · ${p.name}`, go: 'adquisiciones' }));
    Store.where('expenses', (e) => !e.approvedBy).forEach((e) => a.push({ lvl: 'warn', area: 'direccion', text: `Gasto por autorizar · ${e.category} · ${U.projName(e.projectId)}`, amt: e.amountC, go: 'gastos' }));
    return a;
  };

  /* ---------- Gráficas (SVG ligero) ---------- */
  U.lineChart = (series, { h = 240, fmtY = (v) => '$' + (v / 1e8).toFixed(1) + 'M' } = {}) => {
    const vw = ($('#view') && $('#view').clientWidth) || 800; const W = Math.max(300, Math.min(1200, vw - (vw < 700 ? 34 : 80))), H = vw < 700 ? Math.min(h, 210) : h, pl = vw < 700 ? 48 : 56, pr = 10, pt = 14, pb = 26;
    const all = series.flatMap((s) => s.pts.map((p) => p.y)); if (!all.length) return '<div class="empty">Sin datos para graficar</div>';
    let lo = Math.min(0, ...all), hi = Math.max(...all) || 1; hi += (hi - lo) * 0.08;
    const n = Math.max(...series.map((s) => s.pts.length)); const X = (i) => pl + (i * (W - pl - pr)) / Math.max(1, n - 1); const Y = (v) => pt + (H - pt - pb) * (1 - (v - lo) / (hi - lo));
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((k) => lo + (hi - lo) * k);
    const labels = series[0].pts; const step = Math.max(1, Math.ceil(labels.length / (W < 500 ? 3 : 6)));
    return `<svg class="chart" style="height:auto" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfica">
      ${ticks.map((v) => `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${pl - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="var(--ink2)" class="amt">${esc(fmtY(v))}</text>`).join('')}
      ${labels.map((p, i) => i % step === 0 || i === labels.length - 1 ? `<text x="${X(i)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="var(--ink2)">${esc(p.x)}</text>` : '').join('')}
      ${series.map((s) => `<path d="${s.pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join(' ')}" fill="none" stroke="${s.color}" stroke-width="${s.w || 2.2}" vector-effect="non-scaling-stroke" ${s.dash ? 'stroke-dasharray="5 5"' : ''}/>`).join('')}
    </svg><div class="row small mut">${series.map((s) => `<span class="row" style="gap:6px"><i style="width:14px;height:3px;background:${s.color};display:inline-block;border-radius:2px"></i>${esc(s.name)}</span>`).join('')}</div>`;
  };
  U.bars = (rows) => `<div style="display:grid;gap:10px">${rows.map((r) => `<div><div class="row small"><span>${esc(r.label)}</span><span class="sp"></span><b>${r.valueHtml}</b></div><div class="bar mt" style="margin-top:4px"><i style="width:${Math.max(0, Math.min(100, r.pct)).toFixed(1)}%;${r.color ? 'background:' + r.color : ''}"></i></div></div>`).join('')}</div>`;
  /* Ilustración del inmueble (sin fotografías aún: se generan por tipo de propiedad) */
  U.propArt = (p) => {
    // Foto real de la plaza (la sube un director en Proyectos → Foto de la plaza); si no hay, el dibujo genérico.
    if (p && p.cover) return `<img class="cover" src="${U.esc(p.cover)}" alt="Foto de ${U.esc(p.name || 'la plaza')}">`;
    const hues = [['#1A293E', '#2B4466', '#B6824B'], ['#202524', '#3A4442', '#C99A63'], ['#283C57', '#3F5A7E', '#D2A877']][(p.hue || 0) % 3];
    const auto = /automotriz/i.test(p.type);
    return `<svg viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="150" fill="${hues[0]}"/><circle cx="330" cy="38" r="20" fill="${hues[2]}" opacity=".85"/>
      <rect x="0" y="118" width="400" height="32" fill="${hues[1]}"/>
      ${auto ? `<path d="M40 118V70l90-22 90 22v48z" fill="${hues[1]}"/><rect x="62" y="80" width="136" height="38" fill="#ffffff22"/><rect x="230" y="92" width="130" height="26" fill="${hues[1]}"/><path d="M250 112h40l6-8h-52z" fill="${hues[2]}"/>`
        : `<rect x="30" y="64" width="160" height="54" fill="${hues[1]}"/><rect x="200" y="48" width="170" height="70" fill="${hues[1]}"/>${[0, 1, 2, 3].map((i) => `<rect x="${44 + i * 36}" y="80" width="26" height="38" fill="#ffffff1c"/>`).join('')}${[0, 1, 2, 3].map((i) => `<rect x="${214 + i * 40}" y="66" width="30" height="52" fill="#ffffff1c"/>`).join('')}<rect x="200" y="44" width="170" height="6" fill="${hues[2]}"/>`}
    </svg>`;
  };

  /* ---------- Modales, formularios, avisos ---------- */
  U.toast = (msg, err) => { const el = $('#toast'); el.textContent = msg; el.className = 'toast on' + (err ? ' err' : ''); clearTimeout(U._tt); U._tt = setTimeout(() => (el.className = 'toast'), 3800); };
  U.modal = (html) => { $('#modalBox').innerHTML = html; $('#modal').classList.add('on'); if (matchMedia('(max-width:900px)').matches) { $('#modalBox').setAttribute('tabindex', '-1'); $('#modalBox').focus({ preventScroll: true }); } else { const f = $('#modalBox input,#modalBox select,#modalBox button'); f && f.focus(); } };
  U.close = () => $('#modal').classList.remove('on');
  U.form = ({ title, intro = '', fields, submit = 'Guardar', onSubmit, danger }) => {
    U.modal(`<h2>${esc(title)}</h2>${intro}<form id="mf" class="grid g2" novalidate>${fields.map((f) => {
      const id = 'f_' + f.id, val = f.value == null ? '' : f.value;
      const ctl = f.type === 'select' ? `<select class="sel" id="${id}" ${f.required ? 'required' : ''}>${f.options.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`
        : f.type === 'textarea' ? `<textarea class="inp" id="${id}">${esc(val)}</textarea>`
          : `<input class="inp" id="${id}" type="${f.type || 'text'}" value="${esc(val)}" ${f.step ? `step="${f.step}"` : ''} ${f.type === 'number' ? 'inputmode="decimal"' : ''} ${f.min != null ? `min="${f.min}"` : ''} ${f.required ? 'required' : ''} ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ''}>`;
      return `<label class="fl" style="${f.full ? 'grid-column:1/-1' : ''}"><span>${esc(f.label)}</span>${ctl}${f.help ? `<small>${f.help}</small>` : ''}</label>`;
    }).join('')}<div class="row" style="grid-column:1/-1;justify-content:flex-end;margin-top:8px"><span id="mferr" class="small" style="color:var(--bad);flex:1"></span><button type="button" class="btn ghost" data-act="close">Cancelar</button><button class="btn ${danger ? 'gold' : 'pri'}" type="submit">${esc(submit)}</button></div></form>`);
    $('#mf').addEventListener('submit', async (e) => {
      e.preventDefault(); const v = {}; let miss = null;
      fields.forEach((f) => { const el = $('#f_' + f.id); v[f.id] = f.type === 'number' ? (el.value === '' ? null : Number(el.value)) : el.value.trim(); if (f.required && (v[f.id] === '' || v[f.id] == null)) miss = miss || f.label; });
      if (miss) { $('#mferr').textContent = `Falta: ${miss}`; return; }
      const btn = e.submitter || $('#mf button[type=submit]'); btn.disabled = true;
      try { const r = await onSubmit(v); if (r !== false) U.close(); } catch (err) { $('#mferr').textContent = err.message || String(err); } finally { btn.disabled = false; }
    });
  };
  U.pending = (what, dep) => `<div class="pend"><b>${esc(what)}</b> · ${dep}</div>`;
  U.kpi = (l, v, s = '') => `<div class="card kpi"><div class="l">${l}</div><div class="v">${v}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`;
  U.table = (cols, rows, { cls = 'stack', empty = 'Sin registros', click } = {}) => rows.length
    ? `<div class="${cls === 'scroll' ? 'scroll' : ''}"><table class="${cls === 'scroll' ? 'stack' : cls}"><thead><tr>${cols.map((c) => `<th class="${c.n ? 'n' : ''}">${esc(c.h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr ${click ? `class="click" data-act="${click}" data-id="${esc(r._id)}" tabindex="0"` : ''}>${cols.map((c) => `<td class="${c.n ? 'n' : ''}">${c.f(r, i)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
    : `<div class="empty">${esc(empty)}</div>`;
  U.investorPicker = () => U.internal() || U.has('socio') ? `<label class="row small mut">Ver como inversionista <select class="sel" data-chg="viewAs" style="width:auto">${Store.all('investors').sort((a, b) => a.name.localeCompare(b.name)).map((i) => `<option value="${esc(i.id)}" ${i.id === U.currentInvestor() ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</select></label>` : '';

  /* Exportaciones: CSV/Excel con las mismas cifras del motor. */
  U.download = async (filename, data, type) => {
    try {
      const d = window.claude && (await window.claude.use('downloads'));
      if (d) { await d.save({ filename, data: data instanceof Blob ? data : new Blob([data], { type }) }); return U.toast('Archivo listo: ' + filename); }
    } catch (e) { console.warn(e); }
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })); a.download = filename; a.click(); U.toast('Descarga iniciada: ' + filename); }
    catch (e) { U.toast('No se pudo descargar en esta vista. Usa "Copiar".', true); }
  };
  U.toCSV = (cols, rows) => '\uFEFF' + [cols.map((c) => c.h), ...rows.map((r) => cols.map((c) => (c.x ? c.x(r) : '')))].map((line) => line.map((v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(',')).join('\n');
  U.loadScript = (src) => new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('No se pudo cargar ' + src)); document.head.appendChild(s); });
  U.xlsx = async (filename, sheets) => {
    await U.loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
    const wb = XLSX.utils.book_new();
    sheets.forEach(({ name, cols, rows }) => { const ws = XLSX.utils.aoa_to_sheet([cols.map((c) => c.h), ...rows.map((r) => cols.map((c) => (c.x ? c.x(r) : '')))]); XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31)); });
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    await U.download(filename, new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  };

  /* ---------- Navegación ---------- */
  const NAV = [
    { g: 'Inversionista', items: [['inicio', 'Inicio', 'home'], ['avisos', 'Avisos', 'bell'], ['portafolio', 'Mi portafolio', 'grid'], ['movimientos', 'Movimientos', 'swap'], ['documentos', 'Documentos', 'doc'], ['oportunidades', 'Oportunidades', 'star'], ['simulador', 'Simulador', 'target'], ['estado', 'Estado de cuenta', 'receipt'], ['solicitudes', 'Solicitudes', 'chat'], ['asistente', 'Asistente', 'help']], roles: ['inversionista'] },
    { g: 'Dirección', items: [['direccion', 'Tablero de dirección', 'chart'], ['pendientes', 'Pendientes', 'check'], ['calendario', 'Calendario', 'list'], ['adquisiciones', 'Adquisiciones', 'search'], ['presentaciones', 'Presentaciones', 'doc'], ['asistente', 'Asistente', 'help']], roles: ['direccion'] },
    { g: 'Mi trabajo', items: [['pendientes', 'Pendientes', 'check'], ['calendario', 'Calendario', 'list'], ['adquisiciones', 'Plazas', 'search']], roles: ['asistente'] },
    { g: 'Operación', items: [['admin', 'Panel', 'home'], ['inversionistas', 'Inversionistas', 'users'], ['proyectos', 'Proyectos', 'building'], ['aportaciones', 'Aportaciones', 'coins'], ['contratos', 'Rentas y contratos', 'key'], ['cobranza', 'Cobranza de rentas', 'coins'], ['gastos', 'Gastos', 'receipt'], ['conciliacion', 'Conciliación', 'bank'], ['cierre', 'Cierre mensual', 'check']], roles: ['direccion', 'admin', 'asistente'] },
    { g: 'Comercial', items: [['crm', 'CRM comercial', 'users'], ['opsadmin', 'Oportunidades', 'star'], ['presentaciones', 'Presentaciones', 'doc'], ['solicitudes', 'Solicitudes', 'chat']], roles: ['direccion', 'admin', 'comercial', 'asistente'] },
    { g: 'Socios', items: [['socios', 'Portal de socios', 'lock'], ['aliados', 'Aliados', 'users']], roles: ['socio', 'direccion'] },
    { g: 'Control', items: [['reportes', 'Reportes', 'list'], ['bitacora', 'Historial de cambios', 'shield'], ['pruebas', 'Pruebas del sistema', 'check'], ['estadodev', 'Estado del desarrollo', 'doc'], ['config', 'Configuración', 'key'], ['guia', 'Guía de la app', 'help']], roles: ['direccion', 'admin', 'contabilidad'] },
    { g: 'Ayuda', items: [['guia', 'Guía de la app', 'help']], roles: ['inversionista', 'socio', 'asistente', 'comercial'] },
  ];
  const MOBILE_TABS = {
    inversionista: [['inicio', 'Inicio', 'home'], ['portafolio', 'Portafolio', 'grid'], ['movimientos', 'Movimientos', 'swap'], ['estado', 'Estado', 'receipt']],
    direccion: [['direccion', 'Tablero', 'chart'], ['pendientes', 'Pendientes', 'check'], ['adquisiciones', 'Plazas', 'search'], ['admin', 'Operación', 'home']],
    admin: [['admin', 'Panel', 'home'], ['aportaciones', 'Aportaciones', 'coins'], ['conciliacion', 'Bancos', 'bank'], ['cierre', 'Cierre', 'check']],
    socio: [['socios', 'Socios', 'lock'], ['aliados', 'Aliados', 'users'], ['inicio', 'Mi inversión', 'home']],
    contabilidad: [['reportes', 'Reportes', 'list'], ['cierre', 'Cierre', 'check'], ['bitacora', 'Historial de cambios', 'shield']],
    asistente: [['pendientes', 'Pendientes', 'check'], ['inversionistas', 'Expedientes', 'users'], ['aportaciones', 'Aportaciones', 'coins'], ['crm', 'CRM', 'chat']],
    comercial: [['crm', 'CRM', 'users'], ['opsadmin', 'Oportunidades', 'star'], ['solicitudes', 'Solicitudes', 'chat']],
  };
  const DEFAULT = { asistente: 'pendientes', inversionista: 'inicio', direccion: 'direccion', admin: 'admin', socio: 'socios', contabilidad: 'reportes', comercial: 'crm' };
  U.allowed = (v) => {
    if (['pruebas', 'estadodev', 'guia'].includes(v)) return true;
    if (st.role === 'asistente') return !['socios', 'aliados', 'direccion', 'config', 'bitacora'].includes(v) && (NAV.some((g) => g.roles.includes('asistente') && g.items.some((i) => i[0] === v)) || ['proyecto', 'documentos', 'movimientos', 'inicio', 'portafolio', 'estado'].includes(v));
    if (st.role === 'inversionista') return NAV[0].items.some((i) => i[0] === v) || v === 'proyecto';
    if (v === 'proyecto') return true;
    if (NAV[0].items.some((i) => i[0] === v)) return true; // internos pueden ver como inversionista
    return NAV.some((g) => g.roles.includes(st.role) && g.items.some((i) => i[0] === v)) || (U.has('direccion') && v !== '');
  };
  // Menú lateral encogido en todas las pantallas (incluido el tablero) para dar todo el espacio al contenido.
  // El botón ☰ lo abre o cierra a mano; al cambiar de sección vuelve a encogerse.
  let navFor = null;
  const navAuto = () => { const k = st.role + '|' + st.view; if (k === navFor) return; navFor = k; document.body.classList.add('navmin'); };
  U.act('navToggle', () => document.body.classList.toggle('navmin'));
  function renderNav() {
    navAuto();
    const groups = NAV.filter((g) => g.roles.includes(st.role));
    if (st.role !== 'inversionista' && U.internal()) groups.push({ g: 'Vista del inversionista', items: [['inicio', 'Inicio', 'home'], ['portafolio', 'Mi portafolio', 'grid'], ['movimientos', 'Movimientos', 'swap'], ['simulador', 'Simulador', 'target'], ['estado', 'Estado de cuenta', 'receipt']] });
    const seen = new Set();
    $('#nav').innerHTML = groups.map((g) => `<div class="grp">${esc(g.g)}</div>` + g.items.filter((i) => { const k = g.g + i[0]; if (seen.has(k)) return false; seen.add(k); return true; })
      .map(([id, label, ic]) => `<button data-go="${id}" class="${st.view === id ? 'on' : ''}" title="${esc(t(label))}" aria-label="${esc(t(label))}">${icon(ic)}<span>${esc(t(label))}</span></button>`).join('')).join('')
      + `<div class="sp"></div><div class="small sidefoot" style="color:#8E9BB0;padding:16px 10px 0">Datos: ${esc(Store.mode)}${Store.mode === 'local' ? ' (solo este navegador)' : ''}</div>`;
    const tabs = MOBILE_TABS[st.role] || [];
    $('#mtab').innerHTML = tabs.map(([id, label, ic]) => `<button data-go="${id}" class="${st.view === id ? 'on' : ''}" aria-label="${esc(label)}">${icon(ic)}<span>${esc(t(label))}</span></button>`).join('') + `<button data-act="menu" aria-label="Más secciones">${icon('list')}<span>Más</span></button>`;
  }
  function renderTop() {
    const r = U.realUser();
    const users = r ? (U.canSimulate() ? [r, ...Store.all('users').filter((u) => !u.real && u.id !== r.id)] : [r]) : Store.all('users');
    $('#userSel').style.display = r && !U.canSimulate() ? 'none' : '';
    $('#userSel').innerHTML = (users.length ? users : [U.me()]).map((u) => `<option value="${esc(u.id)}" ${u.id === st.userId ? 'selected' : ''}>${esc(u.name)}</option>`).join('');
    const roles = U.me().roles || ['direccion'];
    if (!roles.includes(st.role)) st.role = roles[0];
    $('#roleSel').innerHTML = roles.map((r) => `<option value="${r}" ${r === st.role ? 'selected' : ''}>${esc(ROLE_LABEL[r] || r)}</option>`).join('');
    { const s = Store.get('settings', 'general'); $('#demoBar').style.display = s && s.demo === true ? '' : 'none'; }
    { const inv = U.currentInvestor && U.currentInvestor(); const n = inv && U.unread ? U.unread() : 0; const b = $('#bellBtn'); if (b) { b.style.display = st.role === 'inversionista' || (U.realUser() && U.me().investorId) ? '' : 'none'; b.querySelector('i').textContent = n > 9 ? '9+' : n; b.querySelector('i').style.display = n ? '' : 'none'; } }
    $('#meBtn').textContent = (U.me().name || 'U').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
    document.body.classList.toggle('hide', st.hide);
    $('#langBtn').textContent = st.lang.toUpperCase();
    if (st.theme) document.documentElement.dataset.theme = st.theme; else delete document.documentElement.dataset.theme;
  }
  let renderQueued = false, forceRender = false;
  U.render = (force) => {
    if (force) forceRender = true;
    if (renderQueued) return; renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      const active = document.activeElement; if (!forceRender && active && $('#view').contains(active) && /INPUT|TEXTAREA|SELECT/.test(active.tagName) && !active.dataset.chg) return; // no interrumpir captura
      forceRender = false;
      K.clear(); renderTop(); renderNav();
      const def = U.views[st.view];
      if (!def) { const d = DEFAULT[st.role] || 'inicio'; if (st.view !== d && U.views[d]) { st.view = d; st.param = ''; history.replaceState(null, '', location.pathname + location.search); renderQueued = false; return U.render(); } $('#view').innerHTML = '<div class="empty">Pantalla no encontrada</div>'; return; }
      if (!U.allowed(st.view)) { $('#view').innerHTML = `<div class="card empty"><h2 style="font-family:var(--sans)">Acceso denegado</h2><p>Tu perfil (${esc(ROLE_LABEL[st.role])}) no tiene permiso para esta sección.</p></div>`; $('#title').textContent = 'Acceso denegado'; return; }
      $('#title').textContent = t(typeof def.title === 'function' ? def.title(st.param) : def.title);
      if (Store.isEmpty() && !def.noData) { $('#view').innerHTML = emptyState(); U.hideSplash(); return; }
      try { $('#view').innerHTML = def.render(st.param); def.bind && def.bind(st.param); U.hideSplash(); } catch (e) { U.hideSplash(); console.error(e); $('#view').innerHTML = `<div class="card"><b>Error al mostrar esta pantalla.</b><div class="calc">${esc(e.stack || e.message)}</div></div>`; }
    });
  };
  function emptyState() {
    return `<div class="card" style="max-width:640px;margin:6vh auto;text-align:center;padding:36px"><h2 style="font:600 30px var(--sans);margin-bottom:10px">Bienvenido a MY CAPITAL</h2>
      <p class="mut">La base de datos está vacía. Puedes cargar un entorno de demostración con datos ficticios (3 proyectos, 10 inversionistas, contratos, aportaciones y cierres) o empezar a capturar tu información real.</p>
      <div class="row" style="justify-content:center;margin-top:18px"><button class="btn gold" data-act="seed">Cargar datos de demostración</button><button class="btn" data-go="config">Empezar con datos reales</button></div>
      <p class="small mut" style="margin-top:14px">Estado de la base: ${esc(Store.mode)}</p></div>`;
  }
  /* Quita la pantalla de arranque cuando ya hay algo real que mostrar */
  U.hideSplash = () => { const sp = document.getElementById('splash'); if (sp && !sp.classList.contains('out')) { sp.classList.add('out'); setTimeout(() => sp.remove(), 300); } };
  setTimeout(U.hideSplash, 25000);
  U.go = (view, param = '') => {
    st.view = view; st.param = param; const h = '#' + view + (param ? '-' + param : '');
    if (location.hash !== h) history.replaceState(null, '', h);
    $('#side').classList.remove('open'); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); window.scrollTo(0, 0); U.render(true);
  };
  /* Lee la pantalla de la dirección. Cualquier cosa que no sea una pantalla de la app (restos de enlaces de
     correo como #access_token o #error, o direcciones viejas guardadas en el ícono) lleva al inicio del perfil. */
  const fromHash = () => {
    const h = decodeURIComponent(location.hash.slice(1));
    if (!h || /[=&]/.test(h)) { if (h) history.replaceState(null, '', location.pathname + location.search); return [DEFAULT[st.role] || 'inicio', '']; }
    const i = h.indexOf('-'); const v = i < 0 ? h : h.slice(0, i);
    if (!U.views[v]) { history.replaceState(null, '', location.pathname + location.search); return [DEFAULT[st.role] || 'inicio', '']; }
    return [v, i < 0 ? '' : h.slice(i + 1)];
  };

  /* ---------- Eventos ---------- */
  document.addEventListener('click', async (e) => {
    const go = e.target.closest('[data-go]'); if (go) { e.preventDefault(); U.go(go.dataset.go, go.dataset.p || ''); return; }
    const a = e.target.closest('[data-act]'); if (!a) { if (e.target.id === 'modal') U.close(); return; }
    const fn = U.acts[a.dataset.act]; if (!fn) return;
    e.preventDefault();
    try { await fn(a, e); } catch (err) { console.error(err); U.toast(err.message || 'Error', true); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') U.close(); if (e.key === 'Enter' && e.target.matches('tr.click')) e.target.click(); });
  document.addEventListener('change', (e) => { const c = e.target.dataset.chg; if (c && U.acts['chg_' + c]) U.acts['chg_' + c](e.target); });
  U.act('close', () => U.close());
  /* Hoja de sesión para iPhone: usuario, perfil, ocultar cantidades, tema e idioma */
  U.act('meSheet', () => {
    const u = U.me(); const sim = !U.realUser() || U.canSimulate(); const dark = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
    U.modal(`<h2>${esc(u.name)}</h2><div class="small mut" style="margin-top:-8px;margin-bottom:8px">${esc(ROLE_LABEL[st.role] || '')} · datos ${esc(Store.mode)}</div>
      ${sim ? `<label class="sheet-row"><span>${U.realUser() ? 'Simular usuario (demo)' : 'Usuario'}</span><select class="sel" id="shUser" style="width:auto;max-width:60%">${[...(U.realUser() ? [U.realUser()] : []), ...Store.all('users').filter((x) => !x.real && (!U.realUser() || x.id !== U.realUser().id))].map((x) => `<option value="${esc(x.id)}" ${x.id === st.userId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>` : ''}
      <label class="sheet-row"><span>Perfil</span><select class="sel" id="shRole" style="width:auto;max-width:60%">${(u.roles || []).map((r) => `<option value="${r}" ${r === st.role ? 'selected' : ''}>${esc(ROLE_LABEL[r])}</option>`).join('')}</select></label>
      <div class="sheet-row"><span>Ocultar cantidades</span><button class="btn sm" data-act="shHide">${st.hide ? 'Mostrar' : 'Ocultar'}</button></div>
      <div class="sheet-row"><span>Apariencia</span><button class="btn sm" data-act="shTheme">${dark ? 'Modo claro' : 'Modo oscuro'}</button></div>
      ${U.SA() && U.SA().mfa ? '<div class="sheet-row"><span>Verificación en dos pasos</span><button class="btn sm" data-act="mfa2">Configurar</button></div>' : ''}
      <div class="sheet-row" style="border:0"><span>Idioma</span><button class="btn sm" data-act="shLang">${st.lang === 'es' ? 'English' : 'Español'}</button></div>
      <button class="btn pri" style="width:100%;justify-content:center;margin-top:10px" data-act="close">Listo</button>
      ${U.SA() ? '<button class="btn ghost" style="width:100%;justify-content:center;margin-top:8px" data-act="signOut">Cerrar sesión</button>' : ''}`);
    if ($('#shUser')) $('#shUser').addEventListener('change', (e) => { $('#userSel').innerHTML = `<option value="${esc(e.target.value)}"></option>`; $('#userSel').value = e.target.value; $('#userSel').dispatchEvent(new Event('change')); });
    $('#shRole').addEventListener('change', (e) => { U.close(); $('#roleSel').value = e.target.value; $('#roleSel').dispatchEvent(new Event('change')); });
  });
  U.act('mfa2', async () => { const M = U.SA().mfa; let on;
    try { on = await M.status(); } catch (e) { return U.toast('No se pudo consultar: ' + e.message); }
    if (on.length) return U.modal(`<h2>Verificación en dos pasos</h2><p><span class="tag ok">Activa</span></p><p class="mut">Cada vez que entres en un dispositivo nuevo te pediremos el código de tu app autenticadora.</p>
      <button class="btn" style="width:100%;justify-content:center" data-act="mfaOff" data-id="${esc(on[0].id)}">Quitar la verificación</button><button class="btn pri" style="width:100%;justify-content:center;margin-top:8px" data-act="close">Listo</button>`);
    let f; try { f = await M.enroll(); } catch (e) { return U.toast('No se pudo iniciar: ' + e.message); }
    U.modal(`<h2>Activar verificación en dos pasos</h2><ol class="small" style="padding-left:18px;line-height:1.6"><li>Abre tu app autenticadora (Google Authenticator, Authy, o en iPhone: Ajustes → Contraseñas).</li><li>Escanea este código. Si estás en el mismo celular, copia la clave de abajo.</li><li>Escribe el código de 6 dígitos que te aparece.</li></ol>
      <div style="text-align:center;margin:10px 0"><img src="${f.qr}" alt="Código QR" style="width:180px;height:180px;background:#fff;border-radius:12px;padding:8px"></div>
      <div class="small mut" style="text-align:center;word-break:break-all;user-select:all">${esc(f.secret)}</div>
      <input class="inp" id="mfaCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" style="font-size:22px;letter-spacing:6px;text-align:center;margin-top:12px">
      <div id="mfaErr" class="err small" style="margin-top:6px"></div><button class="btn pri" style="width:100%;justify-content:center;margin-top:10px" data-act="mfaOn" data-id="${esc(f.id)}">Activar</button>`); });
  U.act('mfaOn', async (el) => { try { await U.SA().mfa.verify(el.dataset.id, ($('#mfaCode').value || '').trim()); U.close(); await U.log('Activó verificación en dos pasos', U.me().name); U.toast('Verificación en dos pasos activada'); } catch (e) { $('#mfaErr').textContent = e.message; } });
  U.act('mfaOff', async (el) => { if (!confirm('¿Quitar la verificación en dos pasos de tu cuenta?')) return; try { await U.SA().mfa.remove(el.dataset.id); U.close(); await U.log('Quitó verificación en dos pasos', U.me().name); U.toast('Verificación quitada'); } catch (e) { U.toast(e.message); } });
  U.act('signOut', () => U.SA() && U.SA().signOut());
  U.act('shHide', () => { $('#hideBtn').click(); U.acts.meSheet(); });
  U.act('shTheme', () => { $('#themeBtn').click(); U.acts.meSheet(); });
  U.act('shLang', () => { $('#langBtn').click(); U.acts.meSheet(); });
  U.act('menu', () => $('#side').classList.add('open'));
  U.act('chg_viewAs', (el) => { st.viewAs = el.value; U.render(); });
  U.act('seed', async (el) => {
    el.disabled = true; el.textContent = 'Cargando…';
    const D = window.buildSeed(); const total = Object.values(D).reduce((a, x) => a + x.length, 0); let done = 0;
    for (const [c, rows] of Object.entries(D)) { await Store.putMany(c, rows); done += rows.length; el.textContent = `Cargando… ${Math.round((done / total) * 100)}%`; }
    await U.log('Cargó datos de demostración', `${total} registros`);
    const r = U.realUser(); if (r && !r.investorId) { try { await U.SA().setProfile(r.id, { investor_id: 'inv_joseph' }); U.SA().profile.investor_id = 'inv_joseph'; } catch (e) { console.warn(e); } }
    U.toast(`Entorno de demostración listo (${total} registros)`); st.view = DEFAULT[st.role]; U.render();
  });
  $('#menuBtn').addEventListener('click', () => $('#side').classList.add('open'));
  $('#side').addEventListener('click', (e) => { if (e.target.id === 'side') $('#side').classList.remove('open'); });
  $('#userSel').addEventListener('change', (e) => {
    // Cambiar de usuario limpia toda la vista anterior (prueba 18)
    st.userId = e.target.value; const u = U.me(); st.role = (u.roles || [])[0]; st.viewAs = null; pref.userId = st.userId; pref.role = st.role; savePref();
    $('#view').innerHTML = ''; U.close(); U.go(DEFAULT[st.role]);
  });
  $('#roleSel').addEventListener('change', (e) => { st.role = e.target.value; st.viewAs = null; pref.role = st.role; savePref(); $('#view').innerHTML = ''; U.go(DEFAULT[st.role]); });
  $('#hideBtn').addEventListener('click', () => { st.hide = !st.hide; pref.hide = st.hide; savePref(); document.body.classList.toggle('hide', st.hide); });
  $('#themeBtn').addEventListener('click', () => { const dark = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches); st.theme = dark ? 'light' : 'dark'; pref.theme = st.theme; savePref(); renderTop(); });
  $('#langBtn').addEventListener('click', () => { st.lang = st.lang === 'es' ? 'en' : 'es'; pref.lang = st.lang; savePref(); U.render(); });
  let lastW = innerWidth; window.addEventListener('resize', () => { clearTimeout(U._rz); U._rz = setTimeout(() => { if (Math.abs(innerWidth - lastW) > 40) { lastW = innerWidth; U.render(); } }, 200); });
  window.addEventListener('hashchange', () => { const [v, p] = fromHash(); if (v !== st.view || p !== st.param) { st.view = v; st.param = p; U.render(); } });
  Store.onError = (e) => U.toast('No se pudo guardar: ' + ((e && (e.message || e.code)) || 'error'), true);

  // Arranca cuando ya cargaron TODAS las partes de la app (v_inv, v_admin, v_exec, v_portal): si la base responde
  // antes, esperar evita pantallas con funciones que aún no existen.
  U.start = () => {
    if (document.readyState === 'loading') return document.addEventListener('DOMContentLoaded', U.start, { once: true });
    Store.onReady(() => {
      if (U.realUser()) { if (!U.canSimulate() || !Store.get('users', st.userId)) st.userId = U.realUser().id; }
      else if (!Store.get('users', st.userId) && Store.all('users').length) { st.userId = Store.all('users')[0].id; }
      const roles = U.me().roles || ['direccion']; if (!roles.includes(st.role)) st.role = roles[0];
      const [v, p] = fromHash(); st.view = U.views[v] ? v : (DEFAULT[st.role] || 'inicio'); st.param = p;
      U.render();
      Store.subscribe(() => { K.clear(); U.render(); });
    });
  };
})();

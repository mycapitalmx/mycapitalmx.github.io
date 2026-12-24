/* MY CAPITAL — Operación diaria: cobranza de rentas (cargos, pagos, morosidad, puntualidad) y calendario general.
   Los cálculos viven en engine.js (MC.rentCharge, MC.chargeStatus, MC.punctuality); aquí solo pantallas. */
(function () {
  'use strict';
  const { esc, fmt, fdate, tag, K, st } = U;
  const C = (v) => Math.round(Number(v || 0) * 100);
  const today = () => MC.today();
  const month = () => today().slice(0, 7);
  const leaseOf = (id) => Store.get('leases', id) || {};
  const fper = (p) => { const [y, m] = p.split('-'); return ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][+m - 1] + ' ' + y; };
  const addMonth = (p, n) => { const [y, m] = p.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return d.toISOString().slice(0, 7); };

  /* ---------- Cobranza ---------- */
  // Todos los cargos guardados, con su estado calculado al día de hoy.
  U.rentRows = () => { const t = today(); return Store.all('rentcharges').map((c) => ({ c, l: leaseOf(c.leaseId), s: MC.chargeStatus(c, t, leaseOf(c.leaseId)) })); };
  const STATUS_TAG = { Pagado: 'ok', 'Pagado con atraso': 'warn', Vencido: 'bad', Parcial: 'warn', 'Por cobrar': '', 'Por vencer': '' };
  const stTag = (s) => `<span class="tag ${STATUS_TAG[s] || ''}">${esc(s)}</span>`;
  const cob = { tab: 'mes', period: null, pid: '' };

  U.view('cobranza', { title: 'Cobranza de rentas', render() {
    const per = cob.period || month(); const pids = Store.all('projects'); const t = today();
    const inPid = (c) => !cob.pid || c.propertyId === cob.pid;
    const rows = U.rentRows().filter((r) => inPid(r.c));
    const monthRows = rows.filter((r) => r.c.period === per).sort((a, b) => (b.c.totalC - a.c.totalC));
    const active = Store.where('leases', (l) => MC.leaseActiveIn(l, per) && (!cob.pid || l.propertyId === cob.pid));
    const missing = active.filter((l) => !Store.get('rentcharges', `rc_${l.id}_${per}`));
    const overdue = rows.filter((r) => r.s.status === 'Vencido').sort((a, b) => b.s.daysLate - a.s.daysLate);
    const dueSoFar = rows.filter((r) => r.c.due <= t);
    const moro = MC.sum(dueSoFar, (r) => r.s.dueC) ? (MC.sum(overdue, (r) => r.s.balanceC) / MC.sum(dueSoFar, (r) => r.s.dueC)) * 100 : 0;
    const head = `<div class="row mb" style="gap:8px;flex-wrap:wrap">
        <button class="btn sm" data-act="cobMonth" data-n="-1" aria-label="Mes anterior">‹</button><b style="min-width:92px;text-align:center">${fper(per)}</b><button class="btn sm" data-act="cobMonth" data-n="1" aria-label="Mes siguiente">›</button>
        <select class="sel" data-chg="cobPid" style="width:auto"><option value="">Todas las plazas</option>${pids.map((p) => `<option value="${esc(p.id)}" ${p.id === cob.pid ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
        <span class="sp"></span>${U.canOperate() && missing.length ? `<button class="btn sm gold" data-act="genCharges" data-p="${per}">Generar ${missing.length} cobro(s) de ${fper(per)}</button>` : ''}</div>`;
    const kpis = `<div class="grid g4 mb">${U.kpi(`Por cobrar en ${fper(per)}`, fmt(MC.sum(monthRows, (r) => r.s.dueC)), `${monthRows.length} cargo(s)`)}${U.kpi('Cobrado del mes', fmt(MC.sum(monthRows, (r) => r.s.paidC)))}
      ${U.kpi('Rentas vencidas', `<span style="color:${overdue.length ? 'var(--bad)' : 'inherit'}">${fmt(MC.sum(overdue, (r) => r.s.balanceC))}</span>`, `${overdue.length} cargo(s) fuera de tolerancia`)}${U.kpi('Morosidad', `${moro.toFixed(1)}%`, 'Saldo vencido ÷ lo que ya debía pagarse')}</div>`;
    const tabs = `<div class="tabs mb" role="tablist">${[['mes', 'Cobros del mes'], ['morosos', `Morosos${overdue.length ? ` (${overdue.length})` : ''}`], ['puntualidad', 'Puntualidad']].map(([k, l]) => `<button role="tab" aria-selected="${cob.tab === k}" class="${cob.tab === k ? 'on' : ''}" data-act="cobTab" data-k="${k}">${l}</button>`).join('')}</div>`;
    const payBtn = (r) => (U.canOperate() && r.s.balanceC ? `<button class="btn sm pbtn" data-act="payRent" data-id="${esc(r.c.id)}">Registrar pago</button>` : '');
    let body;
    if (cob.tab === 'mes') {
      body = monthRows.length ? `<div class="card">${U.table([{ h: 'Inquilino', f: (r) => `<b>${esc(r.c.tenant)}</b><div class="small mut">${esc(U.projName(r.c.propertyId))}</div>` }, { h: 'Vence', f: (r) => fdate(r.c.due) },
        { h: 'Importe', n: 1, f: (r) => fmt(r.s.dueC) + (r.s.penaltyC ? `<div class="small" style="color:var(--bad)">incluye penalización ${fmt(r.s.penaltyC)}</div>` : '') }, { h: 'Pagado', n: 1, f: (r) => fmt(r.s.paidC) }, { h: 'Saldo', n: 1, f: (r) => `<b>${fmt(r.s.balanceC)}</b>` },
        { h: 'Estado', f: (r) => stTag(r.s.status) + (r.s.daysLate && r.s.status !== 'Pagado' ? `<div class="small mut">${r.s.daysLate} días</div>` : '') }, { h: '', f: payBtn }], monthRows, { cls: 'stack' })}</div>`
        : `<div class="card empty">${missing.length ? `Aún no se generan los cobros de ${fper(per)}. ${U.canOperate() ? 'Usa el botón dorado de arriba: se crea un cargo por cada contrato vigente con su renta y mantenimiento.' : ''}` : 'No hay contratos vigentes en este mes.'}</div>`;
    } else if (cob.tab === 'morosos') {
      body = overdue.length ? `<div class="card"><div class="list">${overdue.map((r) => `<div class="prow"><span class="ptxt"><b>${esc(r.c.tenant)}</b> · ${esc(U.projName(r.c.propertyId))}<div class="small mut">Renta de ${fper(r.c.period)} · venció ${fdate(r.c.due)} · <b style="color:var(--bad)">${r.s.daysLate} días de atraso</b></div><div><b>${fmt(r.s.balanceC)}</b>${r.s.penaltyC ? ` <span class="small mut">(incluye penalización ${fmt(r.s.penaltyC)})</span>` : ''}</div></span>${payBtn(r)}</div>`).join('')}</div></div>`
        : '<div class="card empty">Nadie debe rentas fuera de tolerancia. 👍</div>'.replace(' 👍', '');
    } else {
      const ls = Store.where('leases', (l) => !cob.pid || l.propertyId === cob.pid);
      body = `<div class="card"><p class="small mut" style="margin-top:0">A tiempo = pagado completo dentro de los días de tolerancia del contrato. Últimos 12 meses.</p><div class="list">${ls.map((l) => {
        const rs = rows.filter((r) => r.c.leaseId === l.id).sort((a, b) => a.c.period.localeCompare(b.c.period)).slice(-12); const p = MC.punctuality(rs);
        const dots = rs.map((r) => `<i title="${fper(r.c.period)}: ${esc(r.s.status)}" style="display:inline-block;width:10px;height:10px;border-radius:5px;margin-right:3px;background:${r.s.status === 'Pagado' ? 'var(--ok)' : r.s.status === 'Pagado con atraso' || r.s.status === 'Parcial' ? '#E0A030' : r.s.status === 'Vencido' ? 'var(--bad)' : 'var(--line)'}"></i>`).join('');
        return `<div class="prow"><span class="ptxt"><b>${esc(l.tenant)}</b> · <span class="mut">${esc(U.projName(l.propertyId))}</span><div style="margin:4px 0">${dots || '<span class="small mut">Sin cobros registrados</span>'}</div>
          <div class="small mut">${p.count ? `${Math.round(p.pctOnTime)}% a tiempo · atraso promedio ${p.avgDaysLate.toFixed(1)} días` : 'Sin historial todavía'}${p.owedC ? ` · debe ${fmt(p.owedC)}` : ''}</div></span>
          ${U.canOperate() ? `<button class="btn sm pbtn" data-act="leaseTerms" data-id="${esc(l.id)}">Condiciones</button>` : ''}</div>`; }).join('') || '<div class="mut">Sin contratos.</div>'}</div></div>`;
    }
    return head + kpis + tabs + body;
  } });
  U.act('cobTab', (el) => { cob.tab = el.dataset.k; U.render(true); });
  U.act('cobMonth', (el) => { cob.period = addMonth(cob.period || month(), +el.dataset.n); U.render(true); });
  U.act('chg_cobPid', (el) => { cob.pid = el.value; U.render(true); });
  U.act('genCharges', async (el) => { U.requireOperate(); const per = el.dataset.p;
    const ls = Store.where('leases', (l) => MC.leaseActiveIn(l, per) && (!cob.pid || l.propertyId === cob.pid) && !Store.get('rentcharges', `rc_${l.id}_${per}`));
    const recs = ls.map((l) => MC.rentCharge(l, per)); await Store.putMany('rentcharges', recs);
    await U.log('Generó cobros de renta', `${fper(per)} · ${recs.length} cargo(s) · ${U.fmtPlain(MC.sum(recs, (r) => r.totalC))}`); U.toast(`${recs.length} cobro(s) generados`); U.render(true); });
  U.act('payRent', (el) => { U.requireOperate(); const c = Store.get('rentcharges', el.dataset.id); const s = MC.chargeStatus(c, today(), leaseOf(c.leaseId));
    U.form({ title: `Pago de ${c.tenant}`, intro: `<p class="small mut">Renta de ${fper(c.period)} · saldo ${fmt(s.balanceC)}${s.penaltyC ? ` (incluye penalización ${fmt(s.penaltyC)})` : ''}</p>`,
      fields: [{ id: 'date', label: 'Fecha del depósito', type: 'date', value: today(), required: true }, { id: 'amount', label: 'Importe recibido', type: 'number', step: '0.01', value: (s.balanceC / 100).toFixed(2), required: true }, { id: 'ref', label: 'Referencia o comentario', full: true }],
      onSubmit: async (v) => { const a = C(v.amount); if (a <= 0) throw new Error('El importe debe ser mayor a cero');
        c.payments = [...(c.payments || []), { date: v.date, amountC: a, ref: v.ref || '', by: st.userId }]; await Store.put('rentcharges', c);
        await U.log('Registró pago de renta', `${c.tenant} · ${fper(c.period)} · ${U.fmtPlain(a)}`); U.toast('Pago registrado'); } }); });
  U.act('leaseTerms', (el) => { U.requireOperate(); const l = Store.get('leases', el.dataset.id);
    U.form({ title: `Condiciones de cobro · ${l.tenant}`, fields: [{ id: 'payDay', label: 'Día de pago (1-31)', type: 'number', value: l.payDay || 5 }, { id: 'graceDays', label: 'Días de tolerancia', type: 'number', value: l.graceDays == null ? 5 : l.graceDays },
      { id: 'latePct', label: 'Penalización por atraso (% de la renta)', type: 'number', step: '0.01', value: l.latePct || 0 }],
      onSubmit: async (v) => { l.payDay = Math.min(31, Math.max(1, +v.payDay || 5)); l.graceDays = Math.max(0, +v.graceDays || 0); l.latePct = Math.max(0, +v.latePct || 0); await Store.put('leases', l); await U.log('Cambió condiciones de cobro', l.tenant); U.toast('Condiciones guardadas'); } }); });

  /* ---------- Calendario general ---------- */
  const cal = { month: null, who: '', sel: null };
  // Junta en una sola lista todo lo que tiene fecha: pendientes, aportaciones, cobros de renta, fin de contratos e incrementos.
  U.events = (from, to) => {
    const ev = []; const add = (date, kind, title, opts = {}) => { if (date && date >= from && date <= to) ev.push({ date, kind, title, ...opts }); };
    const areas = (Store.get('settings', 'general') || {}).areas || {}; const ownerOf = (a) => (areas[a] || {}).owner || '';
    Store.where('tasks', (t) => t.status !== 'Hecha').forEach((t) => add(t.due, 'Pendiente', t.title, { who: ownerOf(t.area), go: 'pendientes' }));
    const inst = {}; K.openInstallments().forEach((r) => { if (r.due >= from && r.due <= to) { const k = r.due; (inst[k] = inst[k] || { n: 0, amt: 0 }); inst[k].n++; inst[k].amt += r.balanceC; } });
    Object.entries(inst).forEach(([d, x]) => add(d, 'Aportaciones', `${x.n} aportación(es) por cobrar · ${U.fmtPlain(x.amt)}`, { who: ownerOf('capital'), go: 'aportaciones' }));
    // Cobros de renta: los generados y los esperados de cada contrato vigente aunque aún no se generen.
    const rent = {}; let p = from.slice(0, 7);
    while (p <= to.slice(0, 7)) { Store.where('leases', (l) => MC.leaseActiveIn(l, p)).forEach((l) => { const g = Store.get('rentcharges', `rc_${l.id}_${p}`) || MC.rentCharge(l, p); const s = MC.chargeStatus(g, today(), l);
      if (s.balanceC) { (rent[g.due] = rent[g.due] || { n: 0, amt: 0 }); rent[g.due].n++; rent[g.due].amt += s.balanceC; } }); p = addMonth(p, 1); }
    Object.entries(rent).forEach(([d, x]) => add(d, 'Rentas', `${x.n} renta(s) por cobrar · ${U.fmtPlain(x.amt)}`, { who: ownerOf('operacion'), go: 'cobranza' }));
    Store.all('leases').forEach((l) => {
      add(l.end, 'Contrato', `Vence el contrato de ${l.tenant}`, { who: ownerOf('legal'), go: 'contratos' });
      if (l.forcedEnd) add(l.forcedEnd, 'Contrato', `Termina el plazo forzoso de ${l.tenant}`, { go: 'contratos' });
      if (l.start && l.increaseType && l.increaseType !== 'Por confirmar') { for (let y = +from.slice(0, 4); y <= +to.slice(0, 4); y++) { const d = `${y}-${l.start.slice(5)}`; if (d > l.start) add(d, 'Incremento', `Incremento de renta de ${l.tenant} (${l.increaseType})`, { go: 'contratos' }); } }
    });
    return ev.sort((a, b) => a.date.localeCompare(b.date));
  };
  const KIND = { Pendiente: '#2A6FDB', Aportaciones: '#9A6A35', Rentas: '#1F8A4C', Contrato: '#B3261E', Incremento: '#7A4FD0' };
  const dot = (k) => `<i style="display:inline-block;width:8px;height:8px;border-radius:4px;background:${KIND[k] || '#888'};flex:none"></i>`;
  const evRow = (e) => `<div class="prow"><span class="ptxt" style="display:flex;gap:10px;align-items:flex-start">${dot(e.kind)}<span><b style="font-weight:600">${esc(e.title)}</b><div class="small mut">${esc(e.kind)}${e.who ? ` · ${esc(e.who)}` : ''}</div></span></span>${e.go ? `<button class="btn sm pbtn" data-go="${e.go}">Ir</button>` : ''}</div>`;
  const cap1 = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  const dayName = (iso) => cap1(new Date(iso + 'T12:00:00Z').toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }));

  U.view('calendario', { title: 'Calendario', render() {
    const m = cal.month || month(); const [y, mo] = m.split('-').map(Number); const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    const from = `${m}-01`, to = `${m}-${String(last).padStart(2, '0')}`;
    const owners = [...new Set(Object.values((Store.get('settings', 'general') || {}).areas || {}).map((a) => a.owner).filter(Boolean))];
    const ev = U.events(from, to).filter((e) => !cal.who || e.who === cal.who);
    const byDay = {}; ev.forEach((e) => (byDay[e.date] = byDay[e.date] || []).push(e));
    const firstDow = (new Date(Date.UTC(y, mo - 1, 1)).getUTCDay() + 6) % 7; const t = today();
    const cells = []; for (let i = 0; i < firstDow; i++) cells.push('<div class="cd empty"></div>');
    for (let d = 1; d <= last; d++) { const iso = `${m}-${String(d).padStart(2, '0')}`; const es = byDay[iso] || [];
      cells.push(`<button class="cd ${iso === t ? 'today' : ''} ${iso === cal.sel ? 'sel' : ''}" data-act="calDay" data-d="${iso}" aria-label="${dayName(iso)}: ${es.length} evento(s)"><span class="n">${d}</span><span class="dots">${es.slice(0, 4).map((e) => dot(e.kind)).join('')}</span></button>`); }
    const list = cal.sel ? (byDay[cal.sel] || []) : ev;
    const groups = {}; list.forEach((e) => (groups[e.date] = groups[e.date] || []).push(e));
    return `<div class="row mb" style="gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="calMonth" data-n="-1" aria-label="Mes anterior">‹</button><b style="min-width:120px;text-align:center">${cap1(new Date(Date.UTC(y, mo - 1, 15)).toLocaleDateString('es-MX', { month: 'long', year: 'numeric', timeZone: 'UTC' }))}</b><button class="btn sm" data-act="calMonth" data-n="1" aria-label="Mes siguiente">›</button>
        <button class="btn sm ghost" data-act="calToday">Hoy</button><span class="sp"></span><select class="sel" data-chg="calWho" style="width:auto"><option value="">Todos</option>${owners.map((o) => `<option ${o === cal.who ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></div>
      <div class="card mb"><div class="calgrid">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => `<div class="dow">${d}</div>`).join('')}${cells.join('')}</div>
        <div class="row small mut mt" style="gap:12px;flex-wrap:wrap">${Object.keys(KIND).map((k) => `<span style="display:inline-flex;gap:6px;align-items:center">${dot(k)}${k}</span>`).join('')}</div></div>
      <div class="card"><h3>${cal.sel ? `${dayName(cal.sel)} <button class="btn sm ghost" data-act="calDay" data-d="">Ver todo el mes</button>` : 'Todo el mes'}</h3>
        ${Object.keys(groups).length ? Object.entries(groups).map(([d, es]) => `${cal.sel ? '' : `<div class="gl-title" style="padding:12px 0 4px">${dayName(d)}</div>`}<div class="list">${es.map(evRow).join('')}</div>`).join('') : '<p class="mut">Nada programado.</p>'}</div>`;
  } });
  U.act('calMonth', (el) => { cal.month = addMonth(cal.month || month(), +el.dataset.n); cal.sel = null; U.render(true); });
  U.act('calToday', () => { cal.month = month(); cal.sel = today(); U.render(true); });
  U.act('calDay', (el) => { cal.sel = el.dataset.d || null; U.render(true); });
  U.act('chg_calWho', (el) => { cal.who = el.value; U.render(true); });

  // Tarjeta "Esta semana" para el tablero de dirección.
  U.weekCard = () => { const t = today(); const end = new Date(Date.parse(t) + 7 * 864e5).toISOString().slice(0, 10);
    const ev = U.events(t, end); const overdue = U.rentRows().filter((r) => r.s.status === 'Vencido');
    return `<div class="card mb"><h3>Esta semana <button class="btn sm ghost" data-go="calendario">Calendario</button></h3>
      ${overdue.length ? `<div class="pend mb">Hay <b>${overdue.length} renta(s) vencida(s)</b> por ${fmt(MC.sum(overdue, (r) => r.s.balanceC))}. <a href="#cobranza" data-go="cobranza">Ver morosos</a></div>` : ''}
      ${ev.length ? `<div class="list">${ev.slice(0, 8).map((e) => evRow({ ...e, title: `${fdate(e.date)} · ${e.title}` })).join('')}</div>${ev.length > 8 ? `<p class="small mut">y ${ev.length - 8} más en el calendario</p>` : ''}` : '<p class="mut">Nada programado para los próximos 7 días.</p>'}</div>`; };
})();

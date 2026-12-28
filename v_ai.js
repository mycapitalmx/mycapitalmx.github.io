/* MY CAPITAL — Asistente con IA de alta precisión.
   1) Las preguntas conocidas se contestan exacto con el motor financiero (v_exec.js).
   2) Las demás van a la IA (función mc-ask → Claude) con una foto de los datos que ESTE usuario ya puede ver
      (al inversionista la base solo le entrega lo suyo). Todas las cifras van ya calculadas en centavos exactos.
   3) Al regresar, cada cantidad en pesos de la respuesta se compara contra los datos enviados; si alguna no
      aparece tal cual, se avisa para verificarla. La IA no ejecuta nada: solo consulta. */
(() => {
  const { fmtPlain, fdate, K } = U;
  const M = (c) => fmtPlain(Math.round(c || 0));
  const lim = (a, n) => a.slice(0, n);

  function investorCtx(id) {
    const iv = Store.get('investors', id) || {}; const s = K.invSummary(id);
    const plazas = K.holdingsOf(id).map((h) => { const p = Store.get('projects', h.projectId) || {}; const x = K.hsum(h);
      return { plaza: p.name, ciudad: p.city, estado: p.status, puntos: h.units, participacion_pct: p.totalUnits ? +(h.units / p.totalUnits * 100).toFixed(4) : null,
        monto_de_inversion: M(x.committedC), abonado: M(x.paidC), pendiente: M(x.pendingC), vencido: M(x.overdueC), avance_pct: +x.pctPaid.toFixed(2),
        calendario: x.rows.map((r) => ({ vence: r.due, monto: M(r.amountC), pagado: M(r.paidC), saldo: M(r.balanceC), estado: r.status, por_definir: !!r.toDefine })),
        inquilinos: Store.where('leases', (l) => l.propertyId === h.projectId).map((l) => ({ inquilino: l.tenant, vence_contrato: l.end })) }; });
    return {
      inversionista: iv.name,
      resumen: { monto_de_inversion: M(s.committedC), abonado: M(s.paidC), pendiente_por_aportar: M(s.pendingC), vencido: M(s.overdueC), rentas_recibidas_total: M(s.receivedC),
        rentas_recibidas_12_meses: M(s.received12C), rentas_aprobadas_por_recibir: M(s.pendingDistC), estimacion_mensual_ultimo_cierre: M(s.monthlyEstC),
        proxima_aportacion: s.nextContribution ? { vence: s.nextContribution.due, monto: M(s.nextContribution.amountC), plaza: U.projName(s.nextContribution.projectId) } : null, plazas: s.projects },
      plazas,
      abonos: K.contribOf(id).sort((a, b) => a.date.localeCompare(b.date)).map((p) => ({ fecha: p.date, monto: M(p.amountC), nota: p.note || '' })),
      rentas_recibidas: K.receivedOf(id).sort((a, b) => a.date.localeCompare(b.date)).map((r) => ({ fecha: r.date, plaza: U.projName(r.projectId), periodo: r.period, monto: M(r.amountC) })),
      oportunidades_publicadas: Store.where('opps', (o) => o.status === 'Publicada').map((o) => ({ nombre: o.name, rendimiento_proyectado_pct: o.projectedYieldPct, puntos_minimos: o.minUnits || null })),
    };
  }

  function internalCtx() {
    const today = MC.today(); const from6 = MC.addMonths(today, -6).slice(0, 7);
    const gastos = {}; Store.where('expenses', (e) => (e.date || '').slice(0, 7) >= from6).forEach((e) => { const k = `${e.date.slice(0, 7)}|${U.projName(e.projectId)}|${e.category}`; gastos[k] = (gastos[k] || 0) + e.amountC; });
    const ctx = {
      proyectos: Store.all('projects').map((p) => { const c = K.projectCapital(p.id); const rr = K.rentRoll(p.id);
        return { nombre: p.name, ciudad: p.city, estado: p.status, puntos_totales: p.totalUnits, precio_por_punto: M(p.unitPriceC), inversionistas: c.investors,
          capital_comprometido: M(c.committedC), capital_abonado: M(c.paidC), capital_pendiente: M(c.pendingC), capital_vencido: M(c.overdueC), renta_mensual_base: M(rr.monthlyC),
          contratos: Store.where('leases', (l) => l.propertyId === p.id).map((l) => ({ inquilino: l.tenant, renta_mensual: M(l.rentC), inicio: l.start, vence: l.end })) }; }),
      inversionistas: Store.all('investors').map((i) => { const s = K.invSummary(i.id);
        return { nombre: i.name, plazas: s.projects, monto_de_inversion: M(s.committedC), abonado: M(s.paidC), pendiente: M(s.pendingC), vencido: M(s.overdueC), rentas_recibidas: M(s.receivedC), tiene_acceso_app: !!i.username }; }),
      aportaciones_abiertas: lim(K.openInstallments(), 250).map((r) => ({ inversionista: r.investorName, plaza: U.projName(r.projectId), vence: r.due, saldo: M(r.balanceC), estado: r.status, por_definir: !!r.toDefine })),
      rentas_por_cobrar: (U.rentRows ? U.rentRows() : []).filter((r) => r.s.balanceC > 0).map((r) => ({ inquilino: r.c.tenant, periodo: r.c.period, saldo: M(r.s.balanceC), estado: r.s.status, dias_atraso: r.s.daysLate || 0 })),
      gastos_por_mes_plaza_categoria: Object.entries(gastos).sort().map(([k, v]) => { const [mes, plaza, categoria] = k.split('|'); return { mes, plaza, categoria, total: M(v) }; }),
      depositos_sin_identificar: Store.where('banktx', (b) => b.status === 'Sin identificar').map((b) => ({ fecha: b.date, descripcion: b.desc, monto: M(b.amountC) })),
      prospectos_crm: lim(Store.all('crm'), 150).map((c) => ({ nombre: c.name, estado: c.status, capacidad: c.capacityC ? M(c.capacityC) : null, siguiente_seguimiento: c.nextFollowUp || null, prefiere: c.preferences || '' })),
      pendientes: Store.where('tasks', (t) => t.status !== 'Hecha').map((t) => ({ pendiente: t.title, area: t.area, vence: t.due || null })),
      alertas: lim(K.alerts(), 80).map((a) => a.text + (a.amt ? ' · ' + M(a.amt) : '')),
      oportunidades: Store.all('opps').map((o) => ({ nombre: o.name, estado: o.status, rendimiento_proyectado_pct: o.projectedYieldPct })),
    };
    if (U.has('direccion', 'socio')) { const y = today.slice(0, 4); const c = MC.corporateSummary(Store.where('corp', (e) => (e.date || '').startsWith(y)), []);
      ctx.my_capital_anio_actual = { anio: y, ingresos: M(c.grossC), gastos: M(c.expensesC), utilidad_neta: M(c.netC), cobrado: M(c.collectedC) }; }
    return ctx;
  }

  U.aiContext = () => {
    const base = { fecha_de_corte: MC.today(), moneda: 'MXN', perfil: U.ROLE_LABEL[U.st.role] || U.st.role, usuario: U.me().name };
    if (U.st.role === 'inversionista') { const id = U.currentInvestor(); return { ...base, ...(id ? investorCtx(id) : { aviso: 'Sin inversionista ligado' }) }; }
    return { ...base, ...internalCtx() };
  };

  // Cantidades en pesos que aparecen en un texto, en centavos.
  const amounts = (t) => (String(t).match(/-?\$\s?\d[\d,]*(?:\.\d{1,2})?/g) || []).map((x) => Math.round(parseFloat(x.replace(/[$,\s]/g, '')) * 100));
  U.aiCheck = (answerText, ctxText) => {
    const known = new Set(amounts(ctxText)); const pesos = new Set([...known].map((c) => Math.round(c / 100)));
    return amounts(answerText).filter((c) => c !== 0 && !known.has(c) && !(c % 100 === 0 && pesos.has(c / 100)));
  };

  U.aiAsk = async (q, history) => {
    const sa = U.SA(); if (!sa || !sa.ask) throw new Error('solo en la app conectada');
    const ctx = U.aiContext(); const ctxText = JSON.stringify(ctx);
    const r = await sa.ask({ question: q, context: ctxText, history: (history || []).map((m) => ({ role: m.me ? 'user' : 'assistant', text: String(m.text).slice(0, 2000) })) });
    const bad = U.aiCheck(r.text, ctxText);
    return { text: r.text, meta: `Corte: ${fdate(ctx.fecha_de_corte)} · Respuesta con IA sobre tus datos`,
      warn: bad.length ? `Ojo: ${bad.map((c) => fmtPlain(c)).join(', ')} no sale tal cual de los datos (es un cálculo). Verifícalo antes de usarlo.` : '' };
  };
})();

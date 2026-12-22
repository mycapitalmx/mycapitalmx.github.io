/* Datos de demostración — se cargan solo con el botón "Cargar datos de demostración".
   Nombres de clientes, inquilinos, fideicomisos e importes son ficticios. */
window.buildSeed = function () {
  const { toC, addMonths, today, schedule, distribute, closing, economicRights } = MC;
  const T = today();
  const m = (k) => addMonths(T, k);
  const firstOf = (s) => s.slice(0, 8) + '01';
  const D = {}; const add = (c, r) => ((D[c] = D[c] || []).push(r), r);

  add('settings', { id: 'general', company: 'MY CAPITAL', demo: true, partners: [
    { name: 'Joseph Attia', pct: 33.34 }, { name: 'Gabriel Hanono', pct: 33.33 }, { name: 'Benjamin Hanono', pct: 33.33 }],
    areas: { capital: { label: 'Captación de capital', owner: 'Joseph Attia' }, adquisiciones: { label: 'Búsqueda y negociación de plazas', owner: 'Gabriel Hanono' },
      legal: { label: 'Legal y due diligence', owner: 'Benjamin Hanono' }, operacion: { label: 'Operación y administración', owner: 'Asistente' } },
    partnersNote: 'Porcentajes provisionales (partes iguales): confirmar la estructura definitiva de socios.' });

  const inv = [
    ['inv_joseph', 'Joseph Attia', 'fisica', 'joseph@mycapital.mx', true], ['inv_jaime', 'Andrea Demo', 'fisica', 'andrea@ejemplo.mx'],
    ['inv_yossi', 'Bruno Demo', 'fisica', 'bruno@ejemplo.mx'], ['inv_gabriel', 'Gabriel Hanono', 'fisica', 'gabriel@mycapital.mx', true],
    ['inv_benja', 'Benjamin Hanono', 'fisica', 'benjamin@mycapital.mx', true], ['inv_daniel', 'Daniel Cohen Saba', 'fisica', 'daniel.cohen@ejemplo.mx'],
    ['inv_lomas', 'Grupo Inversor Lomas, S.A. de C.V.', 'moral', 'contacto@ejemplo.mx'], ['inv_sofia', 'Sofía Levy Dana', 'fisica', 'sofia.levy@ejemplo.mx'],
    ['inv_ricardo', 'Ricardo Sacal Kuri', 'fisica', 'r.sacal@ejemplo.mx'], ['inv_ana', 'Ana Mizrahi Tawil', 'fisica', 'ana.m@ejemplo.mx'],
  ];
  inv.forEach(([id, name, type, email, partner]) => add('investors', { id, name, type, email, phone: '55 0000 0000', rfc: type === 'moral' ? 'GIL000000XX0' : 'XAXX010101000', partner: !!partner,
    commercialOwner: 'Joseph Attia', adminOwner: 'Asistente', notes: '', bank: 'Cuenta autorizada ···' + String(1000 + id.length * 37).slice(-4) }));

  const DIR = ['direccion', 'admin', 'socio', 'inversionista'];
  add('users', { id: 'u_joseph', name: 'Joseph Attia (demo)', roles: DIR, investorId: 'inv_joseph', area: 'capital' });
  add('users', { id: 'u_gabriel', name: 'Gabriel Hanono (demo)', roles: DIR, investorId: 'inv_gabriel', area: 'adquisiciones' });
  add('users', { id: 'u_benja', name: 'Benjamin Hanono (demo)', roles: DIR, investorId: 'inv_benja', area: 'legal' });
  add('users', { id: 'u_asistente', name: 'Asistente (demo)', roles: ['asistente'], area: 'operacion' });
  add('users', { id: 'u_daniel', name: 'Daniel Cohen Saba', roles: ['inversionista'], investorId: 'inv_daniel' });
  add('users', { id: 'u_sofia', name: 'Sofía Levy Dana', roles: ['inversionista'], investorId: 'inv_sofia' });

  const proj = [
    { id: 'p_mty', name: 'Plaza Demo Norte', alias: 'PDN', type: 'Plaza comercial', city: 'San Pedro Garza García, N.L.', address: 'Av. Vasconcelos (dirección de demostración)', lat: 25.657, lng: -100.37,
      status: 'En operación', vehicle: 'Fideicomiso F/2041 (demo)', bank: 'Cuenta del fideicomiso ···4410', totalUnits: 100, ownUnits: 8, unitPriceC: toC(1150000), gla: 4200, land: 7800,
      acquisitionC: toC(98000000), acqCosts: { ISAI: toC(2940000), Notaría: toC(980000), Abogados: toC(450000), Comisiones: toC(1960000), Remodelaciones: toC(2500000) },
      deedDate: m(-22), rentStart: m(-21), hue: 0, desc: 'Plaza comercial de 4,200 m² rentables con supermercado ancla, farmacia, banco y restaurantes, sobre avenida de alto flujo.',
      valuations: [{ date: m(-22), valueC: toC(115000000), source: 'Costo total de adquisición', method: 'Costo' }, { date: m(-6), valueC: toC(128500000), source: 'Avalúo comercial (demo)', method: 'Capitalización de NOI al 9.25%' }],
      budgetOpexC: toC(2280000), minUnits: 1 },
    { id: 'p_qro', name: 'Agencia Demo Bajío', alias: 'ADB', type: 'Agencia automotriz (build to suit)', city: 'Querétaro, Qro.', address: 'Blvd. Bernardo Quintana (demo)', lat: 20.61, lng: -100.39,
      status: 'En operación', vehicle: 'MY CAPITAL QRO I, S.A.P.I. de C.V. (demo)', bank: '···7781', totalUnits: 100, ownUnits: 10, unitPriceC: toC(920000), gla: 3500, land: 9200,
      acquisitionC: toC(84000000), acqCosts: { ISAI: toC(2100000), Notaría: toC(700000), Abogados: toC(380000), Comisiones: toC(820000) },
      deedDate: m(-15), rentStart: m(-12), hue: 1, desc: 'Agencia automotriz construida a la medida para un solo inquilino con contrato forzoso de 15 años.',
      valuations: [{ date: m(-15), valueC: toC(92000000), source: 'Costo total de adquisición', method: 'Costo' }], budgetOpexC: toC(540000), minUnits: 1 },
    { id: 'p_pol', name: 'Locales Demo Polanco', alias: 'LDP', type: 'Locales comerciales', city: 'Miguel Hidalgo, CDMX', address: 'Polanco (demo)', lat: 19.433, lng: -99.195,
      status: 'En levantamiento de capital', vehicle: 'Fideicomiso F/3107 (demo)', bank: '···2209', totalUnits: 60, ownUnits: 6, unitPriceC: toC(1400000), gla: 920, land: 610,
      acquisitionC: toC(76000000), acqCosts: { ISAI: toC(2280000), Notaría: toC(760000), Abogados: toC(300000) },
      deedDate: m(2), rentStart: m(3), hue: 2, desc: 'Tres locales a pie de calle con inquilinos firmados; escrituración prevista en dos meses.',
      valuations: [], budgetOpexC: toC(420000), minUnits: 2 },
  ];
  proj.forEach((p) => add('projects', p));

  // Participaciones: [investor, project, units, months ago, plan]
  const H = [
    ['inv_joseph', 'p_mty', 10, -24, 'unico'], ['inv_jaime', 'p_mty', 12, -24, 'unico'], ['inv_yossi', 'p_mty', 8, -24, 'unico'], ['inv_gabriel', 'p_mty', 10, -23, 'unico'], ['inv_benja', 'p_mty', 6, -23, 'unico'],
    ['inv_daniel', 'p_mty', 15, -23, 'unico'], ['inv_lomas', 'p_mty', 20, -23, 'unico'], ['inv_ricardo', 'p_mty', 6, -22, 'unico'], ['inv_ana', 'p_mty', 5, -22, 'unico'],
    ['inv_joseph', 'p_qro', 8, -17, 'diferido'], ['inv_jaime', 'p_qro', 10, -17, 'diferido'], ['inv_sofia', 'p_qro', 12, -17, 'diferido'], ['inv_lomas', 'p_qro', 25, -17, 'diferido'],
    ['inv_daniel', 'p_qro', 10, -16, 'diferido'], ['inv_ana', 'p_qro', 10, -16, 'diferido'], ['inv_gabriel', 'p_qro', 15, -16, 'diferido'],
    ['inv_joseph', 'p_pol', 4, -3, 'mensual'], ['inv_daniel', 'p_pol', 6, -3, 'mensual'], ['inv_sofia', 'p_pol', 5, -2, 'mensual'], ['inv_ricardo', 'p_pol', 8, -2, 'mensual'], ['inv_lomas', 'p_pol', 10, -3, 'mensual'],
  ];
  let pn = 0;
  H.forEach(([investorId, projectId, units, ago, plan], i) => {
    const p = proj.find((x) => x.id === projectId);
    const h = add('holdings', { id: 'h' + i, investorId, projectId, units, pricePerUnitC: p.unitPriceC, status: 'formalizada', date: m(ago), plan });
    const totalC = units * p.unitPriceC;
    const sch = plan === 'unico' ? schedule({ totalC, months: 0, start: m(ago), holdingId: h.id })
      : plan === 'diferido' ? schedule({ totalC, downPct: 40, months: 6, start: m(ago), holdingId: h.id })
        : schedule({ totalC, downPct: 30, months: 6, start: m(ago), holdingId: h.id });
    sch.forEach((s, k) => {
      const inst = add('installments', { ...s, id: h.id + '_' + k, investorId });
      const isPast = MC.daysBetween(T, inst.due) < 0;
      // Casos especiales para mostrar estados: Daniel con atraso en Polanco; Sofía con comprobante en revisión
      if (!isPast) return;
      if (investorId === 'inv_daniel' && projectId === 'p_pol' && k >= 2) return;
      const pid = 'pay' + pn++;
      const review = investorId === 'inv_sofia' && projectId === 'p_pol' && k === 1;
      const partial = investorId === 'inv_ricardo' && projectId === 'p_pol' && k === 1;
      const amt = partial ? Math.round(inst.amountC * 0.6) : inst.amountC;
      add('payments', { id: pid, investorId, date: addMonths(inst.due, 0), amountC: amt, status: review ? 'en_revision' : 'conciliado', ref: 'SPEI ' + (100000 + pn), source: review ? 'Comprobante subido por el inversionista' : 'Estado de cuenta' });
      add('allocations', { id: 'al' + pid, paymentId: pid, installmentId: inst.id, amountC: amt, investorId });
    });
  });

  // Rent roll
  const L = [
    ['p_mty', 'Supermercado Ancla', 'Comercializadora del Norte, S.A. de C.V. (demo)', 'Supermercado', 1900, 520000, 60000, -30, 96],
    ['p_mty', 'Farmacia 24h', 'Farmacias Regias, S.A. de C.V. (demo)', 'Farmacia', 320, 128000, 12000, -26, 2.5],
    ['p_mty', 'Sucursal bancaria', 'Banco de demostración, S.A.', 'Banca', 260, 117000, 10000, -40, 44],
    ['p_mty', 'Restaurante La Terraza', 'Alimentos Terraza, S.A.S. (demo)', 'Restaurante', 410, 139000, 14000, -18, 30],
    ['p_mty', 'Gimnasio Pulso', 'Pulso Fitness, S.A. de C.V. (demo)', 'Gimnasio', 780, 179000, 22000, -20, 52],
    ['p_mty', 'Café Origen', 'Origen Café, S. de R.L. (demo)', 'Cafetería', 120, 46000, 5000, -10, 26],
    ['p_qro', 'Distribuidora Automotriz del Bajío', 'Automotriz del Bajío, S.A. de C.V. (demo)', 'Agencia automotriz', 3500, 690000, 0, -12, 168],
    ['p_pol', 'Boutique Lumière', 'Lumière Moda, S.A. de C.V. (demo)', 'Moda', 340, 245000, 15000, 3, 60],
    ['p_pol', 'Óptica Visión Plus', 'Visión Plus, S.A. de C.V. (demo)', 'Óptica', 180, 126000, 8000, 3, 36],
    ['p_pol', 'Wine Bar Cava', 'Cava Polanco, S.A.S. (demo)', 'Restaurante-bar', 400, 260000, 18000, 4, 72],
  ];
  L.forEach(([propertyId, tenant, legal, use, areaM2, rent, maint, startAgo, termMonths], i) => {
    const start = m(startAgo);
    const end = typeof termMonths === 'number' && termMonths < 3 ? addMonths(T, 0).slice(0, 8) + '28' : addMonths(start, Math.round(termMonths));
    add('leases', { id: 'l' + i, propertyId, tenant, legal, use, areaM2, rentC: toC(rent), maintC: toC(maint), depositC: toC(rent * 2), start,
      end: tenant === 'Farmacia 24h' ? addMonths(T, 2).slice(0, 8) + '15' : end, increaseType: i % 3 === 0 ? 'INPC' : 'Porcentaje fijo', increasePct: i % 3 === 0 ? null : 4.5,
      increaseMonth: start.slice(5, 7), forcedMonths: Math.min(36, Math.round(termMonths)), status: 'vigente', contact: 'Gerencia de expansión' });
  });

  // Gastos recientes (3 meses) por proyecto
  const exp = { p_mty: [['Predial', 38000], ['Mantenimiento', 52000], ['Seguridad', 46000], ['Limpieza', 21000], ['Administración', 64000, true], ['Seguros', 18500]],
    p_qro: [['Predial', 21000], ['Seguros', 9500], ['Administración', 22000, true]] };
  Object.entries(exp).forEach(([pid, list]) => [-2, -1, 0].forEach((k) => list.forEach(([cat, amt, ic], j) => {
    const eid = `ex_${pid}_${k + 2}_${j}`;
    const v = k === 0 && cat === 'Mantenimiento' ? amt * 1.38 : amt;
    add('expenses', { id: eid, projectId: pid, date: firstOf(m(k)).slice(0, 8) + String(5 + j).padStart(2, '0'), category: cat, kind: cat === 'Remodelaciones' ? 'capex' : 'opex', supplier: ic ? 'MY CAPITAL Administración (intercompañía)' : 'Proveedor ' + cat + ' (demo)',
      amountC: toC(v), ivaC: toC(v * 0.16), status: k === 0 && j > 3 ? 'Por pagar' : 'Pagado', approvedBy: 'u_joseph', preparedBy: 'u_asistente', intercompany: !!ic, budgetMonthlyC: toC(amt) });
  })));

  // Cierres mensuales históricos con distribuciones pagadas
  const holdingsAll = D.holdings;
  ['p_mty', 'p_qro'].forEach((pid) => {
    const p = proj.find((x) => x.id === pid);
    const rights = economicRights(p, holdingsAll);
    const rr = D.leases.filter((l) => l.propertyId === pid);
    const monthlyRent = rr.reduce((a, l) => a + l.rentC + l.maintC, 0);
    const opex = Math.round((p.budgetOpexC / 12) * 1.02);
    for (let k = -9; k <= -1; k++) {
      if (MC.daysBetween(p.rentStart, m(k)) < 0) continue;
      const period = m(k).slice(0, 7);
      const reserve = Math.round(monthlyRent * 0.04);
      const bankEnd = monthlyRent - opex;
      const c = closing({ bankEndC: bankEnd, reserveC: reserve });
      const last = k === -1;
      const cl = add('closings', { id: `cl_${pid}_${period}`, projectId: pid, period, rentsC: monthlyRent, expensesC: opex, guaranteeC: 0, reserveC: reserve, taxesC: 0, bankEndC: bankEnd,
        distributableC: c.distributableC, status: last ? 'Pendiente de autorización' : 'Autorizado', preparedBy: 'u_gabriel', approvedBy: last ? null : 'u_joseph', checklist: Array(8).fill(true) });
      distribute(c.distributableC, rights).forEach((ln) => {
        const paid = last ? [] : [{ date: addMonths(m(k), 1).slice(0, 8) + '10', amountC: ln.netC, ref: 'SPEI DISTRIB' }];
        // un pago parcial para mostrar el estado
        if (k === -2 && ln.investorId === 'inv_lomas' && pid === 'p_mty') paid[0].amountC = Math.round(ln.netC * 0.8);
        add('distlines', { id: `${cl.id}_${ln.investorId}`, closingId: cl.id, projectId: pid, period, investorId: ln.investorId, econPct: ln.econPct, grossC: ln.grossC, withholdingC: 0, netC: ln.netC,
          approval: last ? 'Pendiente de autorización' : 'Aprobada', payments: paid });
      });
    }
  });

  // Estado de cuenta ejemplo no se carga: se usa desde Conciliación → "Usar archivo de ejemplo".

  const crm = [
    ['Moisés Btesh', '55 1111 2222', 'Joseph Attia', 'Joseph Attia', 8e6, 'Interesado', ['p_pol'], true, 'Quiere ver contratos de los inquilinos'],
    ['Alberto Chayo', '55 3333 4444', 'Joseph Attia', 'Evento comunidad', 3e6, 'Información enviada', ['p_pol'], false, ''],
    ['Elías Romano', '55 5555 6666', 'Gabriel Hanono', 'Gabriel Hanono', 12e6, 'En negociación', ['p_pol'], true, 'Pide descuento por volumen (4 puntos)'],
    ['Raquel Zaga', '55 7777 8888', 'Joseph Attia', 'Sofía Levy', 2e6, 'Contactado', [], false, ''],
    ['Jacobo Harari', '55 9999 0000', 'Joseph Attia', 'Daniel Cohen', 6e6, 'Seguimiento futuro', ['p_pol'], true, 'Liquidez disponible en 6 meses'],
    ['Family office Bosques (demo)', '55 1212 3434', 'Joseph Attia', 'Directo', 25e6, 'Prospecto nuevo', [], false, ''],
    ['Isaac Tache', '55 5656 7878', 'Benja Hanono', 'Benja Hanono', 1.5e6, 'Sin interés actualmente', ['p_pol'], true, 'Prefiere renta fija'],
    ['Liliana Ades', '55 9090 1212', 'Joseph Attia', 'Ana Mizrahi', 5.5e6, 'Apartado solicitado', ['p_pol'], true, ''],
  ];
  crm.forEach(([name, phone, owner, referredBy, cap, status, sent, responded, objections], i) => add('crm', { id: 'c' + i, name, phone, email: '', owner, referredBy, capacityC: toC(cap), status, sentProjects: sent, responded,
    objections, interestC: responded ? toC(cap * 0.5) : 0, nextFollowUp: m(0).slice(0, 8) + String(Math.min(28, 22 + i)).padStart(2, '0'), contactDate: m(-1), preferences: i % 2 ? 'Plazas comerciales' : 'Locales en CDMX', notes: '' }));

  add('opps', { id: 'o_pol', projectId: 'p_pol', name: 'Locales Demo Polanco', status: 'Publicada', audience: 'todos', headline: 'Tres locales a pie de calle con inquilinos firmados.',
    priceC: toC(76000000), totalInvestmentC: toC(79340000), monthlyRentC: toC(631000 + 41000), expensesMonthlyC: toC(35000), projectedYieldPct: 9.8, rentStartLabel: 'En 3 meses',
    risks: ['Escrituración pendiente: posible retraso de 30–60 días.', 'Concentración: el wine bar representa ~41% de la renta.', 'Vacancia de reemplazo en zona prime estimada en 4–6 meses.'],
    schedule: '30% al apartar, 70% en 6 mensualidades.', publishedAt: m(-3) });
  [['inv_daniel', 'abrió'], ['inv_daniel', 'me_interesa'], ['inv_sofia', 'abrió'], ['inv_ana', 'abrió'], ['inv_ana', 'simulación'], ['inv_ricardo', 'apartado']].forEach(([investorId, type], i) =>
    add('oppEvents', { id: 'oe' + i, oppId: 'o_pol', investorId, type, at: m(-2) + 'T12:00:00' }));

  add('agreements', { id: 'ag1', name: 'Esquema aliados — antecedentes de negociación', beneficiary: 'Aliado por definir', projectId: '', base: 'Utilidad en venta', profitDef: 'Por definir con abogados',
    tiers: [{ fromProfitPct: 0, sharePct: 0 }, { fromProfitPct: 15, sharePct: 50 }, { fromProfitPct: 18, sharePct: 50 }], prefReturnPct: null, capC: null, ownContributionPct: 10,
    payEvent: 'Venta del inmueble', lossTreatment: 'no_comparte', status: 'Borrador', notes: 'Antecedentes: ≥25% del equity para aliados; aportación propia 10% (base por confirmar); máximo 9 pts al 18% de utilidad; ejemplo 15% → 7.5%; descartado fijo 5%; 65% para My Capital en venta (alcance por definir). NO es regla activa.' });

  const corp = [
    ['Honorarios de estructuración', 'p_mty', 3150000, 3150000, m(-22)], ['Utilidad por adquisición', 'p_mty', 4200000, 4200000, m(-22)],
    ['Honorarios de estructuración', 'p_qro', 2520000, 2520000, m(-15)], ['Comisiones comerciales', 'p_pol', 1680000, 560000, m(-2)],
    ['Comisiones de administración', 'p_mty', 64000 * 9, 64000 * 8, m(-1)], ['Comisiones de administración', 'p_qro', 22000 * 9, 22000 * 9, m(-1)],
    ['Gastos corporativos', '', -1450000, -1450000, m(-1)], ['Comisiones de aliados', 'p_mty', -380000, -380000, m(-20)],
  ];
  corp.forEach(([type, projectId, amt, col, date], i) => add('corp', { id: 'co' + i, type, projectId, amountC: toC(amt), collectedC: toC(col), date, intercompany: type === 'Comisiones de administración',
    note: type === 'Comisiones de administración' ? 'Es gasto del inmueble e ingreso de MY CAPITAL: se cuenta una sola vez en la vista consolidada.' : '' }));

  const docTypes = ['Identificación oficial', 'Constancia de situación fiscal', 'CURP', 'Carátula bancaria', 'Contrato de adhesión', 'Constancia de participación'];
  D.investors.forEach((iv, i) => docTypes.forEach((dt, j) => add('docs', { id: `dc_${iv.id}_${j}`, investorId: iv.id, type: dt, version: 1,
    status: (i + j) % 7 === 0 ? 'Pendiente' : (i + j) % 11 === 0 ? 'Rechazado' : 'Aprobado', expires: dt === 'Identificación oficial' ? addMonths(T, (i % 4) * 5 - 1) : dt === 'Constancia de situación fiscal' ? addMonths(T, 2 + (i % 3)) : null, comments: '' })));

  add('tickets', { id: 't1', folio: 'MC-0001', investorId: 'inv_daniel', subject: 'Factura de distribución de noviembre', status: 'En proceso', owner: 'Asistente', date: m(0), messages: [{ from: 'inv', text: '¿Me pueden enviar el CFDI de la última distribución?', at: m(0) }] });

  /* Plazas en análisis: referencias históricas del documento maestro (estados por confirmar) */
  const P = (id, o) => add('prospects', { id, owner: 'Gabriel Hanono', date: T, ...o });
  P('pr_vitant', { name: 'Plaza Vitant Santa Lucía', alias: 'Plaza Monterrey', city: 'Monterrey, N.L.', type: 'Plaza comercial', status: 'Firmada', reason: 'Inquilino ancla de primer nivel (WeWork ~74% de la renta) con contrato largo; CAP cercano a 10%.',
    notes: 'Referencia histórica: inversión total $145.77 M (oct-2026), CAP 10.02%. Vencimiento WeWork 11-jul-2034 pendiente de cotejo. 3,455 m² + 447 m² de terraza. El gasto mensual capturado es el implícito para cuadrar el CAP de 10.02%: reemplazar con los gastos reales.',
    inputs: { price: 145770299.8, acqCosts: {}, capex: 0, rentNow: 1127412.07, rentPotential: 1127412.07, maintIncome: 169111.81, maintCost: 1296523.88 - 145770299.8 * 0.1002 / 12, holdYears: 10, exitCapPct: 10, rentGrowthPct: 4, saleCostsPct: 2 } });
  P('pr_jac', { name: 'Agencia JAC Córdoba', city: 'Córdoba, Ver.', type: 'Agencia automotriz', status: 'Due diligence', owner: 'Benjamin Hanono', reason: 'Contrato de 10 años forzoso para ambas partes, sin cláusula de salida; incrementos por INPC.',
    notes: 'Firma de arrendamiento ene-2027, escrituración fin de feb-2027, entrega de obra fin de may-2027, rentas jun/jul-2027. Adecuaciones por $8 M a cargo del inquilino. Depósito de 4 meses.',
    inputs: { price: 42000000, acqCosts: { 'Gastos de adquisición': 2300000, 'IVA de adquisición': 1500000 }, capex: 0, rentNow: 339000, rentPotential: 339000, chargeIva: true, ivaCredit: 1500000, adminPct: 3, adminOnIva: true, holdYears: 10, exitCapPct: 9.5, rentGrowthPct: 4, saleCostsPct: 2 } });
  P('pr_toscana', { name: 'Plaza Toscana', city: 'Real de Juriquilla, Qro.', type: 'Plaza comercial', status: 'En análisis', reason: '',
    notes: 'Proyección histórica: precio $97 M, CAP 10.23%, plusvalía 4% anual, venta año 10 $143.6 M, rentas acumuladas $104.1 M. Promedio simple publicado 15.53% (15.54% con cifras redondeadas): pendiente de conciliar.',
    inputs: { price: 97000000, acqCosts: {}, capex: 0, rentNow: 97000000 * 0.1023 / 12, rentPotential: 97000000 * 0.1023 / 12, holdYears: 10, exitCapPct: 10.23, rentGrowthPct: 4, saleCostsPct: 0 } });
  P('pr_demo1', { name: 'Locales Demo Satélite', city: 'Naucalpan, Edo. Méx.', type: 'Locales comerciales', status: 'Bateada', reason: 'Demo: 40% vacío y el dueño no bajó de CAP 7.5%.', inputs: { price: 60000000, rentNow: 230000, rentPotential: 390000, maintCost: 25000, holdYears: 10, exitCapPct: 9 } });
  P('pr_demo2', { name: 'Plaza Demo Puebla', city: 'Puebla, Pue.', type: 'Plaza comercial', status: 'Prospecto', reason: '', inputs: { price: 0 } });

  /* Pendientes manuales de ejemplo */
  const TK = (id, o) => add('tasks', { id, status: 'Pendiente', created: T, ...o });
  TK('tk1', { title: 'Mandar presentación de Locales Demo Polanco a prospectos con más de $5 M', area: 'capital', owner: 'Joseph Attia', due: m(0).slice(0, 8) + '28' });
  TK('tk2', { title: 'Revisar contrato de arrendamiento JAC antes de la firma', area: 'legal', owner: 'Benjamin Hanono', due: addMonths(T, 1).slice(0, 8) + '10', ref: 'pr_jac' });
  TK('tk3', { title: 'Pedir rent roll actualizado de Plaza Toscana', area: 'adquisiciones', owner: 'Gabriel Hanono', due: m(0).slice(0, 8) + '30', ref: 'pr_toscana' });
  TK('tk4', { title: 'Subir comprobantes de diciembre de Agencia Demo Bajío', area: 'operacion', owner: 'Asistente', due: m(0).slice(0, 8) + '31' });
  return D;
};

window.SAMPLE_CSV = function () {
  const T = MC.today(); const d = (k) => { const s = MC.addMonths(T, 0).slice(0, 8) + String(k).padStart(2, '0'); return s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4); };
  return ['Fecha,Descripción,Referencia,Cargo,Abono',
    `${d(2)},SPEI RECIBIDO DISTRIBUIDORA AUTOMOTRIZ,0045120,,"690,000.00"`,
    `${d(3)},SPEI RECIBIDO SUPERMERCADO COMERCIALIZADORA,0045133,,"580,000.00"`,
    `${d(3)},DEPOSITO EFECTIVO,,,"150,000.00"`,
    `${d(3)},DEPOSITO EFECTIVO,REF8812,,"150,000.00"`,
    `${d(4)},SPEI RECIBIDO DANIEL COHEN,0045150,,"1,400,000.00"`,
    `${d(5)},PAGO CFE SUMINISTRO,CFE998,"12,480.30",`,
    `${d(6)},COMISION MANEJO CUENTA,,"1,160.00",`,
    `${d(7)},TRANSFERENCIA SIN REFERENCIA,,,"73,950.00"`].join('\n');
};

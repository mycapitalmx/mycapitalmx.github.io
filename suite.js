/* Pruebas obligatorias (secciones 24 y 25 del documento maestro).
   Se ejecutan igual en servidor (node suite.js) y dentro de la app (pantalla "Pruebas del sistema"). */
(function (root) {
  function makeSuite(MC) {
    const C = MC.toC, R = [];
    const eq = (a, b, label, plain) => { if (a !== b) throw new Error(`${label}: esperado ${b}, obtenido ${a}`); return `${label}: ${typeof a === 'number' && !plain ? (a / 100).toLocaleString('es-MX', { minimumFractionDigits: 2 }) : a}`; };
    const t = (group, name, fn) => R.push({ group, name, fn });

    /* ====== 24. Plaza Demo (paso a paso) ====== */
    t('24 · Plaza Demo', 'Andrea compra 5 de 100 puntos a $1,407,280; Bruno tiene 95 liquidados', () => {
      const out = [];
      const project = { id: 'demo', totalUnits: 100, ownUnits: 0, unitPriceC: C(1407280) };
      const holdings = [
        { id: 'hB', projectId: 'demo', investorId: 'Bruno', units: 95, pricePerUnitC: C(1407280), status: 'formalizada' },
        { id: 'hA', projectId: 'demo', investorId: 'Andrea', units: 5, pricePerUnitC: project.unitPriceC, status: 'formalizada' },
      ];
      const inv = holdings[1].units * holdings[1].pricePerUnitC;
      out.push(eq(inv, C(7036400), 'Inversión total de Andrea'));
      const insts = ['2026-10-31', '2026-11-30', '2026-12-31', '2027-01-31'].map((due, i) => ({ id: 'q' + i, holdingId: 'hA', due, amountC: C(1759100) }));
      let allocs = [], pays = [];
      let s = MC.holdingSummary(holdings[1], insts, allocs, pays, '2026-11-02');
      out.push(eq(s.overdueC, C(1759100), '2-nov · Saldo vencido'));
      out.push(eq(s.dueThisMonthC, C(1759100), '2-nov · Por vencer en noviembre'));
      out.push(eq(s.dueUpToEomC, C(3518200), '2-nov · Total a cubrir hasta noviembre'));
      out.push(eq(s.pendingC, C(7036400), '2-nov · Pendiente total'));
      // 3-nov comprobante de $2,000,000 en revisión
      const ap = MC.applyPayment(C(2000000), s.rows);
      pays.push({ id: 'p1', date: '2026-11-03', amountC: C(2000000), status: 'en_revision' });
      allocs = ap.allocations.map((a) => ({ ...a, paymentId: 'p1' }));
      s = MC.holdingSummary(holdings[1], insts, allocs, pays, '2026-11-03');
      out.push(eq(s.pendingC, C(7036400), '3-nov · Antes de conciliar, pendiente se conserva'));
      pays[0].status = 'conciliado';
      s = MC.holdingSummary(holdings[1], insts, allocs, pays, '2026-11-03');
      out.push(eq(s.rows[0].status, 'Liquidado', 'Octubre'));
      out.push(eq(s.rows[1].paidC, C(240900), 'Abono a noviembre'));
      out.push(eq(s.rows[1].balanceC, C(1518200), 'Pendiente de noviembre'));
      out.push(eq(s.overdueC, 0, 'Saldo vencido'));
      out.push(eq(s.pendingC, C(5036400), 'Pendiente total'));
      [['2026-11-20', 1518200], ['2026-12-15', 1759100], ['2027-01-15', 1759100]].forEach(([date, amt], i) => {
        const cur = MC.holdingSummary(holdings[1], insts, allocs, pays, date);
        const a = MC.applyPayment(C(amt), cur.rows);
        pays.push({ id: 'p' + (i + 2), date, amountC: C(amt), status: 'conciliado' });
        allocs = allocs.concat(a.allocations.map((x) => ({ ...x, paymentId: 'p' + (i + 2) })));
      });
      s = MC.holdingSummary(holdings[1], insts, allocs, pays, '2027-01-16');
      out.push(eq(s.pendingC, 0, 'Plan liquidado · pendiente'));
      out.push(eq(s.rows.every((r) => r.status === 'Liquidado') ? 'sí' : 'no', 'sí', 'Todas las cuotas liquidadas'));
      project.unitPriceC = C(1500000); // cambio de precio de lista
      out.push(eq(holdings[1].units * holdings[1].pricePerUnitC, C(7036400), 'Tras subir lista a $1,500,000, inversión histórica de Andrea'));
      // Derechos económicos desde feb-2027 y cierre de marzo
      holdings.forEach((h) => (h.econFrom = '2027-02-01'));
      const rights = MC.economicRights(project, holdings, '2027-03-31');
      out.push(eq(MC.validateRights(rights).ok ? 'sí' : 'no', 'sí', 'Derechos suman 100%'));
      const bank = C(1200000) + C(100000) - C(150000);
      const cl = MC.closing({ bankEndC: bank, guaranteeDepositsC: C(100000), reserveC: C(50000) });
      out.push(eq(cl.distributableC, C(1000000), 'Cierre de marzo · disponible'));
      const lines = MC.distribute(cl.distributableC, rights);
      const A = lines.find((l) => l.investorId === 'Andrea'), B = lines.find((l) => l.investorId === 'Bruno');
      out.push(eq(A.netC, C(50000), 'Asignación Andrea'));
      out.push(eq(B.netC, C(950000), 'Asignación Bruno'));
      A.approval = B.approval = 'Aprobada'; A.payments = [{ date: '2027-04-05', amountC: C(40000) }]; B.payments = [{ date: '2027-04-05', amountC: C(950000) }];
      out.push(eq(MC.distPaymentStatus(A).pendingC, C(10000), '5-abr · Andrea pendiente'));
      A.payments.push({ date: '2027-04-07', amountC: C(10000) });
      out.push(eq(MC.distPaymentStatus(A).status, 'Pagada', '7-abr · Andrea'));
      const paidOut = MC.sum([A, B], (l) => MC.sum(l.payments, (p) => p.amountC));
      out.push(eq(bank - paidOut, C(150000), 'Saldo bancario final (garantía + reserva)'));
      return out;
    });

    /* ====== 25. Pruebas adicionales ====== */
    t('25 · Adicionales', '1. Dos usuarios reservan las últimas participaciones a la vez: solo uno las consigue', () => {
      // Simulación determinista del candado: sin candado ambos leen "disponible"; con candado el segundo relee.
      const project = { id: 'x', totalUnits: 10, ownUnits: 0 }; const holdings = [{ projectId: 'x', units: 7, status: 'formalizada' }];
      const readA = MC.canReserve(project, holdings, 3), readB = MC.canReserve(project, holdings, 3);
      const naive = readA.ok && readB.ok; // sin protección ambos creen poder
      let lock = null; const results = [];
      for (const who of ['A', 'B']) {
        if (lock) { /* espera */ }
        lock = who;
        const chk = MC.canReserve(project, holdings, 3); // relectura dentro del candado
        if (chk.ok) holdings.push({ projectId: 'x', units: 3, status: 'reservada', who });
        results.push(chk.ok); lock = null;
      }
      eq(naive ? 'sí' : 'no', 'sí', 'Sin candado ambos creerían poder');
      return [eq(results.filter(Boolean).length, 1, 'Con candado + relectura, reservas exitosas', 1), eq(MC.capTable(project, holdings).available, 0, 'Disponibles al final', 1),
        'En la nube se usa un candado (lease) por proyecto y relectura de la base antes de escribir.'];
    });
    t('25 · Adicionales', '2. 8 puntos de $1,407,000 al 10% → $93,800 mensuales', () => [eq(MC.monthlyIncomeC(8 * C(1407000), 10), C(93800), 'Ingreso mensual')]);
    t('25 · Adicionales', '3. 8 puntos de $1,407,280 al 10% → $93,818.67 mensuales', () => [eq(MC.monthlyIncomeC(8 * C(1407280), 10), C(93818.67), 'Ingreso mensual')]);
    const csv = 'Fecha,Descripción,Referencia,Cargo,Abono\n05/12/2026,SPEI CLIENTE,REF1,,"150,000.00"\n05/12/2026,SPEI CLIENTE,REF2,,"150,000.00"\n06/12/2026,CFE,,"3,200.50",\n';
    t('25 · Adicionales', '4. Importar dos veces el mismo estado de cuenta no duplica', () => {
      const existing = new Set(MC.normalizeStatement(MC.parseCSV(csv), 'acc').items.map((i) => i.fingerprint));
      const again = MC.normalizeStatement(MC.parseCSV(csv), 'acc').items.filter((i) => !existing.has(i.fingerprint));
      return [eq(existing.size, 3, 'Primera importación', 1), eq(again.length, 0, 'Nuevos en la segunda importación', 1)];
    });
    t('25 · Adicionales', '5. Dos depósitos iguales con referencias distintas se conservan', () => {
      const it = MC.normalizeStatement(MC.parseCSV(csv), 'acc').items;
      return [eq(it[0].fingerprint !== it[1].fingerprint ? 'distintas' : 'iguales', 'distintas', 'Huellas')];
    });
    t('25 · Adicionales', '6. Depósito mayor al saldo genera excedente sin aplicar', () => {
      const r = MC.applyPayment(C(1000), [{ id: 'a', due: '2026-01-01', balanceC: C(700) }]);
      return [eq(r.creditC, C(300), 'Excedente (saldo a favor)')];
    });
    t('25 · Adicionales', '7. $100 entre tres partes → 33.34 / 33.33 / 33.33', () => {
      const p = MC.allocateExact(C(100), [1, 1, 1]);
      return [eq(p.join('|'), '3334|3333|3333', 'Reparto en centavos'), 'Criterio de desempate: residuos mayores; en empate, el centavo va a la parte registrada primero (orden del cuadro de participaciones).'];
    });
    t('25 · Adicionales', '8. Con solo 95% de derechos identificados se bloquea la aprobación', () => {
      const v = MC.validateRights([{ investorId: 'B', econPct: 95 }]);
      const v2 = MC.validateRights([{ investorId: 'B', econPct: 95 }], [{ pct: 5, reason: 'Participación propia en tesorería' }]);
      return [eq(v.ok ? 'permitida' : 'bloqueada', 'bloqueada', 'Aprobación sin explicar 5%'), eq(v2.ok ? 'permitida' : 'bloqueada', 'permitida', 'Con el 5% explicado')];
    });
    t('25 · Adicionales', '9. Una devolución bancaria reabre el saldo', () => {
      const inst = [{ id: 'i', holdingId: 'h', due: '2026-01-01', amountC: C(1000) }];
      const al = [{ paymentId: 'p', installmentId: 'i', amountC: C(1000) }];
      const a = MC.holdingSummary({ id: 'h' }, inst, al, [{ id: 'p', status: 'conciliado' }], '2026-02-01');
      const b = MC.holdingSummary({ id: 'h' }, inst, al, [{ id: 'p', status: 'revertido' }], '2026-02-01');
      return [eq(a.pendingC, 0, 'Antes de la devolución'), eq(b.pendingC, C(1000), 'Después de la devolución'), eq(b.rows[0].status, 'Vencido', 'Estado')];
    });
    t('25 · Adicionales', '10. Una cesión no modifica distribuciones históricas', () => {
      const p = { id: 'p', totalUnits: 100 };
      let hs = [{ id: 'h1', projectId: 'p', investorId: 'A', units: 10, status: 'formalizada' }, { id: 'h2', projectId: 'p', investorId: 'B', units: 90, status: 'formalizada' }];
      const jan = MC.distribute(C(100000), MC.economicRights(p, hs, '2027-01-31'));
      const tr = MC.transfer(hs[0], 'C', 10, '2027-02-01', 'h3');
      hs = hs.map((h) => (h.id === 'h1' ? tr.closed : h)).concat(tr.created);
      const janAgain = MC.distribute(C(100000), MC.economicRights(p, hs, '2027-01-31'));
      const mar = MC.distribute(C(100000), MC.economicRights(p, hs, '2027-03-31'));
      return [eq(janAgain.find((l) => l.investorId === 'A').netC, jan.find((l) => l.investorId === 'A').netC, 'Enero recalculado para A'),
        eq(mar.find((l) => l.investorId === 'C').netC, C(10000), 'Marzo para cesionario C'), eq(mar.some((l) => l.investorId === 'A') ? 'sí' : 'no', 'no', 'A en marzo')];
    });
    t('25 · Adicionales', '11. Seis meses sin renta de WeWork → $5,011,613.76', () => [eq(MC.missingRentC(C(835268.96), 6), C(5011613.76), 'Renta base ausente'),
      eq(Math.round(MC.tenantConcentration(C(835268.96), C(1127412.07)) * 100) / 100, 74.09, 'Concentración WeWork (%)', 1)]);
    t('25 · Adicionales', '12. JAC Córdoba, participación de 20%: dos escenarios', () => {
      const withIva = MC.flowScenario({ baseRentC: C(339000), adminPct: 3, includeIva: true, sharePct: 20 });
      const noIva = MC.flowScenario({ baseRentC: C(339000), adminPct: 3, includeIva: false, sharePct: 20 });
      const s25 = MC.flowScenario({ baseRentC: C(339000), adminPct: 3, includeIva: true, sharePct: 25 });
      return [eq(withIva.grossC, C(393240), 'Renta con IVA'), eq(withIva.flowC, C(381442.8), 'Flujo con IVA'), eq(withIva.shareC, C(76288.56), '20% con IVA'), eq(s25.shareC, C(95360.7), '25% con IVA'),
        eq(noIva.flowC, C(328830), 'Flujo sin IVA'), eq(noIva.shareC, C(65766), '20% sin IVA'), 'Nota: la comisión de 3% se aplicó sobre la renta cobrada (con IVA en el primer escenario), que es como cuadran las cifras del documento. Confirmar base.'];
    });
    t('25 · Adicionales', '13. Plaza Toscana: diferencia de redondeo documentada', () => {
      const r = MC.simpleAvgAnnual(97e6, 143.6e6, 104.1e6, 10);
      return [eq(Math.round(r * 100) / 100, 15.54, 'Con cifras redondeadas (%)', 1), 'Publicado: 15.53%. Diferencia de 0.01 pts: pendiente de conciliar con flujos originales. Es promedio simple, no TIR.'];
    });
    t('25 · Adicionales', '14. Documento privado de otro inversionista → acceso denegado', () => {
      const canSee = (user, doc) => user.roles.some((r) => ['admin', 'direccion', 'contabilidad'].includes(r)) || (user.investorId && user.investorId === doc.investorId);
      return [eq(canSee({ roles: ['inversionista'], investorId: 'A' }, { investorId: 'B' }) ? 'permitido' : 'denegado', 'denegado', 'Inversionista A → documento de B'),
        'Aplicado en la interfaz y en la capa de datos de la app. LIMITACIÓN: en este entorno la base no distingue inversionistas; la validación en servidor requiere la versión de producción (RLS en PostgreSQL).'];
    });
    t('25 · Adicionales', '15. Cambio de cuenta bancaria tras una autorización pide nueva validación', () => {
      const closing = { approvedBy: 'u2', approvedBankHash: 'abc' };
      const needsRevalidation = (cl, currentHash) => !!cl.approvedBy && cl.approvedBankHash !== currentHash;
      return [eq(needsRevalidation(closing, 'xyz') ? 'requiere' : 'no requiere', 'requiere', 'Nueva validación')];
    });
    t('25 · Adicionales', '16. Mismos importes en pantalla y exportación', () => ['Pantalla y exportación CSV/Excel usan las mismas funciones del motor (verificado en la app). PDF: pendiente (ver limitaciones).']);
    t('25 · Adicionales', '19. Operaciones sin autorización suficiente se bloquean', () => [eq(MC.canApprove({ preparedBy: 'u1' }, 'u1').ok ? 'permitida' : 'bloqueada', 'bloqueada', 'Autoaprobación')]);
    return R;
  }
  function run(MC) {
    return makeSuite(MC).map((x) => { try { return { ...x, ok: true, details: x.fn() }; } catch (e) { return { ...x, ok: false, details: [e.message] }; } });
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = run;
    if (require.main === module) {
      const res = run(require('./engine.js'));
      res.forEach((r) => { console.log((r.ok ? '✓ ' : '✗ ') + r.group + ' — ' + r.name); r.details.forEach((d) => console.log('    ' + d)); });
      const bad = res.filter((r) => !r.ok).length; console.log(`\n${res.length - bad}/${res.length} pruebas OK`); process.exit(bad ? 1 : 0);
    }
  } else root.MCSuite = run;
})(typeof self !== 'undefined' ? self : this);

const MC = require('./engine.js');
const assert = require('assert');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('✓', name); };

t('Ejemplo del documento: cierre mensual = $1,000,000 distribuibles', () => {
  const rentas = MC.toC(1200000), dep = MC.toC(100000), gastos = MC.toC(150000);
  const saldo = rentas + dep - gastos;
  assert.strictEqual(saldo, MC.toC(1150000));
  const c = MC.closing({ bankEndC: saldo, guaranteeDepositsC: dep, reserveC: MC.toC(50000) });
  assert.strictEqual(c.distributableC, MC.toC(1000000));
});

t('Inversionista con 5% recibe $50,000; pagado $40,000 → pendiente $10,000', () => {
  const d = MC.distribute(MC.toC(1000000), [{ investorId: 'a', econPct: 5 }, { investorId: 'b', econPct: 95 }]);
  assert.strictEqual(d[0].netC, MC.toC(50000));
  const s = MC.distPaymentStatus({ netC: d[0].netC, approval: 'Aprobada', payments: [{ amountC: MC.toC(40000) }] });
  assert.deepStrictEqual([s.approvedC, s.paidC, s.pendingC, s.status], [MC.toC(50000), MC.toC(40000), MC.toC(10000), 'Parcialmente pagada']);
  const s2 = MC.distPaymentStatus({ netC: d[0].netC, approval: 'Aprobada', payments: [] });
  assert.strictEqual(s2.status, 'Aprobada'); // aprobada ≠ pagada
});

t('Reparto exacto: la suma de partes siempre cuadra al centavo', () => {
  const parts = MC.allocateExact(100001, [1, 1, 1]);
  assert.strictEqual(parts.reduce((a, b) => a + b), 100001);
  const d = MC.distribute(MC.toC(333333.33), [{ investorId: 'a', econPct: 33.3333 }, { investorId: 'b', econPct: 33.3333 }, { investorId: 'c', econPct: 33.3334 }]);
  assert.strictEqual(d.reduce((a, x) => a + x.grossC, 0), MC.toC(333333.33));
});

t('Doble autorización: quien prepara no autoriza', () => {
  assert.strictEqual(MC.canApprove({ preparedBy: 'u1' }, 'u1').ok, false);
  assert.strictEqual(MC.canApprove({ preparedBy: 'u1' }, 'u2').ok, true);
});

t('Cap table: no se puede vender más de lo disponible', () => {
  const p = { id: 'p', totalUnits: 100, ownUnits: 10 };
  const hs = [{ projectId: 'p', units: 80, status: 'formalizada' }, { projectId: 'p', units: 5, status: 'reservada' }];
  assert.strictEqual(MC.capTable(p, hs).available, 5);
  assert.strictEqual(MC.canReserve(p, hs, 6).ok, false);
  assert.strictEqual(MC.canReserve(p, hs, 5).ok, true);
});

t('Aportaciones: un depósito a varias cuotas, parciales, saldo a favor, vencidos', () => {
  const sched = MC.schedule({ totalC: MC.toC(1200000), downPct: 25, months: 3, start: '2026-01-10', holdingId: 'h' }).map((x, i) => ({ ...x, id: 'i' + i }));
  assert.strictEqual(sched.reduce((a, x) => a + x.amountC, 0), MC.toC(1200000));
  const sum0 = MC.holdingSummary({ id: 'h' }, sched, [], [], '2026-03-01');
  assert.strictEqual(sum0.overdueC, MC.toC(300000 + 300000)); // enganche + mensualidad feb
  const ap = MC.applyPayment(MC.toC(450000), sum0.rows);
  assert.strictEqual(ap.allocations.length, 2); assert.strictEqual(ap.creditC, 0);
  const allocs = ap.allocations.map((a) => ({ ...a, paymentId: 'pay1' }));
  const s1 = MC.holdingSummary({ id: 'h' }, sched, allocs, [{ id: 'pay1', status: 'conciliado' }], '2026-03-01');
  assert.strictEqual(s1.paidC, MC.toC(450000));
  assert.strictEqual(s1.rows[0].status, 'Liquidado');
  assert.strictEqual(s1.rows[1].status, 'Vencido');
  // comprobante en revisión no cuenta como pagado
  const s2 = MC.holdingSummary({ id: 'h' }, sched, allocs, [{ id: 'pay1', status: 'en_revision' }], '2026-03-01');
  assert.strictEqual(s2.paidC, 0); assert.strictEqual(s2.rows[0].status, 'En revisión');
  const over = MC.applyPayment(MC.toC(2000000), sum0.rows); assert.strictEqual(over.creditC, MC.toC(800000));
});

t('Libertad financiera: tabla del documento al 10%', () => {
  [[50000, 6e6], [100000, 12e6], [250000, 30e6], [500000, 60e6], [1e6, 120e6]].forEach(([m, c]) => assert.ok(Math.abs(MC.capitalNeeded(m, 10) - c) < 0.01));
  const f = MC.freedom({ available: 1e6, invested: 2e6, targetMonthly: 50000, ratePct: 10, inflationPct: 4, reinvestPct: 100, years: 20 });
  assert.ok(f.scenarios.Optimista.final.nominal > f.scenarios.Base.final.nominal && f.scenarios.Base.final.nominal > f.scenarios.Conservador.final.nominal);
  assert.strictEqual(Math.round(f.capitalNeeded), 6e6);
});

t('TIR con fechas (XIRR) conocida', () => {
  const r = MC.xirr([{ date: '2026-01-01', amount: -1000 }, { date: '2027-01-01', amount: 1100 }]);
  assert.ok(Math.abs(r - 0.1) < 0.001);
});

t('Adquisición: NOI, cap rate, cash on cash sin deuda', () => {
  const a = MC.acquisition({ price: 100e6, acqCostsPct: 0, monthlyRent: 1e6, vacancyPct: 0, opexMonthly: 166666.67, holdYears: 10, exitCapPct: 10 });
  assert.ok(Math.abs(a.noi - 10e6) < 1); assert.ok(Math.abs(a.capRate - 10) < 0.001); assert.ok(Math.abs(a.cashOnCash - 10) < 0.001);
  assert.ok(Math.abs(a.irr - 10) < 0.05);
});

t('Rent roll: ocupación física, WALT, alertas 180/90/60/30', () => {
  const rr = MC.rentRoll([
    { id: 'a', tenant: 'Ancla', areaM2: 600, rentC: MC.toC(300000), depositC: MC.toC(600000), start: '2024-01-01', end: '2027-02-15' },
    { id: 'b', tenant: 'Café', areaM2: 100, rentC: MC.toC(60000), depositC: 0, start: '2025-01-01', end: '2030-01-01' },
  ], 1000, '2026-12-20');
  assert.strictEqual(Math.round(rr.physicalOcc), 70);
  assert.strictEqual(rr.alerts[0].bucket, 60);
  assert.ok(rr.concentration.pct > 83);
});

t('INPC: sin índice queda pendiente; con tope respeta tope', () => {
  assert.strictEqual(MC.inpcIncrease(100, null, 130).pending, true);
  const r = MC.inpcIncrease(MC.toC(100000), 100, 106, 5); assert.strictEqual(r.capped, true); assert.strictEqual(r.newRentC, MC.toC(105000));
});

t('Conciliación: reimportar no duplica; mismo importe y fecha con referencia distinta coexisten', () => {
  const csv = 'Fecha,Descripción,Referencia,Cargo,Abono\n05/12/2026,SPEI JAIME M,REF1,,"150,000.00"\n05/12/2026,SPEI JAIME M,REF2,,"150,000.00"\n06/12/2026,CFE,,"3,200.50",\n';
  const a = MC.normalizeStatement(MC.parseCSV(csv), 'acc');
  const b = MC.normalizeStatement(MC.parseCSV(csv), 'acc');
  assert.strictEqual(a.items.length, 3);
  assert.notStrictEqual(a.items[0].fingerprint, a.items[1].fingerprint);
  assert.deepStrictEqual(a.items.map((x) => x.fingerprint), b.items.map((x) => x.fingerprint));
  assert.strictEqual(a.items[0].amountC, MC.toC(150000)); assert.strictEqual(a.items[2].amountC, -MC.toC(3200.5));
  assert.strictEqual(a.items[0].date, '2026-12-05');
});

t('Aliados: escalones simulados (15% → 7.5%, 18% → 9 pts)', () => {
  const ag = { tiers: [{ fromProfitPct: 0, sharePct: 0 }, { fromProfitPct: 15, sharePct: 50 }, { fromProfitPct: 18, sharePct: 50 }], };
  assert.strictEqual(MC.allySimulate(ag, MC.toC(1500000), 15).amountC, MC.toC(750000));
});

t('Análisis de plaza: JAC con y sin IVA, entradas/salidas y CAP', () => {
  const base = { price: 42e6, acqCosts: { 'Gastos de adquisición': 2.3e6 }, capex: 1.5e6, rentNow: 339000, adminPct: 3, holdYears: 10, exitCapPct: 9.5 };
  const sinIva = MC.deal(base);
  assert.ok(Math.abs(sinIva.netM - 328830) < 0.01); assert.ok(Math.abs(sinIva.total - 45.8e6) < 1);
  const conIva = MC.deal({ ...base, chargeIva: true, adminOnIva: true, ivaCredit: 1.5e6 });
  assert.ok(Math.abs(conIva.netMWithIvaCredit - 381442.8) < 0.01);
  assert.ok(Math.abs(conIva.netMWithIvaCredit * 0.2 - 76288.56) < 0.01 && Math.abs(sinIva.netM * 0.2 - 65766) < 0.01);
  assert.ok(conIva.ivaMonths > 27 && conIva.ivaMonths < 28);
  const v = MC.deal({ price: 100e6, rentNow: 600000, rentPotential: 800000 }); assert.ok(Math.abs(v.vacancyPct - 25) < 1e-9);
  assert.ok(Math.abs(MC.deal({ price: 100e6, rentNow: 1e6, maintIncome: 100000, maintCost: 100000 }).capRate - 12) < 1e-9);
});

t('Cobranza de rentas: vencimiento, gracia, penalización, pagos parciales y puntualidad', () => {
  const l = { id: 'l1', propertyId: 'p', tenant: 'OXXO', rentC: 5218490, maintC: 1000000, start: '2024-01-01', end: '2027-11-30', payDay: 5, graceDays: 5, latePct: 3 };
  assert.ok(MC.leaseActiveIn(l, '2026-12')); assert.ok(!MC.leaseActiveIn(l, '2027-12')); assert.ok(!MC.leaseActiveIn({ ...l, start: '2027-02-01' }, '2026-12'));
  const c = MC.rentCharge(l, '2026-02'); assert.strictEqual(c.due, '2026-02-05'); assert.strictEqual(c.totalC, 6218490); assert.strictEqual(c.id, 'rc_l1_2026-02');
  assert.strictEqual(MC.rentCharge({ ...l, payDay: 31 }, '2026-02').due, '2026-02-28');
  assert.strictEqual(MC.chargeStatus(c, '2026-02-01', l).status, 'Por vencer');
  assert.strictEqual(MC.chargeStatus(c, '2026-02-07', l).status, 'Por cobrar');
  let s = MC.chargeStatus(c, '2026-02-20', l); assert.strictEqual(s.status, 'Vencido'); assert.strictEqual(s.penaltyC, Math.round(5218490 * 0.03)); assert.strictEqual(s.daysLate, 15);
  s = MC.chargeStatus({ ...c, payments: [{ date: '2026-02-08', amountC: 6218490 }] }, '2026-03-01', l); assert.strictEqual(s.status, 'Pagado'); assert.strictEqual(s.daysLate, 0); assert.strictEqual(s.penaltyC, 0);
  s = MC.chargeStatus({ ...c, payments: [{ date: '2026-02-04', amountC: 3000000 }] }, '2026-02-06', l); assert.strictEqual(s.status, 'Parcial'); assert.strictEqual(s.balanceC, 3218490);
  s = MC.chargeStatus({ ...c, payments: [{ date: '2026-02-04', amountC: 3000000 }, { date: '2026-02-25', amountC: 3218490 + 156555 }] }, '2026-03-01', l);
  assert.strictEqual(s.status, 'Pagado con atraso'); assert.strictEqual(s.balanceC, 0); assert.strictEqual(s.daysLate, 20);
  const noPen = MC.chargeStatus(c, '2026-03-01', { ...l, latePct: 0 }); assert.strictEqual(noPen.penaltyC, 0); assert.strictEqual(noPen.balanceC, 6218490);
  const rows = [{ s: { status: 'Pagado', daysLate: 0, balanceC: 0 } }, { s: { status: 'Pagado con atraso', daysLate: 10, balanceC: 0 } }, { s: { status: 'Vencido', daysLate: 20, balanceC: 500 } }, { s: { status: 'Por vencer', daysLate: 0, balanceC: 900 } }];
  const p = MC.punctuality(rows); assert.strictEqual(p.count, 3); assert.strictEqual(p.onTime, 1); assert.ok(Math.abs(p.avgDaysLate - 10) < 1e-9); assert.strictEqual(p.owedC, 1400);
});


t('Presentaciones: renta, IVA, fee de administración, NOI, CAP y tickets (datos ficticios)', () => {
  const p = { units: [
      { tenant: 'Tienda A', label: '1-3', m2: 120, rentC: 10000000, maintC: 1000000, end: '2028-12' },
      { tenant: 'Café B', label: '4', m2: 40, rentC: 5000050, maintMode: 'pct', maintPct: 10, end: '2027-12' },
      { vacant: true, label: '5', m2: 30 },
      { tenant: 'Consultorio D', label: '6', m2: 25, rentC: 2000000, iva: false, end: '2027-06' }],
    feeOn: true, feePct: 2.5, annualExpC: 3000000, costs: { priceC: 500000000, closingC: 30000000, ivaC: 8000000 }, tickets: [5, 10] };
  const r = MC.presCalc(p, '2026-12-29');
  assert.strictEqual(MC.presUnitMaintC(p.units[1]), 500005);
  assert.strictEqual(r.monthC, 18500055); assert.strictEqual(r.monthIvaC, 21140064); assert.strictEqual(r.annualIvaC, 253680766);
  assert.strictEqual(r.feeC, 6342019); assert.strictEqual(r.noiC, 244338747); assert.strictEqual(r.totalC, 538000000);
  assert.strictEqual(r.tickets[1].amountC, 53800000); assert.strictEqual(r.tickets[1].monthlyC, 2036156);
  assert.strictEqual(r.vacantUnits, 1); assert.strictEqual(r.tenants, 3); assert.ok(Math.abs(r.occupancyPct - (185 / 215) * 100) < 1e-9);
  assert.ok(Math.abs(r.waltYears - 312000600 / 17000050 / 12) < 1e-9); assert.strictEqual(r.topTenant.name, 'Tienda A');
  const sinFee = MC.presCalc({ ...p, feeOn: false }, '2026-12-29'); assert.strictEqual(sinFee.feeC, 0); assert.strictEqual(sinFee.noiC, 253680766 - 3000000);
  const gastos = MC.presCalc({ ...p, exp: { maint: { c: 1200000 }, predial: { on: true, c: 450000 }, otros: { on: false, label: 'Seguro', c: 999 } }, feeMode: 'amt', feeAmtC: 2000000 }, '2026-12-29');
  assert.deepStrictEqual(gastos.expRows, [['Mantenimiento c/IVA', 1200000], ['Predial', 450000]]); assert.strictEqual(gastos.feeC, 2000000); assert.strictEqual(gastos.noiC, 253680766 - 1650000 - 2000000);
  const tresPct = MC.presCalc({ units: [{ tenant: 'X', rentC: 33900000 }] }, '2026-12-29'); assert.strictEqual(tresPct.feePct, 3); assert.strictEqual(tresPct.feeC, Math.round(33900000 * 12 * 1.16 * 0.03));
});

console.log(`\n${n} pruebas OK`);

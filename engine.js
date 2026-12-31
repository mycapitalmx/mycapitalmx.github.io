/* MY CAPITAL — Motor financiero.
   Reglas:
   - Todo importe monetario se maneja en CENTAVOS (enteros) para evitar errores de punto flotante.
   - Fechas como 'YYYY-MM-DD' (fecha local, sin zona horaria).
   - Funciones puras: sin acceso a red ni a la base de datos. Se usan igual en navegador y en servidor. */
(function (root) {
  'use strict';
  const MC = {};

  /* ---------- Utilidades ---------- */
  const toC = (pesos) => Math.round(Number(pesos || 0) * 100);
  const fromC = (c) => (c || 0) / 100;
  const sum = (arr, f = (x) => x) => arr.reduce((a, x) => a + (f(x) || 0), 0);
  const parseD = (s) => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  const fmtD = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = () => fmtD(new Date());
  const addDaysISO = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const daysBetween = (a, b) => Math.round((parseD(b) - parseD(a)) / 86400000);
  const addMonths = (s, n) => { const d = parseD(s); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return fmtD(d); };
  Object.assign(MC, { toC, fromC, sum, parseD, fmtD, today, daysBetween, addMonths });

  /* Reparto exacto por método de residuos mayores: la suma de las partes es SIEMPRE igual al total. */
  MC.allocateExact = function (totalC, weights) {
    const W = sum(weights);
    if (!W || !totalC) return weights.map(() => 0);
    const raw = weights.map((w) => (totalC * w) / W);
    const base = raw.map((r) => Math.floor(r));
    let rest = totalC - sum(base);
    const order = raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]);
    for (let k = 0; k < order.length && rest > 0; k++, rest--) base[order[k][1]]++;
    return base;
  };

  /* ---------- 7.4 Cuadro de participaciones (cap table) ----------
     holding: {id, projectId, investorId, units, pricePerUnitC, status:'reservada'|'formalizada'|'cancelada', econPct?, votePct?} */
  MC.capTable = function (project, holdings) {
    const hs = holdings.filter((h) => h.projectId === project.id && h.status !== 'cancelada');
    const total = Number(project.totalUnits || 0);
    const own = Number(project.ownUnits || 0); // participaciones propias de MY CAPITAL
    const formal = sum(hs.filter((h) => h.status === 'formalizada'), (h) => h.units);
    const reserved = sum(hs.filter((h) => h.status === 'reservada'), (h) => h.units);
    const available = total - own - formal - reserved;
    const unitPct = total ? 100 / total : 0;
    return { total, own, formal, reserved, available, unitPct, holdings: hs };
  };

  /* Nunca vender más de lo disponible. La protección ante concurrencia se hace en la capa de datos
     con un candado (lease) por proyecto y relectura antes de escribir; aquí se valida el inventario. */
  MC.canReserve = function (project, holdings, units) {
    const ct = MC.capTable(project, holdings);
    const u = Number(units);
    if (!(u > 0)) return { ok: false, reason: 'Cantidad inválida', available: ct.available };
    if (project.minUnits && u < project.minUnits) return { ok: false, reason: `Mínimo ${project.minUnits} participaciones`, available: ct.available };
    if (u > ct.available) return { ok: false, reason: `Solo hay ${ct.available} disponibles`, available: ct.available };
    return { ok: true, available: ct.available };
  };

  /* ---------- 7.5 Aportaciones ----------
     installment: {id, holdingId, due, amountC, kind}
     allocation: {paymentId, installmentId, amountC}  (vínculo entre depósito conciliado y cuota)
     payment: {id, investorId, date, amountC, status:'en_revision'|'conciliado'|'revertido', ref} */
  MC.schedule = function ({ totalC, downPct = 0, months = 0, start, holdingId }) {
    const out = [];
    const down = Math.round((totalC * downPct) / 100);
    if (down > 0 || months === 0) out.push({ holdingId, due: start, amountC: months === 0 ? totalC : down, kind: months === 0 ? 'Pago único' : 'Enganche' });
    if (months > 0) {
      const parts = MC.allocateExact(totalC - down, Array(months).fill(1));
      parts.forEach((p, i) => out.push({ holdingId, due: addMonths(start, i + 1), amountC: p, kind: `Mensualidad ${i + 1}/${months}` }));
    }
    return out;
  };

  MC.paidOnInstallment = function (inst, allocations, payments) {
    const valid = new Set(payments.filter((p) => p.status === 'conciliado').map((p) => p.id));
    return sum(allocations.filter((a) => a.installmentId === inst.id && valid.has(a.paymentId)), (a) => a.amountC);
  };

  MC.installmentStatus = function (inst, paidC, inReview, asOf = today()) {
    if (paidC >= inst.amountC) return 'Liquidado';
    const d = daysBetween(asOf, inst.due);
    if (inReview) return 'En revisión'; // comprobante subido ≠ dinero recibido
    if (paidC > 0) return d < 0 ? 'Vencido' : 'Parcialmente pagado';
    if (d < 0) return 'Vencido';
    if (d === 0) return 'Pendiente';
    if (d <= 15) return 'Próximo a vencer';
    return 'Programado';
  };

  MC.holdingSummary = function (holding, installments, allocations, payments, asOf = today()) {
    const insts = installments.filter((i) => i.holdingId === holding.id).sort((a, b) => a.due.localeCompare(b.due));
    const reviewIds = new Set(payments.filter((p) => p.status === 'en_revision').map((p) => p.id));
    let committed = 0, paid = 0, overdue = 0, maxLate = 0, next = null;
    const rows = insts.map((i) => {
      const p = MC.paidOnInstallment(i, allocations, payments);
      const inReview = allocations.some((a) => a.installmentId === i.id && reviewIds.has(a.paymentId));
      const st = MC.installmentStatus(i, p, inReview, asOf);
      committed += i.amountC; paid += Math.min(p, i.amountC);
      const bal = Math.max(0, i.amountC - p);
      if (bal > 0 && daysBetween(asOf, i.due) < 0) { overdue += bal; maxLate = Math.max(maxLate, daysBetween(i.due, asOf)); }
      if (bal > 0 && !next) next = { due: i.due, amountC: bal };
      return { ...i, paidC: p, balanceC: bal, status: st };
    });
    const eom = (() => { const d = parseD(asOf); return fmtD(new Date(d.getFullYear(), d.getMonth() + 1, 0)); })();
    const dueThisMonth = sum(rows.filter((r) => r.due >= asOf && r.due <= eom), (r) => r.balanceC);
    return { committedC: committed, paidC: paid, pendingC: committed - paid, overdueC: overdue, dueThisMonthC: dueThisMonth, dueUpToEomC: overdue + dueThisMonth, daysLate: maxLate, next, pctPaid: committed ? (paid / committed) * 100 : 0, rows };
  };

  /* Aplica un depósito a las cuotas abiertas, de la más antigua a la más reciente.
     Soporta: un depósito → varias cuotas, abonos parciales, y saldo a favor. */
  MC.applyPayment = function (amountC, openRows) {
    let left = amountC; const allocs = [];
    for (const r of [...openRows].sort((a, b) => a.due.localeCompare(b.due))) {
      if (left <= 0) break;
      if (r.balanceC <= 0) continue;
      const take = Math.min(left, r.balanceC);
      allocs.push({ installmentId: r.id, amountC: take }); left -= take;
    }
    return { allocations: allocs, creditC: left };
  };

  /* ---------- 11. Cierre mensual y distribuciones ---------- */
  MC.closing = function ({ bankEndC, guaranteeDepositsC = 0, reserveC = 0, taxesC = 0, otherRestrictedC = 0 }) {
    const lines = [
      ['Saldo bancario final', bankEndC],
      ['Menos depósitos de garantía restringidos', -guaranteeDepositsC],
      ['Menos reserva aprobada', -reserveC],
      ['Menos impuestos por pagar', -taxesC],
      ['Menos otros saldos restringidos', -otherRestrictedC],
    ].filter((l, i) => i === 0 || l[1] !== 0);
    const distributableC = Math.max(0, sum(lines, (l) => l[1]));
    return { lines, distributableC };
  };

  /* rights: [{investorId, econPct}] — derechos económicos vigentes (en %) */
  MC.distribute = function (distributableC, rights, withholdings = {}) {
    const totalPct = sum(rights, (r) => r.econPct);
    const assigned = MC.allocateExact(Math.round((distributableC * totalPct) / 100), rights.map((r) => r.econPct));
    return rights.map((r, i) => {
      const w = withholdings[r.investorId] || 0;
      return { investorId: r.investorId, econPct: r.econPct, grossC: assigned[i], withholdingC: w, netC: assigned[i] - w };
    });
  };

  /* Estado de pago de una distribución: calcular o aprobar NUNCA significa pagado. */
  MC.distPaymentStatus = function (line) {
    const paid = sum(line.payments || [], (p) => p.amountC);
    const pending = Math.max(0, line.netC - paid);
    let status = line.approval || 'Calculada';
    if (status === 'Aprobada') status = paid === 0 ? 'Aprobada' : paid < line.netC ? 'Parcialmente pagada' : 'Pagada';
    return { approvedC: line.netC, paidC: paid, pendingC: pending, status };
  };

  /* Doble autorización: quien prepara no puede autorizar. */
  MC.canApprove = function (closing, userId, opts) {
    if (!closing.preparedBy) return { ok: false, reason: 'El cierre no ha sido preparado' };
    if (opts && opts.dual === false) return { ok: true }; // regla de la empresa: cualquier director autoriza; queda en el historial
    if (closing.preparedBy === userId) return { ok: false, reason: 'Quien prepara no puede autorizar su propio cierre' };
    return { ok: true };
  };

  /* Derechos económicos por proyecto a partir de las participaciones formalizadas.
     Si econPct viene definido en la participación se respeta (pueden diferir de lo jurídico). */
  MC.economicRights = function (project, holdings, asOf) {
    const total = Number(project.totalUnits || 0), unitPct = total ? 100 / total : 0;
    const map = {};
    holdings.filter((h) => h.projectId === project.id).filter((h) => asOf
      ? (h.status === 'formalizada' || h.status === 'cedida') && (!h.econFrom || h.econFrom <= asOf) && (!h.econTo || h.econTo > asOf)
      : h.status === 'formalizada').forEach((h) => {
      const pct = h.econPct != null ? h.econPct : h.units * unitPct;
      map[h.investorId] = (map[h.investorId] || 0) + pct;
    });
    return Object.entries(map).map(([investorId, econPct]) => ({ investorId, econPct }));
  };

  /* Los derechos deben sumar 100%. Si no, se bloquea la aprobación hasta explicar la diferencia. */
  MC.validateRights = function (rights, explanations = []) {
    const total = Math.round(sum(rights, (r) => r.econPct) * 10000) / 10000;
    const explained = sum(explanations, (e) => e.pct);
    const gap = Math.round((100 - total - explained) * 10000) / 10000;
    return { ok: Math.abs(gap) < 0.0001, totalPct: total, gapPct: gap, reason: Math.abs(gap) < 0.0001 ? '' : `Derechos identificados: ${total}%. Falta explicar ${gap}% antes de aprobar.` };
  };

  /* Cesión: cierra la participación del cedente en la fecha efectiva y crea la del cesionario.
     Las distribuciones históricas no se recalculan porque guardan su propio % al momento del cierre. */
  MC.transfer = function (holding, toInvestorId, units, effective, newId) {
    if (units > holding.units) throw new Error('No se puede ceder más de lo que se tiene');
    const closed = { ...holding, status: 'cedida', econTo: effective, transferredTo: toInvestorId };
    const created = [{ ...holding, id: newId, investorId: toInvestorId, units, econFrom: effective, econTo: null, status: 'formalizada', origin: 'cesion:' + holding.id }];
    if (units < holding.units) created.push({ ...holding, id: newId + 'r', units: holding.units - units, econFrom: effective, econTo: null, status: 'formalizada', origin: 'remanente:' + holding.id });
    return { closed, created };
  };

  /* ---------- 8. Rent roll ----------
     lease: {id, propertyId, tenant, areaM2, rentC, maintC, depositC, start, end, marketRentC?, status:'vigente'|'vencido'} */
  MC.rentRoll = function (leases, gla, asOf = today(), vacantMarketRentM2C = 0) {
    const act = leases.filter((l) => l.status !== 'terminado' && daysBetween(asOf, l.end) >= 0);
    const leased = sum(act, (l) => l.areaM2);
    const rent = sum(act, (l) => l.rentC);
    const vacantArea = Math.max(0, gla - leased);
    const potential = rent + vacantArea * vacantMarketRentM2C;
    const top = act.slice().sort((a, b) => b.rentC - a.rentC)[0];
    const walt = rent ? sum(act, (l) => l.rentC * Math.max(0, daysBetween(asOf, l.end) / 365.25)) / rent : 0;
    const alerts = [];
    act.forEach((l) => {
      const d = daysBetween(asOf, l.end);
      const hit = [30, 60, 90, 180].find((t) => d <= t);
      if (hit) alerts.push({ leaseId: l.id, tenant: l.tenant, end: l.end, days: d, bucket: hit });
    });
    return {
      physicalOcc: gla ? (leased / gla) * 100 : 0,
      economicOcc: potential ? (rent / potential) * 100 : 0,
      avgRentM2C: leased ? Math.round(rent / leased) : 0,
      concentration: top && rent ? { tenant: top.tenant, pct: (top.rentC / rent) * 100 } : null,
      waltYears: walt, monthlyC: rent, annualC: rent * 12,
      depositsHeldC: sum(act, (l) => l.depositC), alerts: alerts.sort((a, b) => a.days - b.days), leasedM2: leased, gla,
    };
  };

  /* Incremento por INPC; si falta el índice, el cálculo queda pendiente de revisión. */
  MC.inpcIncrease = function (rentC, inpcBase, inpcNew, capPct) {
    if (!inpcBase || !inpcNew) return { pending: true, reason: 'Falta INPC del mes base o del mes aplicable' };
    let pct = (inpcNew / inpcBase - 1) * 100;
    const capped = capPct != null && pct > capPct;
    if (capped) pct = capPct;
    return { pending: false, pct, capped, newRentC: Math.round(rentC * (1 + pct / 100)) };
  };

  /* ---------- 15. Análisis de adquisiciones ---------- */
  MC.xirr = function (flows) {
    if (!flows.some((f) => f.amount < 0) || !flows.some((f) => f.amount > 0)) return null;
    const t0 = parseD(flows[0].date);
    const ts = flows.map((f) => (parseD(f.date) - t0) / (365 * 86400000));
    const npv = (r) => flows.reduce((a, f, i) => a + f.amount / Math.pow(1 + r, ts[i]), 0);
    let lo = -0.99, hi = 10, flo = npv(lo), fhi = npv(hi);
    if (flo * fhi > 0) return null;
    for (let k = 0; k < 200; k++) {
      const mid = (lo + hi) / 2, fm = npv(mid);
      if (Math.abs(fm) < 1e-7) return mid;
      if (flo * fm < 0) { hi = mid; fhi = fm; } else { lo = mid; flo = fm; }
    }
    return (lo + hi) / 2;
  };

  /* inputs en pesos: price, acqCostsPct, capex, monthlyRent, vacancyPct, opexMonthly, debt, ratePct, amortYears,
     holdYears, exitCapPct, rentGrowthPct, start */
  MC.acquisition = function (x) {
    const price = +x.price || 0, acq = price * (+x.acqCostsPct || 0) / 100, capex = +x.capex || 0;
    const totalCost = price + acq + capex;
    const debt = +x.debt || 0, equity = totalCost - debt;
    const grossYr = (+x.monthlyRent || 0) * 12;
    const egi = grossYr * (1 - (+x.vacancyPct || 0) / 100);
    const noi = egi - (+x.opexMonthly || 0) * 12;
    const r = (+x.ratePct || 0) / 100 / 12, n = (+x.amortYears || 0) * 12;
    const debtSvcYr = debt ? (r ? (debt * r) / (1 - Math.pow(1 + r, -n)) : debt / Math.max(n, 1)) * 12 : 0;
    const cfYr1 = noi - debtSvcYr;
    const hold = Math.max(1, Math.round(+x.holdYears || 10)), g = (+x.rentGrowthPct || 0) / 100;
    const start = x.start || today();
    const flows = [{ date: start, amount: -equity }];
    let cum = -equity, payback = null, totalIn = 0;
    let bal = debt;
    for (let y = 1; y <= hold; y++) {
      const noiY = noi * Math.pow(1 + g, y - 1);
      // saldo de deuda al cierre del año
      for (let m = 0; m < 12 && bal > 0; m++) { const int = bal * r; bal = Math.max(0, bal - (debtSvcYr / 12 - int)); }
      let cf = noiY - debtSvcYr;
      if (y === hold) {
        const exitVal = (noi * Math.pow(1 + g, hold)) / ((+x.exitCapPct || 10) / 100);
        cf += exitVal * (1 - (+x.saleCostsPct || 0) / 100) - bal;
      }
      totalIn += cf; cum += cf;
      if (payback === null && cum >= 0) payback = y;
      flows.push({ date: addMonths(start, 12 * y), amount: cf });
    }
    const irr = MC.xirr(flows);
    return {
      totalCost, equity, grossYr, egi, noi, debtSvcYr, cfYr1,
      capRate: price ? (noi / price) * 100 : 0,
      yieldOnCost: totalCost ? (noi / totalCost) * 100 : 0,
      cashOnCash: equity ? (cfYr1 / equity) * 100 : 0,
      dscr: debtSvcYr ? noi / debtSvcYr : null,
      irr: irr == null ? null : irr * 100,
      multiple: equity ? totalIn / equity : 0,
      simpleReturn: equity ? ((totalIn - equity) / equity) * 100 : 0,
      payback, flows,
    };
  };


  /* ---------- 15b. Análisis de una plaza (formato simplificado de dirección) ----------
     Todo en pesos (es análisis, no contabilidad). Entradas y salidas mensuales separadas.
     x: price, acqCosts{concepto: monto}, capex, rentNow, rentPotential, leaseUpMonths, maintIncome, otherIncome,
        chargeIva, ivaPct, ivaCredit (IVA a favor de la compra), maintCost, predial, insurance, adminPct, adminOnIva,
        taxes, otherCosts, reservePct, debt, ratePct, amortYears, holdYears, exitCapPct, rentGrowthPct, saleCostsPct, start */
  MC.deal = function (x) {
    const n = (k) => +x[k] || 0;
    const price = n('price'), acq = Object.values(x.acqCosts || {}).reduce((a, v) => a + (+v || 0), 0), capex = n('capex');
    const total = price + acq + capex, debt = n('debt'), equity = total - debt;
    const rentNow = n('rentNow'), rentPot = n('rentPotential') || rentNow;
    const vacancyPct = rentPot ? Math.max(0, (1 - rentNow / rentPot) * 100) : 0;
    const ivaPct = x.ivaPct == null ? 16 : n('ivaPct');
    const month = (rent) => {
      const maintIn = n('maintIncome'), other = n('otherIncome');
      const ivaIn = x.chargeIva ? (rent + maintIn) * ivaPct / 100 : 0;
      const reserve = rent * n('reservePct') / 100;
      const adminBase = rent + maintIn + other + (x.adminOnIva ? ivaIn : 0);
      const admin = adminBase * n('adminPct') / 100;
      const opex = n('maintCost') + n('predial') + n('insurance') + n('taxes') + n('otherCosts') + admin + reserve;
      const noiM = rent + maintIn + other - opex;
      return { rent, maintIn, other, ivaIn, reserve, admin, opex, noiM };
    };
    const r = n('ratePct') / 100 / 12, nper = n('amortYears') * 12;
    const debtSvcM = debt ? (r ? (debt * r) / (1 - Math.pow(1 + r, -nper || -1)) : debt / Math.max(nper, 1)) : 0;
    const now = month(rentNow), stab = month(rentPot);
    const ivaMonths = x.chargeIva && n('ivaCredit') && now.ivaIn ? n('ivaCredit') / now.ivaIn : 0;
    const entradas = [['Renta', now.rent], ['Mantenimiento cobrado', now.maintIn], ['Otros ingresos del negocio', now.other], ...(x.chargeIva ? [['IVA cobrado', now.ivaIn]] : [])].filter((e) => e[1]);
    const salidas = [['Mantenimiento', n('maintCost')], ['Predial', n('predial')], ['Seguros', n('insurance')], ['Administración', now.admin], ['Impuestos y derechos', n('taxes')], ['Otros gastos', n('otherCosts')],
      ['Reserva por vacancia o incobrables', now.reserve], ['Servicio de deuda', debtSvcM], ...(x.chargeIva ? [['IVA a pagar al SAT', now.ivaIn]] : [])].filter((e) => e[1]);
    const inM = entradas.reduce((a, e) => a + e[1], 0), outM = salidas.reduce((a, e) => a + e[1], 0);
    const noi = now.noiM * 12, noiStab = stab.noiM * 12;
    const g = n('rentGrowthPct') / 100, hold = Math.max(1, Math.round(n('holdYears') || 10)), L = Math.min(12, n('leaseUpMonths'));
    const start = x.start || today(); const flows = [{ date: start, amount: -equity }];
    let bal = debt, cum = -equity, payback = null, totalIn = 0, ivaLeft = x.chargeIva ? n('ivaCredit') : 0;
    for (let y = 1; y <= hold; y++) {
      const grow = Math.pow(1 + g, y - 1);
      const noiY = (y === 1 && rentPot > rentNow ? (now.noiM * Math.max(L, 0) + stab.noiM * (12 - Math.max(L, 0))) : stab.noiM * 12) * (y === 1 ? 1 : grow);
      const ivaKeep = Math.min(ivaLeft, now.ivaIn * 12 * grow); ivaLeft -= ivaKeep;
      for (let m = 0; m < 12 && bal > 0; m++) { const it = bal * r; bal = Math.max(0, bal - (debtSvcM - it)); }
      let cf = noiY - debtSvcM * 12 + ivaKeep;
      if (y === hold) cf += (stab.noiM * 12 * Math.pow(1 + g, hold)) / ((n('exitCapPct') || 10) / 100) * (1 - n('saleCostsPct') / 100) - bal;
      totalIn += cf; cum += cf; if (payback === null && cum >= 0) payback = y;
      flows.push({ date: addMonths(start, 12 * y), amount: cf });
    }
    const irr = equity > 0 ? MC.xirr(flows) : null;
    return { price, acq, capex, total, debt, equity, rentNow, rentPot, vacancyPct, noi, noiStab, debtSvcM,
      capRate: price ? (noi / price) * 100 : 0, capRateStab: price ? (noiStab / price) * 100 : 0, yieldOnCost: total ? (noi / total) * 100 : 0,
      cashOnCash: equity ? ((noi - debtSvcM * 12) / equity) * 100 : 0, dscr: debtSvcM ? noi / (debtSvcM * 12) : null,
      irr: irr == null ? null : irr * 100, multiple: equity ? totalIn / equity : 0, payback, flows,
      entradas, salidas, inM, outM, netM: inM - outM, netMWithIvaCredit: inM - outM + (ivaMonths > 0 ? now.ivaIn : 0), ivaMonths, ivaIn: now.ivaIn };
  };

  MC.sensitivity = function (x, vacancies = [0, 5, 10, 20], rentChanges = [-15, -5, 0, 5]) {
    return vacancies.map((v) => rentChanges.map((rc) => MC.acquisition({ ...x, vacancyPct: v, monthlyRent: x.monthlyRent * (1 + rc / 100) }).cashOnCash));
  };

  MC.stress = function (x) {
    const base = MC.acquisition(x);
    const cases = [
      ['Base', x],
      ['Reducción de 15% en rentas', { ...x, monthlyRent: x.monthlyRent * 0.85 }],
      ['Seis meses sin renta (año 1)', { ...x, vacancyPct: Math.min(100, (+x.vacancyPct || 0) + 50) }],
      ['Pérdida del inquilino principal', { ...x, monthlyRent: x.monthlyRent * (1 - (+x.topTenantPct || 40) / 100) }],
      ['Gastos +25%', { ...x, opexMonthly: x.opexMonthly * 1.25 }],
      ['Tasa +3 puntos', { ...x, ratePct: (+x.ratePct || 0) + 3 }],
      ['Venta anticipada (año 5)', { ...x, holdYears: 5 }],
    ];
    return cases.map(([name, inp]) => { const r = MC.acquisition(inp); return { name, noi: r.noi, cashOnCash: r.cashOnCash, irr: r.irr, dscr: r.dscr, deltaNoi: r.noi - base.noi }; });
  };

  /* ---------- 6. Simulador de libertad financiera ----------
     Capital necesario = ingreso mensual × 12 / rendimiento anual (bruto); con impuestos se ajusta al neto. */
  MC.capitalNeeded = function (monthly, ratePct, taxPct = 0) {
    const r = ratePct / 100; if (!r) return Infinity;
    return (monthly * 12) / (r * (1 - taxPct / 100));
  };

  MC.freedom = function (x) {
    const years = Math.max(1, Math.round(+x.years || 20));
    const scen = { Conservador: (+x.ratePct || 10) - 2, Base: +x.ratePct || 10, Optimista: (+x.ratePct || 10) + 2 };
    const infl = (+x.inflationPct || 0) / 100, tax = (+x.taxPct || 0) / 100, reinv = (+x.reinvestPct || 0) / 100;
    const out = {};
    for (const [name, rp] of Object.entries(scen)) {
      const r = rp / 100;
      let cap = (+x.invested || 0) + (+x.available || 0), received = 0, goalYear = null;
      const series = [{ year: 0, nominal: cap, real: cap, monthlyNet: (cap * r * (1 - tax)) / 12 }];
      for (let y = 1; y <= years; y++) {
        const incomeNet = cap * r * (1 - tax);
        cap += incomeNet * reinv + (+x.annualContribution || 0);
        received += incomeNet * (1 - reinv);
        const monthlyNet = (cap * r * (1 - tax)) / 12;
        const deflator = Math.pow(1 + infl, y);
        const targetNominal = (+x.targetMonthly || 0) * deflator; // la meta crece con la inflación
        if (goalYear === null && monthlyNet >= targetNominal) goalYear = y;
        series.push({ year: y, nominal: cap, real: cap / deflator, monthlyNet, monthlyReal: monthlyNet / deflator, received });
      }
      out[name] = { ratePct: rp, series, goalYear, final: series[series.length - 1] };
    }
    const need = MC.capitalNeeded(+x.targetMonthly || 0, +x.ratePct || 10, +x.taxPct || 0);
    const have = (+x.invested || 0) + (+x.available || 0);
    return { scenarios: out, capitalNeeded: need, additionalNeeded: Math.max(0, need - have), monthlyNow: (have * (+x.ratePct || 10) / 100 * (1 - tax)) / 12 };
  };

  /* ---------- 21. Fórmulas principales ---------- */
  MC.monthlyIncomeC = (capitalC, ratePct) => Math.round((capitalC * ratePct) / 100 / 12);
  MC.simpleRentYield = (netRentsYearC, capitalC) => (capitalC ? (netRentsYearC / capitalC) * 100 : null);
  MC.proportionalValueC = (vehicleNetValueC, pct) => (vehicleNetValueC == null ? null : Math.round((vehicleNetValueC * pct) / 100));
  MC.economicResultC = (residualC, collectedC, disbursedC) => (residualC == null ? null : residualC + collectedC - disbursedC);
  MC.tenantConcentration = (tenantBaseC, totalBaseC) => (totalBaseC ? (tenantBaseC / totalBaseC) * 100 : null);
  /* TIR del inversionista con flujos reales: aportaciones negativas, distribuciones positivas, valor residual al corte. */
  MC.investorIrr = function (contribs, dists, residualC, asOf = today()) {
    const flows = [...contribs.map((c) => ({ date: c.date, amount: -c.amountC })), ...dists.map((d) => ({ date: d.date, amount: d.amountC }))];
    if (residualC != null) flows.push({ date: asOf, amount: residualC });
    flows.sort((a, b) => a.date.localeCompare(b.date));
    const r = flows.length > 1 ? MC.xirr(flows) : null;
    return r == null ? null : r * 100;
  };
  /* Rendimiento promedio anual simple (NO es TIR). */
  MC.simpleAvgAnnual = (investC, saleC, rentsC, years) => (((saleC + rentsC - investC) / investC) / years) * 100;
  /* Renta ausente por pérdida de un inquilino durante n meses, manteniendo constantes las demás condiciones. */
  MC.missingRentC = (tenantBaseC, months) => tenantBaseC * months;
  /* Escenario de flujo con o sin IVA y comisión de administración. */
  MC.flowScenario = function ({ baseRentC, ivaPct = 16, adminPct = 0, includeIva = true, sharePct = 100 }) {
    const gross = includeIva ? Math.round(baseRentC * (1 + ivaPct / 100)) : baseRentC;
    const admin = Math.round((gross * adminPct) / 100);
    const flow = gross - admin;
    return { grossC: gross, adminC: admin, flowC: flow, shareC: Math.round((flow * sharePct) / 100) };
  };

  /* ---------- 10. Conciliación bancaria ---------- */
  MC.parseCSV = function (text) {
    const rows = []; let row = [], cell = '', q = false;
    const t = String(text).replace(/^\uFEFF/, '');
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',' || ch === ';' || ch === '\t') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((c) => c.trim() !== ''));
  };

  const num = (s) => { if (s == null) return 0; const v = String(s).replace(/[$\s]/g, '').replace(/,(?=\d{3}(\D|$))/g, ''); const n = parseFloat(v.replace(',', '.')); return isNaN(n) ? 0 : n; };
  const normDate = (s) => {
    s = String(s || '').trim();
    let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/); if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/); if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
    return null;
  };
  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); };

  /* Detecta columnas, normaliza y genera huella estable por movimiento.
     Huella = fecha|importe|referencia|descripción + n.º de ocurrencia idéntica dentro del archivo.
     → reimportar el mismo archivo produce las mismas huellas (no duplica);
     → dos depósitos del mismo importe y fecha con referencia distinta coexisten. */
  MC.normalizeStatement = function (rows, accountId) {
    if (!rows.length) return { items: [], issues: ['Archivo vacío'] };
    const head = rows[0].map((h) => h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim());
    const find = (...keys) => head.findIndex((h) => keys.some((k) => h.includes(k)));
    const c = { date: find('fecha', 'date'), desc: find('descrip', 'concepto', 'detalle'), ref: find('refer', 'folio', 'rastreo'), dep: find('abono', 'deposito', 'credito', 'ingreso'), wd: find('cargo', 'retiro', 'debito', 'egreso'), amt: find('importe', 'monto', 'amount') };
    const issues = [];
    if (c.date < 0) issues.push('No se encontró columna de fecha');
    if (c.dep < 0 && c.wd < 0 && c.amt < 0) issues.push('No se encontraron columnas de importe');
    const seen = {}, items = [];
    rows.slice(1).forEach((r, i) => {
      const date = normDate(r[c.date]);
      let amount = 0;
      if (c.dep >= 0 || c.wd >= 0) amount = num(r[c.dep]) - num(r[c.wd]); else amount = num(r[c.amt]);
      const desc = (r[c.desc] || '').trim(), ref = (r[c.ref] || '').trim();
      const problems = [];
      if (!date) problems.push('Fecha inválida');
      if (!amount) problems.push('Importe en cero o ilegible');
      const amountC = toC(amount);
      const key = `${accountId}|${date}|${amountC}|${ref}|${desc.toUpperCase().replace(/\s+/g, ' ')}`;
      seen[key] = (seen[key] || 0) + 1;
      items.push({ line: i + 2, date, desc, ref, amountC, fingerprint: hash(key) + '-' + seen[key], problems });
    });
    return { items, issues, columns: c };
  };

  /* Propone clasificación: aportación (monto coincide con cuota abierta o nombre de inversionista),
     renta (coincide con inquilino o monto de renta), gasto (cargo), o ambiguo. */
  MC.classify = function (item, ctx) {
    const d = (item.desc + ' ' + item.ref).toUpperCase();
    const cands = [];
    if (item.amountC > 0) {
      (ctx.openInstallments || []).forEach((oi) => {
        const nameHit = oi.investorName && d.includes(oi.investorName.split(' ')[0].toUpperCase());
        const amtHit = oi.balanceC === item.amountC;
        if (amtHit || nameHit) cands.push({ type: 'aportacion', targetId: oi.id, label: `Aportación · ${oi.investorName} · ${oi.kind}`, score: (amtHit ? 0.6 : 0) + (nameHit ? 0.35 : 0) });
      });
      (ctx.leases || []).forEach((l) => {
        const nameHit = d.includes(l.tenant.split(' ')[0].toUpperCase());
        const total = l.rentC + (l.maintC || 0);
        const amtHit = [l.rentC, total, Math.round(total * 1.16)].includes(item.amountC);
        if (amtHit || nameHit) cands.push({ type: 'renta', targetId: l.id, label: `Renta · ${l.tenant}`, score: (amtHit ? 0.6 : 0) + (nameHit ? 0.35 : 0) });
      });
    } else {
      cands.push({ type: 'gasto', label: 'Gasto / cargo', score: /DISTRIB|DIVID/.test(d) ? 0.3 : 0.5 });
      if (/DISTRIB|DIVID|SPEI ENVIADO/.test(d)) cands.push({ type: 'distribucion', label: 'Pago de distribución', score: 0.6 });
    }
    cands.sort((a, b) => b.score - a.score);
    const best = cands[0];
    return { best: best || null, candidates: cands.slice(0, 4), ambiguous: !best || best.score < 0.6 || (cands[1] && cands[1].score === best.score) };
  };

  /* ---------- 13. Acuerdos con aliados (solo simulación hasta activarse) ----------
     tiers: [{fromProfitPct, sharePct}] — porcentaje de la utilidad para el aliado según la utilidad alcanzada. */
  MC.allySimulate = function (agreement, profitC, profitPct) {
    const tiers = (agreement.tiers || []).slice().sort((a, b) => a.fromProfitPct - b.fromProfitPct);
    let share = 0;
    tiers.forEach((t) => { if (profitPct >= t.fromProfitPct) share = t.sharePct; });
    if (agreement.prefReturnPct && profitPct < agreement.prefReturnPct) share = 0;
    let amountC = Math.round((profitC * share) / 100);
    if (agreement.capC) amountC = Math.min(amountC, agreement.capC);
    if (profitC <= 0) amountC = agreement.lossTreatment === 'comparte' ? Math.round((profitC * share) / 100) : 0;
    return { sharePct: share, amountC };
  };

  /* ---------- 12. Socios: evitar duplicar ingresos intercompañía ---------- */
  MC.corporateSummary = function (entries, partners) {
    // entries: {type, amountC, collectedC, projectId, split?:[{name,pct}]} — split permite repartir un ingreso
    // de un proyecto distinto al reparto general (p. ej. un fee pactado entre otros socios).
    const income = entries.filter((e) => e.amountC > 0), costs = entries.filter((e) => e.amountC < 0);
    const gross = sum(income, (e) => e.amountC), exp = -sum(costs, (e) => e.amountC);
    const collected = sum(income, (e) => e.collectedC || 0);
    const net = gross - exp;
    const shares = new Map(partners.map((p) => [p.name, { ...p, shareC: 0 }]));
    const general = entries.filter((e) => !e.split), special = entries.filter((e) => e.split);
    const gNet = sum(general, (e) => e.amountC);
    MC.allocateExact(Math.max(0, gNet), partners.map((p) => p.pct)).forEach((v, i) => (shares.get(partners[i].name).shareC += v));
    special.forEach((e) => MC.allocateExact(Math.max(0, e.amountC), e.split.map((s) => s.pct)).forEach((v, i) => {
      const nm = e.split[i].name; if (!shares.has(nm)) shares.set(nm, { name: nm, pct: null, shareC: 0, external: true }); shares.get(nm).shareC += v; }));
    return { grossC: gross, expensesC: exp, netC: net, collectedC: collected, pendingC: gross - collected, byPartner: [...shares.values()] };
  };

  /* ---------- Cobranza de rentas ----------
     Un cargo por contrato y mes. Vence el día de pago del contrato (payDay, por omisión 5). Después de los días de
     gracia (graceDays, por omisión 5) queda vencido; si el contrato tiene penalización (latePct, % sobre la renta),
     se suma una sola vez. Todo en centavos. */
  const eomDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  MC.leaseActiveIn = (l, period) => { const [y, m] = period.split('-').map(Number); const first = `${period}-01`, last = `${period}-${String(eomDay(y, m)).padStart(2, '0')}`;
    return l.status !== 'terminado' && (!l.start || l.start <= last) && (!l.end || l.end >= first); };
  MC.rentCharge = (l, period) => { const [y, m] = period.split('-').map(Number); const d = Math.min(Math.max(1, l.payDay || 5), eomDay(y, m));
    const rentC = Math.round(l.rentC || 0), maintC = Math.round(l.maintC || 0);
    return { id: `rc_${l.id}_${period}`, leaseId: l.id, propertyId: l.propertyId, tenant: l.tenant, period, due: `${period}-${String(d).padStart(2, '0')}`, rentC, maintC, totalC: rentC + maintC, payments: [] }; };
  MC.chargeStatus = (c, today, l) => {
    l = l || {}; const grace = l.graceDays == null ? 5 : l.graceDays; const pays = (c.payments || []).slice().sort((a, b) => a.date.localeCompare(b.date));
    const paidC = pays.reduce((s, p) => s + p.amountC, 0); const limit = addDaysISO(c.due, grace);
    let acc = 0, settled = null; for (const p of pays) { acc += p.amountC; if (settled == null && acc >= c.totalC) settled = p.date; }
    const lateNow = (settled || today) > limit; const penaltyC = l.latePct && lateNow ? Math.round(c.rentC * l.latePct / 100) : 0;
    const dueC = c.totalC + penaltyC; const balanceC = Math.max(0, dueC - paidC);
    let fullAt = null; acc = 0; for (const p of pays) { acc += p.amountC; if (fullAt == null && acc >= dueC) fullAt = p.date; }
    const daysLate = Math.max(0, daysBetween(c.due, fullAt || today));
    const status = balanceC === 0 ? (fullAt > limit ? 'Pagado con atraso' : 'Pagado') : today > limit ? 'Vencido' : paidC > 0 ? 'Parcial' : today >= c.due ? 'Por cobrar' : 'Por vencer';
    return { paidC, penaltyC, dueC, balanceC, daysLate: balanceC === 0 && fullAt <= limit ? 0 : daysLate, status, paidAt: fullAt };
  };
  // Puntualidad: de los cargos ya vencidos, cuántos se pagaron dentro de la gracia y el atraso promedio.
  MC.punctuality = (rows, today) => {
    const due = rows.filter((r) => r.s.status !== 'Por vencer' && r.s.status !== 'Por cobrar');
    const onTime = due.filter((r) => r.s.status === 'Pagado').length; const late = due.length - onTime;
    const avg = due.length ? due.reduce((s, r) => s + r.s.daysLate, 0) / due.length : 0;
    return { count: due.length, onTime, late, pctOnTime: due.length ? (onTime / due.length) * 100 : null, avgDaysLate: avg, owedC: rows.reduce((s, r) => s + r.s.balanceC, 0) };
  };


  /* ---------- Presentaciones de plazas: números de la propuesta ----------
     Todo en centavos enteros. Mismo método que las presentaciones de MY CAPITAL:
     renta anual con IVA = (renta + mantenimiento) × 12 × 1.16; fee de administración = % de esa renta anual;
     NOI = renta anual con IVA − gastos anuales con IVA − fee. CAP = NOI ÷ total del proyecto. */
  MC.presUnitMaintC = (u) => (u.maintMode === 'pct' ? Math.round((u.rentC || 0) * (+u.maintPct || 0) / 100) : Math.round(u.maintC || 0));
  MC.presCalc = (p, today) => {
    today = today || MC.today(); const [ty, tm] = today.split('-').map(Number);
    const units = p.units || []; const rented = units.filter((u) => !u.vacant);
    const rentC = sum(rented, (u) => Math.round(u.rentC || 0)); const maintC = sum(rented, (u) => MC.presUnitMaintC(u));
    const ivaBaseC = sum(rented.filter((u) => u.iva !== false), (u) => Math.round(u.rentC || 0) + MC.presUnitMaintC(u)); const noIvaC = rentC + maintC - ivaBaseC;
    const monthC = rentC + maintC; const monthIvaC = ivaBaseC + Math.round(ivaBaseC * 0.16) + noIvaC;
    const annualC = monthC * 12; const annualIvaC = Math.round(ivaBaseC * 12 * 1.16) + noIvaC * 12;
    // Fee de administración: % de la renta anual con IVA (3% por omisión) o un monto fijo al año.
    const feeAmt = p.feeOn !== false && p.feeMode === 'amt'; const feePct = p.feeOn === false || feeAmt ? 0 : (p.feePct == null || p.feePct === '' ? 3 : +p.feePct);
    const feeC = feeAmt ? Math.round(p.feeAmtC || 0) : Math.round(annualIvaC * feePct / 100);
    // Gastos anuales que aplican (cada uno se prende o apaga). Compatibilidad: antes era un solo monto annualExpC.
    const expRows = []; const ex = p.exp;
    if (ex) [['maint', 'Mantenimiento c/IVA'], ['predial', 'Predial'], ['otros', null]].forEach(([k, l]) => { const e = ex[k]; if (e && e.on !== false && Math.round(e.c || 0)) expRows.push([k === 'otros' ? (e.label || 'Otros gastos') : l, Math.round(e.c)]); });
    else if (Math.round(p.annualExpC || 0)) expRows.push(['Gastos y predial c/IVA', Math.round(p.annualExpC)]);
    const annualExpC = sum(expRows, (r) => r[1]); const noiC = annualIvaC - annualExpC - feeC;
    const c = p.costs || {}; const costRows = [['Costo de la propiedad', c.priceC], ['ISAI, notaría y fideicomiso', c.closingC], ['IVA estimado', c.ivaC], ['Corredor', c.brokerC], ...((c.others || []).map((o) => [o.label, o.amountC]))].filter((r) => Math.round(r[1] || 0));
    const totalC = sum(costRows, (r) => Math.round(r[1] || 0)); const capPct = totalC ? (noiC / totalC) * 100 : null;
    const m2 = (u) => +u.m2 || 0; const totalM2 = units.reduce((s, u) => s + m2(u), 0); const rentedM2 = rented.reduce((s, u) => s + m2(u), 0);
    const left = (u) => { const m = String(u.end || '').match(/^(\d{4})-(\d{2})/); if (!m) return null; return Math.max(0, (+m[1] - ty) * 12 + (+m[2] - tm)); };
    const withEnd = rented.filter((u) => left(u) != null && u.rentC); const wRent = sum(withEnd, (u) => Math.round(u.rentC));
    const waltYears = wRent ? withEnd.reduce((s, u) => s + u.rentC * left(u), 0) / wRent / 12 : null;
    const byTenant = {}; rented.forEach((u) => { const k = (u.tenant || '').trim() || '—'; byTenant[k] = (byTenant[k] || 0) + Math.round(u.rentC || 0); });
    const top = Object.entries(byTenant).sort((a, b) => b[1] - a[1])[0] || null;
    const exp12 = rented.filter((u) => left(u) != null && left(u) <= 12);
    const tickets = (p.tickets || []).filter((x) => +x > 0).map((pct) => ({ pct: +pct, amountC: Math.round(totalC * pct / 100), monthlyC: Math.round(noiC * pct / 100 / 12) }));
    return { units: units.length, rentedUnits: rented.length, vacantUnits: units.length - rented.length, tenants: Object.keys(byTenant).filter((k) => k !== '—').length,
      rentC, maintC, monthC, monthIvaC, annualC, annualIvaC, feePct, feeAmt, feeC, expRows, annualExpC, noiC, costRows, totalC, capPct,
      totalM2, rentedM2, occupancyPct: totalM2 ? (rentedM2 / totalM2) * 100 : (units.length ? (rented.length / units.length) * 100 : null),
      waltYears, topTenant: top ? { name: top[0], rentC: top[1], pct: rentC ? (top[1] / rentC) * 100 : 0 } : null,
      expiring12: { count: exp12.length, rentC: sum(exp12, (u) => Math.round(u.rentC || 0)), pct: rentC ? (sum(exp12, (u) => Math.round(u.rentC || 0)) / rentC) * 100 : 0 },
      pricePerM2C: (u) => (m2(u) ? Math.round((u.rentC || 0) / m2(u)) : null), monthsLeft: left, tickets };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = MC; else root.MC = MC;
})(typeof self !== 'undefined' ? self : this);

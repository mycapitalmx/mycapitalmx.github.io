#!/usr/bin/env python3
"""MY CAPITAL · Sincronización temporal desde el Excel "BALANCE VITANT" (mientras los socios siguen trabajando en Excel).

Uso:  python3 tools/sync_excel.py <archivo.xlsx> <salida.sql>

Lee el Excel y escribe UNA instrucción SQL:  select public.mc_sync_excel('<json>'::jsonb);
La función de la base (sql/006_sync_excel.sql) liga cada nombre del Excel con su inversionista,
actualiza participaciones, calendario de aportaciones, depósitos, gastos y contratos de Vitant,
y quita los que ya no están en el Excel. No toca nada capturado directamente en la app.

Este archivo NO contiene datos de inversionistas: los nombres vienen del Excel y el mapa
nombre → inversionista vive en la base (documento mc_settings/excelMap).
"""
import calendar
import datetime
import json
import re
import sys

import openpyxl

SRC = 'Excel BALANCE VITANT (sincronización automática)'
PID = 'p_vitant'
INV, SUF = '\u00a7INV\u00a7', '\u00a7S\u00a7'  # marcas que la base reemplaza por el inversionista


def C(x):
    return int(round(float(x) * 100))


def d(v):
    if isinstance(v, datetime.datetime):
        return v.strftime('%Y-%m-%d')
    m = re.match(r'(\d{1,2})/(\d{1,2})/(\d{4,5})', str(v))
    if m:
        y = m.group(3)
        y = y[:4] if not y.startswith('200') else '2026'
        return f"{y}-{int(m.group(2)):02d}-{int(m.group(1)):02d}"
    return None


def eom(ym):
    return f"{ym}-{calendar.monthrange(int(ym[:4]), int(ym[5:]))[1]:02d}"


def main(xlsx, out):
    wb = openpyxl.load_workbook(xlsx, data_only=True)
    R, PL, DT = wb['RESUMEN'], wb['PLANES DE PAGO'], wb['DETALLE']
    recs = []

    def add(col, rec, inv=None):
        recs.append({'col': 'mc_' + col, 'id': rec['id'], 'data': rec, **({'inv': inv} if inv else {})})

    # Depósitos de inversionistas (DETALLE, columnas A-D)
    deps = []
    for r in range(4, DT.max_row + 1):
        amt, dt, who = DT.cell(r, 2).value, DT.cell(r, 3).value, DT.cell(r, 4).value
        if amt and who:
            deps.append({'amount': amt, 'date': d(dt), 'who': str(who).strip(), 'mark': DT.cell(r, 1).value})

    # Participaciones (RESUMEN filas 5-25) y planes de pago
    months = ['2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06', '2027-07']
    tot_inv = tot_paid = 0
    for r in range(5, 40):
        pct, raw = R.cell(r, 1).value, R.cell(r, 2).value
        if not isinstance(pct, (int, float)) or not raw or not str(raw).strip():
            break
        raw = str(raw).strip()
        inv, paid, pend = R.cell(r, 3).value, R.cell(r, 4).value or 0, R.cell(r, 5).value or 0
        units = int(round(pct * 100))
        price = C(inv) // units
        if price * units != C(inv):
            raise SystemExit(f'Fila {r}: el monto de {raw} no se divide exacto entre {units} puntos')
        mine = [x for x in deps if x['who'] == raw]
        if abs(sum(x['amount'] for x in mine) - paid) > 0.01:
            raise SystemExit(f'Fila {r}: los depósitos de {raw} en DETALLE no suman lo pagado en RESUMEN')
        first = min([x['date'] for x in mine if x['date']], default='2026-10-12')
        hid = 'h_vit_' + SUF
        add('holdings', {'id': hid, 'investorId': INV, 'projectId': PID, 'units': units, 'pricePerUnitC': price,
                         'status': 'formalizada', 'date': first, 'plan': 'Excel'}, raw)
        insts = []
        if paid:
            insts.append({'kind': 'Aportaciones realizadas', 'due': first, 'amountC': C(paid)})
        prow = next((rr for rr in range(3, 40) if PL.cell(rr, 2).value and str(PL.cell(rr, 2).value).strip() == raw), None)
        plan = [(months[i], (PL.cell(prow, 6 + i).value or 0) if prow else 0) for i in range(8)]
        diff = PL.cell(prow, 15).value if prow else 0
        skip = -diff if (isinstance(diff, (int, float)) and diff < 0) else 0
        left = pend
        for ym, amt in plan:
            if not amt:
                continue
            if skip > 0:
                s = min(skip, amt)
                skip -= s
                amt -= s
            amt = min(amt, left)
            if amt > 0:
                insts.append({'kind': 'Aportación ' + ym, 'due': eom(ym), 'amountC': C(amt)})
                left -= amt
        if left > 0.005:
            insts.append({'kind': 'Por definir calendario', 'due': '2027-01-31', 'amountC': C(left), 'toDefine': True})
        if sum(i['amountC'] for i in insts) != C(inv):
            raise SystemExit(f'Fila {r}: el calendario de {raw} no cuadra con su monto')
        for k, i in enumerate(insts):
            i.update({'id': f'{hid}_{k}', 'holdingId': hid, 'investorId': INV})
            i.setdefault('toDefine', None)
            add('installments', i, raw)
        for j, x in enumerate(mine):
            pid = f'pay_vit_{SUF}_{j}'
            add('payments', {'id': pid, 'investorId': INV, 'date': x['date'], 'amountC': C(x['amount']), 'status': 'conciliado',
                             'ref': 'Depósito al fideicomiso', 'source': SRC, 'note': x['mark'] or ''}, raw)
            add('allocations', {'id': 'al_' + pid, 'paymentId': pid, 'installmentId': insts[0]['id'], 'amountC': C(x['amount']),
                                'investorId': INV}, raw)
        tot_inv += inv
        tot_paid += paid

    # Gastos pagados (DETALLE, columnas F-I). Los de "Cambio" llevan nombres de inversionistas: se guardan genéricos.
    CAT = {'ABOGADOS Y EXTRAS': 'Abogados y extras', 'BANCREA': 'Fiduciario Bancrea', 'CAMBIO': 'Cambio', 'PROPIEDAD': 'Pago de la propiedad'}
    last, tot_ex = None, 0
    for r in range(4, DT.max_row + 1):
        amt, dt, con, det = DT.cell(r, 6).value, DT.cell(r, 7).value, DT.cell(r, 8).value, DT.cell(r, 9).value
        if not amt:
            continue
        con = str(con or '').strip()
        dd = d(dt) or last
        last = dd
        tot_ex += amt
        desc = ('Anticipo de 10% del precio' if con == 'PROPIEDAD' else 'Conversión de aportación en dólares' if con == 'CAMBIO'
                else str(det or '').strip().capitalize())
        add('expenses', {'id': f'ex_vit_{r}', 'projectId': PID, 'date': dd, 'category': CAT.get(con, con.title() or 'Otro'), 'kind': 'adquisicion',
                         'supplier': 'Bancrea' if con == 'BANCREA' else ('Vendedor' if con == 'PROPIEDAD' else ''), 'desc': desc, 'amountC': C(amt),
                         'ivaC': 0, 'status': 'Pagado', 'approvedBy': 'excel', 'preparedBy': 'excel', 'intercompany': False, 'budgetMonthlyC': 0, 'source': SRC})

    payload = {'source': SRC, 'records': recs}
    sql = "select public.mc_sync_excel('" + json.dumps(payload, ensure_ascii=False).replace("'", "''") + "'::jsonb);\n"
    open(out, 'w').write(sql)
    counts = {}
    for x in recs:
        counts[x['col']] = counts.get(x['col'], 0) + 1
    print(json.dumps({'registros': counts, 'comprometido': round(tot_inv, 2), 'pagado': round(tot_paid, 2), 'gastos': round(tot_ex, 2)}, ensure_ascii=False))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])

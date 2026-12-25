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
    invs = []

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
        insts = []
        if paid:
            insts.append(['Aportaciones realizadas', first, C(paid), False])
        prow = next((rr for rr in range(3, 40) if PL.cell(rr, 2).value and str(PL.cell(rr, 2).value).strip() == raw), None)
        plan = [(months[i], (PL.cell(prow, 6 + i).value or 0) if prow else 0) for i in range(8)]
        diff = PL.cell(prow, 15).value if prow else 0
        skip = -diff if (isinstance(diff, (int, float)) and diff < 0) else 0
        left = pend
        for ym, amt in plan:
            if not amt:
                continue
            if skip > 0:
                s_ = min(skip, amt)
                skip -= s_
                amt -= s_
            amt = min(amt, left)
            if amt > 0:
                insts.append(['Aportación ' + ym, eom(ym), C(amt), False])
                left -= amt
        if left > 0.005:
            insts.append(['Por definir calendario', '2027-01-31', C(left), True])
        if sum(i[2] for i in insts) != C(inv):
            raise SystemExit(f'Fila {r}: el calendario de {raw} no cuadra con su monto')
        invs.append({'inv': raw, 'units': units, 'price': price, 'date': first, 'insts': insts,
                     'pays': [[x['date'], C(x['amount']), x['mark'] or ''] for x in mine]})
        tot_inv += inv
        tot_paid += paid

    # Gastos pagados (DETALLE, columnas F-I). Los de "Cambio" llevan nombres de inversionistas: se guardan genéricos.
    CAT = {'ABOGADOS Y EXTRAS': 'Abogados y extras', 'BANCREA': 'Fiduciario Bancrea', 'CAMBIO': 'Cambio', 'PROPIEDAD': 'Pago de la propiedad'}
    last, tot_ex, exps = None, 0, []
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
        exps.append([r, dd, CAT.get(con, con.title() or 'Otro'), 'Bancrea' if con == 'BANCREA' else ('Vendedor' if con == 'PROPIEDAD' else ''), desc, C(amt)])

    payload = {'source': SRC, 'project': PID, 'investors': invs, 'expenses': exps}
    sql = "select public.mc_sync_excel('" + json.dumps(payload, ensure_ascii=False).replace("'", "''") + "'::jsonb);\n"
    open(out, 'w').write(sql)
    print(json.dumps({'inversionistas': len(invs), 'depositos': sum(len(i['pays']) for i in invs), 'gastos_n': len(exps), 'bytes': len(sql), 'comprometido': round(tot_inv, 2), 'pagado': round(tot_paid, 2), 'gastos': round(tot_ex, 2)}, ensure_ascii=False))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])

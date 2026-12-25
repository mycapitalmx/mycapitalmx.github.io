-- MY CAPITAL · migración 006: sincronización temporal desde el Excel "BALANCE VITANT".
--   tools/sync_excel.py lee el Excel y llama a mc_sync_excel(payload) desde el editor SQL.
--   · Liga cada nombre del Excel con su inversionista usando el mapa guardado en docs (mc_settings / excelMap).
--     Un nombre nuevo crea su inversionista y se agrega al mapa.
--   · Actualiza participaciones, calendario, depósitos (con su aplicación) y gastos de Vitant.
--     Conserva lo que se haya agregado en la app a esos registros (une los datos, no los reemplaza).
--   · Quita los registros que vinieron del Excel y ya no están en él. Nunca toca lo capturado en la app.
--   · Solo la puede ejecutar el dueño de la base (editor SQL), no los usuarios de la app.
begin;
drop function if exists public.mc_sync_excel(jsonb);
create or replace function public.mc_sync_put(c text, i text, d jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare ts text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'); k int;
begin
  if exists (select 1 from docs where col = c and id = i) then
    update docs set data = data || d || jsonb_build_object('updatedAt', ts)
     where col = c and id = i and (data - 'updatedAt') is distinct from ((data || d) - 'updatedAt');
    get diagnostics k = row_count; return case when k > 0 then 2 else 0 end;
  end if;
  insert into docs(col, id, data) values (c, i, d || jsonb_build_object('createdAt', ts, 'updatedAt', ts));
  return 1;
end; $$;

create or replace function public.mc_sync_excel(payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce((select data from docs where col = 'mc_settings' and id = 'excelMap'), '{}'::jsonb);
  src text := payload->>'source'; pid text := payload->>'project';
  x jsonb; it jsonb; raw text; inv text; sfx text; nm text; hid text; pyid text; k int; j int; r int;
  n_new int := 0; n_upd int := 0; n_del int := 0; n_inv int := 0; seen text[] := '{}';
begin
  for x in select * from jsonb_array_elements(payload->'investors') loop
    raw := x->>'inv'; inv := m->>raw;
    if inv is null then
      nm := initcap(lower(raw));
      inv := 'inv_' || trim(both '_' from regexp_replace(lower(translate(nm, 'áéíóúñÁÉÍÓÚÑ', 'aeiounAEIOUN')), '[^a-z0-9]+', '_', 'g'));
      perform public.mc_sync_put('mc_investors', inv, jsonb_build_object('id', inv, 'name', nm, 'type', 'fisica', 'email', '', 'phone', '', 'rfc', '',
        'partner', false, 'notes', 'Alta automática desde el Excel BALANCE VITANT', 'bank', ''));
      m := m || jsonb_build_object(raw, inv); n_inv := n_inv + 1;
    end if;
    sfx := substr(inv, 5); hid := 'h_vit_' || sfx;
    r := public.mc_sync_put('mc_holdings', hid, jsonb_build_object('id', hid, 'investorId', inv, 'projectId', pid, 'units', (x->>'units')::int,
      'pricePerUnitC', (x->>'price')::bigint, 'status', 'formalizada', 'date', x->>'date', 'plan', 'Excel'));
    n_new := n_new + (r = 1)::int; n_upd := n_upd + (r = 2)::int; seen := seen || ('mc_holdings|' || hid);
    k := 0;
    for it in select * from jsonb_array_elements(x->'insts') loop
      r := public.mc_sync_put('mc_installments', hid || '_' || k, jsonb_build_object('id', hid || '_' || k, 'holdingId', hid, 'investorId', inv,
        'kind', it->>0, 'due', it->>1, 'amountC', (it->>2)::bigint, 'toDefine', case when (it->>3)::boolean then to_jsonb(true) else 'null'::jsonb end));
      n_new := n_new + (r = 1)::int; n_upd := n_upd + (r = 2)::int; seen := seen || ('mc_installments|' || hid || '_' || k); k := k + 1;
    end loop;
    j := 0;
    for it in select * from jsonb_array_elements(x->'pays') loop
      pyid := 'pay_vit_' || sfx || '_' || j;
      r := public.mc_sync_put('mc_payments', pyid, jsonb_build_object('id', pyid, 'investorId', inv, 'date', it->>0, 'amountC', (it->>1)::bigint,
        'status', 'conciliado', 'ref', 'Depósito al fideicomiso', 'source', src, 'note', it->>2));
      n_new := n_new + (r = 1)::int; n_upd := n_upd + (r = 2)::int; seen := seen || ('mc_payments|' || pyid);
      r := public.mc_sync_put('mc_allocations', 'al_' || pyid, jsonb_build_object('id', 'al_' || pyid, 'paymentId', pyid, 'installmentId', hid || '_0',
        'amountC', (it->>1)::bigint, 'investorId', inv));
      n_new := n_new + (r = 1)::int; n_upd := n_upd + (r = 2)::int; seen := seen || ('mc_allocations|al_' || pyid); j := j + 1;
    end loop;
  end loop;
  for it in select * from jsonb_array_elements(payload->'expenses') loop
    r := public.mc_sync_put('mc_expenses', 'ex_vit_' || (it->>0), jsonb_build_object('id', 'ex_vit_' || (it->>0), 'projectId', pid, 'date', it->>1,
      'category', it->>2, 'kind', 'adquisicion', 'supplier', it->>3, 'desc', it->>4, 'amountC', (it->>5)::bigint, 'ivaC', 0, 'status', 'Pagado',
      'approvedBy', 'excel', 'preparedBy', 'excel', 'intercompany', false, 'budgetMonthlyC', 0, 'source', src));
    n_new := n_new + (r = 1)::int; n_upd := n_upd + (r = 2)::int; seen := seen || ('mc_expenses|ex_vit_' || (it->>0));
  end loop;
  -- Lo que vino del Excel y ya no está en él.
  delete from docs where ((col = 'mc_holdings' and id like 'h\_vit\_%') or (col = 'mc_installments' and id like 'h\_vit\_%')
      or (col = 'mc_payments' and id like 'pay\_vit\_%') or (col = 'mc_allocations' and id like 'al\_pay\_vit\_%') or (col = 'mc_expenses' and id like 'ex\_vit\_%'))
    and not ((col || '|' || id) = any(seen));
  get diagnostics n_del = row_count;
  perform public.mc_sync_put('mc_settings', 'excelMap', m);
  insert into docs(col, id, data) values ('mc_settings', 'excelSync', jsonb_build_object('at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'nuevos', n_new, 'actualizados', n_upd, 'quitados', n_del, 'inversionistasNuevos', n_inv))
    on conflict (col, id) do update set data = excluded.data;
  return jsonb_build_object('nuevos', n_new, 'actualizados', n_upd, 'quitados', n_del, 'inversionistasNuevos', n_inv);
end; $$;
revoke all on function public.mc_sync_excel(jsonb) from public, anon, authenticated;
revoke all on function public.mc_sync_put(text, text, jsonb) from public, anon, authenticated;
commit;

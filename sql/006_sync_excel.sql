-- MY CAPITAL · migración 006: sincronización temporal desde el Excel "BALANCE VITANT".
--   tools/sync_excel.py lee el Excel y llama a mc_sync_excel(payload) desde el editor SQL.
--   · Liga cada nombre del Excel con su inversionista usando el mapa guardado en docs (mc_settings / excelMap).
--     Un nombre nuevo crea su inversionista y se agrega al mapa.
--   · Actualiza participaciones, calendario, depósitos (con su aplicación) y gastos de Vitant.
--     Conserva lo que se haya agregado en la app a esos registros (une los datos, no los reemplaza).
--   · Quita los registros que vinieron del Excel y ya no están en él. Nunca toca lo capturado en la app.
--   · Solo la puede ejecutar el dueño de la base (editor SQL), no los usuarios de la app.
begin;
create or replace function public.mc_sync_excel(payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce((select data from docs where col = 'mc_settings' and id = 'excelMap'), '{}'::jsonb);
  rec jsonb; raw text; inv text; sfx text; body text; nm text;
  n_new int := 0; n_upd int := 0; n_del int := 0; n_inv int := 0; k int;
  seen text[] := '{}';
begin
  for rec in select * from jsonb_array_elements(payload->'records') loop
    raw := rec->>'inv';
    if raw is not null then
      inv := m->>raw;
      if inv is null then
        nm := initcap(lower(raw));
        inv := 'inv_' || trim(both '_' from regexp_replace(lower(translate(nm, 'áéíóúñÁÉÍÓÚÑ', 'aeiounAEIOUN')), '[^a-z0-9]+', '_', 'g'));
        insert into docs(col, id, data) values ('mc_investors', inv, jsonb_build_object('id', inv, 'name', nm, 'type', 'fisica', 'email', '', 'phone', '',
          'rfc', '', 'partner', false, 'notes', 'Alta automática desde el Excel BALANCE VITANT', 'bank', '',
          'createdAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')))
          on conflict (col, id) do nothing;
        m := m || jsonb_build_object(raw, inv); n_inv := n_inv + 1;
      end if;
      sfx := substr(inv, 5);
      body := replace(replace((rec - 'inv')::text, '§INV§', inv), '§S§', sfx);
      rec := body::jsonb;
    end if;
    rec := jsonb_set(rec, '{data,updatedAt}', to_jsonb(to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')));
    if exists (select 1 from docs where col = rec->>'col' and id = rec->>'id') then
      update docs set data = data || (rec->'data') where col = rec->>'col' and id = rec->>'id' and data is distinct from data || (rec->'data');
      get diagnostics k = row_count; n_upd := n_upd + k;
    else
      insert into docs(col, id, data) values (rec->>'col', rec->>'id', (rec->'data') || jsonb_build_object('createdAt', rec->'data'->'updatedAt'));
      n_new := n_new + 1;
    end if;
    seen := seen || ((rec->>'col') || '|' || (rec->>'id'));
  end loop;
  -- Lo que vino del Excel y ya no está en él.
  delete from docs where ((col = 'mc_holdings' and id like 'h\_vit\_%') or (col = 'mc_installments' and id like 'h\_vit\_%')
      or (col = 'mc_payments' and id like 'pay\_vit\_%') or (col = 'mc_allocations' and id like 'al\_pay\_vit\_%') or (col = 'mc_expenses' and id like 'ex\_vit\_%'))
    and not ((col || '|' || id) = any(seen));
  get diagnostics n_del = row_count;
  insert into docs(col, id, data) values ('mc_settings', 'excelMap', m) on conflict (col, id) do update set data = excluded.data;
  insert into docs(col, id, data) values ('mc_settings', 'excelSync', jsonb_build_object('at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'nuevos', n_new, 'actualizados', n_upd, 'quitados', n_del, 'inversionistasNuevos', n_inv))
    on conflict (col, id) do update set data = excluded.data;
  return jsonb_build_object('nuevos', n_new, 'actualizados', n_upd, 'quitados', n_del, 'inversionistasNuevos', n_inv);
end; $$;
revoke all on function public.mc_sync_excel(jsonb) from public, anon, authenticated;
commit;

-- MY CAPITAL · migración 004: aviso automático a los inversionistas cuando se publica una nueva plaza (oportunidad).
--   Se avisa una sola vez por oportunidad (pausar y volver a publicar no repite el aviso).
--   El aviso aparece en "Avisos" de la app y llega al celular por la función mc-push.
begin;
create or replace function public.mc_events() returns trigger
language plpgsql security definer set search_path = public as $$
declare d jsonb := new.data; o jsonb := case when tg_op = 'UPDATE' then old.data else null end; i text; pname text;
begin
  if new.col = 'mc_payments' and d->>'status' = 'conciliado' and (o is null or o->>'status' is distinct from 'conciliado') then
    perform public.mc_notify(d->>'investorId', 'pago', 'Recibimos tu aportación',
      'Registramos tu depósito de ' || public.mc_money((d->>'amountC')::numeric) || '. Ya aparece en tus movimientos.', 'movimientos', '');
  elsif new.col = 'mc_updates' and tg_op = 'INSERT' then
    select data->>'name' into pname from docs where col = 'mc_projects' and id = d->>'projectId';
    for i in select distinct data->>'investorId' from docs where col = 'mc_holdings' and data->>'projectId' = d->>'projectId' and data->>'status' in ('formalizada','reservada') loop
      perform public.mc_notify(i, 'avance', coalesce(pname, 'Tu plaza') || ': ' || coalesce(d->>'title', 'Nuevo avance'), left(coalesce(d->>'body', ''), 160), 'proyecto', d->>'projectId');
    end loop;
  elsif new.col = 'mc_distlines' and d->>'approval' = 'Aprobada' and (o is null or o->>'approval' is distinct from 'Aprobada') then
    perform public.mc_notify(d->>'investorId', 'distribucion', 'Distribución aprobada',
      'Se aprobó tu distribución de ' || public.mc_money((d->>'netC')::numeric) || '. Te avisamos cuando se deposite.', 'movimientos', '');
  elsif new.col = 'mc_distlines' and o is not null and jsonb_array_length(coalesce(d->'payments', '[]')) > jsonb_array_length(coalesce(o->'payments', '[]')) then
    perform public.mc_notify(d->>'investorId', 'deposito', 'Te depositamos tu distribución',
      'Se registró el depósito de ' || public.mc_money(((d->'payments'->-1)->>'amountC')::numeric) || '.', 'movimientos', '');
  elsif new.col = 'mc_docs' and tg_op = 'INSERT' and d->>'investorId' is not null and d->>'investorId' is distinct from public.my_investor() then
    perform public.mc_notify(d->>'investorId', 'documento', 'Nuevo documento', coalesce(d->>'type', 'Documento') || ' disponible en tu expediente.', 'documentos', '');
  elsif new.col = 'mc_opps' and d->>'status' = 'Publicada' and (o is null or o->>'status' is distinct from 'Publicada')
        and not exists (select 1 from docs n where n.col = 'mc_notifs' and n.data->>'kind' = 'oportunidad' and n.data->>'param' = new.id) then
    -- Nueva plaza publicada: aviso a cada inversionista que la puede ver (todos, o solo los elegidos). Solo la primera vez que se publica.
    for i in select id from docs where col = 'mc_investors'
               and (coalesce(d->>'audience', 'todos') = 'todos' or coalesce(d->'audienceIds', '[]'::jsonb) ? id) loop
      perform public.mc_notify(i, 'oportunidad', 'Nueva oportunidad: ' || coalesce(d->>'name', 'MY CAPITAL'),
        left(coalesce(nullif(d->>'headline', ''), 'Ya está disponible en tu app. Entra para ver fotos, números y simular tu inversión.'), 160), 'oportunidades', new.id);
    end loop;
  end if;
  return null;
end; $$;
drop trigger if exists mc_events_trg on public.docs;
create trigger mc_events_trg after insert or update on public.docs
  for each row when (new.col in ('mc_payments','mc_updates','mc_distlines','mc_docs','mc_opps')) execute function public.mc_events();

commit;

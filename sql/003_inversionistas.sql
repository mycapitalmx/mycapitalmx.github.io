-- MY CAPITAL · migración 003: portal del inversionista completo
--   1) Alta automática: la cuenta nueva se liga sola al inversionista con el mismo correo (solo con correo confirmado).
--   2) El inversionista ve todo de las plazas donde participa (inquilinos, gastos, avances, números de la plaza),
--      nunca nombres ni montos de otros inversionistas.
--   3) Avisos: se crean solos con cada evento (aportación recibida, avance publicado, distribución, documento)
--      y se mandan al celular (Web Push) por la función mc-push.

-- 1. Plazas donde participa el inversionista actual ---------------------------------------------
create or replace function public.my_projects() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct data->>'projectId'), '{}') from public.docs
  where col = 'mc_holdings' and data->>'investorId' = public.my_investor() and data->>'status' in ('formalizada','reservada');
$$;
grant execute on function public.my_projects() to authenticated;

create or replace function public.investor_can_read(c text, i text, d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_investor() is not null and (
    (c in ('mc_projects','mc_opps','mc_closings','mc_inventory'))
    or (c = 'mc_leases' and d->>'propertyId' = any(public.my_projects()))
    or (c in ('mc_expenses','mc_updates') and d->>'projectId' = any(public.my_projects()))
    or (c = 'mc_investors' and i = public.my_investor())
    or (c = 'mc_users' and i = auth.uid()::text)
    or (c in ('mc_holdings','mc_installments','mc_allocations','mc_payments','mc_distlines','mc_docs','mc_tickets','mc_oppEvents','mc_notifs')
        and d->>'investorId' = public.my_investor())
  );
$$;

-- El inversionista puede marcar sus avisos como leídos.
create or replace function public.can_write(c text, d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_operate()
    or (c = 'mc_audit')
    or (public.is_assistant() and (c = any(public.assistant_cols()) or (c = 'mc_payments' and d->>'status' = 'en_revision')))
    or ('comercial' = any(public.my_roles()) and c in ('mc_crm','mc_opps','mc_oppEvents','mc_tickets','mc_tasks'))
    or ('inversionista' = any(public.my_roles()) and public.my_investor() is not null and d->>'investorId' = public.my_investor() and (
         (c = 'mc_payments' and d->>'status' = 'en_revision')
      or (c in ('mc_allocations','mc_docs','mc_tickets','mc_oppEvents','mc_notifs'))));
$$;
drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update to authenticated
  using (public.can_operate()
    or (public.is_assistant() and (col = any(public.assistant_cols()) or (col = 'mc_payments' and data->>'status' = 'en_revision')))
    or (col in ('mc_tickets','mc_docs','mc_notifs') and data->>'investorId' = public.my_investor()))
  with check (public.can_write(col, data));

-- Archivos: el inversionista abre los documentos y fotos que le corresponden (no solo los que él subió).
drop policy if exists mc_files_read on storage.objects;
create policy mc_files_read on storage.objects for select to authenticated
  using (bucket_id = 'mycapital' and (public.is_internal() or public.is_assistant() or owner = auth.uid()
    or exists (select 1 from public.docs d where d.col in ('mc_docs','mc_updates')
      and (d.data->>'assetId' = storage.objects.name or coalesce(d.data->'photos', '[]'::jsonb) ? storage.objects.name)
      and public.investor_can_read(d.col, d.id, d.data))));

-- 2. Números de la plaza en totales (sin datos de otros inversionistas) -------------------------
create or replace function public.mc_project_stats(p text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not (public.is_internal() or public.is_assistant() or p = any(public.my_projects())) then
    raise exception 'Sin acceso a esta plaza';
  end if;
  with h as (select id, data from docs where col = 'mc_holdings' and data->>'projectId' = p and data->>'status' in ('formalizada','reservada')),
       inst as (select i.id from docs i join h on i.data->>'holdingId' = h.id where i.col = 'mc_installments'),
       rec as (select coalesce(sum((a.data->>'amountC')::numeric), 0) s from docs a
               join inst on a.data->>'installmentId' = inst.id
               join docs pay on pay.col = 'mc_payments' and pay.id = a.data->>'paymentId' and pay.data->>'status' = 'conciliado'
               where a.col = 'mc_allocations'),
       ex as (select coalesce(sum((data->>'amountC')::numeric + coalesce((data->>'ivaC')::numeric, 0)), 0) s from docs
              where col = 'mc_expenses' and data->>'projectId' = p and data->>'status' = 'Pagado')
  select jsonb_build_object(
    'committedC', (select coalesce(sum((data->>'units')::numeric * (data->>'pricePerUnitC')::numeric), 0) from h),
    'placedUnits', (select coalesce(sum((data->>'units')::numeric), 0) from h),
    'investors', (select count(distinct data->>'investorId') from h),
    'receivedC', (select s from rec),
    'paidOutC', (select s from ex)) into r;
  return r;
end; $$;
grant execute on function public.mc_project_stats(text) to authenticated;

-- 3. Alta automática por correo ------------------------------------------------------------------
create or replace function public.mc_link_investor(uid uuid, mail text) returns void
language plpgsql security definer set search_path = public as $$
declare inv text;
begin
  if mail is null then return; end if;
  select id into inv from docs where col = 'mc_investors' and lower(trim(data->>'email')) = lower(trim(mail)) limit 1;
  if inv is null then return; end if;
  -- Solo cuentas sin perfil asignado; a un director no se le cambia nada.
  update profiles set investor_id = inv, roles = array['inversionista']
   where user_id = uid and coalesce(array_length(roles, 1), 0) = 0 and investor_id is null;
end; $$;

create or replace function public.mc_on_auth_confirm() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is not null and (tg_op = 'INSERT' or old.email_confirmed_at is null) then
    perform public.mc_link_investor(new.id, new.email);
  end if;
  return new;
end; $$;
drop trigger if exists mc_auth_confirm on auth.users;
create trigger mc_auth_confirm after insert or update of email_confirmed_at on auth.users
  for each row execute function public.mc_on_auth_confirm();

-- Si el correo se captura después de que la persona ya creó su cuenta (confirmada), se liga en ese momento.
create or replace function public.mc_on_investor_email() returns trigger
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if new.col = 'mc_investors' and coalesce(new.data->>'email', '') <> ''
     and (tg_op = 'INSERT' or coalesce(old.data->>'email', '') is distinct from new.data->>'email') then
    for u in select id from auth.users where lower(email) = lower(trim(new.data->>'email')) and email_confirmed_at is not null loop
      perform public.mc_link_investor(u, new.data->>'email');
    end loop;
  end if;
  return null;
end; $$;
drop trigger if exists mc_investor_email on public.docs;
create trigger mc_investor_email after insert or update on public.docs
  for each row when (new.col = 'mc_investors') execute function public.mc_on_investor_email();

-- Suscripciones de avisos al celular (una por celular).
create table if not exists public.push_subs (
  endpoint text primary key, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  p256dh text not null, auth text not null, ua text, created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
drop policy if exists push_own on public.push_subs;
create policy push_own on public.push_subs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.push_subs to authenticated;

-- Estado de acceso a la app por inversionista (solo dirección/administración).
create or replace function public.mc_app_access() returns table(investor_id text, email text, confirmed boolean, last_sign_in timestamptz, push boolean)
language sql stable security definer set search_path = public as $$
  select p.investor_id, u.email, u.email_confirmed_at is not null, u.last_sign_in_at,
         exists (select 1 from public.push_subs s where s.user_id = p.user_id)
  from public.profiles p join auth.users u on u.id = p.user_id
  where p.investor_id is not null and public.is_internal();
$$;

-- 4. Avisos --------------------------------------------------------------------------------------
grant execute on function public.mc_app_access() to authenticated;

-- Llaves del servidor de avisos: las genera la función mc-push la primera vez; nadie las lee desde la app.
create table if not exists public.mc_push_keys (id int primary key, public_key text not null, private_key text not null);
alter table public.mc_push_keys enable row level security;

create or replace function public.mc_notify(inv text, kind text, title text, body text, go text, param text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if inv is null then return; end if;
  insert into docs(col, id, data) values ('mc_notifs', 'n_' || replace(gen_random_uuid()::text, '-', ''),
    jsonb_build_object('investorId', inv, 'kind', kind, 'title', title, 'body', body, 'go', go, 'param', param,
      'at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'read', false, 'pushed', false));
end; $$;

create or replace function public.mc_money(c numeric) returns text language sql immutable as $$
  select '$' || to_char(round(c / 100.0, 2), 'FM999,999,999,990.00');
$$;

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
  end if;
  return null;
end; $$;
drop trigger if exists mc_events_trg on public.docs;
create trigger mc_events_trg after insert or update on public.docs
  for each row when (new.col in ('mc_payments','mc_updates','mc_distlines','mc_docs')) execute function public.mc_events();

-- Cada aviso nuevo se manda al celular por la función mc-push (no recibe contenido: lo lee de la base).
create extension if not exists pg_net with schema extensions;
create or replace function public.mc_push_send() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(url := 'https://yxljliabyvhivzvxnmlk.supabase.co/functions/v1/mc-push',
    body := jsonb_build_object('notif', new.id), headers := '{"Content-Type":"application/json"}'::jsonb);
  return null;
end; $$;
drop trigger if exists mc_push_trg on public.docs;
create trigger mc_push_trg after insert on public.docs
  for each row when (new.col = 'mc_notifs') execute function public.mc_push_send();

-- 5. Privacidad: los gastos de "Cambio" del Excel de Vitant llevaban el nombre del inversionista en la descripción.
--    Los gastos ahora los ven todos los inversionistas de la plaza, así que se deja una descripción genérica.
update public.docs set data = jsonb_set(data, '{desc}', '"Conversión de aportación en dólares"')
 where col = 'mc_expenses' and data->>'category' = 'Cambio' and data->>'projectId' = 'p_vitant';

-- MY CAPITAL · esquema de base de datos (Supabase / Postgres)
-- Permisos validados en el servidor (Row Level Security): cada inversionista solo puede leer lo suyo.

-- 1. Perfiles y perfiles de acceso -------------------------------------------
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text,
  roles text[] not null default '{}',          -- direccion, admin, socio, inversionista, contabilidad, comercial
  investor_id text,                            -- expediente de inversionista vinculado (si aplica)
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function public.my_roles() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce((select roles from public.profiles where user_id = auth.uid()), '{}'::text[]);
$$;
create or replace function public.is_internal() returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_roles() && array['direccion','admin','contabilidad'];
$$;
create or replace function public.can_operate() returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_roles() && array['direccion','admin'];
$$;
create or replace function public.is_partner() returns boolean
language sql stable security definer set search_path = public as $$
  select 'socio' = any(public.my_roles());
$$;
create or replace function public.my_investor() returns text
language sql stable security definer set search_path = public as $$
  select investor_id from public.profiles where user_id = auth.uid();
$$;

-- El primer usuario queda como director; los demás quedan sin acceso hasta que dirección se los asigne.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(user_id, email, name, roles)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', ''),
    case when exists (select 1 from public.profiles where 'direccion' = any(roles)) then '{}'::text[]
         else array['direccion','admin','socio','inversionista'] end);
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (user_id = auth.uid() or public.is_internal());
drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update on public.profiles for update to authenticated
  using ('direccion' = any(public.my_roles())) with check ('direccion' = any(public.my_roles()));

-- 2. Documentos ---------------------------------------------------------------
create table if not exists public.docs (
  col text not null,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (col, id)
);
create index if not exists docs_col_idx on public.docs(col);
create index if not exists docs_investor_idx on public.docs(col, (data->>'investorId'));
create index if not exists docs_project_idx on public.docs(col, (data->>'projectId'));
alter table public.docs enable row level security;
alter table public.docs replica identity full;

-- Colecciones que puede leer un inversionista (solo los registros con su investorId)
create or replace function public.investor_can_read(c text, i text, d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_investor() is not null and (
    (c in ('mc_projects','mc_leases','mc_opps','mc_closings','mc_inventory'))
    or (c = 'mc_investors' and i = public.my_investor())
    or (c = 'mc_users' and i = auth.uid()::text)
    or (c in ('mc_holdings','mc_installments','mc_allocations','mc_payments','mc_distlines','mc_docs','mc_tickets','mc_oppEvents')
        and d->>'investorId' = public.my_investor())
  );
$$;

drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select to authenticated using (
  public.is_internal()
  or (public.is_partner() and col in ('mc_corp','mc_settings','mc_agreements','mc_projects','mc_leases','mc_closings','mc_users','mc_inventory','mc_opps'))
  or ('comercial' = any(public.my_roles()) and col in ('mc_crm','mc_opps','mc_oppEvents','mc_projects','mc_tickets','mc_inventory','mc_users'))
  or ('inversionista' = any(public.my_roles()) and public.investor_can_read(col, id, data))
);

-- Escritura: dirección y administración todo. Inversionista solo comprobantes (en revisión), documentos,
-- solicitudes, interés en oportunidades y bitácora, siempre a su nombre. Comercial: CRM y oportunidades.
create or replace function public.can_write(c text, d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_operate()
    or (c = 'mc_audit')
    or ('comercial' = any(public.my_roles()) and c in ('mc_crm','mc_opps','mc_oppEvents','mc_tickets'))
    or ('inversionista' = any(public.my_roles()) and public.my_investor() is not null and d->>'investorId' = public.my_investor() and (
         (c = 'mc_payments' and d->>'status' = 'en_revision')
      or (c in ('mc_allocations','mc_docs','mc_tickets','mc_oppEvents'))));
$$;
drop policy if exists docs_insert on public.docs;
create policy docs_insert on public.docs for insert to authenticated with check (public.can_write(col, data));
drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update to authenticated
  using (public.can_operate() or (col in ('mc_tickets','mc_docs') and data->>'investorId' = public.my_investor()))
  with check (public.can_write(col, data));
drop policy if exists docs_delete on public.docs;
create policy docs_delete on public.docs for delete to authenticated using (public.can_operate());

-- 3. Historial automático (cada versión de cada registro; no se borra desde la app) ----
create table if not exists public.docs_history (
  hid bigserial primary key, col text, id text, op text, data jsonb,
  at timestamptz not null default now(), by uuid default auth.uid()
);
alter table public.docs_history enable row level security;
drop policy if exists hist_read on public.docs_history;
create policy hist_read on public.docs_history for select to authenticated using (public.is_internal());
create or replace function public.docs_track() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then insert into public.docs_history(col,id,op,data) values (old.col, old.id, 'delete', old.data); return old; end if;
  insert into public.docs_history(col,id,op,data) values (new.col, new.id, lower(tg_op), new.data);
  new.updated_at := now(); new.updated_by := auth.uid();
  return new;
end; $$;
drop trigger if exists docs_track_trg on public.docs;
create trigger docs_track_trg before insert or update or delete on public.docs for each row execute function public.docs_track();

-- 4. Inventario de participaciones (público para usuarios con acceso, sin datos de otros titulares) ----
create or replace function public.mc_refresh_inventory(p text) returns void
language plpgsql security definer set search_path = public as $$
declare tot numeric; own numeric; f numeric; r numeric;
begin
  select coalesce((data->>'totalUnits')::numeric,0), coalesce((data->>'ownUnits')::numeric,0) into tot, own from docs where col='mc_projects' and id=p;
  if tot is null then return; end if;
  select coalesce(sum((data->>'units')::numeric) filter (where data->>'status'='formalizada'),0),
         coalesce(sum((data->>'units')::numeric) filter (where data->>'status'='reservada'),0)
    into f, r from docs where col='mc_holdings' and data->>'projectId'=p;
  insert into docs(col,id,data) values ('mc_inventory', p, jsonb_build_object('projectId',p,'total',tot,'own',own,'formal',f,'reserved',r,'available',tot-own-f-r))
    on conflict (col,id) do update set data = excluded.data;
end; $$;
create or replace function public.mc_inventory_trg() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if pg_trigger_depth() > 1 then return null; end if;
  if tg_op <> 'INSERT' and old.col in ('mc_holdings','mc_projects') then
    perform public.mc_refresh_inventory(case when old.col='mc_projects' then old.id else old.data->>'projectId' end); end if;
  if tg_op <> 'DELETE' and new.col in ('mc_holdings','mc_projects') then
    perform public.mc_refresh_inventory(case when new.col='mc_projects' then new.id else new.data->>'projectId' end); end if;
  return null;
end; $$;
drop trigger if exists mc_inventory_after on public.docs;
create trigger mc_inventory_after after insert or update or delete on public.docs for each row execute function public.mc_inventory_trg();

-- 5. Reserva atómica: bloquea el proyecto, revisa disponibilidad y registra en una sola transacción.
--    Dos personas al mismo tiempo nunca pueden apartar más de lo disponible.
create or replace function public.mc_reserve(p_project text, p_investor text, p_units numeric, p_status text, p_price bigint, p_note text default '', p_plan text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare tot numeric; own numeric; used numeric; minu numeric; newid text; rec jsonb;
begin
  if not (public.can_operate() or (p_investor = public.my_investor() and p_status = 'reservada')) then
    raise exception 'Operación no autorizada'; end if;
  perform pg_advisory_xact_lock(hashtext('mc_reserve:' || p_project));
  select (data->>'totalUnits')::numeric, coalesce((data->>'ownUnits')::numeric,0), coalesce((data->>'minUnits')::numeric,1)
    into tot, own, minu from docs where col='mc_projects' and id=p_project;
  if tot is null then raise exception 'Proyecto no encontrado'; end if;
  if p_units < minu then raise exception 'Mínimo % participaciones', minu; end if;
  select coalesce(sum((data->>'units')::numeric),0) into used from docs
    where col='mc_holdings' and data->>'projectId'=p_project and data->>'status' in ('formalizada','reservada');
  if p_units > tot - own - used then raise exception 'Solo hay % disponibles', tot - own - used; end if;
  newid := 'h' || replace(gen_random_uuid()::text,'-','');
  rec := jsonb_build_object('id',newid,'investorId',p_investor,'projectId',p_project,'units',p_units,'pricePerUnitC',p_price,
    'status',p_status,'date',to_char(now() at time zone 'America/Mexico_City','YYYY-MM-DD'),'note',p_note,'plan',p_plan,
    'requestedBy',auth.uid(),'createdAt',now(),'updatedAt',now());
  insert into docs(col,id,data) values ('mc_holdings', newid, rec);
  return rec;
end; $$;

-- 6. Espejo de usuarios para mostrar nombres en la app -----------------------
create or replace function public.mc_users_sync() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into docs(col,id,data) values ('mc_users', new.user_id::text,
    jsonb_build_object('id',new.user_id,'name',coalesce(nullif(new.name,''),new.email),'roles',to_jsonb(new.roles),'investorId',new.investor_id,'email',new.email,'real',true))
  on conflict (col,id) do update set data = excluded.data;
  return new;
end; $$;
drop trigger if exists mc_users_sync_trg on public.profiles;
create trigger mc_users_sync_trg after insert or update on public.profiles for each row execute function public.mc_users_sync();

-- Tiempo real
do $$ begin alter publication supabase_realtime add table public.docs; exception when duplicate_object then null; end $$;

-- 7. Archivos privados (ligas firmadas que caducan) ----------------------------
insert into storage.buckets (id, name, public) values ('mycapital', 'mycapital', false) on conflict (id) do nothing;
drop policy if exists mc_files_read on storage.objects;
create policy mc_files_read on storage.objects for select to authenticated
  using (bucket_id = 'mycapital' and (public.is_internal() or owner = auth.uid()));
drop policy if exists mc_files_insert on storage.objects;
create policy mc_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'mycapital' and (public.can_operate() or public.my_investor() is not null));
drop policy if exists mc_files_delete on storage.objects;
create policy mc_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'mycapital' and public.can_operate());

-- 8. Permisos de la API (RLS decide qué ve cada quien)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.docs to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.docs_history to authenticated;
grant execute on function public.mc_reserve(text,text,numeric,text,bigint,text,text) to authenticated;
grant execute on function public.my_roles(), public.my_investor(), public.is_internal(), public.can_operate(), public.is_partner() to authenticated;

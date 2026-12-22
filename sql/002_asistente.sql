-- MY CAPITAL · migración 002: perfil Asistente, plazas en análisis (mc_prospects) y pendientes (mc_tasks)
create or replace function public.is_assistant() returns boolean
language sql stable security definer set search_path = public as $$
  select 'asistente' = any(public.my_roles());
$$;
grant execute on function public.is_assistant() to authenticated;

-- Lectura: la asistente ve la operación, pero no las utilidades de MY CAPITAL ni los acuerdos con aliados.
drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select to authenticated using (
  public.is_internal()
  or (public.is_assistant() and col not in ('mc_corp','mc_agreements'))
  or (public.is_partner() and col in ('mc_corp','mc_settings','mc_agreements','mc_projects','mc_leases','mc_closings','mc_users','mc_inventory','mc_opps','mc_prospects','mc_tasks'))
  or ('comercial' = any(public.my_roles()) and col in ('mc_crm','mc_opps','mc_oppEvents','mc_projects','mc_tickets','mc_inventory','mc_users','mc_tasks'))
  or ('inversionista' = any(public.my_roles()) and public.investor_can_read(col, id, data))
);

-- Escritura de la asistente: captura (expedientes, documentos, CRM, solicitudes, gastos, contratos, pendientes,
-- plazas) y comprobantes solo "en revisión". No concilia, no autoriza cierres, no aparta ni confirma participaciones.
create or replace function public.assistant_cols() returns text[]
language sql immutable as $$
  select array['mc_investors','mc_docs','mc_crm','mc_tickets','mc_expenses','mc_leases','mc_allocations','mc_oppEvents','mc_tasks','mc_prospects'];
$$;
create or replace function public.can_write(c text, d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_operate()
    or (c = 'mc_audit')
    or (public.is_assistant() and (c = any(public.assistant_cols()) or (c = 'mc_payments' and d->>'status' = 'en_revision')))
    or ('comercial' = any(public.my_roles()) and c in ('mc_crm','mc_opps','mc_oppEvents','mc_tickets','mc_tasks'))
    or ('inversionista' = any(public.my_roles()) and public.my_investor() is not null and d->>'investorId' = public.my_investor() and (
         (c = 'mc_payments' and d->>'status' = 'en_revision')
      or (c in ('mc_allocations','mc_docs','mc_tickets','mc_oppEvents'))));
$$;
drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update to authenticated
  using (public.can_operate()
    or (public.is_assistant() and (col = any(public.assistant_cols()) or (col = 'mc_payments' and data->>'status' = 'en_revision')))
    or (col in ('mc_tickets','mc_docs') and data->>'investorId' = public.my_investor()))
  with check (public.can_write(col, data));

drop policy if exists mc_files_read on storage.objects;
create policy mc_files_read on storage.objects for select to authenticated
  using (bucket_id = 'mycapital' and (public.is_internal() or public.is_assistant() or owner = auth.uid()));
drop policy if exists mc_files_insert on storage.objects;
create policy mc_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'mycapital' and (public.can_operate() or public.is_assistant() or public.my_investor() is not null));

-- La asistente puede ver nombres de usuarios para asignar pendientes
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (user_id = auth.uid() or public.is_internal() or public.is_assistant());

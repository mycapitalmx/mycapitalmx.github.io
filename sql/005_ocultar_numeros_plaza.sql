-- MY CAPITAL · migración 005: el inversionista ya no ve los números internos de la plaza.
--   Quita su acceso a los gastos de la plaza y a los totales de la plaza (capital total, recibido, pagado).
--   Sigue viendo: su participación, sus aportaciones y distribuciones, inquilinos, avances y documentos de su plaza.
begin;
create or replace function public.investor_can_read(c text, i text, d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_investor() is not null and (
    (c in ('mc_projects','mc_opps','mc_closings','mc_inventory'))
    or (c = 'mc_leases' and d->>'propertyId' = any(public.my_projects()))
    or (c = 'mc_updates' and d->>'projectId' = any(public.my_projects()))
    or (c = 'mc_investors' and i = public.my_investor())
    or (c = 'mc_users' and i = auth.uid()::text)
    or (c in ('mc_holdings','mc_installments','mc_allocations','mc_payments','mc_distlines','mc_docs','mc_tickets','mc_oppEvents','mc_notifs')
        and d->>'investorId' = public.my_investor())
  );
$$;
create or replace function public.mc_project_stats(p text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not (public.is_internal() or public.is_assistant()) then
    raise exception 'Sin acceso';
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
commit;

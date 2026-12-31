-- MY CAPITAL · 007 · Página pública mycapital.com.mx
-- 1) Fotos de las oportunidades publicadas: carpeta pública "web" (solo dirección y administración suben).
-- 2) Formulario "Quiero conocer las oportunidades": entra directo al CRM como "Prospecto nuevo" (fuente "Página web").
-- 3) Liga privada por prospecto: solo quien la tiene ve las oportunidades publicadas, con fecha de vencimiento.
-- 4) "Me interesa" desde la liga privada: actualiza al prospecto en el CRM.
-- La página nunca lee la tabla docs directo: solo estas funciones, que regresan lo que se decidió publicar.

-- 1) Carpeta pública para fotos
insert into storage.buckets (id, name, public) values ('web', 'web', true) on conflict (id) do update set public = true;
drop policy if exists web_insert on storage.objects;
create policy web_insert on storage.objects for insert to authenticated with check (bucket_id = 'web' and public.can_operate());
drop policy if exists web_update on storage.objects;
create policy web_update on storage.objects for update to authenticated using (bucket_id = 'web' and public.can_operate());
drop policy if exists web_delete on storage.objects;
create policy web_delete on storage.objects for delete to authenticated using (bucket_id = 'web' and public.can_operate());

-- 2) Prospecto desde la página
create or replace function public.mc_web_lead(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  nm text := left(btrim(coalesce(p->>'name', '')), 120);
  ph text := left(regexp_replace(coalesce(p->>'phone', ''), '[^0-9+]', '', 'g'), 20);
  em text := left(lower(btrim(coalesce(p->>'email', ''))), 160);
  nowz text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
begin
  if coalesce(p->>'website', '') <> '' then return 'ok'; end if;                       -- campo trampa para robots
  if length(nm) < 3 then raise exception 'Escribe tu nombre completo'; end if;
  if length(regexp_replace(ph, '\D', '', 'g')) < 10 and em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Escribe un celular de 10 dígitos o un correo válido'; end if;
  if coalesce(p->>'consent', '') <> 'true' then raise exception 'Falta aceptar el aviso de privacidad'; end if;
  -- mismo teléfono o correo en los últimos 10 minutos: no se duplica
  if exists (select 1 from docs where col = 'mc_crm' and data->>'source' = 'Página web' and data->>'createdAt' > to_char((now() - interval '10 minutes') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
             and ((ph <> '' and data->>'phone' = ph) or (em <> '' and data->>'email' = em))) then return 'ok'; end if;
  if (select count(*) from docs where col = 'mc_crm' and data->>'source' = 'Página web' and data->>'createdAt' > to_char((now() - interval '1 hour') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')) > 40 then
    raise exception 'Recibimos muchas solicitudes. Intenta en unos minutos.'; end if;
  insert into docs(col, id, data) values ('mc_crm', 'crm_web_' || replace(gen_random_uuid()::text, '-', ''), jsonb_build_object(
    'name', nm, 'phone', ph, 'email', em, 'status', 'Prospecto nuevo', 'source', 'Página web', 'owner', '',
    'referredBy', left(coalesce(p->>'referral', ''), 160), 'sentProjects', '[]'::jsonb,
    'webAnswers', jsonb_build_object('monto', left(coalesce(p->>'amount', ''), 60), 'plazo', left(coalesce(p->>'horizon', ''), 60),
      'cuando', left(coalesce(p->>'when', ''), 60), 'experiencia', left(coalesce(p->>'experience', ''), 60), 'mensaje', left(coalesce(p->>'message', ''), 600)),
    'contactDate', to_char(now() at time zone 'America/Mexico_City', 'YYYY-MM-DD'), 'createdAt', nowz, 'consentAt', nowz));
  return 'ok';
end; $$;
revoke all on function public.mc_web_lead(jsonb) from public;
grant execute on function public.mc_web_lead(jsonb) to anon, authenticated;

-- 3) Oportunidades con liga privada (mc_webaccess lo crea la app desde el CRM; mc_web lo escribe la app al publicar)
create or replace function public.mc_web_access_row(t text) returns docs
language plpgsql security definer set search_path = public as $$
declare a docs;
begin
  if t is null or length(t) < 20 or length(t) > 80 then raise exception 'Liga no válida'; end if;
  select * into a from docs where col = 'mc_webaccess' and data->>'token' = t limit 1;
  if a.id is null or coalesce((a.data->>'revoked')::boolean, false) or coalesce(a.data->>'expiresAt', '0000') < to_char(now() at time zone 'America/Mexico_City', 'YYYY-MM-DD') then
    raise exception 'Esta liga ya no está activa. Pídele una nueva a tu asesor de MY CAPITAL.'; end if;
  return a;
end; $$;
revoke all on function public.mc_web_access_row(text) from public, anon, authenticated;

create or replace function public.mc_web_opps(t text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a docs; today text := to_char(now() at time zone 'America/Mexico_City', 'YYYY-MM-DD');
begin
  a := public.mc_web_access_row(t);
  -- se registra una vista por día (para saber en el CRM si ya la abrió), sin llenar el historial
  if coalesce(left(a.data->>'lastSeen', 10), '') < today then
    update docs set data = data || jsonb_build_object('views', coalesce((data->>'views')::int, 0) + 1, 'lastSeen', to_char(now() at time zone 'America/Mexico_City', 'YYYY-MM-DD"T"HH24:MI'))
     where col = 'mc_webaccess' and id = a.id;
  end if;
  return jsonb_build_object('name', a.data->>'name', 'expiresAt', a.data->>'expiresAt',
    'opps', coalesce((select jsonb_agg(data order by coalesce(data->>'publishedAt', '') desc) from docs where col = 'mc_web' and coalesce((data->>'published')::boolean, false)), '[]'::jsonb));
end; $$;
revoke all on function public.mc_web_opps(text) from public;
grant execute on function public.mc_web_opps(text) to anon, authenticated;

-- 4) "Me interesa" desde la liga privada
create or replace function public.mc_web_interest(t text, opp text, amount text, note text) returns text
language plpgsql security definer set search_path = public as $$
declare a docs; cid text; title text;
begin
  a := public.mc_web_access_row(t); cid := a.data->>'crmId';
  select data->>'name' into title from docs where col = 'mc_web' and id = opp;
  if title is null then raise exception 'Esa oportunidad ya no está disponible'; end if;
  update docs set data = data || jsonb_build_object('status', case when data->>'status' in ('Prospecto nuevo', 'Contactado', 'Información enviada', 'Seguimiento futuro') then 'Interesado' else data->>'status' end,
      'responded', true, 'interestC', coalesce(round(nullif(regexp_replace(coalesce(amount, ''), '[^0-9.]', '', 'g'), '')::numeric * 100), (data->>'interestC')::numeric),
      'webInterest', coalesce(data->'webInterest', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('opp', title, 'amount', left(coalesce(amount, ''), 40), 'note', left(coalesce(note, ''), 600),
        'at', to_char(now() at time zone 'America/Mexico_City', 'YYYY-MM-DD"T"HH24:MI')))),
      'nextFollowUp', to_char(now() at time zone 'America/Mexico_City', 'YYYY-MM-DD'))
   where col = 'mc_crm' and id = cid;
  return 'ok';
end; $$;
revoke all on function public.mc_web_interest(text, text, text, text) from public;
grant execute on function public.mc_web_interest(text, text, text, text) to anon, authenticated;

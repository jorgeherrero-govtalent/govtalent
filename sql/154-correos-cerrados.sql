-- =====================================================================
-- 154-correos-cerrados.sql  (19-12-2026)
--
-- Correos que se podían leer desde el navegador sin pagar el Directorio,
-- algunos con la clave pública y sin cuenta: Comisión Europea,
-- eurodiputados, sus asistentes, autores de iniciativas, diputados del
-- Congreso y organizaciones registradas en GovTalent.
--
-- Mismo criterio que sql/53 y sql/54: la columna se cierra a los roles del
-- navegador y el dato sale solo por una ruta del servidor que comprueba el
-- plan. Las vistas conservan sus columnas, ahora vacías, para no romper a
-- quien haga select('*').
--
-- ORDEN: BLOQUE 1 → publicar el código → BLOQUE 2. El 1 no cambia nada de
-- lo que ya funciona.
--
-- OJO AL AÑADIR COLUMNAS a estas tablas: el navegador ya no las ve solas;
-- hay que dar permiso a cada una (grant select (columna) on … to …).
-- =====================================================================

-- BLOQUE 1 ------------------------------------------------------------

-- Los datos privados de una organización, solo para sus miembros.
create or replace function public.organizacion_privada(p_org uuid)
returns table (contact_email text, notification_email text, tax_id text, stripe_customer_id text)
language sql stable security definer set search_path = public
as $$
  select o.contact_email::text, o.notification_email::text, o.tax_id::text, o.stripe_customer_id::text
  from public.organizations o
  where o.id = p_org and public.is_org_member(p_org);
$$;
revoke all on function public.organizacion_privada(uuid) from public, anon;
grant execute on function public.organizacion_privada(uuid) to authenticated, service_role;

-- Cuántas personas de una dirección general tienen correo: solo la cifra.
create or replace function public.ec_dg_con_correo(p_code text)
returns bigint
language sql stable security definer set search_path = public
as $$
  select count(*) from public.ec_people pe
  where pe.body_code = p_code and pe.active and pe.email is not null and not coalesce(pe.email_dubious, false);
$$;
revoke all on function public.ec_dg_con_correo(text) from public;
grant execute on function public.ec_dg_con_correo(text) to anon, authenticated, service_role;


-- BLOQUE 2 ------------------------------------------------------------
begin;
set local lock_timeout = '5s';

-- 2.a Las vistas dejan de leer el correo. Se cambia solo esa expresión en
--     la definición vigente; si alguna no encaja, se para todo.
do $$
declare
  c record;
  def text;
  nueva text;
begin
  for c in
    select * from (values
      ('ec_people_directory', E'CASE\n            WHEN p.email_dubious THEN NULL::text\n            ELSE p.email\n        END AS email', 'NULL::text AS email'),
      ('ec_people_directory', 'p.email_dubious,', 'NULL::boolean AS email_dubious,'),
      ('ec_people_directory', 'p.phone,', 'NULL::text AS phone,'),
      ('ec_dg_people', E'    email,\n    email_dubious,\n    phone,', E'    NULL::text AS email,\n    NULL::boolean AS email_dubious,\n    NULL::text AS phone,'),
      ('ec_commissioner_cabinet', E'    p.email,\n    p.email_dubious,\n    p.phone,', E'    NULL::text AS email,\n    NULL::boolean AS email_dubious,\n    NULL::text AS phone,'),
      ('ec_dg_profile', E'( SELECT pe.email\n           FROM ec_people pe\n          WHERE ((pe.body_code = b.code) AND (pe.role ~~* ''%director-general%''::text) AND (pe.role !~~* ''%deputy%''::text) AND pe.active)\n         LIMIT 1) AS director_email', 'NULL::text AS director_email'),
      ('ec_dg_profile', E'( SELECT count(*) AS count\n           FROM ec_people pe\n          WHERE ((pe.body_code = b.code) AND pe.active AND (pe.email IS NOT NULL) AND (NOT COALESCE(pe.email_dubious, false)))) AS n_con_email', 'public.ec_dg_con_correo(b.code) AS n_con_email'),
      ('eu_initiative_actors_directos', E'CASE\n            WHEN p.email_dubious THEN NULL::text\n            ELSE p.email\n        END AS email', 'NULL::text AS email'),
      ('eu_initiative_actors', E'CASE\n                    WHEN p.email_dubious THEN NULL::text\n                    ELSE p.email\n                END AS email', 'NULL::text AS email'),
      ('eu_meps_directory', 'm.email,', 'NULL::text AS email,'),
      ('eu_initiative_meps', 'm.email,', 'NULL::text AS email,'),
      ('ep_procedure_people', E'm.photo_url,\n    m.email,\n', E'm.photo_url,\n    NULL::text AS email,\n'),
      ('ep_procedure_people', 'm.photo_url, m.email,', 'm.photo_url,'),
      ('es_initiative_actors', 'd.email,', 'NULL::text AS email,'),
      ('eu_initiatives_directory', 'author_email,', 'NULL::text AS author_email,')
    ) v(vista, antes, despues)
  loop
    def := pg_get_viewdef(('public.' || c.vista)::regclass);
    if position(c.antes in def) = 0 then
      raise exception 'La vista % ha cambiado: no se encuentra %', c.vista, c.antes;
    end if;
    nueva := replace(def, c.antes, c.despues);
    execute format('create or replace view public.%I with (security_invoker = on) as %s', c.vista, nueva);
  end loop;
end $$;

-- 2.b Las columnas. Se quita el permiso de tabla y se da el de cada
--     columna que no sea privada.
do $$
declare
  t record;
  cols text;
begin
  for t in
    select * from (values
      ('ec_people', 'anon, authenticated', array['email','email_dubious','phone']),
      ('eu_meps', 'anon, authenticated', array['email']),
      ('eu_initiatives', 'anon, authenticated', array['author_email']),
      ('deputies', 'anon, authenticated', array['email']),
      ('organizations', 'authenticated', array['contact_email','notification_email','tax_id','stripe_customer_id','stripe_subscription_id']),
      ('organizations', 'anon', array['contact_email','notification_email','tax_id','stripe_customer_id','stripe_subscription_id',
        'email_signature','ai_tone','ai_context','legal_name','registered_address','plan_renews_at','cancel_at_period_end',
        'trial_started_at','trial_ends_at','trial_ai_matches_used','founder_draft_at'])
    ) v(tabla, roles, privadas)
  loop
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
    from information_schema.columns
    where table_schema = 'public' and table_name = t.tabla and column_name <> all (t.privadas);
    execute format('revoke select on public.%I from %s', t.tabla, t.roles);
    execute format('grant select (%s) on public.%I to %s', cols, t.tabla, t.roles);
  end loop;
end $$;

-- 2.c Solo la usa directorio_pro, que no pasa por el navegador.
revoke all on public.eu_asistentes_resumen from anon, authenticated;

notify pgrst, 'reload schema';
commit;

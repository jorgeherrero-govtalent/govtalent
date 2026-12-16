-- =====================================================================
-- El Congreso por legislatura: preparar la base para la XVI
-- sql/149-congreso-por-legislatura.sql
--
-- APLICAR ANTES de desplegar el código que lo acompaña: las pantallas
-- leen las columnas nuevas. Con la XV vigente no cambia ningún resultado.
--
-- Qué hace:
--   1. legislatura_de(clave): la legislatura de un expediente. Los de la
--      XV no llevan prefijo; desde la XVI, «XVI:121/000001/0000». Igual
--      que legislaturaDeClave() en lib/legislatura.js.
--   2. es_committees_directory gana `vigente` y es_committee_people gana
--      `legislature_code`: los nombres de comisión se repiten.
--   3. Cada ley o iniciativa enlaza con la comisión de SU legislatura (las
--      vistas llevaban 'XV' escrito) y cada diputado, con las suyas.
--   4. Los buscadores y «Lo que sigues» toman solo la comisión o el grupo
--      vigente. En my_follows no es un detalle: con dos grupos del mismo
--      nombre la subconsulta devolvía dos filas y fallaba la vista entera.
--
-- Las vistas son las de producción a 16-12-2026, completas. Las líneas
-- cambiadas o añadidas están entre marcas «>>> 149» y «<<< 149».
-- No toca tablas, datos, políticas ni permisos.
-- =====================================================================

begin;

create or replace function public.legislatura_de(clave text)
returns text
language sql
immutable
parallel safe
set search_path to ''
as $$ select case when clave ~ '^[IVXLC]+:' then split_part(clave, ':', 1) else 'XV' end $$;

comment on function public.legislatura_de(text) is
  'Legislatura del Congreso de un expediente: prefijo romano de la clave, o XV si no lleva.';

-- ---------------------------------------------------------------------
-- es_committees_directory
-- ---------------------------------------------------------------------
create or replace view public.es_committees_directory as
 SELECT c.id,
    c.suborgano_id,
    c.legislature_code,
    c.name,
    c.slug,
    c.kind,
    ( SELECT count(*)::integer AS count
           FROM es_committee_members m
          WHERE m.committee_id = c.id AND m.fecha_baja IS NULL) AS n_members,
    c.synced_at,
    c.created_at,
    c.fecha_constitucion,
    c.legislativa,
        CASE
            WHEN c.kind = 'gobierno'::text THEN 'Órgano de gobierno'::text
            WHEN c.kind = 'permanente'::text AND c.legislativa THEN 'Permanente legislativa'::text
            WHEN c.kind = 'permanente'::text THEN 'Permanente no legislativa'::text
            WHEN c.kind = 'mixta'::text THEN 'Mixta Congreso-Senado'::text
            WHEN c.kind = 'investigacion'::text THEN 'De investigación'::text
            WHEN c.kind = 'seguimiento'::text THEN 'De seguimiento'::text
            ELSE initcap(c.kind)
        END AS tipo_label,
    pres.nombre AS presidente,
    pres.grupo AS presidente_grupo,
    pres.slug AS presidente_slug,
    pres.photo_url AS presidente_foto,
    ( SELECT count(*)::integer AS count
           FROM es_committee_members m
          WHERE m.committee_id = c.id AND (m.id_cargo = ANY (ARRAY[13, 20])) AND m.fecha_baja IS NULL) AS n_portavoces,
    ( SELECT jsonb_agg(jsonb_build_object('nombre', t.nombre, 'foto', t.photo_url)) AS jsonb_agg
           FROM ( SELECT m.nombre,
                    d.photo_url
                   FROM es_committee_members m
                     LEFT JOIN deputies d ON d.id = m.deputy_id
                  WHERE m.committee_id = c.id AND (m.id_cargo = ANY (ARRAY[13, 20])) AND m.fecha_baja IS NULL
                 LIMIT 4) t) AS portavoces_muestra,
    ( SELECT count(*)::integer AS count
           FROM es_committee_members m
          WHERE m.committee_id = c.id AND m.grupo ~~ 'SGP%'::text AND m.fecha_baja IS NULL) AS n_senadores,
    ( SELECT array_agg(DISTINCT m.grupo) AS array_agg
           FROM es_committee_members m
          WHERE m.committee_id = c.id AND m.grupo IS NOT NULL AND m.fecha_baja IS NULL) AS grupos,
    ( SELECT jsonb_agg(x.* ORDER BY x.n DESC) AS jsonb_agg
           FROM ( SELECT m.grupo AS sigla,
                    count(*)::integer AS n
                   FROM es_committee_members m
                  WHERE m.committee_id = c.id AND m.grupo IS NOT NULL AND m.fecha_baja IS NULL AND m.grupo !~~ 'SGP%'::text
                  GROUP BY m.grupo) x) AS reparto,
    c.n_members AS n_members_historico
-- >>> 149
    , (EXISTS ( SELECT 1
           FROM legislatures l
          WHERE l.code = c.legislature_code AND l.active)) AS vigente
-- <<< 149
   FROM es_committees c
     LEFT JOIN LATERAL ( SELECT m.nombre,
            m.grupo,
            d.slug,
            d.photo_url
           FROM es_committee_members m
             LEFT JOIN deputies d ON d.id = m.deputy_id
          WHERE m.committee_id = c.id AND m.id_cargo = 2 AND m.fecha_baja IS NULL
         LIMIT 1) pres ON true;

-- ---------------------------------------------------------------------
-- es_committee_people
-- ---------------------------------------------------------------------
create or replace view public.es_committee_people with (security_invoker=on) as
 SELECT m.committee_id,
    c.slug AS committee_slug,
    c.name AS committee_name,
    m.nombre,
    m.cargo,
        CASE
            WHEN m.cargo ~~* 'letrad%'::text THEN 'Letrados'::text
            WHEN m.cargo ~~* 'adscrit%'::text THEN 'Adscritos'::text
            WHEN m.cargo ~~* 'vocal%'::text THEN 'Vocales'::text
            ELSE m.cargo
        END AS cargo_norm,
    m.orden_cargo,
    m.grupo,
    m.cod_parlamentario,
    m.deputy_id,
    d.slug AS deputy_slug,
    d.full_name AS deputy_name,
    d.photo_url,
    d.constituency,
    g.name AS grupo_nombre,
    m.grupo ~~ 'SGP%'::text AS es_senador,
    m.cargo ~~* 'letrad%'::text AS es_letrado,
    m.fecha_alta,
    m.fecha_baja
-- >>> 149
    , c.legislature_code
-- <<< 149
   FROM es_committee_members m
     JOIN es_committees c ON c.id = m.committee_id
     LEFT JOIN deputies d ON d.id = m.deputy_id
     LEFT JOIN parliamentary_groups g ON g.id = d.parliamentary_group_id;

-- ---------------------------------------------------------------------
-- es_initiative_committee
-- ---------------------------------------------------------------------
create or replace view public.es_initiative_committee with (security_invoker=on) as
 SELECT i.num_expediente,
    c.id AS committee_id,
    c.slug AS committee_slug,
    c.name AS committee_name,
    c.n_members,
    ( SELECT p.nombre
           FROM es_committee_people p
          WHERE p.committee_id = c.id AND p.orden_cargo = 1
         LIMIT 1) AS presidente,
    ( SELECT p.deputy_slug
           FROM es_committee_people p
          WHERE p.committee_id = c.id AND p.orden_cargo = 1
         LIMIT 1) AS presidente_slug,
    ( SELECT p.grupo
           FROM es_committee_people p
          WHERE p.committee_id = c.id AND p.orden_cargo = 1
         LIMIT 1) AS presidente_grupo,
    COALESCE(( SELECT jsonb_agg(jsonb_build_object('nombre', p.nombre, 'grupo', p.grupo, 'foto', p.photo_url, 'slug', p.deputy_slug, 'senador', p.es_senador) ORDER BY p.grupo, p.nombre) AS jsonb_agg
           FROM es_committee_people p
          WHERE p.committee_id = c.id AND p.orden_cargo = 4), '[]'::jsonb) AS portavoces
   FROM es_initiatives i
-- >>> 149 (era: c.legislature_code = 'XV'::text)
     JOIN es_committees c ON c.name = COALESCE(i.comision, i.situacion) AND c.legislature_code = legislatura_de(i.num_expediente);
-- <<< 149

-- ---------------------------------------------------------------------
-- es_activity_committee
-- ---------------------------------------------------------------------
create or replace view public.es_activity_committee with (security_invoker=on) as
 SELECT a.num_expediente,
    c.id AS committee_id,
    c.slug AS committee_slug,
    c.name AS committee_name,
    c.n_members,
    ( SELECT p.nombre
           FROM es_committee_people p
          WHERE p.committee_id = c.id AND p.orden_cargo = 1
         LIMIT 1) AS presidente,
    ( SELECT p.deputy_slug
           FROM es_committee_people p
          WHERE p.committee_id = c.id AND p.orden_cargo = 1
         LIMIT 1) AS presidente_slug,
    ( SELECT p.grupo
           FROM es_committee_people p
          WHERE p.committee_id = c.id AND p.orden_cargo = 1
         LIMIT 1) AS presidente_grupo,
    ( SELECT p.photo_url
           FROM es_committee_people p
          WHERE p.committee_id = c.id AND p.orden_cargo = 1
         LIMIT 1) AS presidente_foto,
    COALESCE(( SELECT jsonb_agg(jsonb_build_object('nombre', p.nombre, 'grupo', p.grupo, 'foto', p.photo_url, 'slug', p.deputy_slug, 'senador', p.es_senador) ORDER BY p.grupo, p.nombre) AS jsonb_agg
           FROM es_committee_people p
          WHERE p.committee_id = c.id AND p.orden_cargo = 4), '[]'::jsonb) AS portavoces
   FROM es_activity a
-- >>> 149 (era: c.legislature_code = 'XV'::text)
     JOIN es_committees c ON c.name = a.situacion AND c.legislature_code = legislatura_de(a.num_expediente);
-- <<< 149

-- ---------------------------------------------------------------------
-- es_activity_directory
-- ---------------------------------------------------------------------
create or replace view public.es_activity_directory with (security_invoker=on) as
 SELECT num_expediente,
    slug,
    kind,
    kind_label,
    cini,
    titulo,
    fecha_presentacion,
    fecha_calificacion,
    situacion,
    resultado,
    is_closed,
    legislature_code,
    COALESCE(( SELECT jsonb_agg(jsonb_build_object('nombre', au.nombre, 'group_id', au.group_id, 'slug', g.slug, 'es_persona', au.es_persona) ORDER BY au.orden) AS jsonb_agg
           FROM es_activity_authors au
             LEFT JOIN parliamentary_groups g ON g.id = au.group_id
          WHERE au.num_expediente = a.num_expediente), '[]'::jsonb) AS autores,
    COALESCE(( SELECT array_agg(DISTINCT au.group_id) AS array_agg
           FROM es_activity_authors au
          WHERE au.num_expediente = a.num_expediente AND au.group_id IS NOT NULL), '{}'::uuid[]) AS group_ids,
    ( SELECT c.slug
           FROM es_committees c
-- >>> 149 (era: c.legislature_code = 'XV'::text)
          WHERE c.name = a.situacion AND c.legislature_code = legislatura_de(a.num_expediente)
-- <<< 149
         LIMIT 1) AS committee_slug
   FROM es_activity a;

-- ---------------------------------------------------------------------
-- group_committees
-- Un grupo es de una sola legislatura, así que todas sus iniciativas de
-- un mismo órgano comparten la de cualquiera de ellas.
-- ---------------------------------------------------------------------
create or replace view public.group_committees with (security_invoker=on) as
 SELECT a.group_id,
    ac.situacion AS comision,
    count(*) AS n_vivas,
    count(*) FILTER (WHERE ac.kind = 'pnl'::text) AS n_pnl,
    count(*) FILTER (WHERE ac.kind = 'comparecencia'::text) AS n_comparecencias,
    ( SELECT c.slug
           FROM es_committees c
-- >>> 149 (era: c.legislature_code = 'XV'::text)
          WHERE c.name = ac.situacion AND c.legislature_code = legislatura_de(min(ac.num_expediente))
-- <<< 149
         LIMIT 1) AS committee_slug
   FROM es_activity_authors a
     JOIN es_activity ac ON ac.num_expediente = a.num_expediente
  WHERE a.group_id IS NOT NULL AND NOT ac.is_closed AND ac.situacion IS NOT NULL
  GROUP BY a.group_id, ac.situacion;

-- ---------------------------------------------------------------------
-- deputy_committees
-- Las comisiones de la legislatura del diputado: un reelegido no arrastra
-- las de la anterior, y quien no repitió conserva las suyas.
-- ---------------------------------------------------------------------
create or replace view public.deputy_committees with (security_invoker=on) as
 SELECT m.deputy_id,
    c.id AS committee_id,
    c.slug AS committee_slug,
    c.name AS committee_name,
    c.kind AS committee_kind,
    m.cargo,
    m.orden_cargo,
    m.fecha_alta,
    m.orden_cargo <= 5 AND m.cargo ~~* 'portavoc%'::text AS es_portavoz,
    m.orden_cargo <= 3 AS es_mesa,
    ( SELECT count(*) AS count
           FROM es_initiatives i
-- >>> 149 (era: sin la condición de legislatura)
          WHERE i.situacion = c.name AND NOT i.is_closed AND legislatura_de(i.num_expediente) = c.legislature_code) AS n_leyes,
-- <<< 149
    ( SELECT count(*) AS count
           FROM es_activity a
-- >>> 149 (era: sin la condición de legislatura)
          WHERE a.situacion = c.name AND NOT a.is_closed AND legislatura_de(a.num_expediente) = c.legislature_code) AS n_actividad
-- <<< 149
   FROM es_committee_members m
     JOIN es_committees c ON c.id = m.committee_id
-- >>> 149
     JOIN deputies d ON d.id = m.deputy_id
     JOIN legislatures l ON l.id = d.legislature_id AND l.code = c.legislature_code
-- <<< 149
  WHERE m.deputy_id IS NOT NULL;

-- ---------------------------------------------------------------------
-- group_spokespersons
-- ---------------------------------------------------------------------
create or replace view public.group_spokespersons with (security_invoker=on) as
 SELECT d.parliamentary_group_id AS group_id,
    d.id AS deputy_id,
    d.slug AS deputy_slug,
    d.full_name,
    d.photo_url,
    d.constituency,
    c.id AS committee_id,
    c.slug AS committee_slug,
    c.name AS committee_name,
    m.cargo,
    m.orden_cargo,
    ( SELECT count(*) AS count
           FROM es_activity ac
-- >>> 149 (era: sin la condición de legislatura)
          WHERE ac.situacion = c.name AND NOT ac.is_closed AND legislatura_de(ac.num_expediente) = c.legislature_code) AS n_actividad,
-- <<< 149
    ( SELECT count(*) AS count
           FROM es_initiatives i
-- >>> 149 (era: sin la condición de legislatura)
          WHERE i.situacion = c.name AND NOT i.is_closed AND legislatura_de(i.num_expediente) = c.legislature_code) AS n_leyes
-- <<< 149
   FROM es_committee_members m
     JOIN deputies d ON d.id = m.deputy_id
     JOIN es_committees c ON c.id = m.committee_id
-- >>> 149
     JOIN legislatures l ON l.id = d.legislature_id AND l.code = c.legislature_code
-- <<< 149
  WHERE m.cargo ~~* 'portavoc%'::text AND m.cargo !~~* '%adjunt%'::text AND d.active AND d.parliamentary_group_id IS NOT NULL;

-- ---------------------------------------------------------------------
-- my_follows («Lo que sigues»)
-- ---------------------------------------------------------------------
create or replace view public.my_follows with (security_invoker=true) as
 SELECT f.id,
    f.user_id,
    f.kind,
    f.ref_id,
    f.label,
    f.project_id,
    p.name AS project_name,
    p.color AS project_color,
    f.seen_at,
    f.created_at,
    ( SELECT count(*) AS count
           FROM follow_events e
          WHERE e.kind = f.kind AND e.ref_id = f.ref_id AND e.occurred_at > f.seen_at) AS n_novedades,
    ue.occurred_at AS ultima_novedad,
        CASE f.kind
            WHEN 'ley'::text THEN ( SELECT i.situacion
               FROM es_initiatives i
              WHERE i.num_expediente = f.ref_id)
            WHEN 'actividad'::text THEN ( SELECT a.situacion
               FROM es_activity a
              WHERE a.num_expediente = f.ref_id)
            WHEN 'expediente'::text THEN ( SELECT
                    CASE e.stage
                        WHEN 'PLANNING_WORKFLOW'::text THEN 'En preparación'::text
                        WHEN 'ADOPTION_WORKFLOW'::text THEN 'En adopción'::text
                        WHEN 'FEEDBACK_WORKFLOW'::text THEN 'Consulta abierta'::text
                        WHEN 'ADOPTED_WORKFLOW'::text THEN 'Adoptado'::text
                        ELSE initcap(replace(lower(e.stage), '_'::text, ' '::text))
                    END AS initcap
               FROM eu_initiatives e
              WHERE e.id::text = f.ref_id)
            WHEN 'procedimiento'::text THEN ( SELECT pr.current_stage_label
               FROM ep_procedures pr
              WHERE pr.process_id = f.ref_id)
            WHEN 'boe'::text THEN ( SELECT d.departamento
               FROM boe_documents d
              WHERE d.id = f.ref_id)
            WHEN 'diputado'::text THEN ( SELECT COALESCE(g.short_name, g.name) AS "coalesce"
               FROM deputies d
                 LEFT JOIN parliamentary_groups g ON g.id = d.parliamentary_group_id
              WHERE d.slug = f.ref_id)
            WHEN 'eurodiputado'::text THEN ( SELECT concat_ws(', '::text, m.political_group_code, m.country_code) AS concat_ws
               FROM eu_meps m
              WHERE m.slug = f.ref_id)
            WHEN 'comision'::text THEN 'Congreso de los Diputados'::text
            WHEN 'comision-eu'::text THEN 'Parlamento Europeo'::text
            WHEN 'grupo'::text THEN ( SELECT concat(( SELECT count(*) AS count
                       FROM deputies d
                      WHERE d.parliamentary_group_id = g.id AND d.active), ' diputados') AS concat
               FROM parliamentary_groups g
-- >>> 149 (era: sin «AND g.active»)
              WHERE g.slug = f.ref_id AND g.active)
-- <<< 149
            WHEN 'direccion'::text THEN 'Comisión Europea'::text
            WHEN 'cargo'::text THEN COALESCE(( SELECT NULLIF(gm.role, ''::text) AS "nullif"
               FROM government_members gm
              WHERE gm.slug = f.ref_id), ( SELECT o.ministry_name
               FROM government_officials o
              WHERE o.slug = f.ref_id))
            WHEN 'comisario'::text THEN ( SELECT c.portfolio_es
               FROM ec_commissioners c
              WHERE c.slug = f.ref_id)
            WHEN 'ccaa'::text THEN ( SELECT x.situacion
               FROM ccaa_expedientes x
              WHERE x.id = f.ref_id)
            WHEN 'licitacion'::text THEN ( SELECT
                    CASE c.estado
                        WHEN 'PUB'::text THEN 'En plazo'::text
                        WHEN 'competition'::text THEN 'En plazo'::text
                        WHEN 'PRE'::text THEN 'Anuncio previo'::text
                        WHEN 'planning'::text THEN 'Anuncio previo'::text
                        WHEN 'EV'::text THEN 'Pendiente de adjudicación'::text
                        WHEN 'ADJ'::text THEN 'Adjudicada'::text
                        WHEN 'result'::text THEN 'Adjudicada'::text
                        WHEN 'RES'::text THEN 'Resuelta'::text
                        WHEN 'ANUL'::text THEN 'Anulada'::text
                        ELSE NULL::text
                    END AS "case"
               FROM contratacion_expedientes c
              WHERE c.id = f.ref_id)
            WHEN 'consulta'::text THEN ( SELECT r.contexto
               FROM regulatorio_search r
              WHERE r.kind = 'consulta'::text AND r.ref_id = f.ref_id
             LIMIT 1)
            ELSE NULL::text
        END AS estado,
        CASE f.kind
            WHEN 'ley'::text THEN 'Congreso'::text
            WHEN 'actividad'::text THEN 'Congreso'::text
            WHEN 'diputado'::text THEN 'Congreso'::text
            WHEN 'comision'::text THEN 'Congreso'::text
            WHEN 'grupo'::text THEN 'Congreso'::text
            WHEN 'boe'::text THEN 'BOE'::text
            WHEN 'expediente'::text THEN 'Comisión Europea'::text
            WHEN 'direccion'::text THEN 'Comisión Europea'::text
            WHEN 'comisario'::text THEN 'Comisión Europea'::text
            WHEN 'procedimiento'::text THEN 'Parlamento Europeo'::text
            WHEN 'eurodiputado'::text THEN 'Parlamento Europeo'::text
            WHEN 'comision-eu'::text THEN 'Parlamento Europeo'::text
            WHEN 'cargo'::text THEN 'Gobierno'::text
            WHEN 'ccaa'::text THEN 'Parlamentos autonómicos'::text
            WHEN 'consulta'::text THEN 'Consultas públicas'::text
            WHEN 'licitacion'::text THEN 'Contratación pública'::text
            ELSE NULL::text
        END AS fuente,
    f.kind = ANY (ARRAY['diputado'::text, 'eurodiputado'::text, 'comision'::text, 'comision-eu'::text, 'grupo'::text, 'direccion'::text, 'cargo'::text, 'comisario'::text]) AS es_actor,
        CASE f.kind
            WHEN 'ley'::text THEN '/congreso/'::text || (( SELECT i.slug
               FROM es_initiatives i
              WHERE i.num_expediente = f.ref_id))
            WHEN 'actividad'::text THEN '/congreso/actividad/'::text || (( SELECT a.slug
               FROM es_activity a
              WHERE a.num_expediente = f.ref_id))
            WHEN 'expediente'::text THEN '/initiatives/'::text || (( SELECT e.slug
               FROM eu_initiatives e
              WHERE e.id::text = f.ref_id))
            WHEN 'procedimiento'::text THEN '/procedures/'::text || (( SELECT pr.slug
               FROM ep_procedures pr
              WHERE pr.process_id = f.ref_id))
            WHEN 'boe'::text THEN '/boe/'::text || (( SELECT d.slug
               FROM boe_documents d
              WHERE d.id = f.ref_id))
            WHEN 'diputado'::text THEN '/institutions/deputies/'::text || f.ref_id
            WHEN 'eurodiputado'::text THEN '/institutions/eu-parliament/'::text || f.ref_id
            WHEN 'comision'::text THEN '/institutions/comisiones/'::text || f.ref_id
            WHEN 'comision-eu'::text THEN '/institutions/eu-parliament/comisiones/'::text || f.ref_id
            WHEN 'grupo'::text THEN '/institutions/groups/'::text || f.ref_id
            WHEN 'direccion'::text THEN '/institutions/eu-commission/'::text || f.ref_id
            WHEN 'cargo'::text THEN '/institutions/ministries/'::text || f.ref_id
            WHEN 'comisario'::text THEN '/institutions/eu-commission/comisarios/'::text || f.ref_id
            WHEN 'ccaa'::text THEN '/parlamentos-autonomicos/'::text || (( SELECT x.slug
               FROM ccaa_expedientes x
              WHERE x.id = f.ref_id))
            WHEN 'consulta'::text THEN '/regulatorio/consultas/'::text || f.ref_id
            WHEN 'licitacion'::text THEN '/licitaciones/'::text || replace(f.ref_id, ':'::text, '/'::text)
            ELSE NULL::text
        END AS ruta,
        CASE f.kind
            WHEN 'ley'::text THEN ( SELECT NOT i.is_closed
               FROM es_initiatives i
              WHERE i.num_expediente = f.ref_id)
            WHEN 'actividad'::text THEN ( SELECT NOT a.is_closed
               FROM es_activity a
              WHERE a.num_expediente = f.ref_id)
            WHEN 'procedimiento'::text THEN ( SELECT NOT pr.is_closed
               FROM ep_procedures pr
              WHERE pr.process_id = f.ref_id)
            WHEN 'boe'::text THEN ( SELECT NOT d.derogado
               FROM boe_documents d
              WHERE d.id = f.ref_id)
            WHEN 'ccaa'::text THEN ( SELECT NOT x.is_closed
               FROM ccaa_expedientes x
              WHERE x.id = f.ref_id)
            WHEN 'licitacion'::text THEN COALESCE(( SELECT (c.estado = ANY (ARRAY['PUB'::text, 'PRE'::text, 'EV'::text, 'competition'::text, 'planning'::text])) AND NOT c.eliminado
               FROM contratacion_expedientes c
              WHERE c.id = f.ref_id), false)
            WHEN 'consulta'::text THEN COALESCE(( SELECT r.activo
               FROM regulatorio_search r
              WHERE r.kind = 'consulta'::text AND r.ref_id = f.ref_id
             LIMIT 1), true)
            ELSE true
        END AS activo,
        CASE f.kind
            WHEN 'diputado'::text THEN ( SELECT d.photo_url
               FROM deputies d
              WHERE d.slug = f.ref_id)
            WHEN 'eurodiputado'::text THEN ( SELECT m.photo_url
               FROM eu_meps m
              WHERE m.slug = f.ref_id)
            WHEN 'comisario'::text THEN ( SELECT c.photo_url
               FROM ec_commissioners c
              WHERE c.slug = f.ref_id)
            WHEN 'cargo'::text THEN ( SELECT gm.photo_url
               FROM government_members gm
              WHERE gm.slug = f.ref_id)
            ELSE NULL::text
        END AS foto,
    ue.event_type AS ultimo_tipo,
    ue.detail AS ultimo_detalle
   FROM follows f
     LEFT JOIN projects p ON p.id = f.project_id
     LEFT JOIN LATERAL ( SELECT e.occurred_at,
            e.event_type,
            e.detail
           FROM follow_events e
          WHERE e.kind = f.kind AND e.ref_id = f.ref_id
          ORDER BY e.occurred_at DESC
         LIMIT 1) ue ON true;

-- ---------------------------------------------------------------------
-- search_index (buscador general)
-- ---------------------------------------------------------------------
create or replace view public.search_index as
 SELECT r.kind,
    r.ref_id,
    r.titulo,
    r.contexto,
    'Normativa'::text AS grupo,
    10 AS grupo_orden,
    r.ruta,
    r.fecha,
    COALESCE(r.activo, true) AS activo,
    NULL::text AS siglas,
    NULL::text AS imagen
   FROM regulatorio_search r
UNION ALL
 SELECT 'diputado'::text AS kind,
    d.slug AS ref_id,
    nombre_al_derecho(d.full_name) AS titulo,
    NULLIF(d.constituency, ''::text) AS contexto,
    'Personas'::text AS grupo,
    20 AS grupo_orden,
    '/institutions/deputies/'::text || d.slug AS ruta,
    NULL::date AS fecha,
    true AS activo,
    NULL::text AS siglas,
    d.photo_url AS imagen
   FROM deputies d
  WHERE d.active IS TRUE AND d.slug IS NOT NULL
UNION ALL
 SELECT 'miembro-gobierno'::text AS kind,
    g.slug AS ref_id,
    nombre_al_derecho(g.full_name) AS titulo,
    NULLIF(concat_ws(', '::text, g.role, g.ministry_name), ''::text) AS contexto,
    'Personas'::text AS grupo,
    20 AS grupo_orden,
    '/institutions/ministries/'::text || g.slug AS ruta,
    NULL::date AS fecha,
    true AS activo,
    NULL::text AS siglas,
    g.photo_url AS imagen
   FROM government_members g
  WHERE g.active IS TRUE AND g.slug IS NOT NULL
UNION ALL
 SELECT 'alto-cargo'::text AS kind,
    o.slug AS ref_id,
    nombre_al_derecho(o.full_name) AS titulo,
    NULLIF(concat_ws(', '::text, o.role, o.ministry_name), ''::text) AS contexto,
    'Personas'::text AS grupo,
    20 AS grupo_orden,
    '/institutions/ministries/persona/'::text || o.slug AS ruta,
    NULL::date AS fecha,
    true AS activo,
    NULL::text AS siglas,
    NULL::text AS imagen
   FROM government_officials o
  WHERE o.active IS TRUE AND o.slug IS NOT NULL
UNION ALL
 SELECT 'eurodiputado'::text AS kind,
    m.slug AS ref_id,
    nombre_al_derecho(m.full_name) AS titulo,
    NULLIF(concat_ws(', '::text, m.national_party, m.political_group_code, m.country_code), ''::text) AS contexto,
    'Personas'::text AS grupo,
    20 AS grupo_orden,
    '/institutions/eu-parliament/'::text || m.slug AS ruta,
    NULL::date AS fecha,
    true AS activo,
    NULL::text AS siglas,
    m.photo_url AS imagen
   FROM eu_meps_directory m
  WHERE m.slug IS NOT NULL
UNION ALL
 SELECT 'comisario'::text AS kind,
    c.slug AS ref_id,
    nombre_al_derecho(c.full_name) AS titulo,
    NULLIF(concat_ws(', '::text, c.portfolio_es, c.country_name), ''::text) AS contexto,
    'Personas'::text AS grupo,
    20 AS grupo_orden,
    '/institutions/eu-commission/comisarios/'::text || c.slug AS ruta,
    NULL::date AS fecha,
    true AS activo,
    NULL::text AS siglas,
    c.photo_url AS imagen
   FROM ec_commissioners c
  WHERE c.active IS TRUE AND c.slug IS NOT NULL
UNION ALL
 SELECT 'persona-comision-ue'::text AS kind,
    p.id::text AS ref_id,
    nombre_al_derecho(p.full_name) AS titulo,
    NULLIF(concat_ws(', '::text, p.role, p.body_name), ''::text) AS contexto,
    'Personas'::text AS grupo,
    20 AS grupo_orden,
    '/institutions/eu-commission/'::text || p.body_code AS ruta,
    NULL::date AS fecha,
    true AS activo,
    NULL::text AS siglas,
    NULL::text AS imagen
   FROM ec_people_directory p
  WHERE p.body_code IS NOT NULL
UNION ALL
 SELECT 'organismo'::text AS kind,
    u.dir3_code AS ref_id,
    u.nombre AS titulo,
    NULLIF(concat_ws(', '::text, u.categoria, u.raiz_nombre), ''::text) AS contexto,
    'Organismos'::text AS grupo,
    30 AS grupo_orden,
    '/institutions/organismos/'::text || u.dir3_code AS ruta,
    NULL::date AS fecha,
    true AS activo,
    siglas(u.nombre) AS siglas,
    NULL::text AS imagen
   FROM age_units u
  WHERE u.dir3_code IS NOT NULL
UNION ALL
 SELECT 'direccion-general-ue'::text AS kind,
    b.code AS ref_id,
    b.name AS titulo,
    'Comisión Europea'::text AS contexto,
    'Organismos'::text AS grupo,
    30 AS grupo_orden,
    '/institutions/eu-commission/'::text || b.code AS ruta,
    NULL::date AS fecha,
    true AS activo,
    b.code AS siglas,
    NULL::text AS imagen
   FROM ec_bodies_directory b
  WHERE b.code IS NOT NULL
UNION ALL
 SELECT 'comision'::text AS kind,
    k.slug AS ref_id,
    k.name AS titulo,
    'Congreso de los Diputados'::text AS contexto,
    'Comisiones y grupos'::text AS grupo,
    40 AS grupo_orden,
    '/institutions/comisiones/'::text || k.slug AS ruta,
    NULL::date AS fecha,
    true AS activo,
    siglas(k.name) AS siglas,
    NULL::text AS imagen
   FROM es_committees_directory k
-- >>> 149 (era: sin «AND k.vigente»)
  WHERE k.slug IS NOT NULL AND k.vigente
-- <<< 149
UNION ALL
 SELECT 'comision-ue'::text AS kind,
    e.code AS ref_id,
    e.name AS titulo,
    NULLIF(e.short_name_es, ''::text) AS contexto,
    'Comisiones y grupos'::text AS grupo,
    40 AS grupo_orden,
    '/institutions/eu-parliament/comisiones/'::text || e.code AS ruta,
    NULL::date AS fecha,
    true AS activo,
    e.code AS siglas,
    NULL::text AS imagen
   FROM eu_committees_directory e
  WHERE e.code IS NOT NULL
UNION ALL
 SELECT 'grupo-parlamentario'::text AS kind,
    gp.slug AS ref_id,
    gp.name AS titulo,
    NULLIF(concat_ws(', '::text, gp.short_name, gp.n_diputados || ' diputados'::text), ''::text) AS contexto,
    'Comisiones y grupos'::text AS grupo,
    40 AS grupo_orden,
    '/institutions/groups/'::text || gp.slug AS ruta,
    NULL::date AS fecha,
    true AS activo,
    gp.short_name AS siglas,
    NULL::text AS imagen
   FROM group_profile gp
  WHERE gp.slug IS NOT NULL
UNION ALL
 SELECT 'organizacion'::text AS kind,
    org.slug AS ref_id,
    org.name AS titulo,
    NULLIF(concat_ws(', '::text, org.org_type, org.sector, org.location), ''::text) AS contexto,
    'Organizaciones'::text AS grupo,
    50 AS grupo_orden,
    '/organizations/'::text || org.slug AS ruta,
    NULL::date AS fecha,
    true AS activo,
    siglas(org.name) AS siglas,
    org.logo_url AS imagen
   FROM organizations org
  WHERE org.slug IS NOT NULL
UNION ALL
 SELECT 'oferta'::text AS kind,
    j.id::text AS ref_id,
    j.title AS titulo,
    NULLIF(concat_ws(', '::text, j.area, j.location), ''::text) AS contexto,
    'Ofertas'::text AS grupo,
    60 AS grupo_orden,
    '/empleo/'::text || j.id AS ruta,
    NULL::date AS fecha,
    true AS activo,
    NULL::text AS siglas,
    NULL::text AS imagen
   FROM jobs j
  WHERE j.status = 'activa'::job_status
UNION ALL
 SELECT 'asesor-parlamentario'::text AS kind,
    ps.slug AS ref_id,
    ps.full_name AS titulo,
    NULLIF(concat_ws(', '::text, ps.categoria, COALESCE(gp.name, c.name, NULLIF(ps.organo, ''::text))), ''::text) AS contexto,
    'Personas'::text AS grupo,
    20 AS grupo_orden,
        CASE
            WHEN gp.slug IS NOT NULL THEN ('/institutions/groups/'::text || gp.slug) || '?tab=equipo'::text
            WHEN c.slug IS NOT NULL THEN '/institutions/comisiones/'::text || c.slug
            WHEN ps.ambito = 'comision'::text THEN '/institutions/comisiones'::text
            ELSE '/institutions/organos-gobierno'::text
        END AS ruta,
    NULL::date AS fecha,
    true AS activo,
    NULL::text AS siglas,
    NULL::text AS imagen
   FROM parliamentary_staff ps
     LEFT JOIN parliamentary_groups gp ON gp.id = ps.parliamentary_group_id
     LEFT JOIN es_committees c ON c.id = ps.committee_id
  WHERE ps.active AND NOT ps.objecion AND ps.slug IS NOT NULL;

-- ---------------------------------------------------------------------
-- actor_search (buscador de actores de los proyectos)
-- ---------------------------------------------------------------------
create or replace view public.actor_search as
 SELECT 'diputado'::text AS kind,
    d.slug AS ref_id,
    d.full_name AS nombre,
    NULLIF(concat_ws(', '::text, 'Diputado', d.constituency), ''::text) AS detalle,
    d.photo_url AS imagen,
    'persona'::text AS familia,
    1 AS orden_tipo
   FROM deputies d
  WHERE d.slug IS NOT NULL AND d.full_name IS NOT NULL AND COALESCE(d.active, true)
UNION ALL
 SELECT 'eurodiputado'::text AS kind,
    m.slug AS ref_id,
    m.full_name AS nombre,
    NULLIF(concat_ws(', '::text, m.political_group_code, m.national_party), ''::text) AS detalle,
    m.photo_url AS imagen,
    'persona'::text AS familia,
    2 AS orden_tipo
   FROM eu_meps_directory m
  WHERE m.slug IS NOT NULL AND m.full_name IS NOT NULL
UNION ALL
 SELECT 'comisario'::text AS kind,
    c.slug AS ref_id,
    c.full_name AS nombre,
    c.portfolio_es AS detalle,
    c.photo_url AS imagen,
    'persona'::text AS familia,
    3 AS orden_tipo
   FROM ec_commissioners c
  WHERE c.slug IS NOT NULL AND c.full_name IS NOT NULL AND COALESCE(c.active, true)
UNION ALL
 SELECT 'cargo'::text AS kind,
    p.slug AS ref_id,
    p.full_name AS nombre,
    NULLIF(concat_ws(', '::text, p.role, p.body_name), ''::text) AS detalle,
    NULL::text AS imagen,
    'persona'::text AS familia,
    4 AS orden_tipo
   FROM ec_people_directory p
  WHERE p.slug IS NOT NULL AND p.full_name IS NOT NULL
UNION ALL
 SELECT 'cargo'::text AS kind,
    g.slug AS ref_id,
    g.full_name AS nombre,
    NULLIF(concat_ws(', '::text, g.role, g.ministry_name), ''::text) AS detalle,
    g.photo_url AS imagen,
    'persona'::text AS familia,
    4 AS orden_tipo
   FROM government_members g
  WHERE g.slug IS NOT NULL AND g.full_name IS NOT NULL AND g.full_name <> 'Gobierno'::text
UNION ALL
 SELECT 'cargo'::text AS kind,
    o.slug AS ref_id,
    o.full_name AS nombre,
    NULLIF(concat_ws(', '::text, o.role, COALESCE(u.nombre, o.unit_name, o.ministry_name)), ''::text) AS detalle,
    NULL::text AS imagen,
    'persona'::text AS familia,
    4 AS orden_tipo
   FROM government_officials o
     LEFT JOIN age_units u ON u.dir3_code = o.dir3_code
  WHERE o.slug IS NOT NULL AND o.full_name IS NOT NULL AND o.active AND COALESCE(u.nivel::integer, 9) > 1
UNION ALL
 SELECT 'comision'::text AS kind,
    k.slug AS ref_id,
    k.name AS nombre,
    NULLIF(concat_ws(', '::text, 'Congreso', k.tipo_label), ''::text) AS detalle,
    NULL::text AS imagen,
    'institucion'::text AS familia,
    5 AS orden_tipo
   FROM es_committees_directory k
-- >>> 149 (era: sin «AND k.vigente»)
  WHERE k.slug IS NOT NULL AND k.name IS NOT NULL AND k.vigente
-- <<< 149
UNION ALL
 SELECT 'comision-eu'::text AS kind,
    e.code AS ref_id,
    COALESCE(e.short_name_es, e.name) AS nombre,
    'Parlamento Europeo'::text AS detalle,
    NULL::text AS imagen,
    'institucion'::text AS familia,
    6 AS orden_tipo
   FROM eu_committees_directory e
  WHERE e.code IS NOT NULL AND COALESCE(e.short_name_es, e.name) IS NOT NULL
UNION ALL
 SELECT 'grupo'::text AS kind,
    gp.slug AS ref_id,
    gp.name AS nombre,
    'Grupo parlamentario del Congreso'::text AS detalle,
    NULL::text AS imagen,
    'institucion'::text AS familia,
    7 AS orden_tipo
   FROM group_profile gp
  WHERE gp.slug IS NOT NULL AND gp.name IS NOT NULL
UNION ALL
 SELECT 'direccion'::text AS kind,
    dg.code AS ref_id,
    COALESCE(dg.name_es, dg.name_en) AS nombre,
    NULLIF(concat_ws(', '::text, 'Comisión Europea', dg.cartera), ''::text) AS detalle,
    NULL::text AS imagen,
    'institucion'::text AS familia,
    8 AS orden_tipo
   FROM ec_dg_profile dg
  WHERE dg.code IS NOT NULL AND COALESCE(dg.name_es, dg.name_en) IS NOT NULL
UNION ALL
 SELECT 'unidad-age'::text AS kind,
    au.dir3_code AS ref_id,
    au.nombre,
    NULLIF(
        CASE
            WHEN au.nivel = 1 THEN 'Administración General del Estado'::text
            WHEN sup.nombre IS NOT NULL AND sup.nombre <> au.raiz_nombre THEN concat_ws(', '::text, sup.nombre, au.raiz_nombre)
            ELSE au.raiz_nombre
        END, ''::text) AS detalle,
    NULL::text AS imagen,
    'institucion'::text AS familia,
    10 AS orden_tipo
   FROM age_units au
     LEFT JOIN age_units sup ON sup.dir3_code = au.superior_code
  WHERE au.activo AND (au.categoria = ANY (ARRAY['ministerio'::text, 'secretaria_estado'::text, 'secretaria_general'::text, 'subsecretaria'::text, 'direccion_general'::text, 'gabinete'::text, 'organismo_autonomo'::text, 'agencia_estatal'::text, 'entidad_derecho_publico'::text, 'entidad_gestora'::text])) AND au.nombre !~* '^(jefatura local|jefatura provincial|delegaci[oó]n provincial|direcci[oó]n provincial|oficinas delegadas)'::text AND au.nombre !~* '^(archivo|referencia|proceso t[eé]cnico|dif ge|residencia|oficina de prensa|asesor[ií]a jur[ií]dica|asuntos jur[ií]dicos)$'::text
UNION ALL
 SELECT 'organizacion'::text AS kind,
    o.slug AS ref_id,
    o.name AS nombre,
    NULLIF(o.sector::text, ''::text) AS detalle,
    o.logo_url AS imagen,
    'organizacion'::text AS familia,
    9 AS orden_tipo
   FROM organizations o
  WHERE o.slug IS NOT NULL AND o.name IS NOT NULL
UNION ALL
 SELECT 'asesor'::text AS kind,
    ps.slug AS ref_id,
    ps.full_name AS nombre,
    NULLIF(concat_ws(', '::text, ps.categoria, COALESCE(gp.name, c.name, NULLIF(ps.organo, ''::text))), ''::text) AS detalle,
    NULL::text AS imagen,
    'persona'::text AS familia,
    4 AS orden_tipo
   FROM parliamentary_staff ps
     LEFT JOIN parliamentary_groups gp ON gp.id = ps.parliamentary_group_id
     LEFT JOIN es_committees c ON c.id = ps.committee_id
  WHERE ps.active AND NOT ps.objecion AND ps.slug IS NOT NULL;

commit;

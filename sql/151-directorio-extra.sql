-- 151 · Todo lo que sabemos de cada persona, en el buscador (18-12-2026)
--
-- Había datos que el buscador no veía: comisiones (Congreso, parlamentos
-- autonómicos y Parlamento Europeo), partido de los eurodiputados, sector de
-- las patronales, tipo de medio, comunidad autónoma. Y nombres guardados de
-- otra forma: «Valencia» + «Diputaciones Provinciales», «D.G. de…», «Energía»
-- en vez de «Comisión Europea». Todo va a directorio_extra_mat, al lado de
-- directorio_pro_mat y con los mismos ids, y contactos_filtrados mira las dos.

-- 1. Los comisarios y sus gabinetes no tenían ni institución ni cargo.
do $$
declare
  v_def text := pg_get_viewdef('public.directorio_pro'::regclass);
  v_ini int := strpos(v_def, '''ue-ejecutivo:''::text');
  v_resto text := substr(v_def, v_ini);
  v_fin int := strpos(v_resto, 'WHERE p.active') + length('WHERE p.active') - 1;
  v_bloque text := left(v_resto, v_fin);
  v_nuevo text := v_bloque;
  v_cargo text := 'COALESCE(p.role, ( SELECT CASE WHEN ec.rank = ''presidenta'' THEN ''Presidenta de la Comisión Europea'' WHEN ec.rank = ''alta_representante'' THEN ec.portfolio_es WHEN ec.rank = ''vicepresidenta_ejecutiva'' THEN ''Vicepresidenta ejecutiva y comisaria europea de '' || ec.portfolio_es WHEN ec.rank = ''vicepresidente_ejecutivo'' THEN ''Vicepresidente ejecutivo y comisario europeo de '' || ec.portfolio_es WHEN ec.rank = ''comisaria'' THEN ''Comisaria europea de '' || ec.portfolio_es ELSE ''Comisario europeo de '' || ec.portfolio_es END FROM ec_commissioners ec WHERE p.level = ''comisario'' AND ec.active AND unaccent(lower(ec.full_name)) = unaccent(lower(p.full_name)) LIMIT 1))';
  v_cambio text[];
begin
  if strpos(v_bloque, 'ec_commissioners') = 0 then
    foreach v_cambio slice 1 in array array[
      ['COALESCE(b.name_es, b.name_en, p.body_code) AS institucion', 'COALESCE(b.name_es, b.name_en, p.body_code, ''Comisión Europea''::text) AS institucion'],
      ['p.role AS cargo,', v_cargo || ' AS cargo,'],
      ['WHEN (p.level = ''dg''::text) THEN ''alta_direccion''::text', 'WHEN (p.level = ANY (ARRAY[''dg''::text, ''comisario''::text])) THEN ''alta_direccion''::text']
    ] loop
      if v_ini = 0 or (length(v_nuevo) - length(replace(v_nuevo, v_cambio[1], ''))) <> length(v_cambio[1]) then
        raise exception 'La vista no está como se esperaba: %', v_cambio[1];
      end if;
      v_nuevo := replace(v_nuevo, v_cambio[1], v_cambio[2]);
    end loop;
    execute 'create or replace view public.directorio_pro as ' || left(v_def, v_ini - 1) || v_nuevo || substr(v_resto, v_fin + 1);
  end if;
end $$;

-- 2. Lo que se sabe de más. cargo_extra: lo que es, aunque su cargo diga otra
--    cosa («Vicepresidente de la Comisión…» es diputado). sitio: otros nombres
--    de su institución o unidad, sector y comunidad. relaciones: «papel@órgano».
create materialized view if not exists public.directorio_extra_mat as
with comunidades(clave, nombres) as (values
  ('almeria','andalucia'),('cadiz','andalucia'),('cordoba','andalucia'),('granada','andalucia'),('huelva','andalucia'),('jaen','andalucia'),('malaga','andalucia'),('sevilla','andalucia'),
  ('huesca','aragon'),('teruel','aragon'),('zaragoza','aragon'),('asturias','asturias'),('balear','baleares | comunidad islas baleares | comunidad illes balears'),('cantabria','cantabria'),
  ('palmas','canarias'),('tenerife','canarias'),
  ('avila','castilla y leon'),('burgos','castilla y leon'),('leon','castilla y leon'),('palencia','castilla y leon'),('salamanca','castilla y leon'),('segovia','castilla y leon'),('soria','castilla y leon'),('valladolid','castilla y leon'),('zamora','castilla y leon'),
  ('albacete','castilla-la mancha'),('ciudad real','castilla-la mancha'),('cuenca','castilla-la mancha'),('guadalajara','castilla-la mancha'),('toledo','castilla-la mancha'),
  ('barcelona','cataluna | comunidad catalunya'),('girona','cataluna | comunidad catalunya'),('lleida','cataluna | comunidad catalunya'),('tarragona','cataluna | comunidad catalunya'),
  ('alicante','valenciana | comunidad comunidad valenciana | comunidad comunitat valenciana'),('castellon','valenciana | comunidad comunidad valenciana | comunidad comunitat valenciana'),('valencia','valenciana | comunidad comunidad valenciana | comunidad comunitat valenciana'),
  ('badajoz','extremadura'),('caceres','extremadura'),('coruna','galicia'),('lugo','galicia'),('ourense','galicia'),('pontevedra','galicia'),
  ('madrid','madrid | comunidad de madrid'),('murcia','murcia | comunidad region de murcia'),('navarra','navarra'),('rioja','la rioja'),
  ('alava','pais vasco | comunidad euskadi'),('araba','pais vasco | comunidad euskadi'),('bizkaia','pais vasco | comunidad euskadi'),('gipuzkoa','pais vasco | comunidad euskadi'),
  ('ceuta','ceuta'),('melilla','melilla')
), municipios(clave, nombres) as (values
  ('almeria','almeria|el ejido|roquetas de mar'),
  ('cadiz','algeciras|cadiz|chiclana de la frontera|el puerto de santa maria|jerez de la frontera|la linea de la concepcion|san fernando|sanlucar de barrameda'),
  ('cordoba','cordoba'),
  ('granada','granada|motril'),
  ('huelva','huelva'),
  ('jaen','jaen|linares'),
  ('malaga','benalmadena|estepona|fuengirola|malaga|marbella|mijas|torremolinos|velez-malaga'),
  ('sevilla','alcala de guadaira|dos hermanas|sevilla|utrera'),
  ('huesca','huesca'),
  ('teruel','teruel'),
  ('zaragoza','zaragoza'),
  ('asturias','aviles|gijon|oviedo|siero'),
  ('balear','palma|eivissa|ibiza|formentera|mallorca|menorca'),
  ('palmas','arrecife|las palmas de gran canaria|san bartolome de tirajana|santa lucia de tirajana|telde|fuerteventura|gran canaria|lanzarote'),
  ('tenerife','hierro|arona|san cristobal de la laguna|santa cruz de tenerife|el hierro|la gomera|la palma|tenerife'),
  ('cantabria','santander|torrelavega'),
  ('avila','avila'),
  ('burgos','burgos'),
  ('leon','leon|ponferrada'),
  ('palencia','palencia'),
  ('salamanca','salamanca'),
  ('segovia','segovia'),
  ('soria','soria'),
  ('valladolid','valladolid'),
  ('zamora','zamora'),
  ('albacete','albacete'),
  ('ciudad real','ciudad real'),
  ('cuenca','cuenca'),
  ('guadalajara','guadalajara'),
  ('toledo','toledo|talavera de la reina'),
  ('barcelona','badalona|barcelona|castelldefels|cerdanyola del valles|cornella de llobregat|el prat de llobregat|granollers|l''hospitalet de llobregat|manresa|mataro|mollet del valles|rubi|sabadell|sant boi de llobregat|sant cugat del valles|santa coloma de gramenet|terrassa|viladecans|vilanova i la geltru'),
  ('girona','girona'),
  ('lleida','lleida'),
  ('tarragona','reus|tarragona'),
  ('alicante','alcoy|alicante|benidorm|elche|elda|orihuela|san vicente de raspeig|torrevieja'),
  ('castellon','castellon de la plana|castellon|vila-real'),
  ('valencia','gandia|paterna|sagunto|torrent|valencia'),
  ('badajoz','badajoz|merida'),
  ('caceres','caceres'),
  ('coruna','a coruna|ferrol|santiago de compostela'),
  ('lugo','lugo'),
  ('ourense','ourense'),
  ('pontevedra','pontevedra|vigo'),
  ('madrid','alcala de henares|alcobendas|alcorcon|aranjuez|arganda del rey|boadilla del monte|collado villalba|coslada|fuenlabrada|getafe|las rozas de madrid|leganes|madrid|majadahonda|mostoles|parla|pinto|pozuelo de alarcon|rivas vaciamadrid|san sebastian de los reyes|torrejon de ardoz|valdemoro'),
  ('murcia','cartagena|lorca|molina de segura|murcia'),
  ('navarra','pamplona'),
  ('rioja','logrono'),
  ('alava','alava|araba|vitoria-gasteiz'),
  ('bizkaia','barakaldo|bilbao|bizkaia|getxo'),
  ('gipuzkoa','donostia|gipuzkoa|irun'),
  ('ceuta','ceuta'),
  ('melilla','melilla')
), regiones(texto, clave) as (values ('andalucia','sevilla'),('andaluz','sevilla'),('vasca','bizkaia'),('ararteko','bizkaia'),('aragon','huesca'),('asturias','asturias'),('balear','balear'),('canarias','tenerife'),('cantabria','cantabria'),('castilla-la mancha','toledo'),('castilla y leon','soria'),('catalu','girona'),('valencian','valencia'),('extremadura','caceres'),('galicia','lugo'),('madrid','madrid'),('navarra','navarra'),('vasco','bizkaia'),('rioja','rioja'),('murcia','murcia')
), sitio as (
  -- Ayuntamientos, diputaciones y cabildos: su provincia y su comunidad
  select d.id, 'comunidad ' || m.clave || ' | comunidad ' || c.nombres as texto
    from directorio_pro_mat d
    join municipios m on regexp_replace(translate(trim(split_part(d.institucion_norm, '/', 1)), '’´', ''''''), '^(ayuntamiento|ajuntament|cabildo insular|cabildo|consell insular|consejo insular|diputacion provincial|diputacion foral|diputacion|juntas generales) (de |del |d'')', '') = any(string_to_array(m.nombres, '|'))
    join comunidades c on c.clave = m.clave
   where d.tipo_institucion = 'local'
  union all
  -- Gobiernos e instituciones autonómicas: por su nombre
  select d.id, 'comunidad ' || c.nombres
    from directorio_pro_mat d join regiones r on d.institucion_norm like '%' || r.texto || '%' join comunidades c on c.clave = r.clave
   where d.tipo_institucion = 'autonómico' and d.provincia is null
  union all
  select d.id, case
      when d.unidad_norm ~ '^d\.? ?g\.? ' then regexp_replace(d.unidad_norm, '^d\.? ?g\.? ', 'direccion general ')
      when d.unidad_norm ~ '^s\. ?gral\.? ' then regexp_replace(d.unidad_norm, '^s\. ?gral\.? ', 'secretaria general ')
      when d.unidad_norm ~ '^s\.? ?g\.? ' then regexp_replace(d.unidad_norm, '^s\.? ?g\.? ', 'subdireccion general ')
      when d.unidad_norm ~ '^s\. de e\. ' then regexp_replace(d.unidad_norm, '^s\. de e\. ', 'secretaria de estado ')
    end as texto
    from directorio_pro_mat d
   where d.id like 'es-ejecutivo:%' and d.unidad_norm ~ '^(d\.? ?g\.?|s\. ?gral\.?|s\.? ?g\.?|s\. de e\.) '
  union all
  select d.id, 'comunidad ' || c.nombres from directorio_pro_mat d join comunidades c on d.provincia_norm like '%' || c.clave || '%'
  union all
  select 'ue-ejecutivo:' || p.id, concat_ws(' | ', 'comision europea', case when b.code is not null then 'direccion general de ' || coalesce(b.name_es, b.name_en) || ' | dg ' || regexp_replace(b.code, '^DG ', '') end, p.cabinet)
    from ec_people p left join ec_bodies b on b.code = p.body_code where p.active
  union all
  select 'agenda:' || c.id, (
      select string_agg(t || ' ' || trim(x), ' | ')
        from regexp_split_to_table(e.organizacion, '/') x,
             unnest(case when coalesce(e.unidad, e.grupo) ~* '^ayuntamiento' then array['ayuntamiento de','ajuntament de','concello de']
                         when coalesce(e.unidad, e.grupo) ~* '^diputaciones prov' then array['diputacion de','diputacion provincial de','diputacio de','deputacion de']
                         when coalesce(e.unidad, e.grupo) ~* '^diputaciones for' then array['diputacion foral de','diputacion de']
                         when coalesce(e.unidad, e.grupo) ~* '^cabildo' then array['cabildo de','cabildo insular de']
                         when coalesce(e.unidad, e.grupo) ~* '^consejos ins' then array['consejo insular de','consell insular de','consell de'] end) t)
    from directorio_contactos c join directorio_entidades e on e.id = c.entidad_id
   where c.activo and e.activo and e.categoria = 'local'
  union all
  select 'agenda:' || c.id, case when c.cargo ~* 'subdeleg' then 'sub' else '' end || 'delegacion del gobierno en ' || e.organizacion
    from directorio_contactos c join directorio_entidades e on e.id = c.entidad_id
   where c.activo and e.activo and e.categoria = 'delegacion_gobierno'
  union all
  select 'agenda:' || c.id, nullif(concat_ws(' | ', case when e.categoria = 'patronal' then 'sector ' || e.subcategoria else e.subcategoria end, e.grupo, 'comunidad ' || e.ccaa), '')
    from directorio_contactos c join directorio_entidades e on e.id = c.entidad_id
   where c.activo and e.activo and e.categoria <> 'local'
  union all
  select 'ue-legislativo:' || m.id, 'partido ' || v.national_party
    from eu_meps m join eu_meps_directory v on v.id = m.id where m.active
), papeles as (
  select 'es-legislativo:' || m.deputy_id as id,
         case when m.cargo ~* '^president' then 'presidencia' when m.cargo ~* '^vicepres' then 'vicepresidencia' when m.cargo ~* '^secretari' then 'secretaria'
              when m.cargo ~* '^portavoces adj' then 'portavoz_adjunto' when m.cargo ~* '^portav' then 'portavoz' when m.cargo ~* 'suplent|sustitut' then 'suplente' else 'miembro' end
         || '@' || c.name as r
    from es_committee_members m join es_committees c on c.id = m.committee_id join deputies d on d.id = m.deputy_id and d.active
   where m.fecha_baja is null and m.cargo !~* '^letrad'
  union
  select 'ccaa-legislativo:' || c.diputado_id,
         case when c.cargo_norm in ('presidencia','vicepresidencia','secretaria','portavoz','portavoz_adjunto','suplente') then c.cargo_norm else 'miembro' end || '@' || coalesce(m.nombre, c.organo)
    from ccaa_cargos c join ccaa_diputados d on d.id = c.diputado_id and d.activo left join ccaa_comisiones m on m.id = c.comision_id
   where c.activo and coalesce(m.nombre, c.organo) is not null
  union
  select 'ue-legislativo:' || mm.mep_id,
         case when mm.role in ('CHAIR','CHAIR_CO','PRESIDENT') then 'presidencia' when mm.role in ('CHAIR_VICE','PRESIDENT_VICE') then 'vicepresidencia' when mm.role = 'MEMBER_SUBSTITUTE' then 'suplente' else 'miembro' end
         || '@' || coalesce(b.name_es, b.name_en) || ' (' || coalesce(b.code, '') || ')'
    from eu_mep_memberships mm join eu_bodies b on b.id = mm.body_id join eu_meps e on e.id = mm.mep_id and e.active
   where mm.is_current and mm.classification ~ '^(COMMITTEE|DELEGATION|GOVERNING)'
), s as (
  select id, string_agg(distinct unaccent(lower(texto)), ' | ') as sitio from sitio where texto is not null group by id
), r as (
  select id, array_agg(distinct unaccent(lower(r))) as relaciones from papeles where r is not null group by id
)
select d.id,
       case when d.id like 'ccaa-legislativo:castillayleon:%' then 'procurador procuradora diputado diputada'
            when d.id like 'ccaa-legislativo:senado:%' then 'senador senadora'
            when d.id like 'ccaa-legislativo:%' or d.id like 'es-legislativo:%' then 'diputado diputada'
            when d.id like 'ue-legislativo:%' then 'eurodiputado eurodiputada diputado europeo diputada europea'
            else '' end as cargo_extra,
       coalesce(s.sitio, '') as sitio,
       coalesce(r.relaciones, '{}') as relaciones
  from directorio_pro_mat d left join s on s.id = d.id left join r on r.id = d.id
 where s.id is not null or r.id is not null or d.id ~ '^(ccaa|es|ue)-legislativo:';

create unique index if not exists directorio_extra_mat_id on public.directorio_extra_mat (id);
revoke all on public.directorio_extra_mat from public, anon, authenticated;
grant select on public.directorio_extra_mat to service_role;
analyze public.directorio_extra_mat;

-- 3. Se refresca con la otra. Si esta falla, la principal se refresca igual.
create or replace function public.refrescar_directorio_pro()
 returns void language plpgsql security definer
 set search_path to 'public' set work_mem to '64MB' set statement_timeout to '120s'
as $function$
begin
  refresh materialized view concurrently public.directorio_pro_mat;
  analyze public.directorio_pro_mat;
  perform directorio_pro_bloques_guardar();
  begin
    refresh materialized view concurrently public.directorio_extra_mat;
  exception when others then
    raise warning 'directorio_extra_mat: %', sqlerrm;
  end;
end;
$function$;

-- 4. La búsqueda mira también lo de más. Filtros nuevos: comisiones (basta una)
--    y cargos_comision (presidencia, vicepresidencia, secretaria, portavoz,
--    portavoz_adjunto, suplente, miembro).
create or replace function public.contactos_filtrados(p_filtros jsonb)
 returns setof directorio_pro language plpgsql stable security definer
 set search_path to 'public'
as $function$
declare
  f jsonb := coalesce(p_filtros, '{}'::jsonb);
  v_terminos text[] := array(select unaccent(lower(x)) from jsonb_array_elements_text(coalesce(f->'terminos', '[]')) x where trim(x) <> '');
  v_cargos text[] := array(select unaccent(lower(x)) from jsonb_array_elements_text(coalesce(f->'cargos', '[]')) x where trim(x) <> '');
  v_cargos_ex text[] := array(select x from jsonb_array_elements_text(coalesce(f->'cargos_exactos', '[]')) x where trim(x) <> '');
  v_insts text[] := array(select unaccent(lower(x)) from jsonb_array_elements_text(coalesce(f->'instituciones', '[]')) x where trim(x) <> '');
  v_unids text[] := array(select unaccent(lower(x)) from jsonb_array_elements_text(coalesce(f->'unidades', '[]')) x where trim(x) <> '');
  v_coms text[] := array(select unaccent(lower(x)) from jsonb_array_elements_text(coalesce(f->'comisiones', '[]')) x where trim(x) <> '');
  v_papeles text[] := array(select lower(x) from jsonb_array_elements_text(coalesce(f->'cargos_comision', '[]')) x where trim(x) <> '');
  v_tipos text[] := array(select x from jsonb_array_elements_text(coalesce(f->'tipos', '[]')) x);
  v_bandas text[] := array(select x from jsonb_array_elements_text(coalesce(f->'bandas', '[]')) x);
  v_paises text[] := array(select upper(x) from jsonb_array_elements_text(coalesce(f->'paises', '[]')) x);
  v_grupos text[] := array(select x from jsonb_array_elements_text(coalesce(f->'grupos', '[]')) x where trim(x) <> '');
  v_jur text := nullif(f->>'jurisdiccion', '');
  v_prov text := nullif(unaccent(lower(f->>'provincia')), '');
  v_tit boolean := coalesce((f->>'solo_titulares')::boolean, false);
  v_cont boolean := coalesce((f->>'con_contacto')::boolean, false);
  v_nombre text := nullif(unaccent(lower(trim(coalesce(f->>'nombre', '')))), '');
  v_correo text := nullif(f->>'correo', '');
  v_tel boolean := coalesce((f->>'con_telefono')::boolean, false);
begin
  return query
  select d.id, d.jurisdiccion, d.tipo_institucion, d.pais, d.institucion, d.unidad, d.categoria_unidad,
         d.nombre, d.cargo, d.cargo_canonico, d.banda, d.orden, d.es_titular, d.area,
         d.email, d.email_unidad, d.telefono, d.direccion_postal, d.localidad, d.provincia,
         d.slug, d.origen, d.fuente, d.fuente_fecha, false, d.contactabilidad
    from directorio_pro_mat d
    left join directorio_extra_mat x on x.id = d.id
   where (v_jur is null or d.jurisdiccion = v_jur)
     and (cardinality(v_tipos) = 0 or d.tipo_institucion = any(v_tipos))
     and (cardinality(v_bandas) = 0 or d.banda = any(v_bandas))
     and (cardinality(v_paises) = 0 or upper(coalesce(d.pais, '')) = any(v_paises))
     and (cardinality(v_grupos) = 0 or d.grupo = any(v_grupos))
     and (cardinality(v_cargos_ex) = 0 or d.cargo = any(v_cargos_ex))
     and (not v_tit or d.es_titular)
     and (not v_cont or coalesce(d.email, d.email_unidad, d.telefono) is not null)
     and (v_prov is null or d.provincia_norm like '%' || v_prov || '%' or x.sitio like '%comunidad ' || v_prov || '%')
     and (v_nombre is null or d.nombre_norm like '%' || v_nombre || '%')
     and (v_correo is null
          or (v_correo = 'con' and coalesce(d.email, d.email_unidad) is not null)
          or (v_correo = 'sin' and d.email is null and d.email_unidad is null))
     and (not v_tel or d.telefono is not null)
     and (cardinality(v_terminos) = 0 or not exists (
            select 1 from unnest(v_terminos) t
             where d.busqueda not like '%' || t || '%'
               and coalesce(x.sitio, '') not like '%' || t || '%'
               and coalesce(x.cargo_extra, '') not like '%' || t || '%'
               and not exists (select 1 from unnest(x.relaciones) e where e like '%' || t || '%')))
     and (cardinality(v_cargos) = 0 or exists (select 1 from unnest(v_cargos) t where d.cargo_norm like '%' || t || '%' or x.cargo_extra like '%' || t || '%'))
     and (cardinality(v_insts) = 0 or exists (select 1 from unnest(v_insts) t where d.institucion_norm like '%' || t || '%' or x.sitio like '%' || t || '%'))
     and (cardinality(v_unids) = 0 or exists (select 1 from unnest(v_unids) t where d.unidad_norm like '%' || t || '%' or x.sitio like '%' || t || '%'))
     and ((cardinality(v_coms) = 0 and cardinality(v_papeles) = 0) or exists (
            select 1 from unnest(x.relaciones) e
             where (cardinality(v_coms) = 0 or exists (select 1 from unnest(v_coms) t where split_part(e, '@', 2) like '%' || t || '%'))
               and (cardinality(v_papeles) = 0 or split_part(e, '@', 1) = any(v_papeles))));
end;
$function$;

-- 5. Cómo se escribe de verdad en el directorio lo que busca alguien. Lo usa la
--    segunda lectura cuando una búsqueda no da a nadie (lib/busquedaDirectorio.js).
create or replace function public.directorio_parecidos(p_textos text[])
 returns table(texto text, campo text, valor text, personas bigint)
 language sql stable security definer set search_path to 'public'
as $function$
  with t as (select distinct left(x, 80) as original, unaccent(lower(left(x, 80))) as n from unnest(p_textos[1:10]) x where length(trim(x)) > 2),
  v as (
    select 'institucion' as campo, institucion as valor, institucion_norm as n, count(*) as c from directorio_pro_mat where institucion is not null group by 2, 3
    union all select 'unidad', unidad, unidad_norm, count(*) from directorio_pro_mat where unidad is not null group by 2, 3
    union all select 'cargo', cargo, cargo_norm, count(*) from directorio_pro_mat where cargo is not null group by 2, 3
  )
  select t.original, m.campo, m.valor, m.c
    from t cross join lateral (
      select v.* from v where word_similarity(t.n, v.n) > 0.45 order by word_similarity(t.n, v.n) desc, v.c desc limit 6
    ) m;
$function$;
revoke all on function public.directorio_parecidos(text[]) from public, anon, authenticated;
grant execute on function public.directorio_parecidos(text[]) to service_role;

-- 6. Resultado de la batería de búsquedas (lib/bateriaBusquedas.js).
create table if not exists public.busquedas_bateria (
  id          bigint generated always as identity primary key,
  version     text not null,
  frase       text not null,
  bien        boolean not null,
  total       integer,
  minimo      integer not null,
  maximo      integer,
  ajenas      integer not null default 0,
  filtros     jsonb,
  detalle     text,
  created_at  timestamptz not null default now(),
  unique (version, frase)
);
alter table public.busquedas_bateria enable row level security;
revoke all on public.busquedas_bateria from anon, authenticated;

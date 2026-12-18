-- =====================================================================
-- 152 · Buscar un cargo trae a quien lo tiene, no a quien lo menciona (18-12-2026)
--
-- «Director general» traía también a «Subdirector General» y a «Secretaria del
-- Director General» (1.240 personas en los ministerios en vez de 217); «alcalde»,
-- a los tenientes de alcalde y a la secretaria del alcalde; «rector», a todos los
-- directores. Lo detectó la batería de búsquedas.
--
-- Sin cambios en tablas: una función nueva y contactos_filtrados.
-- =====================================================================

-- Expresión que cumple quien ES ese cargo: la palabra empieza ahí (no «sub…» ni
-- «vice…») y no va detrás de «de», «del», «to the»… Nulo si no es un puesto.
-- En el Comité Económico y Social Europeo el cargo va pegado: «Miembro ECO, SOCSecretario general».
create or replace function public.cargo_que_es(t text)
 returns text language sql immutable set search_path to 'public'
as $function$
  select case when t ~ '^(sub|vice)?(director|secretari|delegad|consejer|conseller|president|ministr|alcald)|^(diputad|senador|procurador|concejal|lehendakari|comisari|embajador|portavo|jef[ea] |asesor|asistente|head of |member of |rector|gerente|responsable|periodista|redactor|corresponsal|editor|vocal|coordinador|interventor|tesorer|letrad)'
    then '((?<![[:alpha:]])(?<!(^|[^[:alpha:]])(de|del|de la|de las|de los|de los senores|al|a la|d''|to|to the|of the|of|deputy|vice|ex|para)[ -]?)|^miembro ((eco|int|nat|rex|soc|ten|ccmi)(, )?)+)'
         || regexp_replace(t, '([^[:alnum:] ])', '\\\1', 'g') end
$function$;
revoke all on function public.cargo_que_es(text) from public, anon, authenticated;
grant execute on function public.cargo_que_es(text) to service_role;

-- Igual que en sql/151 salvo los cargos y «gobierno autonómico» (el grupo
-- «Gobierno» de cada comunidad en la agenda: deja fuera parlamentos y tribunales).
create or replace function public.contactos_filtrados(p_filtros jsonb)
 returns setof directorio_pro language plpgsql stable security definer
 set search_path to 'public'
as $function$
declare
  f jsonb := coalesce(p_filtros, '{}'::jsonb);
  v_terminos text[] := array(select unaccent(lower(x)) from jsonb_array_elements_text(coalesce(f->'terminos', '[]')) x where trim(x) <> '');
  v_cargos text[] := array(select unaccent(lower(x)) from jsonb_array_elements_text(coalesce(f->'cargos', '[]')) x where trim(x) <> '');
  -- Nulo en los que no son un puesto («prensa», «gabinete»): esos valen en cualquier sitio.
  v_puestos text[] := array(select cargo_que_es(t) from unnest(v_cargos) with ordinality u(t, n) order by n);
  v_cargos_ex text[] := array(select x from jsonb_array_elements_text(coalesce(f->'cargos_exactos', '[]')) x where trim(x) <> '');
  v_insts text[] := array(select unaccent(lower(x)) from jsonb_array_elements_text(coalesce(f->'instituciones', '[]')) x where trim(x) <> '');
  v_unids text[] := array(select replace(unaccent(lower(x)), 'gobierno autonomico', 'gobierno | c') from jsonb_array_elements_text(coalesce(f->'unidades', '[]')) x where trim(x) <> '');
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
     and (cardinality(v_cargos) = 0 or exists (select 1 from unnest(v_cargos, v_puestos) u(t, es)
                                              where (d.cargo_norm like '%' || t || '%' and (es is null or d.cargo_norm ~ es)) or x.cargo_extra like '%' || t || '%'))
     and (cardinality(v_insts) = 0 or exists (select 1 from unnest(v_insts) t where d.institucion_norm like '%' || t || '%' or x.sitio like '%' || t || '%'))
     and (cardinality(v_unids) = 0 or exists (select 1 from unnest(v_unids) t where d.unidad_norm like '%' || t || '%' or x.sitio like '%' || t || '%'))
     and ((cardinality(v_coms) = 0 and cardinality(v_papeles) = 0) or exists (
            select 1 from unnest(x.relaciones) e
             where (cardinality(v_coms) = 0 or exists (select 1 from unnest(v_coms) t where split_part(e, '@', 2) like '%' || t || '%'))
               and (cardinality(v_papeles) = 0 or split_part(e, '@', 1) = any(v_papeles))));
end;
$function$;

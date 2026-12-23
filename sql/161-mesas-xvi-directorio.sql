-- =====================================================================
-- 161. Congreso y Senado al día en la Base de datos (XVI, 23-12-2026)
--
-- 1. Los nueve de la Mesa del Congreso salen con su cargo («Presidenta del
--    Congreso») y no solo como «Diputado». Se lee de es_committee_people,
--    así que cambia solo con la carga de órganos.
-- 2. Francina Armengol deja de constar como presidenta (fila de la Agenda).
-- 3. Portavoces y prensa de los grupos de la XV: se quedan, diciendo de qué
--    legislatura son, hasta tener los de la XVI (como los asesores, sql/158).
-- Se puede ejecutar más de una vez.
-- =====================================================================
do $$
declare
  def text := pg_get_viewdef('public.directorio_pro'::regclass);
  viejo text := E'    d.full_name AS nombre,\n    ''Diputado''::text AS cargo,';
  nuevo text := E'    d.full_name AS nombre,\n    COALESCE((SELECT upper(left(m.cargo, 1)) || lower(substr(m.cargo, 2)) || '' del Congreso'' FROM public.es_committee_people m JOIN public.legislatures l ON l.code = m.legislature_code AND l.active WHERE m.committee_slug = ''mesa-del-congreso'' AND m.deputy_id = d.id AND m.fecha_baja IS NULL ORDER BY m.orden_cargo LIMIT 1), ''Diputado''::text) AS cargo,';
begin
  if strpos(def, 'mesa-del-congreso') = 0 then
    if (length(def) - length(replace(def, viejo, ''))) <> length(viejo) then
      raise exception 'No se encuentra una sola vez el bloque de diputados en directorio_pro';
    end if;
    execute 'create or replace view public.directorio_pro as ' || replace(def, viejo, nuevo);
  end if;
end $$;

update public.directorio_contactos c set activo = false
from public.directorio_entidades e
where e.id = c.entidad_id and e.organizacion = 'Congreso de los Diputados' and e.unidad = 'Presidencia'
  and c.nombre = 'Francina Armengol Socias' and c.activo;

update public.directorio_contactos c set cargo = c.cargo || ' (XV Legislatura)'
from public.directorio_entidades e
where e.id = c.entidad_id and e.organizacion in ('Congreso de los Diputados', 'Senado')
  and e.unidad like 'Portavoces de los Grupos Parlamentarios%' and c.activo and c.cargo not like '%(XV Legislatura)';

-- 147. El volcado de nombramientos del BOE, dentro de tiempo (15-12-2026)
--
-- /api/sync/boe-cargos llama a volcar_titulares_boe() por la API, que
-- corta a los 8 segundos. Desde sql/136 (19-11-2026) lo pasaba todos los
-- días: el paso de embajadores comparaba cada nombramiento con todas las
-- personas del directorio con misma_persona(), que normaliza los dos
-- nombres en cada comparación. Medido: 22 s. Al cortarse se deshacía el
-- volcado entero y ningún nombramiento llegaba al directorio.
--
-- 1. boe_aplicar_en_ficha_y_base(): los nombres se normalizan una sola
--    vez. Mismo criterio y mismo resultado; ese paso baja a 0,8 s.
-- 2. volcar_titulares_boe(): 30 s de margen propio, para que no vuelva a
--    romperse cuando crezca el directorio. La ruta tiene 60 s.

create or replace function public.boe_aplicar_en_ficha_y_base()
returns table(ceses integer, altas integer)
language plpgsql security definer set search_path to 'public' as $$
declare
  n_ceses integer := 0;
  n_altas integer := 0;
  n integer;
begin
  create temp table filas_vivas on commit drop as
  select 'g'::text as t, g.id::text as id, g.nombre_display as nombre, g.role as cargo,
         materia_puesto(coalesce(g.role,'')||' '||coalesce(g.unit_name,'')||' '||coalesce(g.ministry_name,'')) as mr,
         coalesce(g.source_updated_at::date, date '1900-01-01') as f
  from government_officials g where g.active
  union all
  select 'c', c.id::text, c.nombre, c.cargo,
         materia_puesto(coalesce(c.cargo,'')||' '||coalesce(e.unidad,'')||' '||e.organizacion),
         coalesce(c.fuente_fecha, e.fuente_fecha, date '1900-01-01')
  from directorio_contactos c join directorio_entidades e on e.id = c.entidad_id
  where c.activo and coalesce(c.nombre,'') <> ''
  union all
  select 'f', f.id::text, f.nombre, f.cargo,
         materia_puesto(coalesce(f.cargo,'')||' '||coalesce(f.unidad,'')||' '||coalesce(f.institucion,'')),
         coalesce(f.fuente_fecha, date '1900-01-01')
  from fuentes_personas f where f.activo;

  create temp table a_cesar on commit drop as
  select distinct r.t, r.id
  from filas_vivas r
  join boe_appointments a
    on a.accion = 'cese' and a.persona is not null
   and clave_persona(a.persona) = clave_persona(r.nombre)
   and misma_persona(r.nombre, a.persona)
  where r.f <= a.fecha
    and boe_casa_cargo(r.cargo, r.mr, a.cargo) >= 0.5
    and not exists (
      select 1 from boe_appointments b
      where b.accion = 'nombramiento' and b.persona is not null
        and clave_persona(b.persona) = clave_persona(r.nombre)
        and b.fecha >= a.fecha
        and boe_casa_cargo(r.cargo, r.mr, b.cargo) > 0
        and boe_casa_cargo(r.cargo, r.mr, b.cargo) >= boe_casa_cargo(r.cargo, r.mr, a.cargo)
    );

  update government_officials g set active = false, updated_at = now()
  from a_cesar x where x.t = 'g' and g.id::text = x.id and g.active;
  get diagnostics n = row_count; n_ceses := n_ceses + n;

  update directorio_contactos c set activo = false
  from a_cesar x where x.t = 'c' and c.id::text = x.id and c.activo;
  get diagnostics n = row_count; n_ceses := n_ceses + n;

  update fuentes_personas f set activo = false
  from a_cesar x where x.t = 'f' and f.id::text = x.id and f.activo;
  get diagnostics n = row_count; n_ceses := n_ceses + n;

  -- Embajadores nombrados que no están en ninguna parte. Los nombres se
  -- normalizan una sola vez; la comparación es la de misma_persona().
  create temp table nombres_vivos on commit drop as
  select z.clave, string_to_array(z.clave, ' ') as palabras
  from (
    select clave_persona(f.nombre) as clave from fuentes_personas f where f.activo
    union
    select clave_persona(g.full_name) from government_officials g where g.active
  ) z
  where z.clave is not null;

  with candidatos as materialized (
    select b.*, clave_persona(b.persona) as clave,
           string_to_array(clave_persona(b.persona), ' ') as palabras
    from boe_appointments b
    where b.accion = 'nombramiento' and b.persona is not null and b.cargo ~* '^embajador'
  )
  insert into fuentes_personas
    (fuente, fuente_fecha, fuente_clave, jurisdiccion, tipo_institucion, pais, institucion,
     unidad, categoria_unidad, nombre, cargo, banda, orden, es_titular, area, extra)
  select distinct on (b.clave)
    'BOE', b.fecha, 'boe-emb:' || b.clave,
    'España', 'ejecutivo', 'ES', 'Ministerio de Asuntos Exteriores, Unión Europea y Cooperación',
    'Embajada de España en ' || regexp_replace(b.cargo, '^Embajadora? de España en ', '', 'i'),
    'embajada_espana', b.persona, b.cargo, 'alta_direccion', 1, true, 'Relaciones internacionales',
    jsonb_build_object('boe_id', b.boe_id)
  from candidatos b
  where not exists (
      select 1 from boe_appointments c
      where c.accion = 'cese' and clave_persona(c.persona) = b.clave
        and c.fecha > b.fecha and boe_pais_embajada(c.cargo) = boe_pais_embajada(b.cargo))
    and not exists (
      select 1 from nombres_vivos v
      where v.clave = b.clave
         or (least(cardinality(v.palabras), cardinality(b.palabras)) >= 3
             and (v.palabras <@ b.palabras or b.palabras <@ v.palabras)))
  order by b.clave, b.fecha desc
  on conflict do nothing;
  get diagnostics n_altas = row_count;

  return query select n_ceses, n_altas;
end $$;

-- La API de Supabase aplica este límite a la llamada en lugar de los 8 s.
alter function public.volcar_titulares_boe() set statement_timeout to '30s';

-- PostgREST guarda en memoria los ajustes de cada función.
notify pgrst, 'reload schema';

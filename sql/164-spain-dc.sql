-- 164: alta de Spain DC (29-12-2026), datos y logo aportados por Jorge.
-- El logo está en public/organizaciones. Sale en el Directorio y, por
-- directorio_pro (se refresca sola cada 5 minutos), en la Base de datos.
-- El contador de ids iba por detrás (2808 frente a 3349) y el alta fallaba.
select setval('public.directorio_entidades_id_seq', (select max(id) from public.directorio_entidades));

with e as (
  insert into public.directorio_entidades
    (organizacion, grupo, categoria, subcategoria, web, fuente, fuente_fecha, orden, logo_url, logo_origen, logo_fecha)
  select 'Asociación Española de Data Centers (Spain DC)', 'Asociaciones sectoriales', 'patronal', 'Tecnología y digital',
         'https://spaindc.com', 'Aportado por Jorge Herrero (29-12-2026)', date '2026-12-29', 3543,
         'https://govtalent.app/organizaciones/spain-dc.png', 'aportado por Jorge Herrero', now()
  where not exists (select 1 from public.directorio_entidades where web ilike '%spaindc.com%')
  returning id
)
insert into public.directorio_contactos (entidad_id, nombre, nombre_original, cargo, email, orden, fuente, fuente_fecha)
select e.id, v.nombre, v.nombre, v.cargo, v.email, v.orden, 'Aportado por Jorge Herrero (29-12-2026)', date '2026-12-29'
from e, (values
  ('Begoña Villacís', 'Executive Director', 'begona.villacis@spaindc.com', 2),
  ('Xaime Méndez Baudot', 'Responsable de Comunicación y Soporte', 'xaime.mendez@spaindc.com', 3)
) as v(nombre, cargo, email, orden);

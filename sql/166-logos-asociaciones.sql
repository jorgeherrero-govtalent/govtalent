-- 166: logos de ANFAC, Hostelería de España, AMETIC y digitalES, aportados por
-- Jorge (29-12-2026), y las cuatro justo detrás de las que pidió primero.
update public.directorio_entidades set orden = orden + 4
where categoria = 'patronal' and grupo = 'Asociaciones sectoriales' and orden > 3010;

update public.directorio_entidades e
set orden = v.o, logo_url = 'https://govtalent.app/organizaciones/' || v.f || '.png',
    logo_origen = 'aportado por Jorge Herrero', logo_hash = null, logo_fecha = now()
from (values (2856, 'anfac', 3011), (3045, 'hosteleria-de-espana', 3012), (3088, 'ametic', 3013), (2863, 'digitales', 3014)) as v(id, f, o)
where e.id = v.id;

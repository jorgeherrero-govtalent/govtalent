-- =====================================================================
-- 160. Mesa del Senado de la XVI Legislatura (elegida el 23-12-2026)
--
-- Leída a mano de la web del Senado (Mesa del Senado, Composición: la
-- página abre en la XV; la nueva sale al elegir 23/12/2026 en el
-- desplegable). Se puede ejecutar más de una vez.
-- =====================================================================
begin;

insert into public.ccaa_comisiones (id, parlamento, legislatura, nombre, tipo, slug, url, activo) values
  ('senado:mesa-del-senado', 'senado', 'XVI', 'Mesa del Senado', 'organo', 'senado-mesa-del-senado', 'https://www.senado.es/web/composicionorganizacion/organossenado/mesa/composicion/index.html', true)
on conflict (id) do update set legislatura = excluded.legislatura, activo = true, url = excluded.url;

delete from public.ccaa_cargos where parlamento = 'senado' and comision_id = 'senado:mesa-del-senado' and legislatura = 'XVI';

insert into public.ccaa_cargos (parlamento, legislatura, nombre, diputado_id, comision_id, organo, cargo, cargo_norm, fecha_inicio, activo, fuente)
select 'senado', 'XVI', d.nombre, d.id, 'senado:mesa-del-senado', 'Mesa del Senado', v.cargo, v.norm, '2026-12-23', true, 'Senado, web oficial (23/12/2026)'
from (values
  (1, 'senado:pedro-manuel-rollan-ojeda', 'Presidente', 'presidencia'),
  (2, 'senado:enrique-jose-garcia-maiquez-lopez', 'Vicepresidente primero', 'vicepresidencia'),
  (3, 'senado:maria-jesus-montero-cuadrado', 'Vicepresidenta segunda', 'vicepresidencia'),
  (4, 'senado:alicia-garcia-rodriguez', 'Secretaria primera', 'secretaria'),
  (5, 'senado:angel-pelayo-gordillo-moreno', 'Secretario segundo', 'secretaria'),
  (6, 'senado:maria-del-carmen-silva-rego', 'Secretaria tercera', 'secretaria'),
  (7, 'senado:antona-luengo-sanchez', 'Secretaria cuarta', 'secretaria')
) v(n, id, cargo, norm)
join public.ccaa_diputados d on d.id = v.id and d.activo
order by v.n;

commit;

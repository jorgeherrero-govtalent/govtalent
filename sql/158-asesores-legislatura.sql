-- =====================================================================
-- 158. Asesores parlamentarios: decir de qué legislatura son
--
-- El personal eventual del Congreso va ligado a la legislatura. Con la XVI
-- constituida (23-12-2026), los de la XV se mantienen hasta que el BOCG
-- publique los nuevos nombramientos, pero su cargo lo dice:
-- «Asesor (XV Legislatura)». Los de la legislatura activa salen sin coletilla,
-- así que al cargar los de la XVI no hay que tocar nada.
-- Se puede ejecutar más de una vez.
-- =====================================================================
do $$
declare
  def text := pg_get_viewdef('public.directorio_pro'::regclass);
  viejo text := E'    p.full_name AS nombre,\n    p.cargo,\n    p.categoria AS cargo_canonico';
  nuevo text := E'    p.full_name AS nombre,\n    (p.cargo || CASE WHEN EXISTS (SELECT 1 FROM public.legislatures l WHERE l.code = p.legislature_code AND l.active) THEN '''' ELSE '' ('' || p.legislature_code || '' Legislatura)'' END) AS cargo,\n    p.categoria AS cargo_canonico';
begin
  if strpos(def, 'p.legislature_code') > 0 then
    raise notice 'Ya aplicado';
    return;
  end if;
  if (length(def) - length(replace(def, viejo, ''))) <> length(viejo) then
    raise exception 'No se encuentra una sola vez el bloque de asesores en directorio_pro';
  end if;
  execute 'create or replace view public.directorio_pro as ' || replace(def, viejo, nuevo);
end $$;

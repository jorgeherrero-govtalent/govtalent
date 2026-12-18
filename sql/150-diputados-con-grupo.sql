-- 150 · El grupo parlamentario de los diputados del Congreso (18-12-2026)
--
-- En directorio_pro la unidad de cada diputado era su circunscripción y el
-- grupo no estaba: «diputados del Grupo Popular» daba cero. Pasa a ser como
-- en el Senado y los parlamentos autonómicos: unidad = grupo, provincia =
-- circunscripción. Mismas columnas y mismos ids.
--
-- Se cambia solo su bloque sobre la definición viva de la vista. Si algo no
-- está como se espera, se para sin tocar nada.

do $$
declare
  v_def text := pg_get_viewdef('public.directorio_pro'::regclass);
  v_ini int := strpos(v_def, '''es-legislativo:''::text');
  v_resto text := substr(v_def, v_ini);
  v_fin int := strpos(v_resto, 'WHERE d.active') + length('WHERE d.active') - 1;
  v_bloque text := left(v_resto, v_fin);
  v_nuevo text := v_bloque;
  v_cambio text[];
begin
  if strpos(v_bloque, 'parliamentary_groups') > 0 then
    raise notice 'Ya estaba aplicado';
    return;
  end if;
  foreach v_cambio slice 1 in array array[
    ['d.constituency AS unidad', 'COALESCE(gp.name, ''Sin grupo''::text) AS unidad'],
    ['''circunscripcion''::text AS categoria_unidad', '''grupo_parlamentario''::text AS categoria_unidad'],
    ['NULL::text AS provincia', 'd.constituency AS provincia'],
    ['FROM deputies d', 'FROM (deputies d LEFT JOIN parliamentary_groups gp ON gp.id = d.parliamentary_group_id)']
  ] loop
    if v_ini = 0 or (length(v_nuevo) - length(replace(v_nuevo, v_cambio[1], ''))) <> length(v_cambio[1]) then
      raise exception 'La vista no está como se esperaba: %', v_cambio[1];
    end if;
    v_nuevo := replace(v_nuevo, v_cambio[1], v_cambio[2]);
  end loop;
  execute 'create or replace view public.directorio_pro as ' || left(v_def, v_ini - 1) || v_nuevo || substr(v_resto, v_fin + 1);
end $$;

-- La tabla rápida (directorio_pro_mat) se refresca sola cada 5 minutos.

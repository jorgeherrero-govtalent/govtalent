-- =====================================================================
-- 150 — Votaciones del Pleno del Congreso, con el voto de cada diputado
--
-- Lo llena /api/sync/congreso-votaciones (lib/congresoVotaciones.js) a
-- partir de https://www.congreso.es/es/opendata/votaciones.
--
--   es_votes         una fila por votación, con el recuento por grupo
--   es_voters        cada nombre que aparece votando, unido a su ficha
--   es_vote_members  el voto de cada uno (unas 350 filas por votación)
--   es_vote_days     qué días están ya cargados
--
-- El nombre se guarda aparte y no solo el deputy_id: quien dejó el
-- escaño no está en deputies y su voto cuenta igual.
-- =====================================================================
begin;

create table public.es_votes (
  id integer generated always as identity primary key,
  legislature_code text not null,
  sesion integer not null,
  numero integer not null,
  orden integer not null,
  fecha date not null,
  -- Con la misma clave que es_initiatives (121/000009/0000) y es_activity (130/000004).
  num_expediente text,
  seccion text,
  asunto text,
  subgrupo text,
  detalle text,
  tipo text not null,
  si smallint,
  no smallint,
  abstenciones smallint,
  no_votan smallint,
  prospera boolean,
  nominal boolean not null default false,
  -- La que cuenta como «la» votación de una ley o decreto.
  es_final boolean not null default false,
  -- {"GP":{"s":0,"n":136,"a":0,"x":1,"p":"N"}, …}; p es la posición.
  grupos jsonb,
  -- Quién no votó, votó distinto a su grupo o está en un Mixto dividido.
  sueltos jsonb,
  pdf_url text,
  synced_at timestamptz not null default now(),
  unique (legislature_code, sesion, numero)
);
create index es_votes_expediente on public.es_votes (num_expediente);
create index es_votes_fecha on public.es_votes (fecha desc);

create table public.es_voters (
  id integer generated always as identity primary key,
  nombre text not null unique,
  deputy_id uuid references public.deputies(id) on delete set null
);
create index es_voters_deputy on public.es_voters (deputy_id);

create table public.es_vote_members (
  voter_id integer not null references public.es_voters(id) on delete cascade,
  vote_id integer not null references public.es_votes(id) on delete cascade,
  grupo text not null,
  voto "char" not null check (voto in ('S', 'N', 'A', 'X')),
  distinto boolean not null default false,
  primary key (voter_id, vote_id)
);
create index es_vote_members_vote on public.es_vote_members (vote_id);

create table public.es_vote_days (
  legislature_code text not null,
  fecha date not null,
  votaciones integer not null default 0,
  completo boolean not null default false,
  revisado_at timestamptz not null default now(),
  primary key (legislature_code, fecha)
);

alter table public.es_votes enable row level security;
alter table public.es_voters enable row level security;
alter table public.es_vote_members enable row level security;
alter table public.es_vote_days enable row level security;
create policy es_votes_lectura on public.es_votes for select using (true);
create policy es_voters_lectura on public.es_voters for select to authenticated using (true);
create policy es_vote_members_lectura on public.es_vote_members for select to authenticated using (true);
revoke all on public.es_votes, public.es_voters, public.es_vote_members, public.es_vote_days from anon, authenticated;
grant select on public.es_votes to anon, authenticated;
grant select on public.es_voters, public.es_vote_members to authenticated;
grant all on public.es_votes, public.es_voters, public.es_vote_members, public.es_vote_days to service_role;

-- Guarda una votación entera o nada. Repetirla la corrige.
create function public.es_votes_guardar(p jsonb) returns integer
language plpgsql set search_path = public as $$
declare v_id integer;
begin
  insert into es_votes (legislature_code, sesion, numero, orden, fecha, num_expediente, seccion, asunto, subgrupo, detalle,
                        tipo, si, no, abstenciones, no_votan, prospera, nominal, grupos, sueltos, pdf_url)
  select p->>'legislature_code', (p->>'sesion')::int, (p->>'numero')::int, (p->>'orden')::int, (p->>'fecha')::date,
         p->>'num_expediente', p->>'seccion', p->>'asunto', p->>'subgrupo', p->>'detalle', p->>'tipo',
         (p->>'si')::smallint, (p->>'no')::smallint, (p->>'abstenciones')::smallint, (p->>'no_votan')::smallint,
         (p->>'prospera')::boolean, (p->>'nominal')::boolean, nullif(p->'grupos', 'null'), nullif(p->'sueltos', 'null'), p->>'pdf_url'
  on conflict (legislature_code, sesion, numero) do update set
    orden = excluded.orden, fecha = excluded.fecha, num_expediente = excluded.num_expediente, seccion = excluded.seccion,
    asunto = excluded.asunto, subgrupo = excluded.subgrupo, detalle = excluded.detalle, tipo = excluded.tipo,
    si = excluded.si, no = excluded.no, abstenciones = excluded.abstenciones, no_votan = excluded.no_votan,
    prospera = excluded.prospera, nominal = excluded.nominal, grupos = excluded.grupos, sueltos = excluded.sueltos,
    pdf_url = excluded.pdf_url, synced_at = now()
  returning id into v_id;

  delete from es_vote_members where vote_id = v_id;

  insert into es_voters (nombre)
  select distinct m->>'nombre' from jsonb_array_elements(coalesce(p->'miembros', '[]'::jsonb)) m
  where not exists (select 1 from es_voters e where e.nombre = m->>'nombre')
  on conflict (nombre) do nothing;

  insert into es_vote_members (voter_id, vote_id, grupo, voto, distinto)
  select e.id, v_id, m->>'grupo', (m->>'voto')::"char", (m->>'distinto')::boolean
  from jsonb_array_elements(coalesce(p->'miembros', '[]'::jsonb)) m
  join es_voters e on e.nombre = m->>'nombre';

  return v_id;
end $$;

-- Tras cargar: une nombres con fichas y elige la votación de cada ley.
create function public.es_votes_cerrar() returns jsonb
language plpgsql set search_path = public as $$
declare n_enlaces integer; n_finales integer;
begin
  -- Por el nombre completo. Si no, por los dos apellidos y el primer
  -- nombre («Cuesta Rodríguez, María» fue «María del Socorro»), y solo
  -- cuando no hay más que una ficha posible.
  with exacto as (
    select e.id, min(d.id::text)::uuid as deputy_id
    from es_voters e join deputies d on clave_persona(d.full_name) = clave_persona(e.nombre)
    group by e.id having count(*) = 1
  ), parecido as (
    select e.id, min(d.id::text)::uuid as deputy_id
    from es_voters e
    join deputies d on lower(unaccent(split_part(d.full_name, ',', 1))) = lower(unaccent(split_part(e.nombre, ',', 1)))
     and lower(unaccent(split_part(trim(split_part(d.full_name, ',', 2)), ' ', 1))) = lower(unaccent(split_part(trim(split_part(e.nombre, ',', 2)), ' ', 1)))
    where not exists (select 1 from exacto x where x.id = e.id)
    group by e.id having count(*) = 1
  )
  update es_voters e set deputy_id = u.deputy_id
  from (select * from exacto union all select * from parecido) u
  where u.id = e.id and e.deputy_id is distinct from u.deputy_id;
  get diagnostics n_enlaces = row_count;

  -- La de conjunto o la convalidación; si no la hay, la toma en
  -- consideración o la totalidad; si tampoco, la última. Las de trámite
  -- no cuentan: no dicen si se está a favor de la ley.
  with elegida as (
    select distinct on (num_expediente) id
    from es_votes
    where num_expediente ~ '^([IVXLC]+:)?(100|12[0-9]|130)/' and tipo <> 'tramite'
    order by num_expediente,
      case when tipo in ('conjunto', 'convalidacion') then 1 when tipo in ('toma', 'totalidad') then 2 else 3 end,
      fecha desc, numero desc
  )
  update es_votes v set es_final = (v.id in (select id from elegida))
  where v.es_final is distinct from (v.id in (select id from elegida));
  get diagnostics n_finales = row_count;

  return jsonb_build_object('enlazados', n_enlaces, 'finales_cambiadas', n_finales);
end $$;

revoke all on function public.es_votes_guardar(jsonb), public.es_votes_cerrar() from public, anon, authenticated;
grant execute on function public.es_votes_guardar(jsonb), public.es_votes_cerrar() to service_role;

-- El historial de un diputado: una votación por ley o decreto.
create view public.deputy_votes with (security_invoker = on) as
select e.deputy_id, v.id as vote_id, v.fecha, v.numero, v.num_expediente, v.tipo, v.asunto, v.subgrupo, v.detalle,
       v.si, v.no, v.abstenciones, v.prospera, m.grupo, m.voto::text as voto, m.distinto, v.grupos -> m.grupo ->> 'p' as voto_grupo,
       coalesce(i.slug, a.slug) as slug,
       case when i.slug is not null then 'ley' when a.slug is not null then 'actividad' end as ficha
from es_voters e
join es_vote_members m on m.voter_id = e.id
join es_votes v on v.id = m.vote_id and v.es_final
left join es_initiatives i on i.num_expediente = v.num_expediente
left join es_activity a on a.num_expediente = v.num_expediente
where e.deputy_id is not null;

-- Con qué grupos coincide: en cuántas votó lo mismo que la posición de
-- cada grupo. El Mixto no entra: no vota en bloque. Tampoco su grupo.
create view public.deputy_vote_matches with (security_invoker = on) as
select e.deputy_id, g.key as grupo, count(*)::int as comparadas, count(*) filter (where g.value ->> 'p' = m.voto::text)::int as coinciden
from es_voters e
join es_vote_members m on m.voter_id = e.id and m.voto <> 'X'
join es_votes v on v.id = m.vote_id and v.es_final
cross join lateral jsonb_each(v.grupos) g
where e.deputy_id is not null and g.key <> m.grupo and g.key !~* '^GMx$' and g.value ->> 'p' is not null
group by e.deputy_id, g.key;

revoke all on public.deputy_votes, public.deputy_vote_matches from anon, authenticated;
grant select on public.deputy_votes, public.deputy_vote_matches to authenticated, service_role;

commit;

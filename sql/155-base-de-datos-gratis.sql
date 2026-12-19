-- =====================================================================
-- 155-base-de-datos-gratis.sql  (19-12-2026)
--
-- La Base de datos en las cuentas sin el Directorio (maqueta B, elegida por
-- Jorge): la tabla real con los correos cerrados y 3 contactos gratis, en
-- total y no al mes.
--
-- Las dos tablas solo las usa el servidor (/api/contactos/libre). Aplicar
-- ANTES de publicar el código.
-- =====================================================================

-- Los contactos que cada cuenta ha abierto gratis.
create table if not exists public.contactos_gratis (
  user_id    uuid not null references auth.users(id) on delete cascade,
  persona_id text not null check (char_length(persona_id) <= 200),
  created_at timestamptz not null default now(),
  primary key (user_id, persona_id)
);
alter table public.contactos_gratis enable row level security;
revoke all on public.contactos_gratis from anon, authenticated;

-- Cuántas consultas hace cada cuenta al día: el tope evita que alguien se
-- copie la base filtro a filtro.
create table if not exists public.directorio_libre_uso (
  user_id   uuid not null references auth.users(id) on delete cascade,
  dia       date not null default current_date,
  consultas integer not null default 0,
  primary key (user_id, dia)
);
alter table public.directorio_libre_uso enable row level security;
revoke all on public.directorio_libre_uso from anon, authenticated;

-- Suma una consulta y dice si sigue dentro del tope.
create or replace function public.directorio_libre_contar(p_user uuid, p_tope integer)
returns boolean
language sql security definer set search_path = public
as $$
  insert into directorio_libre_uso as u (user_id, dia, consultas) values (p_user, current_date, 1)
  on conflict (user_id, dia) do update set consultas = u.consultas + 1
  returning consultas <= p_tope;
$$;

-- Abre un contacto si queda alguno. Devuelve si está abierto. El cerrojo
-- evita que dos peticiones a la vez pasen del tope.
create or replace function public.contacto_gratis_abrir(p_user uuid, p_persona text, p_tope integer)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('contacto_gratis:' || p_user::text, 0));
  if exists (select 1 from contactos_gratis where user_id = p_user and persona_id = p_persona) then
    return true;
  end if;
  if (select count(*) from contactos_gratis where user_id = p_user) >= p_tope then
    return false;
  end if;
  insert into contactos_gratis (user_id, persona_id) values (p_user, p_persona);
  return true;
end;
$$;

revoke all on function public.directorio_libre_contar(uuid, integer) from public, anon, authenticated;
revoke all on function public.contacto_gratis_abrir(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.directorio_libre_contar(uuid, integer) to service_role;
grant execute on function public.contacto_gratis_abrir(uuid, text, integer) to service_role;

-- El uso diario no hace falta guardarlo.
select cron.schedule('purgar-directorio-libre-uso', '23 3 * * *',
  $$delete from public.directorio_libre_uso where dia < current_date - 30$$);

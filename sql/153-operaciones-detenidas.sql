-- =====================================================================
-- 153 · «Detener» al verificar o buscar un correo (19-12-2026)
-- El navegador apunta aquí el trabajo que el usuario detiene; el servidor lo
-- mira antes de cobrar (lib/detener.js). Solo se usa unos segundos: se
-- vacía cada noche. Nadie la lee desde el navegador.
-- =====================================================================
create table if not exists public.operaciones_detenidas (
  id          uuid primary key,
  user_id     uuid not null,
  created_at  timestamptz not null default now()
);
alter table public.operaciones_detenidas enable row level security;
revoke all on public.operaciones_detenidas from anon, authenticated;
grant select, insert, update, delete on public.operaciones_detenidas to service_role;

select cron.schedule('purgar-operaciones-detenidas', '40 3 * * *',
  $$delete from public.operaciones_detenidas where created_at < now() - interval '1 day'$$);

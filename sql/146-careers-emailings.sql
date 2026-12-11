-- AP Careers: correos (decisiones de Jorge, 11-12-2026).
-- - Resumen semanal de ofertas nuevas a alumni y alumnos, con baja desde
--   el perfil o desde el enlace del correo (avisos_ofertas).
-- - Aviso agrupado a la empresa de los candidatos nuevos que puede ver
--   (compartidos por AP o inscritos en ofertas con compartir_modo 'todos'):
--   aviso_empresa_en marca los ya avisados.
-- - careers_envios evita mandar dos veces el mismo resumen.

alter table public.careers_miembros add column if not exists avisos_ofertas boolean not null default true;

alter table public.careers_candidaturas add column if not exists compartida_en timestamptz;
alter table public.careers_candidaturas add column if not exists aviso_empresa_en timestamptz;
-- Lo que ya existe no se avisa: el primer aviso solo lleva lo nuevo.
update public.careers_candidaturas set aviso_empresa_en = now() where aviso_empresa_en is null;
create index if not exists careers_candidaturas_aviso_idx on public.careers_candidaturas (oferta_id) where aviso_empresa_en is null;

create table if not exists public.careers_envios (
  clave text primary key,
  enviados integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.careers_envios enable row level security;
grant all on public.careers_envios to service_role;

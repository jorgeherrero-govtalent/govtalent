-- =====================================================================
-- 144 · AP Careers (careers.apinstitute.com)
--
-- La plataforma de empleo y prácticas de AP institute, «Powered by
-- GovTalent». Comparte Supabase con GovTalent (decisión de Jorge del
-- 09-12-2026), pero sus datos van en tablas propias con el prefijo
-- careers_: así las ofertas de AP no aparecen en el tablón de GovTalent
-- y los permisos de jobs/job_applications no se tocan.
--
-- Del lado de GovTalent se reutiliza solo el perfil de la persona:
-- users, candidate_profiles (CV), experiences, education y languages.
--
-- Todas las tablas llevan RLS activado y ninguna política: se leen y se
-- escriben solo desde el servidor (rutas de /api/careers con la clave de
-- servicio), que comprueba el rol en cada petición.
-- =====================================================================

-- Lista de correos que pueden darse de alta. La sube el administrador.
create table if not exists public.careers_acceso (
  email citext primary key,
  rol text not null check (rol in ('alumni', 'alumno')),
  programa text,
  promocion text,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Quién es miembro de AP Careers y con qué rol.
create table if not exists public.careers_miembros (
  user_id uuid primary key references public.users(id) on delete cascade,
  rol text not null check (rol in ('alumni', 'alumno', 'admin')),
  programa text,
  promocion text,
  created_at timestamptz not null default now()
);

create table if not exists public.careers_empresas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  web text,
  created_at timestamptz not null default now()
);

create table if not exists public.careers_ofertas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.careers_empresas(id) on delete restrict,
  tipo text not null check (tipo in ('empleo', 'practicas')),
  titulo text not null,
  area text,
  ubicacion text,
  modalidad text check (modalidad in ('presencial', 'hibrido', 'remoto')),
  jornada text,
  descripcion text,
  requisitos text[] not null default '{}',
  inscripcion text not null default 'plataforma' check (inscripcion in ('plataforma', 'externa')),
  url_externa text,
  estado text not null default 'borrador' check (estado in ('borrador', 'publicada', 'cerrada')),
  cierra_el date,
  -- Qué ve la empresa: solo las candidaturas que AP comparte, o todas.
  compartir_modo text not null default 'seleccionados' check (compartir_modo in ('seleccionados', 'todos')),
  puede_fase boolean not null default true,
  puede_comentar boolean not null default true,
  puede_cv boolean not null default true,
  puede_matching boolean not null default true,
  puede_contacto boolean not null default true,
  clics_externos integer not null default 0,
  publicada_en timestamptz,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint careers_ofertas_externa_url check (inscripcion = 'plataforma' or url_externa is not null)
);
create index if not exists careers_ofertas_empresa_idx on public.careers_ofertas (empresa_id);
create index if not exists careers_ofertas_listado_idx on public.careers_ofertas (estado, tipo, publicada_en desc);

create table if not exists public.careers_candidaturas (
  id uuid primary key default gen_random_uuid(),
  oferta_id uuid not null references public.careers_ofertas(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  fase text not null default 'enviada' check (fase in ('enviada', 'en_revision', 'entrevista', 'oferta', 'descartada')),
  carta text,
  cv_path text,
  compartida boolean not null default false,
  notas_internas text,
  match_puntuacion smallint check (match_puntuacion between 0 and 100),
  match_motivo text,
  match_en timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (oferta_id, user_id)
);
create index if not exists careers_candidaturas_user_idx on public.careers_candidaturas (user_id);

-- Personas de la empresa que pueden entrar al portal para una oferta.
create table if not exists public.careers_accesos_empresa (
  id uuid primary key default gen_random_uuid(),
  oferta_id uuid not null references public.careers_ofertas(id) on delete cascade,
  email citext not null,
  invitado_en timestamptz,
  ultimo_acceso timestamptz,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (oferta_id, email)
);
create index if not exists careers_accesos_empresa_email_idx on public.careers_accesos_empresa (email);

create table if not exists public.careers_comentarios (
  id uuid primary key default gen_random_uuid(),
  candidatura_id uuid not null references public.careers_candidaturas(id) on delete cascade,
  autor_id uuid references public.users(id) on delete set null,
  autor_tipo text not null check (autor_tipo in ('empresa', 'admin')),
  texto text not null,
  created_at timestamptz not null default now()
);
create index if not exists careers_comentarios_candidatura_idx on public.careers_comentarios (candidatura_id, created_at);

-- Matching con IA sobre toda la comunidad: perfiles que encajan con una
-- oferta y no se han inscrito. Solo los ve el administrador.
create table if not exists public.careers_sugerencias (
  oferta_id uuid not null references public.careers_ofertas(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  puntuacion smallint not null check (puntuacion between 0 and 100),
  motivo text,
  invitado_en timestamptz,
  created_at timestamptz not null default now(),
  primary key (oferta_id, user_id)
);
create index if not exists careers_sugerencias_user_idx on public.careers_sugerencias (user_id);

drop trigger if exists trg_careers_ofertas_updated_at on public.careers_ofertas;
create trigger trg_careers_ofertas_updated_at before update on public.careers_ofertas
  for each row execute function public.set_updated_at();
drop trigger if exists trg_careers_candidaturas_updated_at on public.careers_candidaturas;
create trigger trg_careers_candidaturas_updated_at before update on public.careers_candidaturas
  for each row execute function public.set_updated_at();

alter table public.careers_acceso enable row level security;
alter table public.careers_miembros enable row level security;
alter table public.careers_empresas enable row level security;
alter table public.careers_ofertas enable row level security;
alter table public.careers_candidaturas enable row level security;
alter table public.careers_accesos_empresa enable row level security;
alter table public.careers_comentarios enable row level security;
alter table public.careers_sugerencias enable row level security;

grant all on public.careers_acceso, public.careers_miembros, public.careers_empresas,
  public.careers_ofertas, public.careers_candidaturas, public.careers_accesos_empresa,
  public.careers_comentarios, public.careers_sugerencias to service_role;

-- 145 · AP Careers: las cuentas las crea el administrador (11-12-2026).
-- Aplicada con la migración careers_usuarios_admin.
alter table public.careers_miembros
  add column if not exists empresa_id uuid references public.careers_empresas(id) on delete set null,
  add column if not exists password_temporal boolean not null default false,
  add column if not exists created_by uuid references public.users(id) on delete set null;
alter table public.careers_miembros drop constraint if exists careers_miembros_rol_check;
alter table public.careers_miembros add constraint careers_miembros_rol_check check (rol in ('alumni', 'alumno', 'empresa', 'admin'));
alter table public.careers_miembros drop constraint if exists careers_miembros_empresa_rol;
alter table public.careers_miembros add constraint careers_miembros_empresa_rol check (rol <> 'empresa' or empresa_id is not null);
create index if not exists careers_miembros_empresa_idx on public.careers_miembros (empresa_id);

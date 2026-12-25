-- 162: marca de envío del correo de Navidad (25-12-2026), para no mandarlo
-- dos veces.
alter table public.users add column if not exists navidad_2026_sent_at timestamptz;

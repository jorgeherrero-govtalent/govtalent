-- =====================================================================
-- 156 · Planes Basic y Professional (21-12-2026)
--
-- Basic (470 €/año, 1 usuario) y Professional (1.290 €/año, hasta 3
-- usuarios) se cobran como la suscripción del Directorio: mismas columnas
-- directorio_* en users y mismos accesos (directorio_accesos). Lo único
-- nuevo es users.cuenta_plan, que dice cuál de los dos es. Las cuentas
-- del Directorio antiguo (350 €) la tienen a null y no cambian.
--
--   Basic         30 créditos al mes  · 5 agentes  · sin invitados
--   Professional  90 créditos al mes  · 15 agentes · 2 invitados
--
-- Los dos dan monitorización (nivel 'pro'). Créditos y agentes son de la
-- cuenta: los comparten el titular y sus invitados.
-- Si cambian estos números, cambiarlos también en lib/planes.js.
-- =====================================================================

alter table public.users
  add column if not exists cuenta_plan text
  check (cuenta_plan in ('basic', 'professional'));

-- El plan de la cuenta a la que pertenece un usuario (la suya o la del
-- titular que le invitó), solo si esa suscripción está sirviendo.
create or replace function public.cuenta_plan_de(p_user uuid)
returns text
language sql
stable security definer
set search_path to 'public'
as $$
  select u.cuenta_plan from users u where u.id = public.directorio_titular_de(p_user);
$$;

-- Usuarios de una cuenta: el titular y sus invitados con cuenta creada.
create or replace function public.usuarios_cuenta(p_titular uuid)
returns setof uuid
language sql
stable security definer
set search_path to 'public'
as $$
  select p_titular
  union
  select u.id from directorio_accesos a join users u on lower(u.email) = lower(a.email)
   where a.titular_id = p_titular;
$$;

-- Monitorización: Basic y Professional cuentan como 'pro'.
create or replace function public.nivel_avisos_de(p_user uuid)
returns text
language sql
stable security definer
set search_path to 'public'
as $$
  select case
    when exists (
      select 1 from users u
      where u.id = p_user
        and u.plan = 'pro'
        and coalesce(u.plan_status, 'active') in ('active', 'trialing', 'past_due')
    ) then 'pro'
    when public.cuenta_plan_de(p_user) is not null then 'pro'
    when exists (
      select 1
      from organization_members m
      join organizations o on o.id = m.organization_id
      where m.user_id = p_user
        and o.plan = 'teams'
        and o.plan_status in ('active', 'trialing', 'past_due')
    ) then 'pro'
    else 'free'
  end;
$$;

-- Agentes activos a la vez: 5 en Basic y 15 en Professional (por cuenta).
-- El resto, como en sql/100.
create or replace function public.limite_alarmas(p_user uuid)
returns integer
language sql
stable security definer
set search_path to 'public'
as $$
  select case public.cuenta_plan_de(p_user)
    when 'basic' then 5
    when 'professional' then 15
    else (
      case
        when public.nivel_avisos_de(p_user) <> 'pro' then 1
        else coalesce((
          select (case
            when coalesce(u.plan_usuarios, 1) <= 1 then 120
            when u.plan_usuarios <= 3 then 500
            when u.plan_usuarios <= 6 then 800
            when u.plan_usuarios <= 10 then 1200
            else 1600
          end) / 20
          from users u where u.id = p_user
        ), 6)
      end
    )
  end;
$$;

-- El trigger cuenta las alarmas de toda la cuenta en Basic y Professional;
-- en el resto, las del usuario, como hasta ahora.
create or replace function public.alarmas_limite_trg()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_activas integer;
  v_limite  integer;
  v_titular uuid;
begin
  if public.nivel_avisos_de(new.user_id) <> 'pro' then
    new.frecuencia := 'semanal';
  end if;

  if new.activa then
    if public.cuenta_plan_de(new.user_id) is not null then
      v_titular := public.directorio_titular_de(new.user_id);
      select count(*) into v_activas
      from sector_alerts
      where user_id in (select public.usuarios_cuenta(v_titular))
        and activa
        and id <> new.id;
    else
      select count(*) into v_activas
      from sector_alerts
      where user_id = new.user_id
        and activa
        and id <> new.id;
    end if;

    v_limite := public.limite_alarmas(new.user_id);
    if v_activas >= v_limite then
      raise exception 'LIMITE_ALARMAS: tu plan permite % alarma(s) activa(s)', v_limite
        using errcode = 'P0001';
    end if;
    new.pausada_por_plan := false;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.creditos_plan_usuario(p_user uuid)
returns integer
language sql
stable security definer
set search_path to 'public'
as $$
  select case public.cuenta_plan_de(p_user)
    when 'professional' then 90
    when 'basic' then 30
    else case when public.tiene_directorio_de(p_user) then 25 else 0 end
  end;
$$;

-- Créditos del mes: 30 en Basic, 90 en Professional y 25 en el
-- Directorio antiguo. En una bolsa de organización, el mayor de sus
-- miembros (no se suman: la cuenta es una).
create or replace function public.creditos_mensuales(p_bolsa bigint)
returns integer
language sql
stable security definer
set search_path to 'public'
as $$
  select coalesce((
    select case
      when b.organization_id is not null then (
        select max(public.creditos_plan_usuario(m.user_id))
          from organization_members m
         where m.organization_id = b.organization_id)
      else public.creditos_plan_usuario(b.user_id)
    end
    from creditos_bolsas b where b.id = p_bolsa
  ), 0);
$$;

-- Las funciones nuevas solo las usan otras funciones de la base de datos.
revoke all on function public.cuenta_plan_de(uuid) from public, anon, authenticated;
revoke all on function public.usuarios_cuenta(uuid) from public, anon, authenticated;
revoke all on function public.creditos_plan_usuario(uuid) from public, anon, authenticated;

-- cuenta_plan solo la escribe el webhook de Stripe: se añade a las
-- columnas que el cliente no puede tocar (junto a directorio_usuarios_extra,
-- que tampoco debería poder cambiar).
CREATE OR REPLACE FUNCTION public.proteger_campos_users()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  reservadas text[] := ARRAY[
    'id', 'email', 'role',
    'plan', 'plan_status', 'plan_started_at', 'plan_renews_at', 'cancel_at_period_end',
    'is_premium', 'premium_source', 'is_founding_member',
    'stripe_customer_id', 'stripe_subscription_id',
    'founder_draft_at', 'profile_reminder_sent_at', 'deletion_requested_at',
    'directorio_status', 'directorio_subscription_id', 'directorio_renews_at',
    'directorio_cancel_at_period_end', 'plan_usuarios',
    'cuenta_plan', 'directorio_usuarios_extra'
  ];
  col text;
BEGIN
  IF NOT public.es_peticion_cliente() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    RAISE EXCEPTION 'No está permitido crear usuarios desde el cliente'
      USING ERRCODE = '42501';
  END IF;

  col := public.columna_reservada_cambiada(to_jsonb(OLD), to_jsonb(NEW), reservadas);
  IF col IS NOT NULL THEN
    RAISE EXCEPTION 'La columna users.% solo se puede modificar desde el servidor', col
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

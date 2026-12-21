-- =====================================================================
-- 157 · Clientes propios para quien no tiene organización (21-12-2026)
--
-- Proyectos permite elegir y crear el cliente al momento (maqueta
-- «Nuevo proyecto y cliente»). Hasta ahora los clientes eran solo de una
-- organización (política clients_de_mi_organizacion), así que alguien
-- con Basic sin organización no podía crear ninguno. Con esto, un
-- cliente sin organización es de quien lo creó.
-- =====================================================================

drop policy if exists clients_propios on public.clients;
create policy clients_propios on public.clients
  for all
  using (organization_id is null and created_by = auth.uid())
  with check (organization_id is null and created_by = auth.uid());

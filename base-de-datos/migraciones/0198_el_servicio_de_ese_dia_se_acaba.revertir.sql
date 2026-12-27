-- Vuelta atrás de la 0198.

create or replace function estook.gestion_no_lo_lleva()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if exists (
    select 1
      from estook.local l
      join estook.organizacion o on o.id = l.organizacion_id
      join estook.suscripcion s on s.organizacion_id = o.id
     where l.id = new.local_id and s.plan = 'gestion' and not s.de_la_casa and not o.es_ejemplo
  ) then
    raise exception 'gestion_no_lo_lleva: el plan de gestión no lleva %', tg_table_name
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

drop function estook.el_plan_de(uuid);
create function estook.el_plan_de(p_organizacion uuid)
returns table (
  plan        text,
  de_la_casa  boolean,
  es_ejemplo  boolean
)
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select s.plan, s.de_la_casa, o.es_ejemplo
    from estook.organizacion o
    join estook.suscripcion s on s.organizacion_id = o.id
   where o.id = p_organizacion
$$;

comment on function estook.el_plan_de(uuid) is
  'El plan de una organización y si es de la casa o de ejemplo: lo que mira la API para Estook TPV (0120). Solo la ejecuta estook_api.';

revoke all on function estook.el_plan_de(uuid) from public;
grant execute on function estook.el_plan_de(uuid) to estook_api;

drop trigger suscripcion_al_dejar_estook_tpv on estook.suscripcion;
drop function estook.al_dejar_estook_tpv();
alter table estook.suscripcion drop column tpv_hasta;

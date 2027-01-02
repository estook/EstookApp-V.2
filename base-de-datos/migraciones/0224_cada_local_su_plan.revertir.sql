-- Vuelta atrás de la 0224.

alter table plataforma.cobro drop column partes;
drop function estook.lo_pagado_sin_empezar();
drop function estook.las_pausas_de_un_local();
drop function estook.los_planes_de_cada_cuenta();

create or replace function estook.cambiar_la_suscripcion(
  p_organizacion uuid,
  p_cambios jsonb,
  p_quien text,
  p_porque text
)
returns void
language plpgsql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  antes  estook.estado_de_suscripcion;
  ahora  estook.estado_de_suscripcion;
  el_plan text;
begin
  select s.estado into antes from estook.suscripcion s where s.organizacion_id = p_organizacion
   for update;
  if not found then
    raise exception 'Esa organización no tiene suscripción.';
  end if;

  update estook.suscripcion s set
    estado             = coalesce((p_cambios ->> 'estado')::estook.estado_de_suscripcion, s.estado),
    plan               = case when p_cambios ? 'plan' then p_cambios ->> 'plan' else s.plan end,
    intervalo          = case when p_cambios ? 'intervalo' then p_cambios ->> 'intervalo' else s.intervalo end,
    locales_pagados    = case when p_cambios ? 'locales_pagados' then (p_cambios ->> 'locales_pagados')::smallint else s.locales_pagados end,
    prueba_hasta       = case when p_cambios ? 'prueba_hasta' then (p_cambios ->> 'prueba_hasta')::date else s.prueba_hasta end,
    periodo_hasta      = case when p_cambios ? 'periodo_hasta' then (p_cambios ->> 'periodo_hasta')::timestamptz else s.periodo_hasta end,
    cancela_al_acabar  = coalesce((p_cambios ->> 'cancela_al_acabar')::boolean, s.cancela_al_acabar),
    impago_desde       = case
                           when not p_cambios ? 'impago' then s.impago_desde
                           when (p_cambios ->> 'impago')::boolean then coalesce(s.impago_desde, now())
                           else null
                         end,
    dias_de_prueba     = case when p_cambios ? 'dias_de_prueba' then (p_cambios ->> 'dias_de_prueba')::smallint else s.dias_de_prueba end,
    stripe_modo        = case when p_cambios ? 'stripe_modo' then p_cambios ->> 'stripe_modo' else s.stripe_modo end,
    stripe_cliente     = case when p_cambios ? 'stripe_cliente' then p_cambios ->> 'stripe_cliente' else s.stripe_cliente end,
    stripe_suscripcion = case when p_cambios ? 'stripe_suscripcion' then p_cambios ->> 'stripe_suscripcion' else s.stripe_suscripcion end,
    tarjeta            = case when p_cambios ? 'tarjeta' then p_cambios ->> 'tarjeta' else s.tarjeta end,
    pausa_empezo       = case when p_cambios ? 'pausa_empezo' then (p_cambios ->> 'pausa_empezo')::date else s.pausa_empezo end,
    vuelve_a_plan      = case when p_cambios ? 'vuelve_a_plan' then p_cambios ->> 'vuelve_a_plan' else s.vuelve_a_plan end,
    vuelve_a_intervalo = case when p_cambios ? 'vuelve_a_intervalo' then p_cambios ->> 'vuelve_a_intervalo' else s.vuelve_a_intervalo end,
    pide_plan          = case when p_cambios ? 'pide_plan' then p_cambios ->> 'pide_plan' else s.pide_plan end,
    pide_intervalo     = case when p_cambios ? 'pide_intervalo' then p_cambios ->> 'pide_intervalo' else s.pide_intervalo end,
    pide_locales       = case when p_cambios ? 'pide_locales' then (p_cambios ->> 'pide_locales')::smallint else s.pide_locales end,
    pide_el            = case when p_cambios ? 'pide_el' then (p_cambios ->> 'pide_el')::timestamptz else s.pide_el end
   where s.organizacion_id = p_organizacion
  returning s.estado, s.plan into ahora, el_plan;

  if ahora is distinct from antes then
    insert into plataforma.cambio_de_suscripcion (organizacion_id, de_estado, a_estado, plan, quien, porque)
    values (p_organizacion, antes::text, ahora::text, el_plan, p_quien, p_porque);
  end if;
end;
$$;

drop function estook.poner_los_planes_al_dia(uuid);
drop function estook.caben_en_lo_pagado(uuid, jsonb);
drop function estook.poner_los_planes(uuid, jsonb);
drop trigger local_su_plan_lo_cambia_quien_paga on estook.local;
drop function estook.su_plan_lo_cambia_quien_paga();
drop trigger local_al_cambiar_su_plan on estook.local;
drop function estook.al_cambiar_el_plan_de_un_local();

create or replace function estook.quien_cobra_por_internet(p_local uuid)
returns table (cuenta text, plan text)
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select o.codigo::text, s.plan::text
    from estook.local l
    join estook.organizacion o on o.id = l.organizacion_id
    left join estook.suscripcion s on s.organizacion_id = o.id
   where l.id = p_local and estook.es_el_sistema()
$$;

create or replace function estook.gestion_no_lo_lleva()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  sube_tarde interval := case when tg_table_name in ('cuenta', 'turno_de_caja')
                              then interval '7 days' else interval '0' end;
begin
  if exists (
    select 1
      from estook.local l
      join estook.organizacion o on o.id = l.organizacion_id
      join estook.suscripcion s on s.organizacion_id = o.id
     where l.id = new.local_id and s.plan = 'gestion' and not s.de_la_casa and not o.es_ejemplo
       and (s.tpv_hasta is null or now() > s.tpv_hasta + sube_tarde)
  ) then
    raise exception 'gestion_no_lo_lleva: el plan de gestión no lleva %', tg_table_name
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

drop function estook.el_plan_del_local(uuid);

alter table estook.local
  drop column vuelve_a_plan,
  drop column pausa_empezo,
  drop column tpv_hasta,
  drop column pide_plan,
  drop column plan;

alter table estook.suscripcion
  drop column pide_por_plan,
  drop column por_plan;

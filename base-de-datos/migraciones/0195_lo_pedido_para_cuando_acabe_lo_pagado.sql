-- 0195 · Lo que se ha pedido para cuando acabe lo pagado (0227)
--
-- Bajar de plan, quitar un local, pasar de pagar al año a pagar al mes y la Pausa ya no entran en el
-- momento: esperan al final de lo pagado, y así no sobra dinero. Mientras tanto se enseña («El 12 de enero
-- pasas a pagar al mes») y se puede quitar. Quien lo guarda de verdad es Stripe, en el calendario de la
-- suscripción; esto es su copia, para leerla sin preguntárselo cada vez.

alter table estook.suscripcion
  add column pide_plan      text,
  add column pide_intervalo text,
  add column pide_locales   smallint,
  add column pide_el        timestamptz,
  add constraint suscripcion_pide_plan_conocido
    check (pide_plan is null or pide_plan in ('esencial', 'pro', 'pay', 'pausa')),
  add constraint suscripcion_pide_intervalo_conocido
    check (pide_intervalo is null or pide_intervalo in ('mes', 'ano')),
  add constraint suscripcion_pide_entero
    check (
      (pide_plan is null and pide_intervalo is null and pide_locales is null and pide_el is null)
      or (pide_plan is not null and pide_intervalo is not null and pide_locales >= 1 and pide_el is not null)
    );

comment on column estook.suscripcion.pide_plan is
  'El plan al que pasa al acabar lo pagado (0227). Nulo: no ha pedido nada. Es la copia de lo que Stripe tiene programado.';
comment on column estook.suscripcion.pide_el is 'El instante en que entra lo pedido: cuando acaba lo pagado.';

-- La de la 0105 entera, con lo pedido.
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

-- Lo pedido de una cuenta, para su ficha en el admin: el admin no lee la suscripción de nadie a pelo.
create function estook.lo_que_ha_pedido(p_organizacion uuid)
returns table (plan text, intervalo text, locales smallint, el timestamptz, pagados smallint)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not estook.es_admin_o_el_sistema() then
    raise exception 'Solo el admin lee la ficha de un cliente.' using errcode = '42501';
  end if;

  return query
    select s.pide_plan, s.pide_intervalo, s.pide_locales, s.pide_el, s.locales_pagados
      from estook.suscripcion s
     where s.organizacion_id = p_organizacion and s.pide_plan is not null;
end;
$$;

comment on function estook.lo_que_ha_pedido(uuid) is
  'El cambio de plan que entra al acabar lo pagado (0227), para la ficha del cliente en el admin.';

revoke all on function estook.lo_que_ha_pedido(uuid) from public;
grant execute on function estook.lo_que_ha_pedido(uuid) to estook_api;

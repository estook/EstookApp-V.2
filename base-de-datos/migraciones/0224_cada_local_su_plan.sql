-- 0224 · Cada local, su plan (decisión 0286, M37)
--
-- Una empresa puede tener un restaurante en Pro y otro en Gestión, **en una sola suscripción y una sola
-- factura**: Stripe lleva una línea por plan, con cuántos locales van en él.
--
--   · `suscripcion.por_plan`   lo que dice Stripe: {"pro": 1, "gestion": 1}. Nulo si van todos en el mismo
--   · `local.plan`             el de ese local. **Nulo, el de la empresa**, que es lo de siempre
--   · `local.pide_plan`        al que pasa cuando acabe lo pagado
--
-- `suscripcion.plan` sigue siendo el de todos; si cada uno lleva el suyo, el mayor. Lo de una cuenta con un
-- solo plan no cambia en nada.
--
-- **El plan de un local solo lo cambia quien lleva la cuenta**, y lo niega la base, como cerrarlo (0199).

alter table estook.suscripcion
  add column por_plan      jsonb,
  add column pide_por_plan jsonb,
  add constraint suscripcion_por_plan_es_un_objeto check (por_plan is null or jsonb_typeof(por_plan) = 'object'),
  add constraint suscripcion_pide_por_plan_es_un_objeto
    check (pide_por_plan is null or jsonb_typeof(pide_por_plan) = 'object');

comment on column estook.suscripcion.por_plan is
  'Cuántos locales se pagan en cada plan, si no van todos en el mismo (0286). Es la copia de las líneas de Stripe.';
comment on column estook.suscripcion.pide_por_plan is
  'Lo mismo, de lo que entra al acabar lo pagado (0286).';

alter table estook.local
  add column plan          text,
  add column pide_plan     text,
  add column tpv_hasta     timestamptz,
  add column pausa_empezo  date,
  add column vuelve_a_plan text,
  add constraint local_plan_conocido
    check (plan is null or plan in ('gestion', 'esencial', 'pro', 'pay', 'pausa')),
  add constraint local_pide_plan_conocido
    check (pide_plan is null or pide_plan in ('gestion', 'esencial', 'pro', 'pay', 'pausa')),
  add constraint local_vuelve_a_plan_conocido
    check (vuelve_a_plan is null or vuelve_a_plan in ('gestion', 'esencial', 'pro', 'pay'));

comment on column estook.local.plan is
  'El plan de este local (0286). Vacío: el de la empresa.';
comment on column estook.local.pide_plan is
  'El plan al que pasa este local al acabar lo pagado (0286). Vacío: el que diga la empresa.';
comment on column estook.local.tpv_hasta is
  'Hasta cuándo sigue Estook TPV en este local al dejar Pro o Pay (0232, 0286).';
comment on column estook.local.pausa_empezo is
  'El día que empezó la última Pausa de este local, si se pausó él solo (0286).';
comment on column estook.local.vuelve_a_plan is
  'El plan al que vuelve este local de su Pausa (0286).';

-- ── El plan de un local ──────────────────────────────────────────────────────

create function estook.el_plan_del_local(p_local uuid)
returns table (
  plan        text,
  de_la_casa  boolean,
  es_ejemplo  boolean,
  tpv_hasta   timestamptz
)
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select coalesce(l.plan, s.plan), s.de_la_casa, o.es_ejemplo,
         case when coalesce(l.plan, s.plan) in ('pro', 'pay') and s.tpv_hasta is null then null
              else greatest(l.tpv_hasta, s.tpv_hasta) end
    from estook.local l
    join estook.organizacion o on o.id = l.organizacion_id
    join estook.suscripcion s on s.organizacion_id = o.id
   where l.id = p_local
$$;

comment on function estook.el_plan_del_local(uuid) is
  'El plan de un local, si su empresa es de la casa o de ejemplo, y hasta cuándo sigue Estook TPV en él (0286). Solo la ejecuta estook_api.';

revoke all on function estook.el_plan_del_local(uuid) from public;
grant execute on function estook.el_plan_del_local(uuid) to estook_api;

-- La de la 0198, mirando el plan de ese local.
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
      from estook.el_plan_del_local(new.local_id) p
     where p.plan = 'gestion' and not p.de_la_casa and not p.es_ejemplo
       and (p.tpv_hasta is null or now() > p.tpv_hasta + sube_tarde)
  ) then
    raise exception 'gestion_no_lo_lleva: el plan de gestión no lleva %', tg_table_name
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

-- La de la 0216, con el plan de ese local: cobrar por internet es de Pay.
create or replace function estook.quien_cobra_por_internet(p_local uuid)
returns table (cuenta text, plan text)
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select o.codigo::text, coalesce(l.plan, s.plan)::text
    from estook.local l
    join estook.organizacion o on o.id = l.organizacion_id
    left join estook.suscripcion s on s.organizacion_id = o.id
   where l.id = p_local and estook.es_el_sistema()
$$;

-- ── Lo que pasa cuando cambia ────────────────────────────────────────────────

create function estook.al_cambiar_el_plan_de_un_local()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  el_de_todos text;
  antes text;
  ahora text;
begin
  select s.plan into el_de_todos from estook.suscripcion s where s.organizacion_id = new.organizacion_id;
  antes := coalesce(old.plan, el_de_todos);
  ahora := coalesce(new.plan, el_de_todos);
  if antes is not distinct from ahora then
    return new;
  end if;

  -- Al dejar Pro o Pay, Estook TPV sigue hasta que acabe ese día de servicio, como en la 0198. Si no hay ningún
  -- aparato trabajando —un local que se está montando—, no hay servicio que acabar.
  if ahora in ('pro', 'pay') then
    new.tpv_hasta := null;
  elsif antes in ('pro', 'pay')
        and exists (select 1 from estook.terminal t where t.local_id = new.id and t.retirado_en is null) then
    new.tpv_hasta := (date_trunc('day', now() at time zone new.zona_horaria)
                      + case when (now() at time zone new.zona_horaria)::time >= new.hora_de_corte
                             then interval '1 day' else interval '0' end
                      + new.hora_de_corte) at time zone new.zona_horaria;
  end if;

  -- La Pausa de un solo local: desde hoy cuentan los seis y los doce meses (0135).
  if ahora = 'pausa' then
    new.pausa_empezo := (now() at time zone 'Europe/Madrid')::date;
    new.vuelve_a_plan := coalesce(antes, 'pro');
  elsif antes = 'pausa' then
    new.vuelve_a_plan := null;
  end if;
  return new;
end;
$$;

comment on function estook.al_cambiar_el_plan_de_un_local() is
  'Al cambiar el plan de un local: el servicio de ese día en Estook TPV, y cuándo empieza y acaba su Pausa (0286).';

revoke all on function estook.al_cambiar_el_plan_de_un_local() from public;
grant execute on function estook.al_cambiar_el_plan_de_un_local() to estook_api;

create trigger local_al_cambiar_su_plan before update of plan on estook.local
  for each row execute function estook.al_cambiar_el_plan_de_un_local();

create function estook.su_plan_lo_cambia_quien_paga()
returns trigger
language plpgsql
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  -- Un gerente edita la ficha de su local, y por ahí no cambia lo que se paga: va por `poner_los_planes`.
  if current_user = 'estook_api'
     and (tg_op = 'INSERT' and num_nonnulls(new.plan, new.pide_plan, new.tpv_hasta, new.pausa_empezo, new.vuelve_a_plan) > 0
          or tg_op = 'UPDATE'
             and (new.plan, new.pide_plan, new.tpv_hasta, new.pausa_empezo, new.vuelve_a_plan)
                 is distinct from
                 (old.plan, old.pide_plan, old.tpv_hasta, old.pausa_empezo, old.vuelve_a_plan)) then
    raise exception 'El plan de un local lo cambia quien lleva la cuenta.' using errcode = '42501';
  end if;
  return new;
end;
$$;

comment on function estook.su_plan_lo_cambia_quien_paga() is
  'Nadie cambia el plan de un local editando su ficha (0286).';

create trigger local_su_plan_lo_cambia_quien_paga
  before insert or update of plan, pide_plan, tpv_hasta, pausa_empezo, vuelve_a_plan on estook.local
  for each row execute function estook.su_plan_lo_cambia_quien_paga();

-- El de cada uno, después de cambiarlo en Stripe: `[{"id": "…", "plan": "pro", "pide": null}]`.
create function estook.poner_los_planes(p_organizacion uuid, p_planes jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not estook.es_el_sistema()
     and estook.nivel_de_permiso_en_organizacion(
           estook.persona_actual(), p_organizacion, 'dato.facturacion') <> 'ver_y_editar' then
    raise exception 'El plan de un local lo cambia quien lleva la cuenta.' using errcode = '42501';
  end if;
  update estook.local l
     set plan = x.plan, pide_plan = x.pide
    from jsonb_to_recordset(p_planes) as x (id uuid, plan text, pide text)
   where l.id = x.id and l.organizacion_id = p_organizacion
     and (l.plan, l.pide_plan) is distinct from (x.plan, x.pide);
end;
$$;

comment on function estook.poner_los_planes(uuid, jsonb) is
  'Pone el plan de cada local y al que pasa (0286). Lo primero que mira es quién.';

revoke all on function estook.poner_los_planes(uuid, jsonb) from public;
grant execute on function estook.poner_los_planes(uuid, jsonb) to estook_api;

-- ── Los planes, al día con lo que dice Stripe ────────────────────────────────
--
-- Se llama cada vez que se guarda la suscripción, venga de la pantalla, de un aviso repetido o del reloj: el
-- resultado es el mismo. Falso si lo que se paga no cuadra con lo que tienen: se reparte sin dar de más, y la
-- API avisa a quien lleva Estook.
create function estook.poner_los_planes_al_dia(p_organizacion uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  s estook.suscripcion;
  uno record;
  quedan jsonb;
  le_toca text;
  cuadra boolean := true;
begin
  select * into s from estook.suscripcion x where x.organizacion_id = p_organizacion;
  if s.stripe_suscripcion is null or s.de_la_casa then
    return true;
  end if;

  if s.por_plan is null and s.pide_por_plan is null then
    update estook.local l set plan = null, pide_plan = null
     where l.organizacion_id = p_organizacion and (l.plan is not null or l.pide_plan is not null);
    -- Si ya no está en Pausa, no vuelve a ningún sitio.
    update estook.local l set vuelve_a_plan = null
     where l.organizacion_id = p_organizacion and l.vuelve_a_plan is not null and s.plan is distinct from 'pausa';
    return true;
  end if;

  if s.por_plan is null then
    -- Hoy van todos en el mismo, y al acabar lo pagado, no: cada uno dice ya el suyo.
    update estook.local l set plan = s.plan
     where l.organizacion_id = p_organizacion and l.activo and l.plan is distinct from s.plan;
    return true;
  end if;

  if not estook.caben_en_lo_pagado(p_organizacion, s.por_plan) then
    cuadra := false;
    quedan := s.por_plan;
    -- Primero, los que tienen uno de los que se pagan, por antigüedad; y a los demás, el mayor que quede.
    for uno in
      select l.id, l.plan as tiene from estook.local l
       where l.organizacion_id = p_organizacion and l.activo and (l.cierra_el is null or l.cierra_el > now())
       order by coalesce((s.por_plan ->> l.plan)::integer, 0) = 0, l.creado_en, l.id
    loop
      le_toca := case when coalesce((quedan ->> uno.tiene)::integer, 0) > 0 then uno.tiene end;
      if le_toca is null then
        select p.plan into le_toca
          from unnest(array['pay', 'pro', 'esencial', 'gestion', 'pausa']) with ordinality as p (plan, orden)
         where coalesce((quedan ->> p.plan)::integer, 0) > 0
         order by p.orden limit 1;
      end if;
      exit when le_toca is null;
      quedan := jsonb_set(quedan, array[le_toca], to_jsonb((quedan ->> le_toca)::integer - 1));
      update estook.local l set plan = le_toca where l.id = uno.id and l.plan is distinct from le_toca;
    end loop;
  end if;

  -- Sin nada programado, nadie pasa a otro.
  if s.pide_el is null then
    update estook.local l set pide_plan = null
     where l.organizacion_id = p_organizacion and l.pide_plan is not null;
  end if;
  return cuadra;
end;
$$;

comment on function estook.poner_los_planes_al_dia(uuid) is
  'Pone el plan de cada local igual que lo que se paga en Stripe (0286). Falso si no cuadraba.';

-- Si los locales que se pagan caben en esos planes.
create function estook.caben_en_lo_pagado(p_organizacion uuid, p_por_plan jsonb)
returns boolean
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select coalesce(bool_and(van.plan is not null
                           and van.cuantos <= coalesce((p_por_plan ->> van.plan)::integer, 0)), true)
    from (
      select l.plan, count(*) as cuantos
        from estook.local l
       where l.organizacion_id = p_organizacion and l.activo and (l.cierra_el is null or l.cierra_el > now())
       group by 1
    ) van
$$;

comment on function estook.caben_en_lo_pagado(uuid, jsonb) is
  'Si los locales de una empresa caben en los planes que paga (0286).';

revoke all on function estook.caben_en_lo_pagado(uuid, jsonb) from public;
grant execute on function estook.caben_en_lo_pagado(uuid, jsonb) to estook_api;
revoke all on function estook.poner_los_planes_al_dia(uuid) from public;
grant execute on function estook.poner_los_planes_al_dia(uuid) to estook_api;

-- ── Guardar lo que dice Stripe ───────────────────────────────────────────────
--
-- La de la 0195, entera, con cuántos locales van en cada plan. Y el día que llega lo que se había pedido —lo
-- que dice Stripe es justo eso—, cada local pasa al suyo.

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
  habia  estook.suscripcion;
  queda  estook.suscripcion;
begin
  select * into habia from estook.suscripcion s where s.organizacion_id = p_organizacion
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
    pide_el            = case when p_cambios ? 'pide_el' then (p_cambios ->> 'pide_el')::timestamptz else s.pide_el end,
    por_plan           = case when p_cambios ? 'por_plan' then nullif(p_cambios -> 'por_plan', 'null'::jsonb) else s.por_plan end,
    pide_por_plan      = case when p_cambios ? 'pide_por_plan' then nullif(p_cambios -> 'pide_por_plan', 'null'::jsonb) else s.pide_por_plan end
   where s.organizacion_id = p_organizacion
  returning * into queda;

  if habia.pide_el is not null and queda.pide_el is null
     and (queda.plan, queda.por_plan, queda.locales_pagados)
         is not distinct from (habia.pide_plan, habia.pide_por_plan, habia.pide_locales) then
    update estook.local l set plan = l.pide_plan, pide_plan = null
     where l.organizacion_id = p_organizacion and l.activo and l.pide_plan is not null;
  end if;

  if queda.estado is distinct from habia.estado then
    insert into plataforma.cambio_de_suscripcion (organizacion_id, de_estado, a_estado, plan, quien, porque)
    values (p_organizacion, habia.estado::text, queda.estado::text, queda.plan, p_quien, p_porque);
  end if;
end;
$$;

-- ── Lo que leen el reloj y el admin ──────────────────────────────────────────

create function estook.los_planes_de_cada_cuenta()
returns table (organizacion_id uuid, por_plan jsonb, pide_por_plan jsonb)
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select s.organizacion_id, s.por_plan, s.pide_por_plan
    from estook.suscripcion s
   where estook.es_admin_o_el_sistema() and (s.por_plan is not null or s.pide_por_plan is not null)
$$;

comment on function estook.los_planes_de_cada_cuenta() is
  'Las cuentas con cada local en su plan, y cuántos van en cada uno (0286). Solo para el admin y el reloj.';

revoke all on function estook.los_planes_de_cada_cuenta() from public;
grant execute on function estook.los_planes_de_cada_cuenta() to estook_api;

-- Los locales que se pausaron solos, para que el reloj los traiga de vuelta a los seis meses.
create function estook.las_pausas_de_un_local()
returns table (organizacion_id uuid, local_id uuid, nombre text, pausa_empezo date, vuelve_a_plan text)
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select l.organizacion_id, l.id, l.nombre::text, l.pausa_empezo, l.vuelve_a_plan
    from estook.local l
    join estook.suscripcion s on s.organizacion_id = l.organizacion_id
   where estook.es_el_sistema() and l.activo
     and coalesce(l.plan, s.plan) = 'pausa' and l.pausa_empezo is not null and l.vuelve_a_plan is not null
$$;

comment on function estook.las_pausas_de_un_local() is
  'Los locales en Pausa que se pausaron solos (0286), con cuándo empezó y a qué plan vuelven. Solo para el reloj.';

revoke all on function estook.las_pausas_de_un_local() from public;
grant execute on function estook.las_pausas_de_un_local() to estook_api;

-- Lo que se paga y todavía no ha empezado, en quien paga dos locales o más: los que están sin crear y los que
-- tienen el alta a medias. Con ello sale el correo de una semana antes del cobro. El que ya se ha dicho que no se
-- quiere —se cierra, o «Solo tengo estos»— no cuenta.
create function estook.lo_pagado_sin_empezar()
returns table (organizacion_id uuid, cobro_el date, sin_crear integer, a_medias text[])
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select van.organizacion_id, van.cobro_el, van.sin_crear, van.a_medias
    from (
      select s.organizacion_id,
             (s.periodo_hasta at time zone 'Europe/Madrid')::date as cobro_el,
             greatest(0, coalesce(s.pide_locales, s.locales_pagados) - count(l.id))::integer as sin_crear,
             coalesce(array_agg(l.nombre::text order by l.creado_en, l.id) filter (where not l.onboarding_terminado),
                      '{}') as a_medias
        from estook.suscripcion s
        join estook.organizacion o on o.id = s.organizacion_id
        left join estook.local l on l.organizacion_id = s.organizacion_id and l.activo and l.cierra_el is null
       where estook.es_el_sistema() and not s.de_la_casa and not o.es_ejemplo
         and s.estado in ('activa', 'prueba') and not s.cancela_al_acabar
         and s.plan is distinct from 'pausa' and s.stripe_suscripcion is not null
         and s.periodo_hasta is not null and s.locales_pagados >= 2
       group by s.organizacion_id, s.periodo_hasta, s.pide_locales, s.locales_pagados
    ) van
   where van.sin_crear > 0 or cardinality(van.a_medias) > 0
$$;

comment on function estook.lo_pagado_sin_empezar() is
  'Las cuentas que pagan un local que no ha empezado, y cuándo se les cobra otra vez (0286). Solo para el reloj.';

revoke all on function estook.lo_pagado_sin_empezar() from public;
grant execute on function estook.lo_pagado_sin_empezar() to estook_api;

-- ── De qué es cada cobro ─────────────────────────────────────────────────────

alter table plataforma.cobro add column partes jsonb;
comment on column plataforma.cobro.partes is
  'Lo de cada plan, si la factura lleva más de uno (0286): [{plan, locales, sin_iva}]. Suman `sin_iva`.';

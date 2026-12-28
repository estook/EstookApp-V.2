-- 0203 · Los objetivos de cada uno y lo que cuesta cada servicio (Servicio y Negocio, entrega 1; decisión 0241)
--
-- Los objetivos se ponen en Equipo › Personas, persona a persona (Richi, 28-dic).
--
--   · **`cada_uno_lo_ve`, también en el de una persona**: nulo, lo que diga el de todos.
--   · **`centimos` nulo en el de una persona**: tiene el de todos, y solo cambia si lo ve.
--   · **Un objetivo de platos**, si se quiere: «40 postres al mes», de un plato o de una sección.
--   · `lo_que_he_vendido` mira lo que ve cada uno, y `los_platos_de_alguien` cuenta los de su objetivo.
--   · `lo_fichado_por_servicio`: las horas de cada día partidas a las 17:00, para saber cuánto se lleva el
--     personal en las comidas y en las cenas.
--
-- Nada de lo puesto cambia: lo de antes sigue igual y se lee igual.

-- ── El objetivo de una persona ───────────────────────────────────────────────

alter table estook.objetivo_de_venta
  drop constraint objetivo_de_venta_lo_ve_solo_el_general,
  alter column periodo drop not null,
  alter column centimos drop not null,
  add constraint objetivo_de_venta_el_de_todos_entero check (
    persona_id is not null or (centimos is not null and cada_uno_lo_ve is not null)
  ),
  add constraint objetivo_de_venta_cifra_con_su_periodo check ((centimos is null) = (periodo is null)),
  add constraint objetivo_de_venta_dice_algo check (centimos is not null or cada_uno_lo_ve is not null);

comment on column estook.objetivo_de_venta.cada_uno_lo_ve is
  'Si lo ve en su móvil. En el de todos, siempre puesto; en el de una persona, nulo es lo que diga el de todos (0241).';
comment on column estook.objetivo_de_venta.centimos is
  'Lo que debería vender en ese periodo, sin IVA, en céntimos: de 1 € a 1.000.000 €. Nulo en una persona: el de todos (0241).';

-- ── El objetivo de platos ────────────────────────────────────────────────────

create table estook.objetivo_de_platos (
  id            uuid         primary key default gen_random_uuid(),
  local_id      uuid         not null references estook.local (id) on delete cascade,
  persona_id    uuid         not null references estook.persona (id) on delete cascade,
  -- De un plato o de una sección entera: uno de los dos.
  plato_id      uuid         references estook.plato (id) on delete cascade,
  seccion_id    uuid         references estook.seccion_de_carta (id) on delete cascade,
  unidades      integer      not null,
  periodo       text         not null,
  cambiado_en   timestamptz  not null default now(),
  cambiado_por  uuid         references estook.persona (id) on delete set null,
  version       integer      not null default 1,

  constraint objetivo_de_platos_uno_por_persona unique (local_id, persona_id),
  constraint objetivo_de_platos_de_que check ((plato_id is null) <> (seccion_id is null)),
  constraint objetivo_de_platos_en_rango check (unidades between 1 and 100000),
  constraint objetivo_de_platos_periodo_conocido check (periodo in ('semana', 'mes'))
);

comment on table estook.objetivo_de_platos is
  'Cuántas unidades de un plato o de una sección quiere el local que venda alguien, a la semana o al mes (0241). Lo pone quien pone los objetivos; cada uno lee el suyo.';

create index objetivo_de_platos_por_persona on estook.objetivo_de_platos (persona_id);
create index objetivo_de_platos_por_plato on estook.objetivo_de_platos (plato_id) where plato_id is not null;
create index objetivo_de_platos_por_seccion on estook.objetivo_de_platos (seccion_id) where seccion_id is not null;

create trigger objetivo_de_platos_sube_version before update on estook.objetivo_de_platos
  for each row execute function estook.subir_version();

alter table estook.objetivo_de_platos enable row level security;

create policy objetivo_de_platos_lectura on estook.objetivo_de_platos
  for select using (
    -- `puede_ver`: con el local cerrado (0234) se siguen mirando.
    persona_id = estook.persona_actual() or estook.puede_ver('accion.poner_objetivos', local_id)
  );

-- Solo a gente de ese local, y de su carta.
create policy objetivo_de_platos_escritura on estook.objetivo_de_platos
  for all using (estook.puede_editar('accion.poner_objetivos', local_id))
  with check (
    estook.puede_editar('accion.poner_objetivos', local_id)
    and persona_id in (select estook.quien_lleva_el_servicio(local_id))
    and (plato_id is null
         or exists (select 1 from estook.plato p where p.id = plato_id and p.local_id = objetivo_de_platos.local_id))
    and (seccion_id is null
         or exists (select 1 from estook.seccion_de_carta s
                     where s.id = seccion_id and s.local_id = objetivo_de_platos.local_id))
  );

revoke all on estook.objetivo_de_platos from public;
grant select, insert, update, delete on estook.objetivo_de_platos to estook_api;

-- ── Lo que ve cada uno de lo suyo ────────────────────────────────────────────

-- De dentro: la usan las dos de abajo, con sus permisos. La API no la llama.
create function estook.ve_lo_que_vende(p_local uuid, p_persona uuid)
returns boolean
language plpgsql
stable
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  return estook.puede_ver('app.servicio', p_local)
     and coalesce(
           (select o.cada_uno_lo_ve from estook.objetivo_de_venta o
             where o.local_id = p_local and o.persona_id = p_persona),
           (select o.cada_uno_lo_ve from estook.objetivo_de_venta o
             where o.local_id = p_local and o.persona_id is null),
           true);
end;
$$;
comment on function estook.ve_lo_que_vende(uuid, uuid) is
  'Si alguien ve en su móvil lo que ha vendido y su objetivo: lo que diga el suyo o, si no dice nada, el de todos (0241).';
revoke all on function estook.ve_lo_que_vende(uuid, uuid) from public;

-- La de la 0184, entera, con lo que ve cada uno.
create or replace function estook.lo_que_he_vendido(p_local uuid, p_desde date, p_hasta date)
returns table (se_ve boolean, centimos_con_iva bigint, mesas integer)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  v_persona uuid := estook.persona_actual();
begin
  if v_persona is null
     or not estook.ve_lo_que_vende(p_local, v_persona) then
    -- Sin error: una excepción dejaría la transacción de la API a medias. Se dice que no se ve.
    return query select false, 0::bigint, 0;
    return;
  end if;
  return query
    with el_local as (
      select l.zona_horaria, l.hora_de_corte from estook.local l where l.id = p_local
    ), suyas as materialized (
      select c.id, c.liberada_en
        from estook.cuenta c, el_local el
       where c.local_id = p_local
         and c.camarero_id = v_persona
         and c.anulada_en is null
         and c.unida_a is null
         -- Primero por fechas a bulto, que es lo que usa su índice; el día justo, debajo.
         and coalesce(c.liberada_en, c.anulada_en, c.abierta_en)
               >= (p_desde::timestamp at time zone 'UTC') - interval '2 days'
         and coalesce(c.liberada_en, c.anulada_en, c.abierta_en)
               < (p_hasta::timestamp at time zone 'UTC') + interval '3 days'
         and ((coalesce(c.liberada_en, c.abierta_en) at time zone el.zona_horaria)
               - el.hora_de_corte::interval)::date between p_desde and p_hasta
         -- Desde la 0144, solo las cobradas (a partes iguales, cuando ya está libre).
         and exists (select 1 from estook.cobro co
                      where co.cuenta_id = c.id and facturacion.la_venta_sigue_en_pie(co.documento_id)
                        and (c.liberada_en is not null
                             or exists (select 1 from estook.cobro_de_linea cl
                                         where cl.cobro_id = co.id)))
    ), devuelto as (
      select coalesce(sum(-dr.total), 0)::bigint as importe
        from facturacion.rectificacion r
        join facturacion.documento dr on dr.id = r.rectificativa_id
        cross join el_local el
       where r.clase = 'devolucion'
         and dr.local_id = p_local
         and dr.preparado_en >= (p_desde::timestamp at time zone 'UTC') - interval '2 days'
         and dr.preparado_en < (p_hasta::timestamp at time zone 'UTC') + interval '3 days'
         and facturacion.sigue_en_pie(dr.id)
         and ((dr.preparado_en at time zone el.zona_horaria) - el.hora_de_corte::interval)::date
               between p_desde and p_hasta
         and exists (
           -- El ticket devuelto, o los que se canjearon por esa factura. Cada cosa por su clave: con un
           -- «o», leía los cobros y las mesas de todos los restaurantes.
           select 1
             from (select r.documento_id as id
                   union all
                   select k.ticket_id from facturacion.canje k where k.factura_id = r.documento_id) t
             join estook.cobro co on co.documento_id = t.id
            where (select cu.camarero_id from estook.cuenta cu where cu.id = co.cuenta_id) = v_persona
         )
    )
    select true,
           greatest(0, coalesce(sum(ld.precio_centimos::bigint * coalesce(co.cobradas, ld.cantidad)
                               - coalesce(co.descuento, 0)), 0)
                       - (select d.importe from devuelto d))::bigint,
           (select count(*)::integer from suyas)
      from estook.linea_de_cuenta ld
      join suyas cu on cu.id = ld.cuenta_id
      -- Lo que se cobró de cada plato, con su descuento (0184).
      left join estook.lo_cobrado_de_unas_cuentas((select array_agg(s.id) from suyas s)) co
             on co.linea_id = ld.id
     where ld.quitada_en is null
       -- Desde la 0154 un plato puede ir en varios cobros: se mira sin repetir el plato.
       and case
             when exists (select 1 from estook.cobro_de_linea cl where cl.linea_id = ld.id) then
               exists (select 1 from estook.cobro_de_linea cl
                         join estook.cobro co on co.id = cl.cobro_id
                        where cl.linea_id = ld.id and facturacion.la_venta_sigue_en_pie(co.documento_id))
             else cu.liberada_en is not null and exists (
               select 1 from estook.cobro pt
                where pt.cuenta_id = ld.cuenta_id and pt.parte is not null
                  and facturacion.la_venta_sigue_en_pie(pt.documento_id)
             )
           end;
end;
$$;

-- **Cuántas unidades ha vendido alguien** de un plato o de una sección: lo cobrado menos lo devuelto, sin lo
-- de dentro de un menú, que no lo vende quien lo sirve. La suya, si la ve; la de otro, quien pone los objetivos.
create function estook.los_platos_de_alguien(
  p_local uuid, p_persona uuid, p_desde date, p_hasta date, p_plato uuid, p_seccion uuid)
returns integer
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  v_yo uuid := estook.persona_actual();
begin
  if v_yo is null
     or not ((p_persona = v_yo and estook.ve_lo_que_vende(p_local, v_yo))
             or (estook.puede_ver('dato.ventas', p_local)
                 and estook.puede_ver('accion.poner_objetivos', p_local))) then
    return null;
  end if;
  return (
    with suyas as materialized (
      select c.id, c.liberada_en
        from estook.cuenta c
        join estook.local l on l.id = c.local_id
       where c.local_id = p_local
         and c.camarero_id = p_persona
         and c.anulada_en is null
         and c.unida_a is null
         and coalesce(c.liberada_en, c.anulada_en, c.abierta_en)
               >= (p_desde::timestamp at time zone 'UTC') - interval '2 days'
         and coalesce(c.liberada_en, c.anulada_en, c.abierta_en)
               < (p_hasta::timestamp at time zone 'UTC') + interval '3 days'
         and ((coalesce(c.liberada_en, c.abierta_en) at time zone l.zona_horaria)
               - l.hora_de_corte::interval)::date between p_desde and p_hasta
    ), platos as materialized (
      select ld.id, ld.cuenta_id, ld.cantidad, s.liberada_en
        from suyas s
        join estook.linea_de_cuenta ld on ld.cuenta_id = s.id
        join estook.plato p on p.id = ld.plato_id
       where ld.quitada_en is null
         and ld.parte_de is null
         and case when p_plato is not null then p.id = p_plato else p.seccion_id = p_seccion end
    ), en_cobros as materialized (
      select cl.linea_id as linea, cl.posicion, co.documento_id as documento,
             coalesce(cl.cantidad, pl.cantidad) as unidades,
             facturacion.la_venta_sigue_en_pie(co.documento_id) as en_pie
        from platos pl
        join estook.cobro_de_linea cl on cl.linea_id = pl.id
        join estook.cobro co on co.id = cl.cobro_id
    ), cobradas as (
      select pl.id as linea,
             case
               when exists (select 1 from en_cobros ec where ec.linea = pl.id) then
                 least(pl.cantidad, (select coalesce(sum(ec.unidades), 0) from en_cobros ec
                                      where ec.linea = pl.id and ec.en_pie))
               -- A partes iguales: la mesa entera, cuando ya está libre.
               when pl.liberada_en is not null and exists (
                      select 1 from estook.cobro pt
                       where pt.cuenta_id = pl.cuenta_id and pt.parte is not null
                         and facturacion.la_venta_sigue_en_pie(pt.documento_id)) then pl.cantidad
               else 0
             end as uds
        from platos pl
    ), devueltas as (
      select u.linea, sum(u.cuantas) as uds
        from (
          select ec.linea, (x ->> 'cantidad')::numeric as cuantas
            from en_cobros ec
            join facturacion.rectificacion r on r.documento_id = ec.documento
            cross join lateral jsonb_array_elements(r.lineas) x
           where r.clase = 'devolucion'
             and facturacion.sigue_en_pie(r.rectificativa_id)
             and (x ->> 'linea')::integer = ec.posicion
          union all
          select ls.linea_id, ls.cantidad::numeric
            from facturacion.lo_devuelto_de_lo_sustituido(
                   p_local, (select array_agg(distinct ec.documento) from en_cobros ec)) ls
        ) u
       group by u.linea
    )
    select coalesce(sum(greatest(0, c.uds - coalesce(d.uds, 0))), 0)::integer
      from cobradas c
      left join devueltas d on d.linea = c.linea
  );
end;
$$;
comment on function estook.los_platos_de_alguien(uuid, uuid, date, date, uuid, uuid) is
  'Cuántas unidades de un plato o de una sección ha vendido alguien entre dos jornadas, para su objetivo (0241). La suya, o la de cualquiera quien pone los objetivos; a los demás, nulo.';
revoke all on function estook.los_platos_de_alguien(uuid, uuid, date, date, uuid, uuid) from public;
grant execute on function estook.los_platos_de_alguien(uuid, uuid, date, date, uuid, uuid) to estook_api;

-- ── Lo fichado, partido entre las comidas y las cenas ────────────────────────

-- Con la gente y los permisos de `lo_fichado_del_equipo` (0196). De cada fichaje, cuánto va después de las
-- 17:00 de su jornada; las pausas, repartidas igual.
create function estook.lo_fichado_por_servicio(
  p_local uuid, p_desde date, p_hasta date, p_ahora timestamptz)
returns table (persona_id uuid, fecha date, segundos numeric, de_cena numeric)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
#variable_conflict use_column
begin
  return query
    with equipo as materialized (
      select distinct l.id as local_id, l.zona_horaria, p.id as persona_id
        from estook.locales_visibles() v
        join estook.local l on l.id = v.local_id
       cross join lateral estook.a_quien_lleva(l.id) q
        join estook.persona p on p.id = q.persona_id
        join estook.membresia m on m.persona_id = p.id and m.organizacion_id = l.organizacion_id
       where l.id = p_local
         and (m.alcance = 'organizacion'
              or (m.alcance = 'area' and l.area_id = m.area_id)
              or (m.alcance = 'local' and l.id = m.local_id))
         and p.activa
         and (m.revocada_en is null or m.revocada_en > now())
         and (p.id = estook.persona_actual() or estook.puede_ver('app.equipo', l.id))
    ), fichados as (
      select f.persona_id, f.fecha_operativa as fecha, f.entro_en,
             coalesce(f.salio_en, least(p_ahora, f.entro_en + interval '12 hours')) as acaba,
             estook.segundos_trabajados(f, p_ahora)::numeric as segundos,
             ((f.fecha_operativa::timestamp + interval '17 hours') at time zone e.zona_horaria) as las_cinco
        from equipo e
        join estook.fichaje f on f.local_id = e.local_id and f.persona_id = e.persona_id
       where f.fecha_operativa between p_desde and p_hasta
    )
    select x.persona_id, x.fecha, sum(x.segundos),
           sum(case when x.acaba > x.entro_en
                    then x.segundos
                         * extract(epoch from greatest(interval '0', x.acaba - greatest(x.entro_en, x.las_cinco)))
                         / extract(epoch from (x.acaba - x.entro_en))
                    else 0 end)
      from fichados x
     group by x.persona_id, x.fecha;
end;
$$;
comment on function estook.lo_fichado_por_servicio(uuid, date, date, timestamptz) is
  'Lo fichado cada día por la gente que llevas en un local, y cuánto de eso es después de las 17:00 (0241). Con las reglas de lo_fichado_del_equipo.';
revoke all on function estook.lo_fichado_por_servicio(uuid, date, date, timestamptz) from public;
grant execute on function estook.lo_fichado_por_servicio(uuid, date, date, timestamptz) to estook_api;

-- 0154 · La mesa que paga y se queda (decisión 0167)
--
-- Richi, 6-dic: «desacoplar el cobro de una mesa de su liberación, como los TPV profesionales». Se
-- cobra lo que ya está (una caña, un plato, una parte o un importe) y la mesa sigue abierta con la
-- misma cuenta; se libera al final, o sola al cobrarla entera si así está en los ajustes. Y
-- **nada se factura dos veces**: cada cobro es su ticket con lo suyo, y lo cobrado no se vuelve a
-- cobrar ni a poner en otro ticket.
--
-- La base cambia en cinco cosas:
--
--   1. **La ronda.** Una cuenta pagada que sigue abierta empieza otra ronda: lo nuevo que pidan se
--      cobra aparte, como quieran (entera, por platos, a partes o un importe), sin mezclarse con las
--      partes o los importes de antes. `cuenta.ronda` es la de ahora; `cobro.ronda`, la de cada cobro.
--   2. **Unidades de un plato.** De «4 Cañas» se pueden cobrar 1 y luego 3: `cobro_de_linea.cantidad`
--      dice cuántas cubre cada cobro (nula en lo de antes: la línea entera). Una línea ya no es de un
--      solo cobro, pero **una unidad sí**: lo mira la base al apuntarlo, no solo la API.
--   3. **Lo que se salda sin ticket propio.** Una ronda cobrada a partes o con importes no dice
--      platos; al quedar a cero, sus platos se apuntan con el último cobro marcados `al_saldar` (no
--      salen en su ticket). Así la ronda siguiente sabe que ya están pagados y no los vuelve a cobrar.
--   4. **Los guardianes.** Lo cobrado no pasa de lo pedido, y un plato cobrado no se quita, ni se
--      cambia ni se lleva a otra mesa (antes se podía: quitar un plato ya pagado bajaba la cuenta por
--      debajo de lo cobrado, y juntar mesas se llevaba lo cobrado de la otra como si estuviera sin
--      pagar). Para devolverlo está su ticket: una rectificativa.
--   5. **Los ajustes**: si la mesa se libera sola al cobrarla entera (sí, de fábrica: como hasta
--      hoy) y a los cuántos minutos avisa la bebida que no se ha servido (5).
--   6. **Informes y Empleados** cuentan cada plato una vez, aunque se pague en varios cobros.
--
-- Liberar una mesa no hace ningún ticket: el ticket es del cobro, y la mesa solo deja de estar ocupada.

-- ── 1 · La ronda ────────────────────────────────────────────────────────────────

alter table estook.cuenta
  add column ronda smallint not null default 1,
  add constraint cuenta_ronda_en_rango check (ronda between 1 and 999);

comment on column estook.cuenta.ronda is
  'La ronda de cobro en que está la cuenta (0167): empieza en 1 y sube cada vez que queda pagada y sigue abierta. Lo nuevo de una ronda se cobra sin mezclarse con las partes o los importes de la anterior.';

alter table estook.cobro
  add column ronda smallint not null default 1,
  add constraint cobro_ronda_en_rango check (ronda between 1 and 999);

comment on column estook.cobro.ronda is
  'La ronda de la cuenta en que se cobró (0167). Las partes iguales son de su ronda: «parte 1 de 3» puede volver a salir en la siguiente.';

-- Dos cajas cobrando la misma parte a la vez: gana una. Ahora, la misma parte de la misma ronda.
drop index estook.cobro_una_vez_cada_parte;
create unique index cobro_una_vez_cada_parte on estook.cobro (cuenta_id, ronda, parte)
  where parte is not null;

-- ── 2 · Unidades de un plato ────────────────────────────────────────────────────

alter table estook.cobro_de_linea
  drop constraint cobro_de_linea_linea_id_key,
  add column cantidad integer,
  add column al_saldar boolean not null default false,
  add constraint cobro_de_linea_cantidad_en_rango check (cantidad is null or cantidad between 1 and 999),
  add constraint cobro_de_linea_al_saldar_sin_ticket check (not al_saldar or posicion is null);

comment on column estook.cobro_de_linea.cantidad is
  'Cuántas unidades del plato cubre este cobro (0167): 1 de «4 Cañas». Nula, la línea entera (lo de antes de la 0154).';
comment on column estook.cobro_de_linea.al_saldar is
  'El plato quedó pagado al saldar una ronda cobrada a partes o con importes (0167): no sale en el ticket de este cobro, que dice «el resto», pero ya está cobrado.';

create index cobro_de_linea_por_linea on estook.cobro_de_linea (linea_id);

comment on table estook.cobro_de_linea is
  'Los platos que cubre un cobro (0144): todos los de la cuenta, los de una parte por platos o unas unidades de ellos (0167). Una unidad, un cobro.';

-- ── 3 y 4 · Los guardianes ──────────────────────────────────────────────────────
-- Miran todo, no solo lo que deja ver quien cobra: por eso `security definer`. No cambian nada.

/** Una unidad se cobra una vez, y el plato es de la cuenta del cobro. */
create function estook.una_unidad_se_cobra_una_vez()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  v_cantidad  integer;
  v_cuenta    uuid;
  v_del_cobro uuid;
  v_cubiertas bigint;
begin
  select l.cantidad, l.cuenta_id into v_cantidad, v_cuenta
    from estook.linea_de_cuenta l where l.id = new.linea_id;
  select c.cuenta_id into v_del_cobro from estook.cobro c where c.id = new.cobro_id;
  if v_cuenta is distinct from v_del_cobro then
    raise exception 'Ese plato es de otra cuenta: no entra en este cobro (0167)' using errcode = 'P0001';
  end if;
  if new.cantidad is not null and new.cantidad > v_cantidad then
    raise exception 'Se cobran más unidades de las que tiene el plato (0167)' using errcode = 'P0001';
  end if;
  select coalesce(sum(coalesce(cl.cantidad, v_cantidad)), 0) into v_cubiertas
    from estook.cobro_de_linea cl where cl.linea_id = new.linea_id;
  if v_cubiertas + coalesce(new.cantidad, v_cantidad) > v_cantidad then
    raise exception 'Ese plato ya está cobrado: una unidad se cobra una vez (0167)' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function estook.una_unidad_se_cobra_una_vez() from public;
grant execute on function estook.una_unidad_se_cobra_una_vez() to estook_api;

create trigger cobro_de_linea_una_unidad_una_vez before insert on estook.cobro_de_linea
  for each row execute function estook.una_unidad_se_cobra_una_vez();

/** Lo cobrado de una cuenta no pasa de lo pedido en ella: nada se cobra dos veces. */
create function estook.lo_cobrado_no_pasa_de_lo_pedido()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  v_cobrado bigint;
  v_pedido  bigint;
begin
  select coalesce(sum(c.importe), 0) + new.importe into v_cobrado
    from estook.cobro c where c.cuenta_id = new.cuenta_id;
  select coalesce(sum(l.precio_centimos * l.cantidad), 0) into v_pedido
    from estook.linea_de_cuenta l where l.cuenta_id = new.cuenta_id and l.quitada_en is null;
  if v_cobrado > v_pedido then
    raise exception 'Lo cobrado pasaría de lo pedido en esta cuenta: nada se cobra dos veces (0167)'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function estook.lo_cobrado_no_pasa_de_lo_pedido() from public;
grant execute on function estook.lo_cobrado_no_pasa_de_lo_pedido() to estook_api;

create trigger cobro_no_pasa_de_lo_pedido before insert on estook.cobro
  for each row execute function estook.lo_cobrado_no_pasa_de_lo_pedido();

/**
 * Un plato cobrado no se quita, ni se cambia de cantidad o de precio, ni se va a otra cuenta. Y quitar
 * un plato sin cobrar no puede dejar la cuenta por debajo de lo ya cobrado (a partes o con importes).
 */
create function estook.lo_cobrado_no_se_toca()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  v_cobrado bigint;
  v_queda   bigint;
begin
  if new.quitada_en is not distinct from old.quitada_en
     and new.cantidad = old.cantidad
     and new.precio_centimos = old.precio_centimos
     and new.cuenta_id = old.cuenta_id
     and new.parte_de is not distinct from old.parte_de then
    return new;
  end if;
  if old.quitada_en is null
     and exists (select 1 from estook.cobro_de_linea cl where cl.linea_id = old.id) then
    raise exception 'Este plato ya está cobrado: no se quita ni se cambia. Si hay que devolverlo, se hace con su ticket (0167)'
      using errcode = 'P0001';
  end if;
  select coalesce(sum(c.importe), 0) into v_cobrado from estook.cobro c where c.cuenta_id = old.cuenta_id;
  if v_cobrado > 0 then
    select coalesce(sum(l.precio_centimos * l.cantidad), 0) into v_queda
      from estook.linea_de_cuenta l
     where l.cuenta_id = old.cuenta_id and l.quitada_en is null and l.id <> old.id;
    if new.quitada_en is null and new.cuenta_id = old.cuenta_id then
      v_queda := v_queda + new.precio_centimos * new.cantidad;
    end if;
    if v_cobrado > v_queda then
      raise exception 'Ya se ha cobrado más de lo que quedaría en la cuenta: no se quita (0167)'
        using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function estook.lo_cobrado_no_se_toca() from public;
grant execute on function estook.lo_cobrado_no_se_toca() to estook_api;

create trigger linea_cobrada_no_se_toca before update on estook.linea_de_cuenta
  for each row execute function estook.lo_cobrado_no_se_toca();

-- ── El efectivo pendiente en la caja: también por unidades, por importe, y sin liberar ─

alter table estook.cobro_pendiente
  drop constraint pendiente_que_conocido,
  add constraint pendiente_que_conocido check (que in ('toda', 'platos', 'parte', 'importe')),
  add column cantidades jsonb,
  add column liberar boolean,
  add constraint pendiente_cantidades_es_objeto check (
    cantidades is null or jsonb_typeof(cantidades) = 'object'
  );

comment on column estook.cobro_pendiente.cantidades is
  'Por platos, las unidades de cada uno que cubre (0167): {"<línea>": 1}. Sin ella, lo que quede de cada plato.';
comment on column estook.cobro_pendiente.liberar is
  'Si la mesa se libera al cobrarlo, si con él queda pagada (0167). Nulo: como diga el local.';

-- ── 5 · Los ajustes ─────────────────────────────────────────────────────────────

alter table estook.ajustes_del_tpv
  add column liberar_al_cobrar boolean not null default true,
  add column minutos_de_la_bebida smallint not null default 5,
  add constraint ajustes_minutos_de_la_bebida_razonables
    check (minutos_de_la_bebida between 1 and 60);

comment on column estook.ajustes_del_tpv.liberar_al_cobrar is
  'La casilla «Liberar mesa después del cobro», marcada de fábrica (0167). Aun marcada, una mesa con algo por cobrar no se libera.';
comment on column estook.ajustes_del_tpv.minutos_de_la_bebida is
  'A los cuántos minutos se pone en rojo en el plano una mesa con bebida pedida y sin servir (0167).';

-- ── 6 · Informes y Empleados: un plato, una vez ─────────────────────────────────
-- `las_lineas_vendidas` y `lo_que_he_vendido` (0144) unían cada plato con «su» cobro: con un plato en
-- varios cobros (1 caña y luego 3) saldría repetido y se contaría dos veces. Son las de la 0144
-- enteras, con ese cambio: se pregunta por sus cobros sin unirlos. Devuelven lo mismo.

create or replace function estook.las_lineas_vendidas(p_local uuid, p_desde date, p_hasta date)
returns table (
  linea_id         uuid,
  cuenta_id        uuid,
  plato_id         uuid,
  menu_id          uuid,
  parte_de         uuid,
  nombre           text,
  seccion          text,
  destino          text,
  cantidad         integer,
  precio_centimos  integer,
  pase             smallint,
  pedida_en        timestamptz,
  mandada_en       timestamptz,
  marchado_en      timestamptz,
  salio_en         timestamptz,
  quitada_en       timestamptz,
  motivo_de_quitar text,
  cambiada         boolean,
  estaba_hecho     boolean,
  vuelve_en        timestamptz,
  motivo_de_vuelve text,
  camarero_id      uuid,
  jornada          date,
  hora             integer,
  dia_de_semana    integer,
  -- Desde la 0144: si se cobró, con su ticket en pie, y cuántos se devolvieron de él.
  cobrada          boolean,
  devueltas        numeric
)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not estook.puede_ver('dato.ventas', p_local) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  return query
    with el_local as (
      select l.zona_horaria, l.hora_de_corte from estook.local l where l.id = p_local
    ), cuentas as (
      select c.id, c.camarero_id, c.liberada_en,
             ((coalesce(c.liberada_en, c.abierta_en) at time zone el.zona_horaria)
               - el.hora_de_corte::interval)::date as jornada
        from estook.cuenta c, el_local el
       where c.local_id = p_local
         and c.anulada_en is null
         -- Juntada con otra: sus platos ya están en la otra.
         and c.unida_a is null
    )
    select ld.id, ld.cuenta_id, ld.plato_id, ld.menu_id, ld.parte_de, ld.nombre,
           coalesce(sc.nombre, case when ld.menu_id is not null then 'Menús' end),
           ld.destino, ld.cantidad, ld.precio_centimos, ld.pase,
           ld.pedida_en, ld.mandada_en, pa.marchado_en, ld.salio_en,
           ld.quitada_en, ld.motivo_de_quitar, ld.cambiada_por is not null, ld.estaba_hecho,
           ld.vuelve_en, ld.motivo_de_vuelve,
           cu.camarero_id, cu.jornada,
           extract(hour from (ld.pedida_en at time zone el.zona_horaria))::integer,
           extract(isodow from (ld.pedida_en at time zone el.zona_horaria))::integer,
           -- Cobrada: algún cobro la lleva y su ticket no se anuló (un ticket anulado nunca debió
           -- existir); o la mesa, cobrada a partes iguales, ya está libre. Desde la 0154 un plato
           -- puede ir en varios cobros (1 caña y luego 3): se mira sin repetir el plato.
           case
             when exists (select 1 from estook.cobro_de_linea cl where cl.linea_id = ld.id) then
               exists (select 1 from estook.cobro_de_linea cl
                         join estook.cobro co on co.id = cl.cobro_id
                        where cl.linea_id = ld.id and facturacion.sigue_en_pie(co.documento_id))
             else cu.liberada_en is not null and exists (
               select 1 from estook.cobro pt
                where pt.cuenta_id = ld.cuenta_id and pt.parte is not null
                  and facturacion.sigue_en_pie(pt.documento_id)
             )
           end,
           -- Lo devuelto de este plato: las devoluciones en pie de su ticket, que dicen su sitio en
           -- el ticket (0121). Lo de dentro de un menú va con su menú (lo reparte la API). Lo devuelto
           -- sobre una factura que junta tickets lleva otro orden de líneas: resta dinero, no platos.
           coalesce((
             select sum((x ->> 'cantidad')::numeric)
               from estook.cobro_de_linea cl
               join estook.cobro co on co.id = cl.cobro_id
               join facturacion.rectificacion r on r.documento_id = co.documento_id
               cross join lateral jsonb_array_elements(r.lineas) x
              where cl.linea_id = ld.id
                and r.clase = 'devolucion'
                and facturacion.sigue_en_pie(r.rectificativa_id)
                and (x ->> 'linea')::integer = cl.posicion
           ), 0)
      from estook.linea_de_cuenta ld
      join cuentas cu on cu.id = ld.cuenta_id
      cross join el_local el
      left join estook.plato p on p.id = ld.plato_id
      left join estook.seccion_de_carta sc on sc.id = p.seccion_id
      left join estook.pase pa on pa.cuenta_id = ld.cuenta_id and pa.numero = ld.pase
     where ld.local_id = p_local
       and cu.jornada between p_desde and p_hasta;
end;
$$;

comment on function estook.las_lineas_vendidas(uuid, date, date) is
  'Los platos de las mesas de un local entre dos jornadas, quitados incluidos, para Información e Informes (0142); desde la 0144, si se cobraron y cuántos se devolvieron; desde la 0154, un plato una vez aunque se pague en varios cobros. Solo a quien ve las ventas de ese local; solo lee.';

revoke all on function estook.las_lineas_vendidas(uuid, date, date) from public;
grant execute on function estook.las_lineas_vendidas(uuid, date, date) to estook_api;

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
     or not estook.puede_ver('app.servicio', p_local)
     or not coalesce((select o.cada_uno_lo_ve from estook.objetivo_de_venta o
                       where o.local_id = p_local and o.persona_id is null), true) then
    -- Sin error: una excepción dejaría la transacción de la API a medias. Se dice que no se ve.
    return query select false, 0::bigint, 0;
    return;
  end if;
  return query
    with el_local as (
      select l.zona_horaria, l.hora_de_corte from estook.local l where l.id = p_local
    ), suyas as (
      select c.id
        from estook.cuenta c, el_local el
       where c.local_id = p_local
         and c.camarero_id = v_persona
         and c.anulada_en is null
         and c.unida_a is null
         and ((coalesce(c.liberada_en, c.abierta_en) at time zone el.zona_horaria)
               - el.hora_de_corte::interval)::date between p_desde and p_hasta
         -- Desde la 0144, solo las cobradas (a partes iguales, cuando ya está libre).
         and exists (select 1 from estook.cobro co
                      where co.cuenta_id = c.id and facturacion.sigue_en_pie(co.documento_id)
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
         and facturacion.sigue_en_pie(dr.id)
         and ((dr.preparado_en at time zone el.zona_horaria) - el.hora_de_corte::interval)::date
               between p_desde and p_hasta
         and exists (
           select 1 from estook.cobro co
             join estook.cuenta cu on cu.id = co.cuenta_id
            where cu.camarero_id = v_persona
              and (co.documento_id = r.documento_id
                   or co.documento_id in (select k.ticket_id from facturacion.canje k
                                           where k.factura_id = r.documento_id))
         )
    )
    select true,
           greatest(0, coalesce(sum(ld.precio_centimos::bigint * ld.cantidad), 0)
                       - (select d.importe from devuelto d))::bigint,
           (select count(*)::integer from suyas)
      from estook.linea_de_cuenta ld
      join estook.cuenta cu on cu.id = ld.cuenta_id
     where ld.cuenta_id in (select id from suyas)
       and ld.quitada_en is null
       -- Desde la 0154 un plato puede ir en varios cobros: se mira sin repetir el plato.
       and case
             when exists (select 1 from estook.cobro_de_linea cl where cl.linea_id = ld.id) then
               exists (select 1 from estook.cobro_de_linea cl
                         join estook.cobro co on co.id = cl.cobro_id
                        where cl.linea_id = ld.id and facturacion.sigue_en_pie(co.documento_id))
             else cu.liberada_en is not null and exists (
               select 1 from estook.cobro pt
                where pt.cuenta_id = ld.cuenta_id and pt.parte is not null
                  and facturacion.sigue_en_pie(pt.documento_id)
             )
           end;
end;
$$;

comment on function estook.lo_que_he_vendido(uuid, date, date) is
  'Lo que ha vendido quien pregunta en un local entre dos jornadas, sumado, para su objetivo (0142); desde la 0144, lo cobrado menos lo devuelto; desde la 0154, un plato una vez aunque se pague en varios cobros. Solo lo suyo, y solo si el gerente deja que cada uno lo vea.';

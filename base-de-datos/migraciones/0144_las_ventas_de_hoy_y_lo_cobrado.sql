-- 0144 · M20C · 1 · Las ventas de hoy y lo cobrado (decisión 0156; maqueta aprobada el 29-nov)
--
-- Dos cosas:
--
--   1. **Cambiar la forma de pago** de un cobro (se marcó efectivo y pagó con tarjeta). Lo cobrado y
--      sus pagos **solo se añaden** (0144 de las decisiones, migración 0116): no se cambia el pago, se
--      apunta el cambio, con quién, cuándo y por qué. `estook.pago_vigente` es cómo quedó cada pago, y
--      es lo que leen la caja (el X, el Z, lo que debería haber), el Panel y Tickets. **El ticket no
--      cambia**: Hacienda no guarda cómo se pagó.
--
--   2. **Información, Informes y Empleados cuentan lo cobrado**, no lo pedido (0142, punto 3; Richi,
--      29-nov). Las dos funciones de la 0112 dicen, además, si cada plato **se cobró** (y su ticket
--      sigue en pie) y **cuántos se devolvieron**; y cada mesa, si se cobró. Las dos se copian enteras
--      de la 0112 y se les añaden las columnas al final: cambiar lo que devuelve una función obliga a
--      borrarla y crearla otra vez.
--
--      **Un plato está cobrado** si su cobro lo lleva (la cuenta entera o por platos, 0116) con el
--      ticket en pie; o, si la mesa se cobró **a partes iguales** (esos cobros son dinero, no platos),
--      cuando se cobra la última parte y la mesa queda libre. Una mesa a medias no cuenta todavía.

-- ═══ 1 · Cambiar la forma de pago ══════════════════════════════════════════════

create table estook.cambio_de_forma_de_pago (
  -- Nace en el aparato: repetir no cambia dos veces.
  id            uuid         primary key,
  pago_id       uuid         not null references estook.pago (id) on delete restrict,
  cobro_id      uuid         not null references estook.cobro (id) on delete restrict,
  local_id      uuid         not null references estook.local (id) on delete cascade,
  -- La caja del cobro, que sigue abierta: con la caja cerrada el arqueo ya está hecho.
  turno_id      uuid         not null references estook.turno_de_caja (id) on delete restrict,
  de_forma      text         not null,
  a_forma       text         not null,
  importe       integer      not null,
  motivo        text         not null,
  nota          text,
  hecho_por     uuid         not null references estook.persona (id) on delete restrict,
  -- Si quien estaba no lleva la caja, el encargado que lo aprobó con su PIN.
  aprobado_por  uuid         references estook.persona (id) on delete restrict,
  hecho_desde   uuid         references estook.terminal (id) on delete set null,
  en            timestamptz  not null,

  constraint cambio_formas_conocidas check (
    de_forma in ('efectivo', 'tarjeta', 'bizum', 'cheque')
    and a_forma in ('efectivo', 'tarjeta', 'bizum', 'cheque')
    and de_forma <> a_forma
  ),
  constraint cambio_importe_en_rango check (importe between 1 and 300000),
  constraint cambio_motivo_conocido check (motivo in ('se_marco_mal', 'el_cliente_cambio', 'otro')),
  constraint cambio_otro_con_nota check (
    motivo <> 'otro' or (nota is not null and char_length(btrim(nota)) between 2 and 200)
  ),
  constraint cambio_nota_corta check (nota is null or char_length(nota) <= 200)
);

comment on table estook.cambio_de_forma_de_pago is
  'Cada cambio de la forma de pago de un cobro (0156): de qué a qué, quién, cuándo, por qué y quién lo aprobó. Solo con la caja del cobro abierta. Mueve la caja, nunca el ticket. Solo se añade.';

create index cambio_de_forma_por_pago on estook.cambio_de_forma_de_pago (pago_id, en);
create index cambio_de_forma_por_turno on estook.cambio_de_forma_de_pago (turno_id);

create trigger cambio_de_forma_de_pago_solo_se_anade before update or delete
  on estook.cambio_de_forma_de_pago for each row execute function estook.la_caja_solo_se_anade();
create trigger cambio_de_forma_de_pago_no_se_vacia before truncate
  on estook.cambio_de_forma_de_pago for each statement execute function estook.la_caja_solo_se_anade();

alter table estook.cambio_de_forma_de_pago enable row level security;
revoke all on estook.cambio_de_forma_de_pago from public;
grant select, insert on estook.cambio_de_forma_de_pago to estook_api;

create policy cambio_de_forma_lectura on estook.cambio_de_forma_de_pago
  for select using (estook.ve_la_caja(local_id));
-- Lo cambia quien lleva la caja. Lo que aprueba un encargado con su PIN lo escribe el sistema, con
-- los dos nombres, como el cajón (0116).
create policy cambio_de_forma_alta on estook.cambio_de_forma_de_pago
  for insert with check (estook.puede_llevar_la_caja(local_id) or estook.es_el_sistema());

-- **Cómo quedó cada pago**: su forma de ahora (la del último cambio, si lo hay). Con los permisos de
-- quien la lee (`security_invoker`): ve lo mismo que vería en `pago`.
create view estook.pago_vigente with (security_invoker = true) as
  select p.id, p.cobro_id, p.local_id,
         coalesce(ultimo.a_forma, p.forma) as forma,
         p.importe,
         -- Lo entregado solo vale para el efectivo que se cobró como efectivo.
         case when ultimo.id is null then p.entregado end as entregado,
         p.forma as forma_al_cobrar
    from estook.pago p
    left join lateral (
      select c.id, c.a_forma from estook.cambio_de_forma_de_pago c
       where c.pago_id = p.id
       order by c.en desc, c.id desc
       limit 1
    ) ultimo on true;

comment on view estook.pago_vigente is
  'Cada pago con la forma que tiene ahora, después de sus cambios (0156). Lo que lee la caja, el Panel y Tickets.';

revoke all on estook.pago_vigente from public;
grant select on estook.pago_vigente to estook_api;

-- ═══ 2 · Lo cobrado, para Información, Informes y Empleados ════════════════════

drop function estook.las_lineas_vendidas(uuid, date, date);

create function estook.las_lineas_vendidas(p_local uuid, p_desde date, p_hasta date)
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
           -- Cobrada: su cobro la lleva y su ticket no se anuló (un ticket anulado nunca debió
           -- existir); o la mesa, cobrada a partes iguales, ya está libre.
           case
             when co.id is not null then facturacion.sigue_en_pie(co.documento_id)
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
               from facturacion.rectificacion r
               cross join lateral jsonb_array_elements(r.lineas) x
              where r.clase = 'devolucion'
                and facturacion.sigue_en_pie(r.rectificativa_id)
                and r.documento_id = co.documento_id
                and (x ->> 'linea')::integer = cl.posicion
           ), 0)
      from estook.linea_de_cuenta ld
      join cuentas cu on cu.id = ld.cuenta_id
      cross join el_local el
      left join estook.plato p on p.id = ld.plato_id
      left join estook.seccion_de_carta sc on sc.id = p.seccion_id
      left join estook.pase pa on pa.cuenta_id = ld.cuenta_id and pa.numero = ld.pase
      left join estook.cobro_de_linea cl on cl.linea_id = ld.id
      left join estook.cobro co on co.id = cl.cobro_id
     where ld.local_id = p_local
       and cu.jornada between p_desde and p_hasta;
end;
$$;

comment on function estook.las_lineas_vendidas(uuid, date, date) is
  'Los platos de las mesas de un local entre dos jornadas, quitados incluidos, para Información e Informes (0142); desde la 0144, si se cobraron y cuántos se devolvieron. Solo a quien ve las ventas de ese local; solo lee.';

revoke all on function estook.las_lineas_vendidas(uuid, date, date) from public;
grant execute on function estook.las_lineas_vendidas(uuid, date, date) to estook_api;

drop function estook.las_mesas_del_servicio(uuid, date, date);

create function estook.las_mesas_del_servicio(p_local uuid, p_desde date, p_hasta date)
returns table (
  cuenta_id        uuid,
  tipo             text,
  personas         smallint,
  camarero_id      uuid,
  abierta_en       timestamptz,
  liberada_en      timestamptz,
  anulada_en       timestamptz,
  motivo_de_anular text,
  jornada          date,
  -- Desde la 0144: si tiene algún cobro con su ticket en pie.
  cobrada          boolean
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
    select c.id, c.tipo, c.personas, c.camarero_id, c.abierta_en, c.liberada_en, c.anulada_en,
           c.motivo_de_anular,
           ((coalesce(c.liberada_en, c.anulada_en, c.abierta_en) at time zone l.zona_horaria)
             - l.hora_de_corte::interval)::date as jornada,
           -- Cobrada: con algún cobro en pie que lleve platos; o, a partes iguales, ya libre.
           exists (select 1 from estook.cobro co
                    where co.cuenta_id = c.id and facturacion.sigue_en_pie(co.documento_id)
                      and (c.liberada_en is not null
                           or exists (select 1 from estook.cobro_de_linea cl
                                       where cl.cobro_id = co.id)))
      from estook.cuenta c
      join estook.local l on l.id = c.local_id
     where c.local_id = p_local
       and c.unida_a is null
       and ((coalesce(c.liberada_en, c.anulada_en, c.abierta_en) at time zone l.zona_horaria)
             - l.hora_de_corte::interval)::date between p_desde and p_hasta;
end;
$$;

comment on function estook.las_mesas_del_servicio(uuid, date, date) is
  'Las mesas de un local entre dos jornadas, anuladas incluidas, con sus personas y su camarero (0142); desde la 0144, si se cobraron. Solo a quien ve las ventas de ese local; solo lee.';

revoke all on function estook.las_mesas_del_servicio(uuid, date, date) from public;
grant execute on function estook.las_mesas_del_servicio(uuid, date, date) to estook_api;

-- Lo que ha vendido quien pregunta, para su objetivo en Empleados (0113): también lo cobrado. Es la
-- de la 0113 entera, con dos cambios: solo las mesas cobradas (y de ellas, los platos cobrados con su
-- ticket en pie) y, restado, lo devuelto de sus mesas en esas jornadas, el día en que se devolvió.
-- Devuelve lo mismo que antes: se puede reemplazar sin borrarla.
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
      left join estook.cobro_de_linea cl on cl.linea_id = ld.id
      left join estook.cobro co on co.id = cl.cobro_id
     where ld.cuenta_id in (select id from suyas)
       and ld.quitada_en is null
       and case
             when co.id is not null then facturacion.sigue_en_pie(co.documento_id)
             else cu.liberada_en is not null and exists (
               select 1 from estook.cobro pt
                where pt.cuenta_id = ld.cuenta_id and pt.parte is not null
                  and facturacion.sigue_en_pie(pt.documento_id)
             )
           end;
end;
$$;

comment on function estook.lo_que_he_vendido(uuid, date, date) is
  'Lo que ha vendido quien pregunta en un local entre dos jornadas, sumado, para su objetivo (0142); desde la 0144, lo cobrado menos lo devuelto. Solo lo suyo, y solo si el gerente deja que cada uno lo vea.';

-- Vuelta atrás de la 0184: las dos funciones, como las dejó la 0181.

drop function estook.las_lineas_vendidas(uuid, date, date);

CREATE FUNCTION estook.las_lineas_vendidas(p_local uuid, p_desde date, p_hasta date)
 RETURNS TABLE(linea_id uuid, cuenta_id uuid, plato_id uuid, menu_id uuid, parte_de uuid, nombre text, seccion text, destino text, cantidad integer, precio_centimos integer, pase smallint, pedida_en timestamp with time zone, mandada_en timestamp with time zone, marchado_en timestamp with time zone, salio_en timestamp with time zone, quitada_en timestamp with time zone, motivo_de_quitar text, cambiada boolean, estaba_hecho boolean, vuelve_en timestamp with time zone, motivo_de_vuelve text, camarero_id uuid, jornada date, hora integer, dia_de_semana integer, cobrada boolean, devueltas numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
 -- Con las fechas de cada vez: a la sexta llamada, la base se quedaba con un camino para «cualquier fecha» que
 -- lee el año entero, y pasaba de 0,4 a 10 segundos (lección 365).
 SET plan_cache_mode TO force_custom_plan
AS $function$
begin
  if not estook.puede_ver('dato.ventas', p_local) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  return query
    with el_local as (
      select l.zona_horaria, l.hora_de_corte from estook.local l where l.id = p_local
    ), cuentas as (
      select c.id, c.tipo, c.camarero_id, c.liberada_en,
             ((coalesce(c.liberada_en, c.abierta_en) at time zone el.zona_horaria)
               - el.hora_de_corte::interval)::date as jornada
        from estook.cuenta c, el_local el
       where c.local_id = p_local
         and c.anulada_en is null
         -- Juntada con otra: sus platos ya están en la otra.
         and c.unida_a is null
         -- Primero, por su índice, las de esos días con holgura; la jornada exacta, después (0181).
         and coalesce(c.liberada_en, c.anulada_en, c.abierta_en)
               >= (p_desde::timestamp at time zone 'UTC') - interval '2 days'
         and coalesce(c.liberada_en, c.anulada_en, c.abierta_en)
               < (p_hasta::timestamp at time zone 'UTC') + interval '3 days'
    ), lineas as materialized (
      select ld.*, cu.tipo as de_que, cu.camarero_id as de_quien, cu.jornada as de_cuando,
             cu.liberada_en as cuenta_liberada_en
        from estook.linea_de_cuenta ld
        join cuentas cu on cu.id = ld.cuenta_id
       where ld.local_id = p_local
         and cu.jornada between p_desde and p_hasta
    ), en_cobros as materialized (
      -- En qué cobros va cada plato. Desde la 0154 puede ir en varios (1 caña y luego 3).
      select cl.linea_id as linea, cl.posicion, co.documento_id as documento
        from lineas li
        join estook.cobro_de_linea cl on cl.linea_id = li.id
        join estook.cobro co on co.id = cl.cobro_id
    ), a_partes as materialized (
      select pt.cuenta_id as cuenta, pt.documento_id as documento
        from (select distinct li.cuenta_id from lineas li) x
        join estook.cobro pt on pt.cuenta_id = x.cuenta_id
       where pt.parte is not null
    ), tickets as materialized (
      -- Si cada ticket sigue en pie, **una vez por ticket** y no por cada plato (0181).
      select d.documento, facturacion.sigue_en_pie(d.documento) as en_pie
        from (select ec.documento from en_cobros ec union select ap.documento from a_partes ap) d
    ), pagados as (
      select ec.linea, bool_or(tk.en_pie) as en_pie
        from en_cobros ec join tickets tk on tk.documento = ec.documento
       group by ec.linea
    ), pagadas_a_partes as (
      select distinct ap.cuenta
        from a_partes ap join tickets tk on tk.documento = ap.documento
       where tk.en_pie
    ), devuelto as (
      -- Lo devuelto de cada plato: las devoluciones en pie de su ticket, que dicen su sitio en el
      -- ticket (0121). Lo de dentro de un menú va con su menú (lo reparte la API). Lo devuelto sobre
      -- una factura que junta tickets lleva otro orden de líneas: resta dinero, no platos.
      select ec.linea, sum((x ->> 'cantidad')::numeric) as cuantas
        from en_cobros ec
        join facturacion.rectificacion r on r.documento_id = ec.documento
        cross join lateral jsonb_array_elements(r.lineas) x
       where r.clase = 'devolucion'
         and facturacion.sigue_en_pie(r.rectificativa_id)
         and (x ->> 'linea')::integer = ec.posicion
       group by ec.linea
    )
    select ld.id, ld.cuenta_id, ld.plato_id, ld.menu_id, ld.parte_de, ld.nombre,
           coalesce(sc.nombre, case when ld.menu_id is not null then 'Menús' end),
           ld.destino, ld.cantidad, ld.precio_centimos, ld.pase,
           ld.pedida_en, ld.mandada_en, pa.marchado_en, ld.salio_en,
           ld.quitada_en, ld.motivo_de_quitar, ld.cambiada_por is not null, ld.estaba_hecho,
           ld.vuelve_en, ld.motivo_de_vuelve,
           ld.de_quien, ld.de_cuando,
           extract(hour from (ld.pedida_en at time zone el.zona_horaria))::integer,
           extract(isodow from (ld.pedida_en at time zone el.zona_horaria))::integer,
           -- Cobrada: algún cobro la lleva y su ticket no se anuló (un ticket anulado nunca debió
           -- existir); o la mesa, cobrada a partes iguales, ya está libre. Desde la 0161, **el
           -- reparto**: lo pagó el cliente a la plataforma, y la cuenta no está anulada.
           case
             when ld.de_que = 'reparto' then true
             when pg.linea is not null then pg.en_pie
             else ld.cuenta_liberada_en is not null and pp.cuenta is not null
           end,
           coalesce(dv.cuantas, 0)
      from lineas ld
      cross join el_local el
      left join estook.plato p on p.id = ld.plato_id
      left join estook.seccion_de_carta sc on sc.id = p.seccion_id
      left join estook.pase pa on pa.cuenta_id = ld.cuenta_id and pa.numero = ld.pase
      left join pagados pg on pg.linea = ld.id
      left join pagadas_a_partes pp on pp.cuenta = ld.cuenta_id
      left join devuelto dv on dv.linea = ld.id;
end;
$function$;

revoke all on function estook.las_lineas_vendidas(uuid, date, date) from public;
grant execute on function estook.las_lineas_vendidas(uuid, date, date) to estook_api;

comment on function estook.las_lineas_vendidas(uuid, date, date) is
  'Los platos de las mesas de un local entre dos jornadas, quitados incluidos, para Información e Informes (0142); desde la 0144, si se cobraron y cuántos se devolvieron; desde la 0154, un plato una vez aunque se pague en varios cobros. Solo a quien ve las ventas de ese local; solo lee.';

CREATE OR REPLACE FUNCTION estook.las_mesas_del_servicio(p_local uuid, p_desde date, p_hasta date)
 RETURNS TABLE(cuenta_id uuid, tipo text, personas smallint, camarero_id uuid, abierta_en timestamp with time zone, liberada_en timestamp with time zone, anulada_en timestamp with time zone, motivo_de_anular text, jornada date, cobrada boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
 -- Con las fechas de cada vez: a la sexta llamada, la base se quedaba con un camino para «cualquier fecha» que
 -- lee el año entero, y pasaba de 0,4 a 10 segundos (lección 365).
 SET plan_cache_mode TO force_custom_plan
AS $function$
begin
  if not estook.puede_ver('dato.ventas', p_local) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  return query
    select c.id, c.tipo, c.personas, c.camarero_id, c.abierta_en, c.liberada_en, c.anulada_en,
           c.motivo_de_anular,
           ((coalesce(c.liberada_en, c.anulada_en, c.abierta_en) at time zone l.zona_horaria)
             - l.hora_de_corte::interval)::date as jornada,
           -- Cobrada: con algún cobro en pie que lleve platos; o, a partes iguales, ya libre. Desde la
           -- 0161, el reparto sin anular: lo pagó el cliente a la plataforma.
           (c.tipo = 'reparto' and c.anulada_en is null)
           or exists (select 1 from estook.cobro co
                       where co.cuenta_id = c.id and facturacion.sigue_en_pie(co.documento_id)
                         and (c.liberada_en is not null
                              or exists (select 1 from estook.cobro_de_linea cl
                                          where cl.cobro_id = co.id)))
      from estook.cuenta c
      join estook.local l on l.id = c.local_id
     where c.local_id = p_local
       and c.unida_a is null
       -- Primero, por su índice, las de esos días con holgura; la jornada exacta, después (0181).
       and coalesce(c.liberada_en, c.anulada_en, c.abierta_en)
             >= (p_desde::timestamp at time zone 'UTC') - interval '2 days'
       and coalesce(c.liberada_en, c.anulada_en, c.abierta_en)
             < (p_hasta::timestamp at time zone 'UTC') + interval '3 days'
       and ((coalesce(c.liberada_en, c.anulada_en, c.abierta_en) at time zone l.zona_horaria)
             - l.hora_de_corte::interval)::date between p_desde and p_hasta;
end;
$function$;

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

drop function estook.lo_cobrado_de_unas_cuentas(uuid[]);
drop function facturacion.la_venta_sigue_en_pie(uuid);
drop function facturacion.lo_devuelto_de_lo_sustituido(uuid, uuid[]);

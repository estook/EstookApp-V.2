-- Deshace la 0154. Solo se puede si ninguna línea está cobrada en dos cobros (por unidades): la
-- restricción de «una línea, un cobro» vuelve y fallaría. Las rondas y los ajustes se pierden.

-- Las de Informes y Empleados, como en la 0144.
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

alter table estook.ajustes_del_tpv
  drop constraint ajustes_minutos_de_la_bebida_razonables,
  drop column minutos_de_la_bebida,
  drop column liberar_al_cobrar;

alter table estook.cobro_pendiente
  drop constraint pendiente_cantidades_es_objeto,
  drop column liberar,
  drop column cantidades,
  drop constraint pendiente_que_conocido,
  add constraint pendiente_que_conocido check (que in ('toda', 'platos', 'parte'));

drop trigger linea_cobrada_no_se_toca on estook.linea_de_cuenta;
drop function estook.lo_cobrado_no_se_toca();
drop trigger cobro_no_pasa_de_lo_pedido on estook.cobro;
drop function estook.lo_cobrado_no_pasa_de_lo_pedido();
drop trigger cobro_de_linea_una_unidad_una_vez on estook.cobro_de_linea;
drop function estook.una_unidad_se_cobra_una_vez();

drop index estook.cobro_de_linea_por_linea;
alter table estook.cobro_de_linea
  drop constraint cobro_de_linea_al_saldar_sin_ticket,
  drop constraint cobro_de_linea_cantidad_en_rango,
  drop column al_saldar,
  drop column cantidad,
  add constraint cobro_de_linea_linea_id_key unique (linea_id);

comment on table estook.cobro_de_linea is
  'Los platos que cubre un cobro (0144): todos los de la cuenta, o los de una parte por platos. Una línea, un cobro.';

drop index estook.cobro_una_vez_cada_parte;
create unique index cobro_una_vez_cada_parte on estook.cobro (cuenta_id, parte) where parte is not null;

alter table estook.cobro
  drop constraint cobro_ronda_en_rango,
  drop column ronda;

alter table estook.cuenta
  drop constraint cuenta_ronda_en_rango,
  drop column ronda;

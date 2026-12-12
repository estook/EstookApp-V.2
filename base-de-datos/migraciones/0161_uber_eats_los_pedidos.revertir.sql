-- Deshace la 0161 · Uber Eats, los pedidos (decisión 0183).

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    begin
      perform cron.unschedule('estook-uber');
    exception when others then
      null;
    end;
  end if;
end;
$$;

alter table estook.ajustes_del_tpv
  drop constraint ajustes_aviso_de_llevar_conocido,
  drop column imprimir_al_aceptar,
  drop column aviso_de_llevar_suena_en;

-- Las dos funciones de las ventas, como las dejaron la 0154 y la 0144.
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

create or replace function estook.las_mesas_del_servicio(p_local uuid, p_desde date, p_hasta date)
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

drop policy cuenta_de_reparto_la_anula_el_sistema on estook.cuenta;

drop table estook.pedido_de_uber;
drop table plataforma.token_de_uber;
drop table plataforma.aviso_de_uber;
drop table estook.conexion_con_uber;
drop table estook.tienda_de_uber;

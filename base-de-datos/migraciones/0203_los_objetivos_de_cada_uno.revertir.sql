-- Vuelta atrás de la 0203. Se pierden los objetivos de platos y si alguien en concreto lo ve o no; las cifras
-- puestas a cada uno se quedan.

drop function estook.lo_fichado_por_servicio(uuid, date, date, timestamptz);
drop function estook.los_platos_de_alguien(uuid, uuid, date, date, uuid, uuid);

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
           greatest(0, coalesce(sum(ld.precio_centimos::bigint * coalesce(co.cobradas, ld.cantidad)
                               - coalesce(co.descuento, 0)), 0)
                       - (select d.importe from devuelto d))::bigint,
           (select count(*)::integer from suyas)
      from estook.linea_de_cuenta ld
      join estook.cuenta cu on cu.id = ld.cuenta_id
      -- Lo que se cobró de cada plato, con su descuento (0184).
      left join estook.lo_cobrado_de_unas_cuentas((select array_agg(s.id) from suyas s)) co
             on co.linea_id = ld.id
     where ld.cuenta_id in (select id from suyas)
       and ld.quitada_en is null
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

drop function estook.ve_lo_que_vende(uuid, uuid);
drop table estook.objetivo_de_platos;

delete from estook.objetivo_de_venta where centimos is null;
update estook.objetivo_de_venta set cada_uno_lo_ve = null where persona_id is not null;

alter table estook.objetivo_de_venta
  drop constraint objetivo_de_venta_dice_algo,
  drop constraint objetivo_de_venta_cifra_con_su_periodo,
  drop constraint objetivo_de_venta_el_de_todos_entero,
  alter column centimos set not null,
  alter column periodo set not null,
  add constraint objetivo_de_venta_lo_ve_solo_el_general check (
    (persona_id is null) = (cada_uno_lo_ve is not null)
  );

comment on column estook.objetivo_de_venta.cada_uno_lo_ve is null;
comment on column estook.objetivo_de_venta.centimos is
  'Lo que debería vender en ese periodo, sin IVA, en céntimos: de 1 € a 1.000.000 € (0143).';

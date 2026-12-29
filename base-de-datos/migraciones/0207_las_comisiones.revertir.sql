-- Vuelta atrás de la 0207. **Se pierden** las comisiones pactadas, los meses cerrados y lo apuntado de los
-- pagos, y por qué se fue cada vendedor. Lo cobrado y lo devuelto se quedan.

drop policy vendedor_lectura_del_sistema on plataforma.vendedor;

drop table plataforma.pago_a_vendedor;
drop table plataforma.comision_ganada;
drop table plataforma.mes_de_comisiones;
drop table plataforma.comision_de_vendedor;
drop function plataforma.lo_de_las_comisiones_no_se_toca();

drop trigger llegada_apunta_quien_lo_trajo on plataforma.llegada;
drop function plataforma.apuntar_quien_lo_trajo();
drop table plataforma.quien_lo_trajo;

create or replace function plataforma.vendedor_no_se_borra()
returns trigger
language plpgsql
set search_path = plataforma, pg_catalog, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Un vendedor no se borra: se da de baja.';
  end if;
  if old.baja_en is not null and new.baja_en is distinct from old.baja_en then
    raise exception 'La baja de un vendedor no se deshace.';
  end if;
  if new.alta_en is distinct from old.alta_en then
    raise exception 'El alta de un vendedor no se cambia.';
  end if;
  return new;
end;
$$;

alter table plataforma.vendedor
  drop constraint vendedor_gana_hasta_su_baja,
  drop constraint vendedor_baja_con_su_porque,
  drop column gana_hasta,
  drop column baja_meses,
  drop column baja_porque;

alter table plataforma.devolucion drop column cobro_id;
alter table plataforma.cobro
  drop constraint cobro_periodo_seguido,
  drop constraint cobro_locales_positivos,
  drop column hasta,
  drop column desde,
  drop column locales,
  drop column plan;

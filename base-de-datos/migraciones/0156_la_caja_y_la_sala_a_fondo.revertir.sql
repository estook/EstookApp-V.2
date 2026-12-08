-- Deshace la 0156: «A revisar» vuelve a las 6 h fijas, «Liberar la mesa» a marcado de fábrica, el
-- cierre de caja a un día por caja y la cola de la caja a la de la 0093 (el cajón, sin caducar).
--
-- Se pierden los minutos de «A revisar» de cada local, cuándo dejó la cocina cada mesa liberada, lo
-- de cada día de las cajas de varios días (sus cierres se quedan como están) y los avisos de la caja
-- de otro día. Los locales que tenían la casilla apagada siguen apagados: no se sabe cuáles la
-- tenían encendida antes.

-- La cola de la caja, la de la 0093 tal cual.
create or replace function estook.la_cola_de_la_caja(p_terminal uuid, p_ahora timestamptz)
returns table (
  trabajo_id          uuid,
  tipo                text,
  papel               jsonb,
  intentos            smallint,
  impresora_id        uuid,
  impresora           text,
  direccion           text,
  ancho_mm            smallint,
  reserva_id          uuid,
  reserva_direccion   text,
  reserva_ancho_mm    smallint,
  creado_en           timestamptz
)
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
-- Lo que devuelve se llama como las columnas: dentro, cada nombre es la columna.
#variable_conflict use_column
begin
  if not estook.es_una_caja_viva(p_terminal) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;

  update estook.trabajo_de_impresion t
     set estado = 'error', error = 'No salió en cinco intentos'
    from estook.impresora i
   where i.id = t.impresora_id and i.terminal_id = p_terminal
     and t.estado in ('pendiente', 'entregado') and t.intentos >= 5
     and (t.estado = 'pendiente' or t.entregado_en < p_ahora - interval '1 minute');

  return query
  with dados as (
    update estook.trabajo_de_impresion t
       set estado = 'entregado', entregado_en = p_ahora, intentos = t.intentos + 1
      from estook.impresora i
     where i.id = t.impresora_id and i.terminal_id = p_terminal and i.retirada_en is null
       and (t.estado = 'pendiente'
            or (t.estado = 'entregado' and t.entregado_en < p_ahora - interval '1 minute'))
       and t.id in (
         select x.id from estook.trabajo_de_impresion x
          join estook.impresora xi on xi.id = x.impresora_id and xi.terminal_id = p_terminal
          where x.estado in ('pendiente', 'entregado')
          order by x.creado_en
          limit 50
       )
    returning t.id, t.tipo, t.papel, t.intentos, t.impresora_id, t.creado_en
  )
  select d.id, d.tipo, d.papel, d.intentos, i.id, i.nombre, i.direccion, i.ancho_mm,
         r.id, r.direccion, r.ancho_mm, d.creado_en
    from dados d
    join estook.impresora i on i.id = d.impresora_id
    left join estook.impresora r
      on r.id = i.reserva_id and r.terminal_id = p_terminal and r.retirada_en is null
   order by d.creado_en;
end;
$$;

comment on function estook.la_cola_de_la_caja(uuid, timestamptz) is
  'Lo que tiene que imprimir esa caja (0119), en orden, con la dirección de sus impresoras. Lo marca entregado. Solo la ejecuta estook_api, después de mirar la llave.';

revoke all on function estook.la_cola_de_la_caja(uuid, timestamptz) from public;
grant execute on function estook.la_cola_de_la_caja(uuid, timestamptz) to estook_api;

delete from estook.aviso where tipo = 'caja.otro_dia';
delete from estook.preferencia_de_aviso where tipo = 'caja.otro_dia';

alter table estook.aviso drop constraint aviso_tipo_conocido;
alter table estook.aviso add constraint aviso_tipo_conocido check (tipo in (
  'pedido.empezado', 'pedido.mandado', 'pedido.invitacion', 'pedido.listo',
  'albaran.incidencias', 'merma.grande', 'precio.subida', 'carta.publicada', 'tablon.nota',
  'pedido.toca', 'almacen.bajo_minimo', 'informe.dia', 'informe.semana', 'informe.mes',
  'google.nota',
  'fichaje.corregido',
  'horario.publicado', 'horario.cambiado',
  'turno.entras', 'lote.caduca', 'pedido.no_llega', 'fichaje.sin_apuntar',
  'chat.confirmar',
  'inventario.toca', 'inventario.contado', 'inventario.recontar',
  'inventario.falta',
  'plato.raya',
  'fogon.revision',
  'documento.rechazado',
  'caja.descuadre',
  'nomina.subida',
  'vacaciones.pedidas', 'vacaciones.respondidas',
  'calendario.recordatorio', 'calendario.nota',
  'tarjeta.alta'
));
alter table estook.preferencia_de_aviso drop constraint preferencia_tipo_conocido;
alter table estook.preferencia_de_aviso add constraint preferencia_tipo_conocido check (tipo in (
  'pedido.empezado', 'pedido.mandado', 'pedido.invitacion', 'pedido.listo',
  'albaran.incidencias', 'merma.grande', 'precio.subida', 'carta.publicada', 'tablon.nota',
  'pedido.toca', 'almacen.bajo_minimo', 'informe.dia', 'informe.semana', 'informe.mes',
  'google.nota',
  'fichaje.corregido',
  'horario.publicado', 'horario.cambiado',
  'turno.entras', 'lote.caduca', 'pedido.no_llega', 'fichaje.sin_apuntar',
  'chat.confirmar',
  'inventario.toca', 'inventario.contado', 'inventario.recontar',
  'inventario.falta',
  'plato.raya',
  'fogon.revision',
  'documento.rechazado',
  'caja.descuadre',
  'nomina.subida',
  'vacaciones.pedidas', 'vacaciones.respondidas',
  'calendario.recordatorio', 'calendario.nota',
  'tarjeta.alta'
));

drop table estook.dia_de_la_caja;
drop function estook.el_dia_de_la_caja_no_se_toca();

alter table estook.cuenta
  drop column cocina_la_deja_en;

alter table estook.ajustes_del_tpv
  alter column liberar_al_cobrar set default true;

comment on column estook.ajustes_del_tpv.liberar_al_cobrar is
  'La casilla «Liberar mesa después del cobro», marcada de fábrica (0167). Aun marcada, una mesa con algo por cobrar no se libera.';

alter table estook.ajustes_del_tpv
  drop constraint ajustes_minutos_para_revisar_razonables,
  drop column minutos_para_revisar;

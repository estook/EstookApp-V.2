-- Vuelta atrás de la 0215. **Se pierde** cómo era la tienda online de cada local, qué platos vendía y los
-- pedidos recibidos. Las cuentas de Para llevar que nacieron de ellos se quedan, con su envase y su ticket.
-- Lo apuntado en Uber Eats se queda también: dice lo mismo que se entendía antes.

delete from estook.aviso where tipo = 'pedido_online.espera';
delete from estook.preferencia_de_aviso where tipo = 'pedido_online.espera';
delete from estook.al_movil_programado where tipo in ('pedido_online.espera', 'pedido_online.caduca');
delete from estook.intento_en_la_web_de_reservas where clase = 'pedir';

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
  'tarjeta.alta',
  'caja.otro_dia',
  'appcc.problema', 'appcc.sin_resolver', 'appcc.tiempo', 'appcc.papel'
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
  'tarjeta.alta',
  'caja.otro_dia',
  'appcc.problema', 'appcc.sin_resolver', 'appcc.tiempo', 'appcc.papel'
));

alter table estook.al_movil_programado drop constraint programado_tipo_conocido;
alter table estook.al_movil_programado add constraint programado_tipo_conocido check (
  tipo in (
    'turno.entras', 'lote.caduca', 'pedido.no_llega', 'chat.confirmar',
    'calendario.recordatorio', 'calendario.nota',
    'reserva.sin_confirmar', 'reserva.recordatorio',
    'appcc.tiempo'
  )
);

alter table estook.intento_en_la_web_de_reservas drop constraint intento_en_la_web_de_reservas_clase;
alter table estook.intento_en_la_web_de_reservas add constraint intento_en_la_web_de_reservas_clase
  check (clase in ('reservar', 'buscar', 'avisame'));

alter table estook.carta_online drop column idiomas_elegidos;

alter table estook.tienda_de_uber drop column pausada_sin_fin;
alter table estook.tienda_de_glovo drop column pausada_sin_fin;

alter table estook.plato_en_plataforma alter column va set default true;
comment on column estook.plato_en_plataforma.va is null;

drop function estook.como_va_el_pedido_online(uuid, text);
drop table estook.pedido_online;
drop table estook.plato_online;
drop table estook.tienda_online;

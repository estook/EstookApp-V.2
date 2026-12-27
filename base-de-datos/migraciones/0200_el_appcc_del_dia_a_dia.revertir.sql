-- 0200 · Vuelta atrás: fuera el APPCC, con sus avisos y sus permisos.

delete from estook.aviso where tipo in ('appcc.problema', 'appcc.sin_resolver');
delete from estook.preferencia_de_aviso where tipo in ('appcc.problema', 'appcc.sin_resolver');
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
  'caja.otro_dia'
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
  'caja.otro_dia'
));

drop table estook.appcc_foto;
drop table estook.appcc_paso;
drop table estook.appcc_problema;
drop table estook.appcc_registro;
drop table estook.appcc_encargado;
drop table estook.appcc_zona;
drop table estook.appcc_equipo;
drop table estook.appcc_plan_aprobado;
drop table estook.appcc_plan;
drop function estook.appcc_dias_sin_abrir(uuid, date, date);
drop function estook.appcc_llegadas(uuid, date, date);
drop function estook.apunta_en_el_appcc(uuid);
drop function estook.tengo_appcc(uuid);

delete from estook.recorte_de_permiso
 where permiso in ('accion.apuntar_appcc', 'accion.llevar_appcc', 'accion.configurar_appcc');
delete from estook.permiso_de_rol
 where permiso in ('accion.apuntar_appcc', 'accion.llevar_appcc', 'accion.configurar_appcc');
delete from estook.permiso
 where codigo in ('accion.apuntar_appcc', 'accion.llevar_appcc', 'accion.configurar_appcc');

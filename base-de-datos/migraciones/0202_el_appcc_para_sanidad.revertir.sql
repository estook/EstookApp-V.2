-- 0202 · Vuelta atrás: el APPCC, como lo dejó la 0201.

delete from estook.aviso where tipo = 'appcc.papel';
delete from estook.preferencia_de_aviso where tipo = 'appcc.papel';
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
  'appcc.problema', 'appcc.sin_resolver', 'appcc.tiempo'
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
  'appcc.problema', 'appcc.sin_resolver', 'appcc.tiempo'
));

delete from estook.llamada_a_fogon where que = 'leer_papel';
alter table estook.llamada_a_fogon drop constraint llamada_a_fogon_que;
alter table estook.llamada_a_fogon add constraint llamada_a_fogon_que check (que in (
  'preguntar', 'rellenar_escandallo', 'escribir_pasos',
  'leer_albaran', 'leer_cierre', 'leer_merma_foto', 'leer_merma_voz',
  'revisar_datos', 'ajustar_pedido', 'hacer_cuadrante', 'responder_resena',
  'leer_carta', 'analizar_zona', 'leer_contrato', 'leer_nominas', 'traducir_carta', 'leer_factura'
));

drop function estook.appcc_servido_de_los_lotes(uuid, uuid[]);
drop function estook.appcc_lotes_recibidos(uuid, date, date);
drop function estook.appcc_buscar_lotes(uuid, text, uuid[]);
drop index estook.lote_por_local;
drop index estook.linea_de_albaran_por_lote;
drop function estook.appcc_lo_que_se_cocina(uuid);
drop function estook.appcc_el_equipo(uuid);

drop table estook.appcc_retirada_paso;
drop table estook.appcc_retirada;
drop table estook.appcc_repaso;
drop table estook.appcc_leido;
drop table estook.appcc_papel;

-- Las lecturas, como las dejaron la 0200 y la 0201.
do $$
declare
  t text;
begin
  foreach t in array array[
    'plan', 'plan_aprobado', 'equipo', 'zona', 'encargado', 'registro', 'problema', 'paso', 'foto',
    'freidora', 'proceso', 'proceso_fin', 'etiqueta', 'etiqueta_lote', 'plato_revisado'
  ] loop
    execute format(
      'alter policy appcc_%1$s_se_lee on estook.appcc_%1$s using (estook.es_el_sistema() or estook.puede_ver(''accion.llevar_appcc'', local_id) or estook.apunta_en_el_appcc(local_id))', t);
  end loop;
end
$$;
drop function estook.locales_de_su_appcc();

do $$
begin
  -- En dos pasos: en una sola condición, Postgres lee storage.objects aunque no exista.
  if to_regclass('storage.objects') is not null then
    if not exists (select 1 from storage.objects where bucket_id = 'papeles-del-appcc') then
      delete from storage.buckets where id = 'papeles-del-appcc';
    end if;
  end if;
end;
$$;

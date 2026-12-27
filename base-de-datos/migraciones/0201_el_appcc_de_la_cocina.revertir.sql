-- 0201 · Vuelta atrás: el APPCC, como lo dejó la 0200.

delete from estook.aviso where tipo = 'appcc.tiempo';
delete from estook.preferencia_de_aviso where tipo = 'appcc.tiempo';
delete from estook.al_movil_programado where tipo = 'appcc.tiempo';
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
  'appcc.problema', 'appcc.sin_resolver'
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
  'appcc.problema', 'appcc.sin_resolver'
));

alter table estook.al_movil_programado drop constraint programado_tipo_conocido;
alter table estook.al_movil_programado add constraint programado_tipo_conocido check (
  tipo in (
    'turno.entras', 'lote.caduca', 'pedido.no_llega', 'chat.confirmar',
    'calendario.recordatorio', 'calendario.nota',
    'reserva.sin_confirmar', 'reserva.recordatorio'
  )
);

drop policy trabajo_de_etiqueta_se_deja on estook.trabajo_de_impresion;
drop policy trabajo_de_etiqueta_se_lee on estook.trabajo_de_impresion;
drop policy impresora_de_etiquetas on estook.impresora;
delete from estook.trabajo_de_impresion where tipo = 'etiqueta';
alter table estook.trabajo_de_impresion drop constraint trabajo_tipo_conocido;
alter table estook.trabajo_de_impresion add constraint trabajo_tipo_conocido check (
  tipo in ('comanda', 'precuenta', 'prueba', 'cajon', 'ticket', 'justificante', 'informe')
);
update estook.impresora set imprime = array_remove(imprime, 'etiquetas') where 'etiquetas' = any (imprime);
alter table estook.impresora drop constraint impresora_imprime_conocido;
alter table estook.impresora add constraint impresora_imprime_conocido
  check (imprime <@ array['cocina', 'barra', 'caja']::text[]);

drop function estook.appcc_las_caras(uuid, date);
drop trigger terminal_no_en_gestion on estook.terminal;
create trigger terminal_no_en_gestion before insert on estook.terminal
  for each row when (new.funcion <> 'fichar') execute function estook.gestion_no_lo_lleva();
drop policy terminal_del_appcc_se_ve on estook.terminal;
drop policy terminal_del_appcc_se_pone on estook.terminal;
drop policy terminal_del_appcc_se_quita on estook.terminal;
delete from estook.terminal where funcion = 'appcc';
alter table estook.terminal drop constraint terminal_funcion_conocida;
alter table estook.terminal add constraint terminal_funcion_conocida check (
  funcion in ('caja', 'comandero', 'cocina', 'barra', 'fichar')
);

create or replace function estook.appcc_llegadas(p_local uuid, p_desde date, p_hasta date)
returns table (
  albaran_id uuid, pedido_id uuid, proveedor text, dia date, llego_en timestamptz, suele_llegar_a time,
  recibido_por uuid, productos jsonb
)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not estook.apunta_en_el_appcc(p_local) and not estook.puede_ver('accion.llevar_appcc', p_local) then
    return;
  end if;
  return query
    select a.id, a.pedido_id, pr.nombre, a.fecha, a.recibido_en, pr.suele_llegar_a, a.recibido_por,
           coalesce((
             select jsonb_agg(jsonb_build_object(
                      'id', p.id, 'nombre', p.nombre, 'categoria', c.nombre, 'grupo', c.grupo) order by la.id)
               from estook.linea_de_albaran la
               join estook.producto p on p.id = la.producto_id
               left join estook.categoria_de_producto c on c.id = p.categoria_id
              where la.albaran_id = a.id and la.cantidad > 0), '[]'::jsonb)
      from estook.albaran a
      join estook.proveedor pr on pr.id = a.proveedor_id
     where a.local_id = p_local and a.tipo = 'entrega' and not a.es_ejemplo
       and a.fecha between p_desde and p_hasta
    union all
    select null::uuid, pe.id, pr.nombre, pe.llega_el, null::timestamptz, pr.suele_llegar_a, null::uuid,
           '[]'::jsonb
      from estook.pedido_de_compra pe
      join estook.proveedor pr on pr.id = pe.proveedor_id
     where pe.local_id = p_local and pe.estado = 'enviado' and not pe.es_ejemplo
       and pe.llega_el between p_desde and p_hasta;
end
$$;

create or replace function estook.appcc_dias_sin_abrir(p_local uuid, p_desde date, p_hasta date)
returns setof date
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not estook.apunta_en_el_appcc(p_local) and not estook.puede_ver('accion.llevar_appcc', p_local) then
    return;
  end if;
  return query
    select c.fecha_operativa from estook.cierre_de_caja c
     where c.local_id = p_local and c.no_se_abrio and c.fecha_operativa between p_desde and p_hasta;
end
$$;

drop table estook.appcc_plato_revisado;
drop table estook.appcc_etiqueta_lote;
drop table estook.appcc_etiqueta;

delete from estook.appcc_problema where de_que in ('proceso', 'aceite');
alter table estook.appcc_problema drop constraint appcc_problema_de_que;
alter table estook.appcc_problema add constraint appcc_problema_de_que
  check (de_que in ('equipo', 'limpieza', 'genero', 'otro'));
alter table estook.appcc_problema drop column proceso_id;
drop table estook.appcc_proceso_fin;
drop table estook.appcc_proceso;

delete from estook.appcc_registro where que = 'aceite';
alter table estook.appcc_registro drop constraint appcc_registro_aceite;
alter table estook.appcc_registro drop constraint appcc_registro_que;
alter table estook.appcc_registro add constraint appcc_registro_que check (
  que in ('temperatura', 'vistazo', 'limpieza', 'genero', 'sin_revisar', 'no_se_abre', 'cierre')
);
alter table estook.appcc_registro drop column freidora_id, drop column aceite, drop column polares;
drop table estook.appcc_freidora;

delete from estook.appcc_encargado where que = 'cocina';
alter table estook.appcc_encargado drop constraint appcc_encargado_que;
alter table estook.appcc_encargado add constraint appcc_encargado_que
  check (que in ('abrir', 'cerrar', 'genero'));

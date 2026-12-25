-- Vuelta atrás de la 0193: las reglas preguntan otra vez fila a fila, y sin los índices nuevos.

alter policy cliente_del_local_lectura on estook.cliente_del_local
  using (estook.puede_ver('accion.tomar_nota', local_id)
      or estook.puede_ver('accion.ajustes_del_tpv', local_id));
alter policy reserva_lectura on estook.reserva
  using (estook.puede_ver('accion.tomar_nota', local_id)
      or estook.puede_ver('accion.ajustes_del_tpv', local_id));
alter policy precio_escritura on estook.precio_de_producto
  using (exists (
    select 1 from estook.producto p
     where p.id = precio_de_producto.producto_id
       and estook.puede_editar('dato.precio_de_compra', p.local_id)
  ));
alter policy precio_lectura on estook.precio_de_producto
  using (exists (
    select 1 from estook.producto p
     where p.id = precio_de_producto.producto_id
       and estook.puede_ver('dato.precio_de_compra', p.local_id)
  ));
alter policy factura_lectura on estook.factura_de_compra
  using (estook.puede_ver('dato.precio_de_compra', local_id));
alter policy linea_de_albaran_lectura on estook.linea_de_albaran
  using (exists (
    select 1 from estook.albaran a
     where a.id = linea_de_albaran.albaran_id
       and estook.puede_ver('app.almacen', a.local_id)
  ));
alter policy albaran_lectura on estook.albaran
  using (estook.puede_ver('app.almacen', local_id));

drop function estook.locales_donde_edita(text);
drop function estook.locales_donde_ve(text);

drop index estook.movimiento_salidas;
create index movimiento_salidas
  on estook.movimiento_de_stock (producto_id, fecha_operativa)
  where cantidad < 0;
drop index estook.reserva_de_mesa_por_local;
drop index estook.turno_cerrado_por_cajon;
drop index estook.albaran_por_factura;
drop index estook.sesion_por_persona;

alter function estook.personas_visibles(uuid) rows 1000;
alter function estook.personas_visibles() rows 1000;
alter function estook.organizaciones_visibles(uuid) rows 1000;
alter function estook.organizaciones_visibles() rows 1000;
alter function estook.locales_visibles(uuid) rows 1000;
alter function estook.locales_visibles() rows 1000;

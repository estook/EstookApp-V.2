-- 0193 · Cada consulta lee lo suyo (decisión 0225)
--
-- Medido con 3.000 restaurantes y un año de ventas. Nada de esto cambia quién ve qué: cambia cuánto lee la
-- base para contestar.

-- ═══ 1 · Cuántos se esperan ═══════════════════════════════════════════════════
--
-- La base creía que una persona ve mil locales, y con mil le salía a cuenta leer los de todos los
-- restaurantes. Ve uno, o unos pocos: diciéndoselo, va derecha a ellos.
alter function estook.locales_visibles() rows 5;
alter function estook.locales_visibles(uuid) rows 5;
alter function estook.organizaciones_visibles() rows 2;
alter function estook.organizaciones_visibles(uuid) rows 2;
alter function estook.personas_visibles() rows 30;
alter function estook.personas_visibles(uuid) rows 30;

-- ═══ 2 · Los índices que faltaban ═════════════════════════════════════════════

-- La última vez de cada persona miraba las sesiones de todas: el que había era solo de las abiertas. Sin la
-- hora del último latido a propósito, para que cada latido no tenga que tocar el índice.
create index sesion_por_persona on estook.sesion (persona_id);
-- Los albaranes de una factura de compra.
create index albaran_por_factura on estook.albaran (factura_id) where factura_id is not null;
-- Con cuánto se dejó el cajón la última vez, al abrir la caja.
create index turno_cerrado_por_cajon on estook.turno_de_caja (cajon_id, cerrada_en desc)
  where cerrada_en is not null;
-- Las mesas ya reservadas de un local, para ofrecer horas: miraba las reservas de todos los restaurantes.
create index reserva_de_mesa_por_local on estook.reserva_de_mesa (local_id);
-- Lo que sale de cada producto cada día, para el ritmo de gasto. El que había (0023) solo servía
-- para las salidas, y la pantalla pregunta también por lo que volvió (0212): leía la historia entera de cada
-- producto. Es el mismo índice con la condición de la pantalla, así que apuntar no cuesta más.
drop index estook.movimiento_salidas;
create index movimiento_salidas on estook.movimiento_de_stock (producto_id, fecha_operativa)
  where (cantidad < 0 or coalesce(referencia ? 'vuelve_de', false));

-- ═══ 3 · El permiso, una vez y no fila a fila ═════════════════════════════════

-- Los locales donde quien pregunta tiene ese permiso: lo mismo que `puede_ver` y `puede_editar`, de una vez
-- para toda la lectura, como `facturacion.locales_que_ve` (0179).
create function estook.locales_donde_ve(p_permiso text)
returns setof uuid
language plpgsql
stable
security definer
rows 5
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  return query
    select distinct l.id
      from estook.membresia m
      join estook.local l on l.organizacion_id = m.organizacion_id
     where m.persona_id = estook.persona_actual()
       and estook.puede_ver(p_permiso, l.id);
end;
$$;

create function estook.locales_donde_edita(p_permiso text)
returns setof uuid
language plpgsql
stable
security definer
rows 5
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  return query
    select distinct l.id
      from estook.membresia m
      join estook.local l on l.organizacion_id = m.organizacion_id
     where m.persona_id = estook.persona_actual()
       and estook.puede_editar(p_permiso, l.id);
end;
$$;

comment on function estook.locales_donde_ve(text) is
  'Los locales donde quien pregunta puede ver eso: lo mismo que puede_ver, de una vez para toda la lectura (0193).';
comment on function estook.locales_donde_edita(text) is
  'Los locales donde quien pregunta puede cambiar eso: lo mismo que puede_editar, de una vez para toda la lectura (0193).';

revoke all on function estook.locales_donde_ve(text) from public;
revoke all on function estook.locales_donde_edita(text) from public;
grant execute on function estook.locales_donde_ve(text) to estook_api;
grant execute on function estook.locales_donde_edita(text) to estook_api;

-- `array(…)` donde se mira otra tabla: así se pregunta una vez, y no una por fila.
alter policy albaran_lectura on estook.albaran
  using (local_id in (select estook.locales_donde_ve('app.almacen')));
alter policy linea_de_albaran_lectura on estook.linea_de_albaran
  using (exists (
    select 1 from estook.albaran a
     where a.id = linea_de_albaran.albaran_id
       and a.local_id = any (array(select estook.locales_donde_ve('app.almacen')))
  ));
alter policy factura_lectura on estook.factura_de_compra
  using (local_id in (select estook.locales_donde_ve('dato.precio_de_compra')));
alter policy precio_lectura on estook.precio_de_producto
  using (exists (
    select 1 from estook.producto p
     where p.id = precio_de_producto.producto_id
       and p.local_id = any (array(select estook.locales_donde_ve('dato.precio_de_compra')))
  ));
alter policy precio_escritura on estook.precio_de_producto
  using (exists (
    select 1 from estook.producto p
     where p.id = precio_de_producto.producto_id
       and p.local_id = any (array(select estook.locales_donde_edita('dato.precio_de_compra')))
  ));
alter policy reserva_lectura on estook.reserva
  using (local_id in (select estook.locales_donde_ve('accion.tomar_nota'))
      or local_id in (select estook.locales_donde_ve('accion.ajustes_del_tpv')));
alter policy cliente_del_local_lectura on estook.cliente_del_local
  using (local_id in (select estook.locales_donde_ve('accion.tomar_nota'))
      or local_id in (select estook.locales_donde_ve('accion.ajustes_del_tpv')));

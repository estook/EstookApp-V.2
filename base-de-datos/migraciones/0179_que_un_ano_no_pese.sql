-- 0179 · Que un año de ventas no pese (0203; la 0199, punto 19)
--
-- Medido con un local de un año (40 tickets al día: 232.000 líneas en el libro del almacén y 14.600
-- tickets). Dos lecturas crecían con todo lo guardado, y no con lo que se pide:
--
--   1. «Lo que hay» (`existencias`) leía el libro entero para quedarse con la última línea de cada
--      producto. La usan Hoy, el Panel y todo el Almacén.
--   2. Cada regla de «esto lo ve quien ve su documento» repasaba **todos los documentos de todas las
--      empresas**, y en cada uno preguntaba el permiso. «Tickets y facturas» lo hace una docena de veces.
--      Lo mismo con los platos de cada cobro, que lee «Por producto» de Negocio.
--
-- **Nadie ve ni más ni menos que antes**: es la misma respuesta, preguntada por su índice. No se toca
-- ni un documento, ni un cobro, ni una línea del libro. Va sola: ni la API de antes ni la nueva la
-- necesitan para funcionar.

-- ═══ 1 · Lo que hay: la última línea de cada producto, por su índice ═══════════

create or replace view estook.existencias
with (security_invoker = true)
as
  select p.id                    as producto_id,
         m.local_id,
         m.cantidad_despues      as cantidad,
         m.coste_medio_despues   as coste_milesimas,
         m.id                    as ultimo_movimiento_id,
         m.ocurrido_en           as ultimo_movimiento_en
    from estook.producto p
   cross join lateral (
     -- `movimiento_ultimo_por_producto` (producto_id, id desc): una línea, y no el libro.
     select u.local_id, u.cantidad_despues, u.coste_medio_despues, u.id, u.ocurrido_en
       from estook.movimiento_de_stock u
      where u.producto_id = p.id
      order by u.id desc
      limit 1
   ) m;

-- ═══ 2 · Los documentos: el permiso se pregunta una vez, y no por documento ════

create function facturacion.locales_que_ve()
returns setof uuid
language sql
stable
security definer
rows 10
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
  select v.local_id
    from estook.locales_visibles(estook.persona_actual()) v
   where facturacion.lo_puede_ver(v.local_id)
$$;

comment on function facturacion.locales_que_ve() is
  'Los locales cuyos documentos puede ver quien pregunta: lo mismo que lo_puede_ver, de una vez para toda la lectura (0179).';

revoke all on function facturacion.locales_que_ve() from public;
grant execute on function facturacion.locales_que_ve() to estook_api;

alter policy documento_lo_ve_quien_puede on facturacion.documento
  using ((select estook.es_el_sistema()) or local_id in (select facturacion.locales_que_ve()));

-- Y lo de cada documento busca **el suyo**, en vez de hacer antes la lista de todos.
alter policy anulacion_la_ve_quien_ve_el_documento on facturacion.anulacion
  using (exists (select 1 from facturacion.documento d where d.id = anulacion.documento_id));
alter policy canje_lo_ve_quien_ve_la_factura on facturacion.canje
  using (exists (select 1 from facturacion.documento d where d.id = canje.factura_id));
alter policy cobro_lo_ve_quien_ve_el_documento on facturacion.cobro_de_factura
  using (exists (select 1 from facturacion.documento d where d.id = cobro_de_factura.documento_id));
alter policy codigo_lo_ve_quien_ve_el_documento on facturacion.codigo_de_ticket
  using (exists (select 1 from facturacion.documento d where d.id = codigo_de_ticket.documento_id));
alter policy copia_la_ve_quien_ve_el_documento on facturacion.copia_mandada
  using (exists (select 1 from facturacion.documento d where d.id = copia_mandada.documento_id));
alter policy correo_lo_ve_quien_ve_la_factura on facturacion.correo_por_mandar
  using (exists (select 1 from facturacion.documento d where d.id = correo_por_mandar.factura_id));
alter policy descuento_lo_ve_quien_ve_la_factura on facturacion.descuento_de_senal
  using (exists (select 1 from facturacion.documento d where d.id = descuento_de_senal.factura_id));
alter policy envio_lo_ve_quien_ve_el_documento on facturacion.envio
  using (exists (select 1 from facturacion.documento d where d.id = envio.documento_id));
alter policy justificante_lo_ve_quien_ve_el_documento on facturacion.justificante
  using (exists (select 1 from facturacion.documento d where d.id = justificante.documento_id));
alter policy pedida_la_ve_quien_ve_la_factura on facturacion.pedida
  using (exists (select 1 from facturacion.documento d where d.id = pedida.factura_id));
alter policy rectificacion_la_ve_quien_ve_el_documento on facturacion.rectificacion
  using (exists (select 1 from facturacion.documento d where d.id = rectificacion.documento_id));
alter policy registro_lo_ve_quien_ve_el_documento on facturacion.registro
  using (exists (select 1 from facturacion.documento d where d.id = registro.documento_id));
alter policy rehecho_lo_ve_quien_ve_el_documento on facturacion.rehecho
  using (exists (select 1 from facturacion.documento d where d.id = rehecho.original_id));
alter policy ticket_sin_internet_lo_ve_quien_ve_el_documento on facturacion.ticket_sin_internet
  using (exists (select 1 from facturacion.documento d where d.id = ticket_sin_internet.documento_id));

-- ═══ 3 · Los platos de cada cobro, igual ═══════════════════════════════════════

alter policy cobro_de_linea_lectura on estook.cobro_de_linea
  using (exists (select 1 from estook.cobro c where c.id = cobro_de_linea.cobro_id));

-- ═══ 4 · Cuándo se contó cada producto ═════════════════════════════════════════

-- Los recuentos son muy pocos entre todo lo que se vende: con su índice, «Toca contar» no los busca
-- uno a uno por el libro.
create index movimiento_recuentos on estook.movimiento_de_stock (producto_id, fecha_operativa)
 where tipo = 'recuento';

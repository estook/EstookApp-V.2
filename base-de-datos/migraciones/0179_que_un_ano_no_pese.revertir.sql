-- Deshace la 0179: las lecturas vuelven a ser las de antes. No se pierde ningún dato.

alter policy documento_lo_ve_quien_puede on facturacion.documento
  using (facturacion.lo_puede_ver(local_id));

alter policy anulacion_la_ve_quien_ve_el_documento on facturacion.anulacion
  using (documento_id in (select id from facturacion.documento));
alter policy canje_lo_ve_quien_ve_la_factura on facturacion.canje
  using (factura_id in (select id from facturacion.documento));
alter policy cobro_lo_ve_quien_ve_el_documento on facturacion.cobro_de_factura
  using (documento_id in (select id from facturacion.documento));
alter policy codigo_lo_ve_quien_ve_el_documento on facturacion.codigo_de_ticket
  using (documento_id in (select id from facturacion.documento));
alter policy copia_la_ve_quien_ve_el_documento on facturacion.copia_mandada
  using (documento_id in (select id from facturacion.documento));
alter policy correo_lo_ve_quien_ve_la_factura on facturacion.correo_por_mandar
  using (factura_id in (select id from facturacion.documento));
alter policy descuento_lo_ve_quien_ve_la_factura on facturacion.descuento_de_senal
  using (factura_id in (select id from facturacion.documento));
alter policy envio_lo_ve_quien_ve_el_documento on facturacion.envio
  using (documento_id in (select id from facturacion.documento));
alter policy justificante_lo_ve_quien_ve_el_documento on facturacion.justificante
  using (documento_id in (select id from facturacion.documento));
alter policy pedida_la_ve_quien_ve_la_factura on facturacion.pedida
  using (factura_id in (select id from facturacion.documento));
alter policy rectificacion_la_ve_quien_ve_el_documento on facturacion.rectificacion
  using (documento_id in (select id from facturacion.documento));
alter policy registro_lo_ve_quien_ve_el_documento on facturacion.registro
  using (documento_id in (select id from facturacion.documento));
alter policy rehecho_lo_ve_quien_ve_el_documento on facturacion.rehecho
  using (original_id in (select id from facturacion.documento));
alter policy ticket_sin_internet_lo_ve_quien_ve_el_documento on facturacion.ticket_sin_internet
  using (documento_id in (select id from facturacion.documento));

alter policy cobro_de_linea_lectura on estook.cobro_de_linea
  using (cobro_id in (select id from estook.cobro));

drop index estook.movimiento_recuentos;

drop function facturacion.locales_que_ve();

create or replace view estook.existencias
with (security_invoker = true)
as
  select distinct on (m.producto_id)
         m.producto_id,
         m.local_id,
         m.cantidad_despues       as cantidad,
         m.coste_medio_despues    as coste_milesimas,
         m.id                     as ultimo_movimiento_id,
         m.ocurrido_en            as ultimo_movimiento_en
    from estook.movimiento_de_stock m
   order by m.producto_id, m.id desc;

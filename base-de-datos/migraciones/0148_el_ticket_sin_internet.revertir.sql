-- Deshace la 0148. Los tickets firmados sin internet que ya subieron se quedan, con su documento y su
-- firma: se van la función que los guarda, la tabla que los une al código de su cobro y que el
-- sistema vea las series.

drop function facturacion.guardar_lo_firmado_sin_internet(
  uuid, text, text, integer, date, jsonb, jsonb, integer, integer, integer, text, bigint, text, text,
  text, timestamptz, text, timestamptz
);
drop table facturacion.ticket_sin_internet;

alter policy serie_la_ve_quien_ve_el_local on facturacion.serie
  using (local_id in (select local_id from estook.locales_visibles(estook.persona_actual())));

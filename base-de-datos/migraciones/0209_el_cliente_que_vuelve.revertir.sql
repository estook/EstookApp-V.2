-- Vuelta atrás de la 0209. Los que volvieron sin vendedor se quedan sin él; se pierde por qué.

drop function plataforma.vuelve_sin_vendedor(uuid, timestamptz);

alter table plataforma.quien_lo_trajo
  drop constraint quien_lo_trajo_porque_conocido,
  drop column porque;

-- Deshace la 0145. Los justificantes dados sin internet se quedan, con su código y su ticket: solo se
-- pierde la marca de que se dieron sin internet (los que aún no se han mandado irían sin incidencia).

drop function facturacion.apuntar_el_justificante(uuid, text, timestamptz);

alter table facturacion.justificante drop column sin_conexion;

-- Vuelta atrás de la 0189: los tickets a partes vuelven a salir sin los platos de la mesa.

drop function facturacion.apuntar_lo_consumido(uuid, jsonb, timestamptz);
drop table facturacion.lo_consumido;

-- Deshace la 0150. Se pierde en qué punto estaba el alta de cada local; el comercio sigue
-- existiendo en Tapaya, y al volver a aplicarla se recupera con su `merchantToken` (el local).

drop table plataforma.aviso_de_tapaya;
drop table estook.cobro_con_tarjeta;

-- 0175 · Con qué papel llega cada compra (decisión 0199, apartado 20)
--
-- Se compra con un albarán, con una factura o con el tique del súper. Estook los guardaba
-- todos como albaranes, y un tique se quedaba para siempre en «sin factura» esperando una que
-- no va a llegar. Desde ahora cada compra dice con qué papel vino.
--
-- Lo de antes se queda como «albaran», que es lo que se apuntaba. Y no se puede cambiar
-- después: `albaran_guardian` compara la fila entera, así que esta columna ya va protegida.

alter table estook.albaran
  add column papel text not null default 'albaran';

alter table estook.albaran
  add constraint albaran_papel check (papel in ('albaran', 'factura', 'tique'));

comment on column estook.albaran.papel is
  'Con que papel llego la compra: albaran, factura o tique. Un tique no espera factura (0199).';

-- **Lo devuelto con tarjeta, en el cierre de la caja** (0226, decidido por Richi el 25-dic).
--
-- El datáfono dice lo cobrado menos lo devuelto; Estook decía solo lo cobrado. Con 500 € cobrados y 20 €
-- devueltos, el datáfono pone 480 y la caja parecía descuadrada. Lo devuelto se apunta al cerrar, como
-- todo lo demás del Z.
--
-- **Nula en los cierres de antes**: no se tocan ni se vuelven a calcular, y se enseñan como hasta hoy.

alter table estook.turno_de_caja
  add column tarjeta_devuelta integer,
  add constraint turno_tarjeta_devuelta_no_negativa check (tarjeta_devuelta >= 0);

comment on column estook.turno_de_caja.tarjeta_devuelta is
  'Lo devuelto con tarjeta mientras estuvo abierta (0226): el datáfono dice la tarjeta cobrada menos esto. Nula si se cerró antes de la 0194.';

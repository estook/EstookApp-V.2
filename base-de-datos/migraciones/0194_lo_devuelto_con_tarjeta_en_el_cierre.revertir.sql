-- Vuelta atrás de la 0194: la caja enseña otra vez solo lo cobrado con tarjeta.
alter table estook.turno_de_caja
  drop constraint turno_tarjeta_devuelta_no_negativa,
  drop column tarjeta_devuelta;

-- Deshace la 0155: vuelven los 10 minutos fijos de «Marchar» y la cuenta sin impresora deja de
-- apuntarse. Se pierden los minutos de espera de cada local y cuándo se enseñó cada cuenta.

alter table estook.cuenta
  drop column la_cuenta_en_pantalla_en;

alter table estook.ajustes_del_tpv
  drop constraint ajustes_minutos_de_espera_razonables,
  drop column minutos_de_espera;

-- Vuelta atrás de la 0211. **Se pierden** los números del día, de dónde vino cada pedido, la hora de llegar
-- de lo programado y lo que se tarda en repartir. Los pedidos, sus direcciones y sus cobros se quedan.

alter table estook.ajustes_del_tpv
  drop constraint ajustes_minutos_de_reparto_razonables,
  drop column minutos_de_reparto;

alter table estook.entrega_de_la_cuenta
  drop constraint entrega_llega_a_domicilio,
  drop column llega_a_las;

drop index estook.cuenta_numero_del_dia;

alter table estook.cuenta
  drop constraint cuenta_numero_desde_uno,
  drop constraint cuenta_numero_con_su_dia,
  drop column de_la_rapida,
  drop column dia_de_llevar,
  drop column numero_de_llevar;

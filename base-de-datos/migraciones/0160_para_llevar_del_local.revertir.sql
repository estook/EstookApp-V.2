-- Deshace la 0160 · Para llevar del local (decisión 0181).

alter table estook.ajustes_del_tpv
  drop constraint ajustes_minutos_del_ambar_razonables,
  drop constraint ajustes_minutos_de_preparacion_razonables,
  drop column minutos_del_ambar_para_llevar,
  drop column minutos_de_preparacion;

drop trigger entrega_de_la_cuenta_con_su_cliente on estook.entrega_de_la_cuenta;
drop function estook.el_cliente_de_la_entrega();

alter table estook.cliente_del_local
  drop constraint cliente_nota_de_entrega_corta,
  drop constraint cliente_piso_corto,
  drop constraint cliente_direccion_corta,
  drop column nota_de_entrega,
  drop column piso,
  drop column direccion;

drop table estook.entrega_de_la_cuenta;

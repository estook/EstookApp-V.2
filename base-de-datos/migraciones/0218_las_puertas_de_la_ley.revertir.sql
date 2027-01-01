-- Deshace la 0218. Con ella se pierden el correo para los clientes y los «No lleva ninguno»: la tienda online
-- vuelve a abrir sin mirar quién vende, y un plato sin alérgenos vuelve a salir.

drop trigger pago_online_con_ticket on estook.pago_online;
drop function estook.que_el_pago_tenga_ticket();
drop trigger pedido_online_con_quien_vende on estook.pedido_online;
drop function estook.que_haya_quien_venda_online();

alter table estook.plato drop constraint plato_sin_alergenos_y_sin_ninguno, drop column sin_alergenos;
alter table estook.local
  drop constraint local_correo_para_clientes_con_forma, drop column correo_para_clientes;

drop function facturacion.lo_que_falta_para_vender(uuid, timestamptz);

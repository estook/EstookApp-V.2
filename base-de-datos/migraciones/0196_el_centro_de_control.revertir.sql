-- Deshace la 0196: solo se pierde lo sumado, que se vuelve a sumar de lo de siempre.
drop function estook.lo_fichado_del_equipo(uuid[], date, date, timestamptz);
drop trigger producto_cambia_su_genero on estook.producto;
drop trigger movimiento_quitado_cambia_su_genero on estook.movimiento_de_stock;
drop trigger movimiento_nuevo_cambia_su_genero on estook.movimiento_de_stock;
drop function estook.el_ejemplo_cambia_su_genero();
drop function estook.el_movimiento_cambia_su_genero();
drop table estook.genero_cambiado;
drop table estook.genero_del_dia;
alter table estook.cifra_del_dia drop column por_cuartos;

-- Vuelta atrás de la 0192: las cifras se suman otra vez cada vez que se miran.

drop trigger local_cambia_sus_dias on estook.local;
drop trigger envio_cambia_su_dia on facturacion.envio;
drop trigger registro_cambia_su_dia on facturacion.registro;
drop trigger anulacion_cambia_su_dia on facturacion.anulacion;
drop trigger rehecho_cambia_su_dia on facturacion.rehecho;
drop trigger rectificacion_cambia_su_dia on facturacion.rectificacion;
drop trigger documento_cambia_su_dia on facturacion.documento;
drop trigger linea_de_cierre_cambia_su_dia on estook.linea_de_cierre;
drop trigger linea_de_cierre_quitada_cambia_su_dia on estook.linea_de_cierre;
drop trigger linea_de_cierre_nueva_cambia_su_dia on estook.linea_de_cierre;
drop trigger cierre_cambia_su_dia on estook.cierre_de_caja;
drop trigger linea_de_cuenta_cambia_su_dia on estook.linea_de_cuenta;
drop trigger cobro_cambia_su_dia on estook.cobro;
drop trigger cuenta_de_reparto_cambia_su_dia on estook.cuenta;
drop trigger cuenta_cambia_su_dia on estook.cuenta;

drop function estook.el_reloj_del_local_cambia_sus_dias();
drop function facturacion.un_documento_cambia_su_dia();
drop function facturacion.apuntar_los_dias_de(uuid);
drop function estook.los_platos_del_cierre_cambian_su_dia();
drop function estook.el_cierre_cambia_su_dia();
drop function estook.lo_de_una_cuenta_cambia_su_dia();
drop function estook.la_cuenta_cambia_su_dia();
drop function estook.apuntar_que_cambia(uuid, timestamptz);
drop table estook.dia_cambiado;
drop table estook.cifra_del_dia;

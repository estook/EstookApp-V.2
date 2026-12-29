-- Vuelta atrás de la 0210. **Se pierden** los gastos escritos y los totales de los meses cerrados. Lo cobrado,
-- las comisiones y lo gastado en IA se quedan.

drop function plataforma.lo_medido_del_mes(date);
drop index estook.llamada_a_fogon_por_dia;
drop index facturacion.registro_por_dia;

drop table plataforma.cliente_en_el_mes;
drop table plataforma.mes_de_la_rentabilidad;
drop function plataforma.la_rentabilidad_cerrada_no_se_toca();

drop table plataforma.gasto_fijo;
drop table plataforma.gastos_del_mes;
drop function plataforma.los_gastos_confirmados_no_se_tocan();

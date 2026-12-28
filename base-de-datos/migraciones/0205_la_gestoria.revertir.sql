-- Vuelta atrás de la 0205. Se pierden el correo de la gestoría y sus cuentas; lo demás no los necesita.

drop function estook.lo_fichado_para_la_gestoria(uuid, date, date);
drop policy linea_de_albaran_la_lee_la_gestoria on estook.linea_de_albaran;
drop policy albaran_lo_lee_la_gestoria on estook.albaran;
drop table estook.gestoria_del_local;

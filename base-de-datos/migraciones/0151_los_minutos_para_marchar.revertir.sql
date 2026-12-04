-- Deshace la 0151: «Marchar» vuelve a avisar en cuanto sale el pase de antes. No se pierde nada
-- que no se pueda volver a elegir en Ajustes.

alter table estook.ajustes_del_tpv
  drop constraint ajustes_minutos_para_marchar_razonables,
  drop column minutos_para_marchar;

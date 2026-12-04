-- Deshace la 0152: la campana se va, «Marchar» vuelve a tener siempre sus minutos (10 donde estaba
-- apagado) y el postre de las cuentas abiertas vuelve al pase 4, donde está libre.

alter table estook.ajustes_del_tpv
  drop constraint ajustes_minutos_de_la_campana_razonables,
  drop column minutos_de_la_campana;

update estook.ajustes_del_tpv set minutos_para_marchar = 10 where minutos_para_marchar is null;

alter table estook.ajustes_del_tpv
  alter column minutos_para_marchar set not null;

comment on column estook.ajustes_del_tpv.minutos_para_marchar is
  'A los cuántos minutos de salir entero un pase avisa la sala de marchar el siguiente (0162). 0, al momento.';

update estook.linea_de_cuenta l
   set pase = 4
  from estook.cuenta c
 where c.id = l.cuenta_id
   and c.liberada_en is null and c.anulada_en is null
   and l.pase = 9
   and not exists (
     select 1 from estook.linea_de_cuenta n where n.cuenta_id = l.cuenta_id and n.pase = 4
   );

update estook.pase p
   set numero = 4
  from estook.cuenta c
 where c.id = p.cuenta_id
   and c.liberada_en is null and c.anulada_en is null
   and p.numero = 9
   and not exists (select 1 from estook.pase n where n.cuenta_id = p.cuenta_id and n.numero = 4);

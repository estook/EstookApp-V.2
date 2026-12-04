-- 0151 · El rediseño del TPV de cristal · 1 · Los minutos para marchar (decisión 0162)
--
-- **«Marchar el siguiente pase» ya no salta en cuanto sale el anterior** (Richi, 4-dic): espera los
-- minutos del local desde que salió entero, para que la mesa se lo coma. De fábrica 10; 0 es «al
-- momento», como antes. Se cambian en Ajustes del TPV › Colores, junto a los de «¿Cuenta?».
--
-- Va en los ajustes del TPV, como «cómo sale la cocina» (0126): los cambia quien tiene
-- `accion.ajustes_del_tpv`, en la caja.

alter table estook.ajustes_del_tpv
  add column minutos_para_marchar smallint not null default 10,
  add constraint ajustes_minutos_para_marchar_razonables
    check (minutos_para_marchar between 0 and 60);

comment on column estook.ajustes_del_tpv.minutos_para_marchar is
  'A los cuántos minutos de salir entero un pase avisa la sala de marchar el siguiente (0162). 0, al momento.';

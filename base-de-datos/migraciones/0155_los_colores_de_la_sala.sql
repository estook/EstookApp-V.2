-- 0155 · Los colores de la sala (decisión 0169)
--
-- Richi, 7-dic: «¿por qué cojones no sale la cuenta?» y «unos salen listo en verde, otros listo en
-- rojo con avisos… no entiendo; audita tiempos, unifica todo». La base cambia en dos cosas:
--
--   1. **Los minutos de espera.** Lo que la sala tiene en la mano y no hace se pone en rojo a estos
--      minutos: sentados sin pedir, lo apuntado sin mandar, «Marchar» sin marchar (desde el aviso) y
--      la cuenta pedida sin cobrar. Antes solo «Marchar», a 10 fijos; ahora uno para todo, 10 de
--      fábrica, en Ajustes del TPV › Colores.
--   2. **La cuenta en la pantalla.** Sin impresora para la cuenta, el botón «Cuenta» ya no se esconde:
--      la enseña en la pantalla para que el cliente la vea. Como al imprimirla, la mesa pasa a «Cobro»:
--      la base apunta cuándo se enseñó (la primera vez después de lo último mandado).
--
-- No se pierde ningún dato.

alter table estook.ajustes_del_tpv
  add column minutos_de_espera smallint not null default 10,
  add constraint ajustes_minutos_de_espera_razonables
    check (minutos_de_espera between 1 and 60);

comment on column estook.ajustes_del_tpv.minutos_de_espera is
  'A los cuántos minutos se pone en rojo lo que la sala tiene que hacer y no hace: sin pedir, sin mandar, «Marchar» desde el aviso y la cuenta pedida sin cobrar (0169).';

alter table estook.cuenta
  add column la_cuenta_en_pantalla_en timestamptz;

comment on column estook.cuenta.la_cuenta_en_pantalla_en is
  'Cuándo se enseñó la cuenta en la pantalla, sin impresora (0169): la primera vez después de lo último mandado. Como al imprimirla, la mesa pasa a «Cobro».';

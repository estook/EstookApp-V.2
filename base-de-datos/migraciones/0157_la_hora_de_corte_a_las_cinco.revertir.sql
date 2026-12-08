-- Deshace la 0157 en lo que se puede: el comentario de la columna vuelve a ser el de antes.
--
-- La hora de corte de cada local no vuelve: no se apuntó la que tenía. Los nueve locales que no
-- cortaban a las 5:00 (ninguno con cobros) se quedan a las 5:00.

comment on column estook.local.hora_de_corte is
  'A que hora corta la jornada operativa. Con la zona horaria, es lo que el motor de tiempo necesita para decidir a que dia pertenece una venta de madrugada.';

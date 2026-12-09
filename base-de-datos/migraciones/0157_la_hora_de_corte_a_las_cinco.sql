-- 0157 · La hora de corte, las 5:00 para todos (decisión 0171)
--
-- Richi, 8-dic, contestando a la 0170: «la misma para todos, a las 5:00, y el día se cierra solo».
-- Hasta hoy, cada local podía cambiar a qué hora acaba su día (Ajustes › Tu local, plegado), y el alta
-- proponía la de Google si el local cerraba más tarde. Desde aquí, **todos a las 5:00** y no se cambia:
-- la API ya no la guarda (`guardar_donde_esta` la acepta y no la toca, para la app de antes) y la app
-- solo la dice.
--
-- Antes de migrar se miró producción (solo lectura, 8-dic): 7 locales a las 5:00 y 9 con otra hora
-- (1:30, 3:00, 4:00 y 23:00), **ninguno con un solo cobro**; Pizzeriacazzo, la del pago de prueba,
-- tiene 10 cierres de caja, que no cambian: su fecha se apuntó al cerrarlos.
--
-- Sin restricción en la columna: las semillas de las pruebas siguen usando otras horas para probar el
-- motor de la jornada, que vale para cualquiera.

update estook.local
   set hora_de_corte = '05:00'
 where hora_de_corte <> '05:00';

comment on column estook.local.hora_de_corte is
  'A qué hora acaba el día del local: lo vendido antes cuenta en el anterior. Las 5:00 para todos desde la 0157 (decisión 0171); la API ya no la cambia.';

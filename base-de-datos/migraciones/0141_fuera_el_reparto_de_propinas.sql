-- 0141 · Fuera lo que la 0140 dejó sin usar (lección 276; la Auditoría 3, decisión 0154).
--
-- La 0140 pasó las propinas al bote y quitó el reparto entre los que han fichado y «Quédate el
-- cambio». No borró nada: entre migrar y desplegar, la API de antes todavía leía los dos ajustes de
-- la 0124, escribía en `reparto_de_propinas` y llamaba a `fichados_del_dia` al cerrar la caja.
--
-- Se borra porque: la API desplegada desde la #219 (28-nov, 152 consultas y 399 comandos,
-- comprobado el 28-nov con `bd:comprobar-api`) ya no los lee ni los escribe: el comando del reparto
-- ya no existe, y `guardar_ajustes_de_la_caja` acepta las dos claves viejas (un TPV con la página de
-- antes en la caché) sin guardarlas. Ni el servidor, ni Estook TPV, ni ninguna función de la base
-- los usa. En producción no había ni un reparto (leído el 28-nov, antes de la 0140).

-- ═══ El reparto entre los que han fichado ══════════════════════════════════════

drop function estook.fichados_del_dia(uuid, date);
drop table estook.reparto_de_propinas;

-- ═══ Los dos ajustes de la 0124 ════════════════════════════════════════════════

alter table estook.ajustes_del_tpv
  drop column propina_al_cobrar,
  drop column repartir_propinas;

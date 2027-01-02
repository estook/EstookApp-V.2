-- Semilla · las personas y los locales de ejemplo ya han visto lo que se informa (0278)
--
-- Se carga después de `personas.sql` (por orden alfabético), que es la que las crea.
--
-- La pantalla de la primera vez, la línea de las condiciones y el aviso del cartel de los envases salen hasta que se
-- contestan. Como con el recorrido (0084), en las de ejemplo cambiarían cada captura y cada prueba del Panel por
-- algo que no prueban. Quien entra con **una cuenta nueva** sí las ve: es lo que prueba `lo-que-se-informa.spec.ts`.
--
-- La versión es la de `VERSION_DE_LAS_CONDICIONES`: lo vigila `base-de-datos/pruebas/las-condiciones.prueba.ts`.

insert into estook.condiciones_aceptadas (persona_id, organizacion_id, version, donde, aceptadas_en)
select p.id, null, '2 de enero de 2027 (2.ª)', 'al_unirse', now()
  from estook.persona p
 where p.correo like '%@ejemplo.estook.com'
on conflict do nothing;

insert into estook.condiciones_aceptadas (persona_id, organizacion_id, version, donde, aceptadas_en)
select distinct on (m.organizacion_id) m.persona_id, m.organizacion_id, '2 de enero de 2027 (2.ª)', 'al_cambiar', now()
  from estook.membresia m
  join estook.persona p on p.id = m.persona_id
 where p.correo like '%@ejemplo.estook.com'
 order by m.organizacion_id, m.creado_en, m.persona_id
on conflict do nothing;

update estook.local set cartel_de_envases_visto_en = now() where cartel_de_envases_visto_en is null;

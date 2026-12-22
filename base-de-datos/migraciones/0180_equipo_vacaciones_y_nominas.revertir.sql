-- Deshace la 0180. **Se pierde** lo que solo existe con ella: los pasos de cada petición, lo propuesto
-- sobre unas aprobadas (se quedan aprobadas, con sus fechas) y quién no lleva nómina. Las anuladas pasan
-- a retiradas. Y las nóminas quitadas se borran: sin esta columna, volverían a verse.

drop table estook.sin_nomina;
drop function estook.recolocar_la_nomina(uuid, uuid);

alter policy documento_de_persona_lo_sube_quien_lleva on estook.documento_de_persona
  with check (
    persona_id <> estook.persona_actual()
    and estook.la_lleva(persona_id, organizacion_id, 'dato.datos_del_equipo', true)
    and estook.manda_mas_que(persona_id, organizacion_id)
  );
alter policy documento_de_persona_quien_lleva_los_datos on estook.documento_de_persona
  using (
    estook.la_lleva(persona_id, organizacion_id, 'dato.datos_del_equipo', false)
    and estook.manda_mas_que(persona_id, organizacion_id)
  );
alter policy documento_de_persona_el_mio on estook.documento_de_persona
  using (persona_id = estook.persona_actual());
drop function estook.lleva_sus_nominas(uuid, uuid);

delete from estook.documento_de_persona where quitada_en is not null;
alter table estook.documento_de_persona
  drop constraint documento_de_persona_quitada,
  drop column quitada_por,
  drop column quitada_en;

alter table estook.solicitud_de_vacaciones
  drop constraint solicitud_de_vacaciones_pasos,
  drop constraint solicitud_de_vacaciones_la_propuesta,
  drop constraint solicitud_de_vacaciones_cambio,
  drop constraint solicitud_de_vacaciones_estado;
update estook.solicitud_de_vacaciones
   set propuesta_desde = null, propuesta_hasta = null where cambio is not null;
update estook.solicitud_de_vacaciones set estado = 'retirada' where estado = 'anulada';
alter table estook.solicitud_de_vacaciones drop column cambio, drop column pasos;
alter table estook.solicitud_de_vacaciones
  add constraint solicitud_de_vacaciones_estado check (
    estado in ('pedida', 'aprobada', 'rechazada', 'contrapropuesta', 'retirada')
  ),
  add constraint solicitud_de_vacaciones_la_propuesta check (
    (estado = 'contrapropuesta') = (propuesta_desde is not null and propuesta_hasta is not null)
    and (propuesta_hasta is null or propuesta_hasta >= propuesta_desde)
  );

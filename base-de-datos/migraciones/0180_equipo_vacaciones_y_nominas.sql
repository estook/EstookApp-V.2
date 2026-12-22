-- 0180 · Cambiar unas vacaciones aprobadas, y las nóminas de todo el equipo (0204; la 0199, apartado 6)
--
--   A · Las vacaciones: cada paso que se cruza queda guardado, y unas aprobadas se pueden cambiar o
--       anular **con el acuerdo de la persona** (Estatuto de los Trabajadores, art. 38.2).
--   B · Las nóminas: quien lleva los datos del equipo sube también la suya, **solo el documento**;
--       una subida a quien no era se pasa a la suya o se quita; y quien no lleva nómina no sale
--       siempre como que le falta.
--
-- La API de antes funciona con ella puesta, y la nueva sin ella (enseña lo de siempre).

-- ═══ A · Las vacaciones ═══════════════════════════════════════════════════════

alter table estook.solicitud_de_vacaciones
  add column pasos  jsonb not null default '[]'::jsonb,
  add column cambio text;

comment on column estook.solicitud_de_vacaciones.pasos is
  'Lo que se ha cruzado, en orden: quién, qué, con qué fechas y cuándo (0204). Vacío en las de antes: de esas solo se sabe lo último.';
comment on column estook.solicitud_de_vacaciones.cambio is
  'Lo que se le ha propuesto sobre unas ya aprobadas y no ha contestado: otras fechas o anularlas. Mientras, siguen aprobadas (0204).';

alter table estook.solicitud_de_vacaciones
  drop constraint solicitud_de_vacaciones_estado,
  drop constraint solicitud_de_vacaciones_la_propuesta;
alter table estook.solicitud_de_vacaciones
  add constraint solicitud_de_vacaciones_estado check (
    estado in ('pedida', 'aprobada', 'rechazada', 'contrapropuesta', 'retirada', 'anulada')
  ),
  add constraint solicitud_de_vacaciones_cambio check (
    cambio is null or (estado = 'aprobada' and cambio in ('fechas', 'anular'))
  ),
  -- Hay fechas propuestas mientras se negocian, y solo entonces.
  add constraint solicitud_de_vacaciones_la_propuesta check (
    (estado = 'contrapropuesta' or cambio is not distinct from 'fechas')
      = (propuesta_desde is not null and propuesta_hasta is not null)
    and (propuesta_hasta is null or propuesta_hasta >= propuesta_desde)
  ),
  add constraint solicitud_de_vacaciones_pasos check (
    jsonb_typeof(pasos) = 'array' and jsonb_array_length(pasos) <= 100
  );

-- ═══ B · Las nóminas ══════════════════════════════════════════════════════════

alter table estook.documento_de_persona
  add column quitada_en  timestamptz,
  add column quitada_por uuid references estook.persona (id) on delete set null,
  add constraint documento_de_persona_quitada check (quitada_en is null or tipo = 'nomina');

comment on column estook.documento_de_persona.quitada_en is
  'Cuándo se quitó una nómina subida por error (0204). La fila se queda, y no la ve nadie.';

-- Lo quitado no lo ve nadie, tampoco pidiéndolo por su número.
alter policy documento_de_persona_el_mio on estook.documento_de_persona
  using (persona_id = estook.persona_actual() and quitada_en is null);
alter policy documento_de_persona_quien_lleva_los_datos on estook.documento_de_persona
  using (
    quitada_en is null
    and estook.la_lleva(persona_id, organizacion_id, 'dato.datos_del_equipo', false)
    and estook.manda_mas_que(persona_id, organizacion_id)
  );

-- Quién lleva las nóminas de alguien: las de su gente, quien manda más y lleva sus datos; y **las
-- suyas**, quien tiene ese mismo permiso (Richi, 22-dic). El contrato y el sueldo propios, no: siguen
-- con la regla de la 0137.
create function estook.lleva_sus_nominas(p_persona uuid, p_organizacion uuid)
returns boolean
language sql
stable
security invoker
set search_path = estook, pg_catalog, pg_temp
as $$
  select case
    when p_persona = estook.persona_actual() then exists (
      select 1
        from estook.local l
       where l.organizacion_id = p_organizacion
         and l.id in (select v.local_id from estook.locales_visibles() v)
         and estook.puede_editar('dato.datos_del_equipo', l.id)
    )
    else estook.la_lleva(p_persona, p_organizacion, 'dato.datos_del_equipo', true)
         and estook.manda_mas_que(p_persona, p_organizacion)
  end
$$;

comment on function estook.lleva_sus_nominas(uuid, uuid) is
  'Si quien pregunta sube, pasa o quita las nóminas de esa persona: las de su gente y las suyas (0204).';
revoke all on function estook.lleva_sus_nominas(uuid, uuid) from public;
grant execute on function estook.lleva_sus_nominas(uuid, uuid) to estook_api;

alter policy documento_de_persona_lo_sube_quien_lleva on estook.documento_de_persona
  with check (
    quitada_en is null
    and case
      when tipo = 'nomina' then estook.lleva_sus_nominas(persona_id, organizacion_id)
      else persona_id <> estook.persona_actual()
           and estook.la_lleva(persona_id, organizacion_id, 'dato.datos_del_equipo', true)
           and estook.manda_mas_que(persona_id, organizacion_id)
    end
  );

-- La puerta para corregir una nómina mal puesta. Los documentos siguen sin poder cambiarse ni borrarse:
-- esto hace dos cosas, y nada más. Mira los permisos de las dos personas.
create function estook.recolocar_la_nomina(p_documento uuid, p_persona uuid)
returns table (persona_antes uuid, organizacion_id uuid, mes date)
language plpgsql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  suya estook.documento_de_persona%rowtype;
begin
  select d.* into suya from estook.documento_de_persona d
   where d.id = p_documento and d.tipo = 'nomina' and d.quitada_en is null
     for update;
  if not found or not estook.lleva_sus_nominas(suya.persona_id, suya.organizacion_id) then
    return;
  end if;
  if p_persona is null then
    update estook.documento_de_persona d
       set quitada_en = now(), quitada_por = estook.persona_actual()
     where d.id = p_documento;
  else
    if not estook.lleva_sus_nominas(p_persona, suya.organizacion_id) then
      return;
    end if;
    update estook.documento_de_persona d set persona_id = p_persona where d.id = p_documento;
  end if;
  return query select suya.persona_id, suya.organizacion_id, suya.mes;
end
$$;

comment on function estook.recolocar_la_nomina(uuid, uuid) is
  'Pasa una nómina a otra persona o, con persona nula, la quita (0204). Solo quien lleva las nóminas de las dos. No contesta nada si no puede.';
revoke all on function estook.recolocar_la_nomina(uuid, uuid) from public;
grant execute on function estook.recolocar_la_nomina(uuid, uuid) to estook_api;

-- «No lleva nómina»: un autónomo, el dueño, un familiar.
create table estook.sin_nomina (
  persona_id       uuid        not null references estook.persona (id) on delete cascade,
  organizacion_id  uuid        not null references estook.organizacion (id) on delete cascade,
  puesta_por       uuid        references estook.persona (id) on delete set null,
  puesta_en        timestamptz not null default now(),
  primary key (persona_id, organizacion_id)
);

comment on table estook.sin_nomina is
  'Quién no lleva nómina en una empresa, para no decir cada mes que le falta (0204).';

alter table estook.sin_nomina enable row level security;
create policy sin_nomina_la_ve_quien_las_lleva on estook.sin_nomina
  for select using (estook.lleva_sus_nominas(persona_id, organizacion_id));
create policy sin_nomina_la_pone_quien_las_lleva on estook.sin_nomina
  for insert with check (estook.lleva_sus_nominas(persona_id, organizacion_id));
create policy sin_nomina_la_quita_quien_las_lleva on estook.sin_nomina
  for delete using (estook.lleva_sus_nominas(persona_id, organizacion_id));

revoke all on estook.sin_nomina from public;
grant select, insert, delete on estook.sin_nomina to estook_api;

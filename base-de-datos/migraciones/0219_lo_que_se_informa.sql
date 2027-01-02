-- 0219 · Lo que se informa (decisión 0278)
--
--   A · `condiciones_aceptadas`              quién aceptó las condiciones, qué versión, por qué empresa y qué día.
--   B · `fichaje`, sin el punto exacto       quedan la hora y los metros. **Lo borrado no se recupera.**
--   C · `local.cartel_de_envases_visto_en`   el aviso del cartel de los envases sale una vez.

-- ═══ A · Quién ha aceptado las condiciones ═══════════════════════════════════════

-- Hasta aquí solo quedaba en el registro de quien creaba la cuenta. Ahora también acepta quien se une al equipo,
-- y quien lleva la cuenta cuando cambian. **Solo se añade**: es lo que demuestra que las tuvo delante.
create table estook.condiciones_aceptadas (
  id               bigint       generated always as identity primary key,
  persona_id       uuid         not null references estook.persona (id) on delete cascade,
  -- La empresa por la que acepta quien lleva su cuenta. Nula: alguien del equipo, por sí mismo.
  organizacion_id  uuid         references estook.organizacion (id) on delete cascade,
  version          text         not null,
  donde            text         not null,
  aceptadas_en     timestamptz  not null default now(),

  constraint condiciones_aceptadas_version_corta check (char_length(btrim(version)) between 1 and 60),
  constraint condiciones_aceptadas_donde check (donde in ('al_crear', 'al_unirse', 'al_cambiar')),
  -- Al unirse se acepta por uno mismo; al crear la cuenta y al cambiar las condiciones, por la empresa.
  constraint condiciones_aceptadas_por_quien check ((organizacion_id is null) = (donde = 'al_unirse'))
);
comment on table estook.condiciones_aceptadas is
  'Quién aceptó las condiciones de uso, qué versión y qué día: al crear la cuenta, al unirse al equipo o al cambiar (0278). Solo se añade.';

-- Una vez cada versión: tocar dos veces «Vale» no deja dos filas.
create unique index condiciones_aceptadas_una_vez
  on estook.condiciones_aceptadas
  (persona_id, coalesce(organizacion_id, '00000000-0000-0000-0000-000000000000'::uuid), version);
create index condiciones_aceptadas_por_empresa
  on estook.condiciones_aceptadas (organizacion_id, version) where organizacion_id is not null;

alter table estook.condiciones_aceptadas enable row level security;

-- Cada uno ve lo suyo, y quien lleva la cuenta, lo que se ha aceptado por su empresa.
create policy condiciones_aceptadas_lectura on estook.condiciones_aceptadas
  for select using (
    persona_id = estook.persona_actual()
    or (organizacion_id is not null
        and estook.nivel_de_permiso_en_organizacion(
              estook.persona_actual(), organizacion_id, 'dato.facturacion') = 'ver_y_editar')
  );
-- Nadie acepta por otro, ni por una empresa cuya cuenta no lleva.
create policy condiciones_aceptadas_las_mias on estook.condiciones_aceptadas
  for insert with check (
    persona_id = estook.persona_actual()
    and (organizacion_id is null
         or estook.nivel_de_permiso_en_organizacion(
              estook.persona_actual(), organizacion_id, 'dato.facturacion') = 'ver_y_editar')
  );

revoke all on estook.condiciones_aceptadas from public;
revoke all on estook.condiciones_aceptadas from estook_api;
grant select, insert on estook.condiciones_aceptadas to estook_api;

-- Las cuentas de antes, con lo que dice su registro. Las más viejas no apuntaban la versión.
insert into estook.condiciones_aceptadas (persona_id, organizacion_id, version, donde, aceptadas_en)
select distinct on (a.persona_id, a.organizacion_id)
       a.persona_id, a.organizacion_id, coalesce(a.despues ->> 'condiciones', 'sin apuntar'), 'al_crear', a.ocurrido_en
  from estook.auditoria a
 where a.accion = 'crear_cuenta' and a.persona_id is not null
 order by a.persona_id, a.organizacion_id, a.ocurrido_en;

-- ═══ B · Los fichajes, sin el punto exacto ═══════════════════════════════════════

-- Los textos dicen «los metros, no el sitio», y se guardaba también el sitio (RGPD, art. 5.1.c). Ya no hace falta
-- para saber si alguien dio su ubicación: lo dice `sin_donde`, que solo va puesto cuando no la dio.
alter table estook.fichaje
  drop constraint fichaje_entrada_dice_donde,
  drop constraint fichaje_salida_dice_donde,
  add constraint fichaje_entrada_metros_o_motivo
    check (entro_metros is null or entro_sin_donde is null),
  add constraint fichaje_salida_metros_o_motivo
    check (salio_metros is null or salio_sin_donde is null);

-- Sin sus avisos: borrar el punto no es corregir un fichaje, y su versión no cambia.
alter table estook.fichaje disable trigger user;
update estook.fichaje
   set entro_latitud = null, entro_longitud = null, salio_latitud = null, salio_longitud = null
 where entro_latitud is not null or salio_latitud is not null;
alter table estook.fichaje enable trigger user;

-- La API de antes sigue mandando el punto hasta que se despliega la nueva: aquí se tira antes de guardarlo.
-- Las cuatro columnas se quitan en una migración de después, cuando ya no las nombre ninguna API.
create function estook.fichaje_sin_el_punto()
returns trigger
language plpgsql
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  new.entro_latitud := null;
  new.entro_longitud := null;
  new.salio_latitud := null;
  new.salio_longitud := null;
  return new;
end;
$$;
comment on function estook.fichaje_sin_el_punto() is
  'De dónde se fichó quedan los metros, nunca el punto (0278). Lo cumple la base, mande lo que mande la API.';
create trigger fichaje_sin_el_punto before insert or update on estook.fichaje
  for each row execute function estook.fichaje_sin_el_punto();

comment on column estook.fichaje.entro_latitud is
  'Vacía siempre desde la 0219 (0278): del sitio se guardan los metros, no el punto.';
comment on column estook.fichaje.entro_sin_donde is
  'Por qué no dio su ubicación. Nulo: la dio, y quedan los metros si el local tiene su posición puesta.';

-- ═══ C · El aviso del cartel de los envases ══════════════════════════════════════

alter table estook.local add column cartel_de_envases_visto_en timestamptz;
comment on column estook.local.cartel_de_envases_visto_en is
  'Cuándo se contestó al aviso del cartel de los envases (Reglamento (UE) 2025/40, art. 32; 0278). Sale una sola vez.';

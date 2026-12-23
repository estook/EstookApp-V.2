-- Vuelta atrás de la 0182: la función de la 0018, como estaba.

create or replace function estook.poner_credencial(
  p_persona uuid,
  p_derivada text,
  p_organizacion uuid
)
returns void
language plpgsql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  puede boolean;
begin
  -- Quien la pone tiene que poder invitar en algun local de esa organizacion al
  -- que esa persona llegue. Es el mismo permiso que da de alta a alguien: quien
  -- puede dar acceso puede devolverlo.
  select exists (
    select 1
      from estook.membresia m
      join estook.local l
        on l.organizacion_id = m.organizacion_id
       and (
         m.alcance = 'organizacion'
         or (m.alcance = 'area' and l.area_id = m.area_id)
         or (m.alcance = 'local' and l.id = m.local_id)
       )
     where m.persona_id = p_persona
       and m.organizacion_id = p_organizacion
       and m.desde <= current_date
       and (m.hasta is null or m.hasta >= current_date)
       and estook.nivel_de_permiso(
             estook.persona_actual(), l.id, 'accion.invitar_personas'
           ) = 'ver_y_editar'
  ) into puede;

  if not puede then
    raise exception 'No se puede poner la contrasena de esa persona'
      using errcode = '42501';
  end if;

  insert into estook.credencial (persona_id, derivada, debe_cambiarla)
  values (p_persona, p_derivada, true)
  on conflict (persona_id) do update
    set derivada = excluded.derivada,
        debe_cambiarla = true,
        cambiada_en = now(),
        intentos_fallidos = 0,
        bloqueada_hasta = null;
end;
$$;

drop function if exists estook.su_cuenta_es_solo_de_aqui(uuid, uuid);

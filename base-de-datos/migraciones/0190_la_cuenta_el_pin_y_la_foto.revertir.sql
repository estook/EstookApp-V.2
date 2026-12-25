-- Vuelta atrás de la 0190.

drop trigger if exists intento_sin_cuenta_cuenta_los_fallos on estook.intento_sin_cuenta;
drop trigger if exists entrada_con_pin_cuenta_los_fallos on estook.entrada_con_pin;
drop trigger if exists terminal_cuenta_los_fallos on estook.terminal;
drop trigger if exists pin_cuenta_los_fallos on estook.pin;
drop trigger if exists credencial_cuenta_los_fallos on estook.credencial;
drop function if exists plataforma.contar_un_intento_fallido();
drop table if exists plataforma.intento_fallido;

-- La de la 0052, como estaba.
create or replace function estook.anotar_intento_en_terminal(p_terminal uuid, p_acerto boolean)
returns void
language sql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  update estook.terminal
     set intentos_fallidos = case when p_acerto then 0 else intentos_fallidos + 1 end,
         parado_hasta = case
           when p_acerto then null
           -- Diez y no cinco, como el PIN de una persona: aquí se equivoca todo el
           -- equipo con los dedos mojados, y cinco pararían la tablet cada día.
           when intentos_fallidos + 1 >= 10 then now() + interval '5 minutes'
           else parado_hasta
         end,
         ultimo_uso_en = case when p_acerto then now() else ultimo_uso_en end
   where id = p_terminal
$$;
alter table estook.terminal
  drop column if exists fallos_del_dia,
  drop column if exists fallos_desde;

drop trigger if exists persona_la_foto_la_cambia_quien_puede on estook.persona;
drop function if exists estook.la_foto_la_cambia_quien_puede();
drop function if exists estook.puede_cambiarle_la_foto(uuid);

-- Las de la 0042, como estaban.
create or replace function estook.esta_en_linea(p_persona uuid)
returns boolean
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select exists (
    select 1
      from estook.sesion s
      join estook.persona p on p.id = s.persona_id and p.activa
     where s.persona_id = p_persona
       and s.cerrada_en is null
       and s.caduca_en > now()
       and s.a_la_vista
       and s.visto_en > now() - interval '2 minutes'
       and p_persona in (select v.persona_id from estook.personas_visibles() v)
  )
$$;

create or replace function estook.visto_por_ultima_vez(p_persona uuid)
returns timestamptz
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  -- `greatest` no hace caso de los nulos: sin avisos, queda la última entrada.
  select greatest(p.ultimo_acceso_en, (select max(s.visto_en) from estook.sesion s
                                        where s.persona_id = p.id))
    from estook.persona p
   where p.id = p_persona
     and p_persona in (select v.persona_id from estook.personas_visibles() v)
$$;

drop function if exists estook.sin_entrar_aqui();
drop function if exists estook.entra_en_otra_empresa(uuid, uuid, text, text);
drop table if exists estook.invitado_con_cuenta;
drop function if exists estook.la_puso_ella(uuid);

-- La de la 0182, como estaba.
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

  if not puede or not estook.su_cuenta_es_solo_de_aqui(p_persona, p_organizacion) then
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
alter table estook.credencial drop column if exists puesta_por_empresa;

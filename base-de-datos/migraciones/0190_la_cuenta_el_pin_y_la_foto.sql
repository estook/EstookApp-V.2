-- 0190 · Una cuenta en dos empresas, los PIN fallados en un día y la foto de cada uno (0221)
--
-- 1. La contraseña que puso una empresa no vale en la siguiente.
-- 2. Una empresa no ve lo que alguien hace en su otro trabajo.
-- 3. La foto de otro la cambia quien manda más, si trabaja solo ahí.
-- 4. Los PIN fallados de un aparato se cuentan por día, aunque entre medias se acierte.
-- 5. Quien administra Estook se entera si hay muchos intentos fallidos.

-- ═══ 1 · La contraseña que puso una empresa ═══════════════════════════════════

alter table estook.credencial
  add column puesta_por_empresa uuid null references estook.organizacion (id) on delete set null;

comment on column estook.credencial.puesta_por_empresa is
  'La empresa que puso esta contraseña, aunque después se cambiara sabiéndola. Nula en cuanto la persona la pone con el enlace de su correo, que es lo que demuestra que la cuenta es suya (0221).';

-- Las que ya había: las puso una empresa y nadie ha usado después el enlace del correo.
update estook.credencial c
   set puesta_por_empresa = p.organizacion_id
  from (
    select distinct on (a.entidad_id) a.entidad_id, a.organizacion_id, a.accion
      from estook.auditoria a
     where a.entidad = 'credencial' and a.accion in ('poner_clave', 'poner_contrasena_con_enlace')
     order by a.entidad_id, a.ocurrido_en desc, a.id desc
  ) p
 where p.entidad_id = c.persona_id::text and p.accion = 'poner_clave';

-- La de la 0182, tal cual, y además apunta quién la puso.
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

  insert into estook.credencial (persona_id, derivada, debe_cambiarla, puesta_por_empresa)
  values (p_persona, p_derivada, true, p_organizacion)
  on conflict (persona_id) do update
    set derivada = excluded.derivada,
        debe_cambiarla = true,
        puesta_por_empresa = excluded.puesta_por_empresa,
        cambiada_en = now(),
        intentos_fallidos = 0,
        bloqueada_hasta = null;
end;
$$;

-- La acaba de poner ella, con el enlace que le llegó al correo.
create function estook.la_puso_ella(p_persona uuid)
returns void
language sql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  update estook.credencial set puesta_por_empresa = null
   where persona_id = p_persona and p_persona = estook.persona_actual()
$$;

comment on function estook.la_puso_ella(uuid) is
  'Quita de una contraseña que la puso una empresa: la persona la ha puesto con el enlace de su correo. Solo la suya (0221).';

-- ═══ 2 · Quien ya tenía cuenta y todavía no ha entrado aquí ═══════════════════

create table estook.invitado_con_cuenta (
  persona_id       uuid         not null references estook.persona (id) on delete cascade,
  organizacion_id  uuid         not null references estook.organizacion (id) on delete cascade,
  nombre           text         not null,
  apellidos        text,
  creado_en        timestamptz  not null default now(),
  primary key (persona_id, organizacion_id)
);

comment on table estook.invitado_con_cuenta is
  'Cómo escribió una empresa el nombre de alguien que ya tenía cuenta de Estook. Es lo que ve de esa persona hasta que entra en ella (0221).';

create index invitado_con_cuenta_por_empresa on estook.invitado_con_cuenta (organizacion_id);

alter table estook.invitado_con_cuenta enable row level security;
revoke all on estook.invitado_con_cuenta from public;

-- Al dar acceso a alguien. Dice si su contraseña ha dejado de valer, para avisarle.
create function estook.entra_en_otra_empresa(
  p_persona uuid,
  p_organizacion uuid,
  p_nombre text,
  p_apellidos text
)
returns boolean
language plpgsql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  la_quita boolean;
begin
  if not exists (
    select 1 from estook.local l
     where l.organizacion_id = p_organizacion
       and estook.nivel_de_permiso(estook.persona_actual(), l.id, 'accion.invitar_personas')
             = 'ver_y_editar'
  ) or not exists (
    select 1 from estook.membresia m
     where m.persona_id = p_persona and m.organizacion_id = p_organizacion
  ) then
    raise exception 'No se puede dar acceso a esa persona' using errcode = '42501';
  end if;

  -- Solo quien ya tenía su cuenta de otro sitio. A uno mismo no hay nada que quitarle.
  if p_persona = estook.persona_actual() or not exists (
    select 1 from estook.membresia m
     where m.persona_id = p_persona and m.organizacion_id <> p_organizacion
  ) then
    return false;
  end if;

  insert into estook.invitado_con_cuenta (persona_id, organizacion_id, nombre, apellidos)
  values (p_persona, p_organizacion, p_nombre, p_apellidos)
  on conflict do nothing;

  delete from estook.credencial c
   where c.persona_id = p_persona
     and c.puesta_por_empresa is not null
     and c.puesta_por_empresa <> p_organizacion;
  la_quita := found;

  if la_quita then
    -- Lo que se hiciera con esa contraseña se va con ella: las sesiones, los aparatos de confianza
    -- y el segundo factor, que lo pudo montar quien la sabía.
    delete from estook.doble_factor where persona_id = p_persona;
    perform estook.cerrar_sesiones_de(p_persona, estook.persona_actual());
  end if;
  return la_quita;
end;
$$;

comment on function estook.entra_en_otra_empresa(uuid, uuid, text, text) is
  'Al dar acceso a quien ya tenía cuenta: apunta cómo se escribió su nombre y, si su contraseña la puso otra empresa, la quita con sus sesiones. Dice si la ha quitado (0221).';

-- De quién no se enseña más que lo que se escribió.
create function estook.sin_entrar_aqui()
returns table (persona_id uuid, nombre text, apellidos text)
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  with mias as materialized (select v.organizacion_id from estook.organizaciones_visibles() v)
  select distinct on (i.persona_id) i.persona_id, i.nombre, i.apellidos
    from estook.invitado_con_cuenta i
   where i.organizacion_id in (select organizacion_id from mias)
     and i.persona_id <> estook.persona_actual()
     -- Ha entrado ella: con su contraseña, con Google o con el código de su correo.
     and not exists (
       select 1 from estook.sesion s
        where s.persona_id = i.persona_id and s.organizacion_id = i.organizacion_id
     )
     -- O quien mira ya la conoce de otra de sus empresas.
     and not exists (
       select 1 from estook.membresia m
        where m.persona_id = i.persona_id
          and m.organizacion_id in (select organizacion_id from mias)
          and not exists (
            select 1 from estook.invitado_con_cuenta o
             where o.persona_id = m.persona_id and o.organizacion_id = m.organizacion_id
          )
     )
   order by i.persona_id, i.creado_en
$$;

comment on function estook.sin_entrar_aqui() is
  'De quienes ves, quién ya tenía cuenta y todavía no ha entrado en tu empresa, con el nombre que se escribió al invitarle (0221).';

-- «En línea» y «la última vez», de lo que hace en las empresas de quien pregunta (la 0042, con esa
-- condición más). De uno mismo, todo.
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
       and (
         p_persona = estook.persona_actual()
         or s.organizacion_id in (select o.organizacion_id from estook.organizaciones_visibles() o)
       )
  )
$$;

create or replace function estook.visto_por_ultima_vez(p_persona uuid)
returns timestamptz
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  with mias as materialized (select o.organizacion_id from estook.organizaciones_visibles() o)
  select case
           when p_persona = estook.persona_actual() or not exists (
             select 1 from estook.membresia m
              where m.persona_id = p.id
                and m.organizacion_id not in (select organizacion_id from mias)
           )
           -- El último latido de cualquiera de sus sesiones; si nunca latió, su última entrada.
           then greatest(p.ultimo_acceso_en, (select max(s.visto_en) from estook.sesion s
                                               where s.persona_id = p.id))
           else (select max(greatest(s.visto_en, s.creada_en)) from estook.sesion s
                  where s.persona_id = p.id
                    and s.organizacion_id in (select organizacion_id from mias))
         end
    from estook.persona p
   where p.id = p_persona
     and p_persona in (select v.persona_id from estook.personas_visibles() v)
$$;

-- ═══ 3 · La foto ══════════════════════════════════════════════════════════════

create function estook.puede_cambiarle_la_foto(p_persona uuid)
returns boolean
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select p_persona = estook.persona_actual() or exists (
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
       and m.desde <= current_date
       and (m.hasta is null or m.hasta >= current_date)
       and (m.revocada_en is null or m.revocada_en > now())
       and estook.nivel_de_permiso(
             estook.persona_actual(), l.id, 'accion.invitar_personas'
           ) = 'ver_y_editar'
       and estook.manda_mas_que(p_persona, m.organizacion_id)
       and estook.su_cuenta_es_solo_de_aqui(p_persona, m.organizacion_id)
  )
$$;

comment on function estook.puede_cambiarle_la_foto(uuid) is
  'La foto es una para todas sus empresas: la cambia ella, o quien manda más en la única donde trabaja (0221).';

create function estook.la_foto_la_cambia_quien_puede()
returns trigger
language plpgsql
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if estook.persona_actual() is not null
     and not estook.es_el_sistema()
     and not estook.puede_cambiarle_la_foto(new.id) then
    raise exception 'No se puede cambiar la foto de esa persona' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger persona_la_foto_la_cambia_quien_puede
  before update of foto_clave, foto_puesta_en on estook.persona
  for each row
  when (old.foto_clave is distinct from new.foto_clave
        or old.foto_puesta_en is distinct from new.foto_puesta_en)
  execute function estook.la_foto_la_cambia_quien_puede();

-- ═══ 4 · Los PIN fallados de un aparato, en un día ════════════════════════════

alter table estook.terminal
  add column fallos_del_dia integer not null default 0,
  add column fallos_desde timestamptz;

comment on column estook.terminal.fallos_del_dia is
  'Los PIN fallados en las veinticuatro horas desde `fallos_desde`. No se ponen a cero al acertar (0221).';

create or replace function estook.anotar_intento_en_terminal(p_terminal uuid, p_acerto boolean)
returns void
language sql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  with ahora as (
    select t.id,
           case when p_acerto then t.fallos_del_dia
                when t.fallos_desde is null or t.fallos_desde < now() - interval '24 hours' then 1
                else t.fallos_del_dia + 1 end as del_dia,
           case when p_acerto then t.fallos_desde
                when t.fallos_desde is null or t.fallos_desde < now() - interval '24 hours' then now()
                else t.fallos_desde end as desde
      from estook.terminal t
     where t.id = p_terminal
       for update
  )
  update estook.terminal t
     set intentos_fallidos = case when p_acerto then 0 else t.intentos_fallidos + 1 end,
         fallos_del_dia = a.del_dia,
         fallos_desde = a.desde,
         parado_hasta = case
           when p_acerto then null
           -- Diez y no cinco, como el PIN de una persona: aquí se equivoca todo el
           -- equipo con los dedos mojados, y cinco pararían la tablet cada día.
           when t.intentos_fallidos + 1 >= 10 then now() + interval '5 minutes'
           -- Y en el día, aunque entre medias se acierte: cincuenta no los falla un equipo. No para
           -- el servicio: hace esperar unos segundos tras cada fallo, y un minuto si son muchísimos.
           when a.del_dia > 150 then now() + interval '1 minute'
           when a.del_dia > 50 then now() + interval '10 seconds'
           else t.parado_hasta
         end,
         ultimo_uso_en = case when p_acerto then now() else t.ultimo_uso_en end
    from ahora a
   where t.id = a.id
$$;

-- ═══ 5 · Que se sepa si hay muchos intentos fallidos ══════════════════════════

create table plataforma.intento_fallido (
  hora        timestamptz  primary key,
  cuantos     integer      not null,
  avisado_en  timestamptz
);

comment on table plataforma.intento_fallido is
  'Cuántos PIN y contraseñas fallan cada hora en todo Estook, sin decir de quién. Se borra a la semana (0221).';

alter table plataforma.intento_fallido enable row level security;
create policy intento_fallido_el_sistema on plataforma.intento_fallido
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());
revoke all on plataforma.intento_fallido from public;
grant select, update, delete on plataforma.intento_fallido to estook_api;

create function plataforma.contar_un_intento_fallido()
returns trigger
language plpgsql
security definer
set search_path = plataforma, estook, pg_catalog, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if new.intentos_fallidos <= old.intentos_fallidos then return null; end if;
  elsif new.intentos_fallidos <= 0 then
    return null;
  end if;
  insert into plataforma.intento_fallido as i (hora, cuantos)
  values (date_trunc('hour', now()), 1)
  on conflict (hora) do update set cuantos = i.cuantos + 1;
  return null;
end;
$$;

create trigger credencial_cuenta_los_fallos after update of intentos_fallidos on estook.credencial
  for each row execute function plataforma.contar_un_intento_fallido();
create trigger pin_cuenta_los_fallos after update of intentos_fallidos on estook.pin
  for each row execute function plataforma.contar_un_intento_fallido();
create trigger terminal_cuenta_los_fallos after update of intentos_fallidos on estook.terminal
  for each row execute function plataforma.contar_un_intento_fallido();
create trigger entrada_con_pin_cuenta_los_fallos
  after insert or update of intentos_fallidos on estook.entrada_con_pin
  for each row execute function plataforma.contar_un_intento_fallido();
create trigger intento_sin_cuenta_cuenta_los_fallos
  after insert or update of intentos_fallidos on estook.intento_sin_cuenta
  for each row execute function plataforma.contar_un_intento_fallido();

-- ── Quién llama a qué ─────────────────────────────────────────────────────────

do $$
declare
  la_funcion text;
begin
  foreach la_funcion in array array[
    'estook.la_puso_ella(uuid)',
    'estook.entra_en_otra_empresa(uuid, uuid, text, text)',
    'estook.sin_entrar_aqui()',
    'estook.puede_cambiarle_la_foto(uuid)'
  ]
  loop
    execute format('revoke all on function %s from public', la_funcion);
    execute format('grant execute on function %s to estook_api', la_funcion);
  end loop;
end
$$;
revoke all on function estook.la_foto_la_cambia_quien_puede() from public;
revoke all on function plataforma.contar_un_intento_fallido() from public;

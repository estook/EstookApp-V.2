-- 0222 · Invitar por correo a quien lleva la empresa (decisión 0284)
--
--   A · `tiene_como_volver_a_entrar`   a quien se le ha retirado el acceso hoy ya no cuenta como que queda.
--   B · `membresia_es_coherente`       un área manager puede llevar locales sueltos, sin crear un área.
--   C · `invitacion`                   las que esperan: a quién, con qué puesto y en qué locales.
--   D · `la_invitacion` y `aceptar_la_invitacion`   desde el enlace del correo, sin haber entrado.
--   E · `membresia.falta_su_pin`       a quien se une por correo se le ofrece su PIN una vez.

-- ═══ A · Que no se quede nadie fuera ═════════════════════════════════════════════

-- La de la 0018 miraba `hasta` y no `revocada_en`. Al retirar un acceso, `hasta` es hoy: ese mismo día, quien ya
-- no estaba contaba como «la otra persona que puede administrar», y el último propietario se podía ir.
create or replace function estook.tiene_como_volver_a_entrar(
  p_organizacion uuid,
  p_sin_contar uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select
    exists (
      select 1
        from estook.membresia m
        join estook.persona p on p.id = m.persona_id and p.activa
       where m.organizacion_id = p_organizacion
         and m.alcance = 'organizacion'
         and m.rol in ('direccion', 'administrador_de_cuenta')
         and m.persona_id is distinct from p_sin_contar
         and m.desde <= current_date
         and (m.hasta is null or m.hasta >= current_date)
         and (m.revocada_en is null or m.revocada_en > now())
    )
    or exists (
      select 1 from estook.organizacion o
       where o.id = p_organizacion and o.correo_de_recuperacion is not null
    )
$$;

-- ═══ B · Un área manager, también con locales sueltos ════════════════════════════

-- Un local está en una sola área, así que con áreas dos managers no pueden compartir uno. Con un puesto en cada
-- local sí, y todo lo que lee el alcance ya lo entiende: son los puestos de local de siempre.
create or replace function estook.membresia_es_coherente()
returns trigger
language plpgsql
as $$
declare
  alcance_del_rol estook.alcance;
  organizacion_del_contenedor uuid;
begin
  select r.alcance into alcance_del_rol from estook.rol r where r.codigo = new.rol;

  if alcance_del_rol is distinct from new.alcance
     and not (new.rol = 'area_manager' and new.alcance = 'local') then
    raise exception 'El rol % se concede con alcance %, no con alcance %',
      new.rol, alcance_del_rol, new.alcance
      using errcode = '23514';
  end if;

  if new.alcance = 'area' then
    select a.organizacion_id into organizacion_del_contenedor
    from estook.area a where a.id = new.area_id;
  elsif new.alcance = 'local' then
    select l.organizacion_id into organizacion_del_contenedor
    from estook.local l where l.id = new.local_id;
  else
    return new;
  end if;

  if organizacion_del_contenedor is distinct from new.organizacion_id then
    raise exception 'El % indicado no pertenece a la organizacion %',
      new.alcance, new.organizacion_id
      using errcode = '23514';
  end if;

  return new;
end;
$$;

-- ═══ C · Las invitaciones que esperan ════════════════════════════════════════════

-- **Hasta que se acepta no hay puesto ni persona**: un correo mal escrito no da acceso a nadie. Al aceptarla o
-- anularla se borra; lo que queda es el registro de la empresa.
create table estook.invitacion (
  id               uuid         primary key default gen_random_uuid(),
  organizacion_id  uuid         not null references estook.organizacion (id) on delete cascade,
  correo           text         not null,
  nombre           text         not null,
  apellidos        text,
  rol              text         not null references estook.rol (codigo),
  -- En qué locales, si el puesto no es de toda la empresa.
  locales          uuid[]       not null default '{}',
  -- SHA-256 del enlace: el enlace entero solo está en el correo.
  huella           text         not null unique,
  creada_por       uuid         not null references estook.persona (id) on delete cascade,
  creada_en        timestamptz  not null default now(),
  mandada_en       timestamptz  not null default now(),
  caduca_en        timestamptz  not null,

  constraint invitacion_correo_en_minusculas check (correo = lower(btrim(correo)) and correo like '%_@_%'),
  constraint invitacion_con_nombre check (char_length(btrim(nombre)) between 1 and 120),
  constraint invitacion_huella_con_forma check (huella ~ '^[0-9a-f]{64}$')
);
comment on table estook.invitacion is
  'Las invitaciones por correo que esperan (0284): a quién, con qué puesto y en qué locales. Se borra al aceptarla, al anularla y un mes después de caducar.';

-- Una por correo en cada empresa: volver a invitar cambia la que había.
create unique index invitacion_una_por_correo on estook.invitacion (organizacion_id, correo);
create index invitacion_por_quien on estook.invitacion (creada_por);

alter table estook.invitacion enable row level security;

-- Las ve y las lleva quien da puestos de empresa: la misma condición que la política de `membresia` (0137).
create policy invitacion_quien_lleva_la_empresa on estook.invitacion
  for all using (
    estook.es_de_toda_la_organizacion(organizacion_id)
    and estook.nivel_de_permiso_en_organizacion(
          estook.persona_actual(), organizacion_id, 'accion.invitar_personas') = 'ver_y_editar'
  )
  with check (
    estook.es_de_toda_la_organizacion(organizacion_id)
    and estook.nivel_de_permiso_en_organizacion(
          estook.persona_actual(), organizacion_id, 'accion.invitar_personas') = 'ver_y_editar'
  );

revoke all on estook.invitacion from public;
grant select, insert, update, delete on estook.invitacion to estook_api;

-- ═══ E · Su PIN, una vez ═════════════════════════════════════════════════════════

alter table estook.membresia add column falta_su_pin boolean not null default false;
comment on column estook.membresia.falta_su_pin is
  'Se unió por correo y todavía no ha dicho si quiere su PIN (0284): se le ofrece al entrar, una vez.';

create function estook.ya_ha_visto_lo_de_su_pin(p_organizacion uuid)
returns void
language sql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  update estook.membresia set falta_su_pin = false
   where persona_id = estook.persona_actual() and organizacion_id = p_organizacion and falta_su_pin
$$;
comment on function estook.ya_ha_visto_lo_de_su_pin(uuid) is
  'Ha creado su PIN o lo ha dejado para luego (0284): no se le vuelve a ofrecer. Solo lo suyo.';

-- ═══ D · Desde el enlace del correo ══════════════════════════════════════════════

-- Estas dos no son `security definer` ni las puede llamar la API: solo las usan las de debajo, que sí lo son.

-- Si la invitación sigue valiendo: no ha caducado, y quien la mandó todavía puede dar ese puesto. A quien se le
-- retira el acceso se le caen también las que dejó mandadas.
create function estook.la_invitacion_vale(p_invitacion estook.invitacion)
returns boolean
language plpgsql
stable
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  la_del_puesto integer;
  la_suya       integer;
begin
  select r.amplitud into la_del_puesto from estook.rol r where r.codigo = p_invitacion.rol;
  select max(r.amplitud) into la_suya
    from estook.membresia m
    join estook.rol r on r.codigo = m.rol
    join estook.persona p on p.id = m.persona_id and p.activa
   where m.persona_id = p_invitacion.creada_por
     and m.organizacion_id = p_invitacion.organizacion_id
     and m.alcance = 'organizacion'
     and m.desde <= current_date
     and (m.hasta is null or m.hasta >= current_date)
     and (m.revocada_en is null or m.revocada_en > now());
  return p_invitacion.caduca_en > now()
     and la_suya is not null
     and (la_suya >= 100 or la_suya > la_del_puesto);
end
$$;

-- Si ese correo ya entra en Estook con algo que puso su dueño: su contraseña o su Google. La que le puso otra
-- empresa no cuenta (0221), y con solo un PIN tampoco: entonces se le pide una contraseña.
create function estook.entra_con_lo_suyo(p_correo text)
returns boolean
language plpgsql
stable
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  return exists (
    select 1 from estook.persona p
     where p.correo = lower(btrim(p_correo))
       and (
         exists (select 1 from estook.credencial c
                  where c.persona_id = p.id and c.puesta_por_empresa is null and not c.debe_cambiarla)
         or exists (select 1 from estook.identidad_externa e where e.persona_id = p.id)
       )
  );
end
$$;

-- Lo que se le enseña a quien abre el enlace. Nada, si ya no vale.
create function estook.la_invitacion(p_huella text)
returns table (
  negocio text, de_quien text, nombre text, correo text, rol text, puesto text,
  locales text[], con_cuenta boolean
)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
#variable_conflict use_column
begin
  if not estook.es_el_sistema() then
    raise exception 'La invitación se mira desde su enlace' using errcode = '42501';
  end if;
  return query
    select o.nombre, btrim(concat_ws(' ', q.nombre, q.apellidos)), i.nombre, i.correo, i.rol, r.nombre,
           array(select l.nombre from estook.local l
                  where l.id = any (i.locales) and l.organizacion_id = i.organizacion_id and l.activo
                  order by l.nombre),
           estook.entra_con_lo_suyo(i.correo)
      from estook.invitacion i
      join estook.organizacion o on o.id = i.organizacion_id
      join estook.persona q on q.id = i.creada_por
      join estook.rol r on r.codigo = i.rol
     where i.huella = p_huella and estook.la_invitacion_vale(i);
end
$$;

-- Aceptarla: la persona si no existía, su contraseña si no tenía una suya, su puesto, y la invitación se borra.
create function estook.aceptar_la_invitacion(p_huella text, p_derivada text)
returns table (persona_id uuid, organizacion_id uuid, rol text, negocio text, nombre text, correo text, con_cuenta boolean)
language plpgsql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
#variable_conflict use_column
declare
  la_i         estook.invitacion;
  la_persona   uuid;
  ya_entraba   boolean;
  de_empresa   boolean;
  con_pin      boolean;
  un_local     uuid;
  cuantos      integer := 0;
begin
  if not estook.es_el_sistema() then
    raise exception 'La invitación se acepta desde su enlace' using errcode = '42501';
  end if;
  select * into la_i from estook.invitacion i where i.huella = p_huella for update;
  if la_i.id is null or not estook.la_invitacion_vale(la_i) then
    raise exception 'invitacion_no_vale' using errcode = 'P0002';
  end if;

  ya_entraba := estook.entra_con_lo_suyo(la_i.correo);
  if not ya_entraba and p_derivada is null then
    raise exception 'falta_la_contrasena' using errcode = '23514';
  end if;

  select p.id into la_persona from estook.persona p where p.correo = la_i.correo;
  if la_persona is null then
    insert into estook.persona (correo, nombre, apellidos, es_ejemplo)
    values (la_i.correo, btrim(la_i.nombre), nullif(btrim(coalesce(la_i.apellidos, '')), ''), false)
    returning id into la_persona;
  else
    update estook.persona set activa = true where id = la_persona and not activa;
  end if;

  if not ya_entraba then
    insert into estook.credencial (persona_id, derivada, debe_cambiarla)
    values (la_persona, p_derivada, false)
    on conflict (persona_id) do update
      set derivada = excluded.derivada, debe_cambiarla = false, puesta_por_empresa = null,
          cambiada_en = now(), intentos_fallidos = 0, bloqueada_hasta = null;
    -- La de antes se la puso otra persona: quien la supiera, fuera.
    update estook.sesion set cerrada_en = now() where persona_id = la_persona and cerrada_en is null;
  end if;

  select r.alcance = 'organizacion' into de_empresa from estook.rol r where r.codigo = la_i.rol;
  con_pin := la_i.rol <> 'gestoria';

  -- Si sube de puesto, el de antes se cierra donde el nuevo ya llega: no sale dos veces en el equipo.
  update estook.membresia m
     set hasta = greatest(m.desde, current_date), revocada_en = now()
    from estook.rol viejo, estook.rol nuevo
   where m.persona_id = la_persona and m.organizacion_id = la_i.organizacion_id
     and viejo.codigo = m.rol and nuevo.codigo = la_i.rol and viejo.amplitud < nuevo.amplitud
     and (m.revocada_en is null or m.revocada_en > now())
     and (la_i.rol = 'direccion' or (not de_empresa and m.local_id = any (la_i.locales)));

  if de_empresa then
    insert into estook.membresia (persona_id, organizacion_id, alcance, rol, falta_su_pin)
    values (la_persona, la_i.organizacion_id, 'organizacion', la_i.rol, con_pin)
    on conflict do nothing;
    update estook.membresia m
       set hasta = null, revocada_en = null, falta_su_pin = con_pin
     where m.persona_id = la_persona and m.organizacion_id = la_i.organizacion_id
       and m.rol = la_i.rol and m.alcance = 'organizacion' and m.revocada_en is not null;
  else
    for un_local in
      select l.id from estook.local l
       where l.id = any (la_i.locales) and l.organizacion_id = la_i.organizacion_id and l.activo
    loop
      cuantos := cuantos + 1;
      insert into estook.membresia (persona_id, organizacion_id, local_id, alcance, rol, falta_su_pin)
      values (la_persona, la_i.organizacion_id, un_local, 'local', la_i.rol, con_pin)
      on conflict do nothing;
      update estook.membresia m
         set hasta = null, revocada_en = null, falta_su_pin = con_pin
       where m.persona_id = la_persona and m.local_id = un_local and m.rol = la_i.rol
         and m.revocada_en is not null;
    end loop;
    -- Los locales que se le daban ya no están.
    if cuantos = 0 then
      raise exception 'invitacion_no_vale' using errcode = 'P0002';
    end if;
  end if;

  -- Y de paso las que caducaron hace un mes, de cualquier empresa: su correo ya no hace falta.
  delete from estook.invitacion i where i.id = la_i.id or i.caduca_en < now() - interval '30 days';

  return query
    select la_persona, la_i.organizacion_id, la_i.rol, o.nombre, p.nombre, p.correo, ya_entraba
      from estook.organizacion o, estook.persona p
     where o.id = la_i.organizacion_id and p.id = la_persona;
end
$$;
comment on function estook.aceptar_la_invitacion(text, text) is
  'Acepta la invitación de ese enlace (0284): crea la persona si hace falta, le pone la contraseña si no tenía una suya, le da su puesto y borra la invitación.';

revoke all on function estook.ya_ha_visto_lo_de_su_pin(uuid) from public;
revoke all on function estook.la_invitacion_vale(estook.invitacion) from public;
revoke all on function estook.la_invitacion(text) from public;
revoke all on function estook.entra_con_lo_suyo(text) from public;
revoke all on function estook.aceptar_la_invitacion(text, text) from public;
grant execute on function estook.ya_ha_visto_lo_de_su_pin(uuid) to estook_api;
grant execute on function estook.la_invitacion(text) to estook_api;
grant execute on function estook.aceptar_la_invitacion(text, text) to estook_api;

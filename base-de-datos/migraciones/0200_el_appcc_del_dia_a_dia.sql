-- 0200 · El APPCC, entrega 1: el día a día (decisión 0236)
--
-- El plan del local (lo que hace, sus equipos de frío, sus zonas de limpieza y quién se encarga), lo que se
-- apunta cada día y los problemas con lo que se hizo.
--
--   · **Lo apuntado no se cambia ni se borra**: `appcc_registro`, `appcc_problema` y `appcc_paso` solo dejan
--     leer y añadir. Corregir es apuntar otro que dice a cuál corrige, y los dos se ven.
--   · **No hay tareas guardadas**: lo que toca cada día se calcula del plan (`packages/dominio/src/appcc.ts`).
--     Por eso cambiar un equipo o una zona no toca la fila de antes: se cierra (`hasta`) y se abre otra.
--   · **A nombre de quien lo hace**, siempre: lo impone la base (`persona_id = persona_actual()`).
--   · **Quién**: configura quien lleva el local; lo llevan los jefes; y un trabajador, solo si tiene algo
--     asignado (`tengo_appcc`).

-- ── A · Los tres permisos ────────────────────────────────────────────────────

insert into estook.permiso (codigo, nombre, familia, ambito, descripcion) values
  ('accion.apuntar_appcc', 'Apuntar en el APPCC', 'accion', 'local',
   'Hacer y apuntar los controles del APPCC que tiene asignados. Sin nada asignado, no lo ve'),
  ('accion.llevar_appcc', 'Llevar el APPCC', 'accion', 'local',
   'Ver y hacer todos los controles del APPCC, resolver los problemas, el historial y cerrar el día'),
  ('accion.configurar_appcc', 'Configurar el APPCC', 'accion', 'local',
   'Poner los equipos, los límites, las zonas de limpieza y quién se encarga, y aprobar el plan');

insert into estook.permiso_de_rol (rol, permiso, nivel)
select r.rol, p.permiso, 'ver_y_editar'
  from (values
    ('camarero', 1), ('cocinero', 1), ('jefe_de_sala', 2), ('jefe_de_cocina', 2),
    ('gerente', 3), ('area_manager', 3), ('direccion', 3)
  ) as r(rol, hasta)
  join (values
    ('accion.apuntar_appcc', 1), ('accion.llevar_appcc', 2), ('accion.configurar_appcc', 3)
  ) as p(permiso, desde) on p.desde <= r.hasta;

-- ── B · El plan ──────────────────────────────────────────────────────────────

create table estook.appcc_plan (
  local_id              uuid        primary key references estook.local (id) on delete cascade,
  forma                 text        not null default 'sencillo',
  -- Si se apunta el número de cada equipo, o vale «en su temperatura».
  apunta_temperaturas   boolean     not null default true,
  -- Lo que se hace en el local (freír, huevo poco hecho…): decide qué se le pregunta.
  hace                  text[]      not null default '{}',
  abre_a                time,
  cierra_a              time,
  -- Los días de la semana que no se abre, del 1 (lunes) al 7.
  no_abre_los           smallint[]  not null default '{}',
  empezo_el             date        not null,
  version               integer     not null default 1,
  aprobado_por          uuid        references estook.persona (id) on delete set null,
  aprobado_en           timestamptz not null default now(),
  constraint appcc_plan_forma check (forma in ('sencillo', 'completo')),
  constraint appcc_plan_completo_apunta check (forma = 'sencillo' or apunta_temperaturas),
  constraint appcc_plan_dias check (no_abre_los <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[])
);

comment on table estook.appcc_plan is
  'Cómo lleva cada local su APPCC: la forma, lo que hace, a qué horas abre y quién aprobó el plan (0200).';

-- Cada vez que se aprueba, el plan entero como quedó: es el papel que pide Sanidad.
create table estook.appcc_plan_aprobado (
  local_id      uuid        not null references estook.local (id) on delete cascade,
  version       integer     not null,
  contenido     jsonb       not null,
  aprobado_por  uuid        references estook.persona (id) on delete set null,
  aprobado_en   timestamptz not null default now(),
  primary key (local_id, version),
  constraint appcc_plan_aprobado_es_objeto check (jsonb_typeof(contenido) = 'object')
);

comment on table estook.appcc_plan_aprobado is
  'Cada versión aprobada del plan de APPCC de un local, entera. No se cambia ni se borra (0200).';

create table estook.appcc_equipo (
  id            uuid          primary key default gen_random_uuid(),
  local_id      uuid          not null references estook.local (id) on delete cascade,
  nombre        text          not null,
  sitio         text          not null default 'cocina',
  -- Lo que guarda: de lo más delicado sale el límite de la ley.
  guarda        text[]        not null default '{}',
  limite        numeric(4, 1) not null,
  -- Por qué el límite es más alto que el de la ley, si lo es.
  motivo        text,
  orden         smallint      not null default 0,
  desde         date          not null,
  hasta         date,
  constraint appcc_equipo_del_local unique (id, local_id),
  constraint appcc_equipo_nombre check (char_length(btrim(nombre)) between 1 and 60),
  constraint appcc_equipo_sitio check (sitio in ('cocina', 'barra')),
  constraint appcc_equipo_limite check (limite between -40 and 30),
  constraint appcc_equipo_motivo check (motivo is null or char_length(btrim(motivo)) between 3 and 300),
  constraint appcc_equipo_fechas check (hasta is null or hasta >= desde)
);

comment on table estook.appcc_equipo is
  'Las neveras, vitrinas y congeladores que se controlan, con su límite. Al cambiar uno se cierra y se abre otro (0200).';

create index appcc_equipo_por_local on estook.appcc_equipo (local_id, desde);

create table estook.appcc_zona (
  id                uuid      primary key default gen_random_uuid(),
  local_id          uuid      not null references estook.local (id) on delete cascade,
  nombre            text      not null,
  con_que           text,
  cada              text      not null default 'dia',
  dia_de_la_semana  smallint,
  dia_del_mes       smallint,
  -- Cómo se limpia, paso a paso, si el local lo escribe.
  pasos             text[]    not null default '{}',
  -- Quién la hace, si es de alguien. Si no, quien cierra.
  persona_id        uuid      references estook.persona (id) on delete set null,
  orden             smallint  not null default 0,
  desde             date      not null,
  hasta             date,
  constraint appcc_zona_del_local unique (id, local_id),
  constraint appcc_zona_nombre check (char_length(btrim(nombre)) between 1 and 60),
  constraint appcc_zona_con_que check (con_que is null or char_length(con_que) between 1 and 60),
  constraint appcc_zona_cada check (cada in ('dia', 'semana', 'mes')),
  constraint appcc_zona_su_dia check (
    (cada = 'semana') = (dia_de_la_semana is not null) and (cada = 'mes') = (dia_del_mes is not null)
  ),
  constraint appcc_zona_dias check (
    (dia_de_la_semana is null or dia_de_la_semana between 1 and 7)
    and (dia_del_mes is null or dia_del_mes between 1 and 31)
  ),
  constraint appcc_zona_pasos check (cardinality(pasos) <= 12),
  constraint appcc_zona_fechas check (hasta is null or hasta >= desde)
);

comment on table estook.appcc_zona is
  'Lo que se limpia, con qué, cada cuánto y quién. Al cambiar una se cierra y se abre otra (0200).';

create index appcc_zona_por_local on estook.appcc_zona (local_id, desde);
create index appcc_zona_por_persona on estook.appcc_zona (persona_id, local_id) where persona_id is not null;

-- Quién abre, quién cierra y quién revisa el género. Sin nadie, los jefes.
create table estook.appcc_encargado (
  local_id    uuid  not null references estook.local (id) on delete cascade,
  persona_id  uuid  not null references estook.persona (id) on delete cascade,
  que         text  not null,
  primary key (local_id, persona_id, que),
  constraint appcc_encargado_que check (que in ('abrir', 'cerrar', 'genero'))
);

comment on table estook.appcc_encargado is
  'Quién se encarga de abrir, de cerrar o del género en el APPCC de un local (0200).';

-- ── C · Lo que se apunta ─────────────────────────────────────────────────────

create table estook.appcc_registro (
  id            uuid          primary key default gen_random_uuid(),
  local_id      uuid          not null references estook.local (id) on delete cascade,
  dia           date          not null,
  que           text          not null,
  equipo_id     uuid,
  zona_id       uuid,
  albaran_id    uuid          references estook.albaran (id) on delete set null,
  bien          boolean       not null default true,
  -- Sin número: se miró y estaba en su temperatura.
  grados        numeric(4, 1),
  -- El límite que tenía ese día: si mañana cambia, lo de hoy se sigue leyendo bien.
  limite        numeric(4, 1),
  nota          text,
  corrige       uuid          references estook.appcc_registro (id) on delete cascade,
  tarde         boolean       not null default false,
  persona_id    uuid          references estook.persona (id) on delete set null,
  -- Cuándo se hizo y cuándo llegó a Estook: sin internet no son la misma hora.
  hecho_en      timestamptz   not null,
  apuntado_en   timestamptz   not null default now(),
  constraint appcc_registro_del_local unique (id, local_id),
  constraint appcc_registro_equipo foreign key (equipo_id, local_id)
    references estook.appcc_equipo (id, local_id) on delete cascade,
  constraint appcc_registro_zona foreign key (zona_id, local_id)
    references estook.appcc_zona (id, local_id) on delete cascade,
  constraint appcc_registro_que check (
    que in ('temperatura', 'vistazo', 'limpieza', 'genero', 'sin_revisar', 'no_se_abre', 'cierre')
  ),
  constraint appcc_registro_de_que check (
    (que = 'temperatura') = (equipo_id is not null) and (que = 'limpieza') = (zona_id is not null)
  ),
  constraint appcc_registro_grados check (grados is null or grados between -60 and 120),
  constraint appcc_registro_nota check (nota is null or char_length(btrim(nota)) between 1 and 400),
  constraint appcc_registro_corrige check (corrige is null or (corrige <> id and nota is not null))
);

comment on table estook.appcc_registro is
  'Lo que se apunta en el APPCC: con quién, su hora de verdad y su límite de ese día. Solo se añade (0200).';

create index appcc_registro_por_dia on estook.appcc_registro (local_id, dia);
create index appcc_registro_por_zona on estook.appcc_registro (zona_id, dia) where zona_id is not null;
create index appcc_registro_por_albaran on estook.appcc_registro (albaran_id) where albaran_id is not null;
-- Un registro se corrige una vez; si hay que volver a corregir, se corrige el último.
create unique index appcc_registro_una_correccion on estook.appcc_registro (corrige) where corrige is not null;

create table estook.appcc_problema (
  id            uuid          primary key default gen_random_uuid(),
  local_id      uuid          not null references estook.local (id) on delete cascade,
  dia           date          not null,
  de_que        text          not null,
  registro_id   uuid,
  equipo_id     uuid,
  zona_id       uuid,
  albaran_id    uuid          references estook.albaran (id) on delete set null,
  titulo        text          not null,
  grados        numeric(4, 1),
  limite        numeric(4, 1),
  abierto_por   uuid          references estook.persona (id) on delete set null,
  abierto_en    timestamptz   not null,
  apuntado_en   timestamptz   not null default now(),
  constraint appcc_problema_del_local unique (id, local_id),
  constraint appcc_problema_registro foreign key (registro_id, local_id)
    references estook.appcc_registro (id, local_id) on delete cascade,
  constraint appcc_problema_equipo foreign key (equipo_id, local_id)
    references estook.appcc_equipo (id, local_id) on delete cascade,
  constraint appcc_problema_zona foreign key (zona_id, local_id)
    references estook.appcc_zona (id, local_id) on delete cascade,
  constraint appcc_problema_de_que check (de_que in ('equipo', 'limpieza', 'genero', 'otro')),
  constraint appcc_problema_titulo check (char_length(btrim(titulo)) between 1 and 120)
);

comment on table estook.appcc_problema is
  'Algo fuera de su sitio en el APPCC. No se cambia: lo que se hace va en appcc_paso, y sin un paso «resuelto» sigue abierto (0200).';

create index appcc_problema_por_dia on estook.appcc_problema (local_id, dia);

create table estook.appcc_paso (
  id            uuid          primary key default gen_random_uuid(),
  problema_id   uuid          not null,
  local_id      uuid          not null references estook.local (id) on delete cascade,
  que           text          not null,
  texto         text          not null,
  grados        numeric(4, 1),
  -- Cuándo se vuelve a medir.
  medir_en      timestamptz,
  -- Lo que se tiró, con su merma, o lo que se devolvió, con su albarán.
  datos         jsonb,
  persona_id    uuid          references estook.persona (id) on delete set null,
  hecho_en      timestamptz   not null,
  apuntado_en   timestamptz   not null default now(),
  constraint appcc_paso_del_problema foreign key (problema_id, local_id)
    references estook.appcc_problema (id, local_id) on delete cascade,
  constraint appcc_paso_que check (que in ('causa', 'comida', 'medida', 'para_manana', 'resuelto')),
  constraint appcc_paso_texto check (char_length(btrim(texto)) between 1 and 400),
  constraint appcc_paso_datos check (datos is null or jsonb_typeof(datos) = 'object')
);

comment on table estook.appcc_paso is
  'Lo que se hizo con un problema: la causa, la comida, volver a medir y resolverlo. Solo se añade (0200).';

create index appcc_paso_por_problema on estook.appcc_paso (problema_id, hecho_en);
create unique index appcc_paso_una_vez_resuelto on estook.appcc_paso (problema_id) where que = 'resuelto';

create table estook.appcc_foto (
  clave         text        primary key,
  local_id      uuid        not null references estook.local (id) on delete cascade,
  registro_id   uuid,
  problema_id   uuid,
  persona_id    uuid        references estook.persona (id) on delete set null,
  puesta_en     timestamptz not null default now(),
  constraint appcc_foto_registro foreign key (registro_id, local_id)
    references estook.appcc_registro (id, local_id) on delete cascade,
  constraint appcc_foto_problema foreign key (problema_id, local_id)
    references estook.appcc_problema (id, local_id) on delete cascade,
  constraint appcc_foto_de_uno check ((registro_id is null) <> (problema_id is null))
);

comment on table estook.appcc_foto is
  'Las fotos de un problema o de la etiqueta del marisco, por su clave en el almacén de ficheros (0200).';

create index appcc_foto_por_registro on estook.appcc_foto (registro_id) where registro_id is not null;
create index appcc_foto_por_problema on estook.appcc_foto (problema_id) where problema_id is not null;

-- ── D · Quién ve y quién apunta ──────────────────────────────────────────────

create function estook.tengo_appcc(p_local uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  return exists (
           select 1 from estook.appcc_encargado e
            where e.local_id = p_local and e.persona_id = estook.persona_actual())
      or exists (
           select 1 from estook.appcc_zona z
            where z.persona_id = estook.persona_actual() and z.local_id = p_local and z.hasta is null);
end
$$;

comment on function estook.tengo_appcc(uuid) is
  'Si quien pregunta tiene algún control del APPCC asignado en ese local (0200).';

revoke all on function estook.tengo_appcc(uuid) from public;
grant execute on function estook.tengo_appcc(uuid) to estook_api;

create function estook.apunta_en_el_appcc(p_local uuid)
returns boolean
language plpgsql
stable
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  return estook.puede_editar('accion.llevar_appcc', p_local)
      or (estook.puede_editar('accion.apuntar_appcc', p_local) and estook.tengo_appcc(p_local));
end
$$;

comment on function estook.apunta_en_el_appcc(uuid) is
  'Si quien pregunta apunta en el APPCC de ese local: lo lleva, o tiene algo asignado (0200).';

revoke all on function estook.apunta_en_el_appcc(uuid) from public;
grant execute on function estook.apunta_en_el_appcc(uuid) to estook_api;

-- **Lo que llega de género**, para quien apunta en el APPCC: de quién, a qué hora y los nombres. Un cocinero
-- con el género a su cargo no ve las compras, que llevan precios; aquí no sale ninguno.
create function estook.appcc_llegadas(p_local uuid, p_desde date, p_hasta date)
returns table (
  albaran_id uuid, pedido_id uuid, proveedor text, dia date, llego_en timestamptz, suele_llegar_a time,
  recibido_por uuid, productos jsonb
)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not estook.apunta_en_el_appcc(p_local) and not estook.puede_ver('accion.llevar_appcc', p_local) then
    return;
  end if;
  return query
    select a.id, a.pedido_id, pr.nombre, a.fecha, a.recibido_en, pr.suele_llegar_a, a.recibido_por,
           coalesce((
             select jsonb_agg(jsonb_build_object(
                      'id', p.id, 'nombre', p.nombre, 'categoria', c.nombre, 'grupo', c.grupo) order by la.id)
               from estook.linea_de_albaran la
               join estook.producto p on p.id = la.producto_id
               left join estook.categoria_de_producto c on c.id = p.categoria_id
              where la.albaran_id = a.id and la.cantidad > 0), '[]'::jsonb)
      from estook.albaran a
      join estook.proveedor pr on pr.id = a.proveedor_id
     where a.local_id = p_local and a.tipo = 'entrega' and not a.es_ejemplo
       and a.fecha between p_desde and p_hasta
    union all
    select null::uuid, pe.id, pr.nombre, pe.llega_el, null::timestamptz, pr.suele_llegar_a, null::uuid,
           '[]'::jsonb
      from estook.pedido_de_compra pe
      join estook.proveedor pr on pr.id = pe.proveedor_id
     where pe.local_id = p_local and pe.estado = 'enviado' and not pe.es_ejemplo
       and pe.llega_el between p_desde and p_hasta;
end
$$;

comment on function estook.appcc_llegadas(uuid, date, date) is
  'Los pedidos por llegar y los recibidos de un local entre dos días, sin un precio, para quien apunta en el APPCC (0200).';

revoke all on function estook.appcc_llegadas(uuid, date, date) from public;
grant execute on function estook.appcc_llegadas(uuid, date, date) to estook_api;

-- Los días que se dijo «no se abrió» al poner el total. Solo las fechas: ni una cifra.
create function estook.appcc_dias_sin_abrir(p_local uuid, p_desde date, p_hasta date)
returns setof date
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not estook.apunta_en_el_appcc(p_local) and not estook.puede_ver('accion.llevar_appcc', p_local) then
    return;
  end if;
  return query
    select c.fecha_operativa from estook.cierre_de_caja c
     where c.local_id = p_local and c.no_se_abrio and c.fecha_operativa between p_desde and p_hasta;
end
$$;

comment on function estook.appcc_dias_sin_abrir(uuid, date, date) is
  'Los días que un local dijo que no abrió, sin sus ventas, para el historial del APPCC (0200).';

revoke all on function estook.appcc_dias_sin_abrir(uuid, date, date) from public;
grant execute on function estook.appcc_dias_sin_abrir(uuid, date, date) to estook_api;

alter table estook.appcc_plan enable row level security;
alter table estook.appcc_plan_aprobado enable row level security;
alter table estook.appcc_equipo enable row level security;
alter table estook.appcc_zona enable row level security;
alter table estook.appcc_encargado enable row level security;
alter table estook.appcc_registro enable row level security;
alter table estook.appcc_problema enable row level security;
alter table estook.appcc_paso enable row level security;
alter table estook.appcc_foto enable row level security;

-- Leer: quien lo lleva o lo mira, y quien tiene algo asignado.
create policy appcc_plan_se_lee on estook.appcc_plan
  for select using (
    estook.es_el_sistema() or estook.puede_ver('accion.llevar_appcc', local_id) or estook.apunta_en_el_appcc(local_id)
  );
create policy appcc_plan_aprobado_se_lee on estook.appcc_plan_aprobado
  for select using (
    estook.es_el_sistema() or estook.puede_ver('accion.llevar_appcc', local_id) or estook.apunta_en_el_appcc(local_id)
  );
create policy appcc_equipo_se_lee on estook.appcc_equipo
  for select using (
    estook.es_el_sistema() or estook.puede_ver('accion.llevar_appcc', local_id) or estook.apunta_en_el_appcc(local_id)
  );
create policy appcc_zona_se_lee on estook.appcc_zona
  for select using (
    estook.es_el_sistema() or estook.puede_ver('accion.llevar_appcc', local_id) or estook.apunta_en_el_appcc(local_id)
  );
create policy appcc_encargado_se_lee on estook.appcc_encargado
  for select using (
    estook.es_el_sistema() or estook.puede_ver('accion.llevar_appcc', local_id) or estook.apunta_en_el_appcc(local_id)
  );
create policy appcc_registro_se_lee on estook.appcc_registro
  for select using (
    estook.es_el_sistema() or estook.puede_ver('accion.llevar_appcc', local_id) or estook.apunta_en_el_appcc(local_id)
  );
create policy appcc_problema_se_lee on estook.appcc_problema
  for select using (
    estook.es_el_sistema() or estook.puede_ver('accion.llevar_appcc', local_id) or estook.apunta_en_el_appcc(local_id)
  );
create policy appcc_paso_se_lee on estook.appcc_paso
  for select using (
    estook.es_el_sistema() or estook.puede_ver('accion.llevar_appcc', local_id) or estook.apunta_en_el_appcc(local_id)
  );
create policy appcc_foto_se_lee on estook.appcc_foto
  for select using (
    estook.es_el_sistema() or estook.puede_ver('accion.llevar_appcc', local_id) or estook.apunta_en_el_appcc(local_id)
  );

-- El plan lo pone quien lo configura.
create policy appcc_plan_se_pone on estook.appcc_plan
  for insert with check (estook.puede_editar('accion.configurar_appcc', local_id));
create policy appcc_equipo_se_pone on estook.appcc_equipo
  for insert with check (estook.puede_editar('accion.configurar_appcc', local_id));
create policy appcc_zona_se_pone on estook.appcc_zona
  for insert with check (estook.puede_editar('accion.configurar_appcc', local_id));
create policy appcc_encargado_se_pone on estook.appcc_encargado
  for insert with check (estook.puede_editar('accion.configurar_appcc', local_id));
create policy appcc_plan_se_cambia on estook.appcc_plan
  for update using (estook.puede_editar('accion.configurar_appcc', local_id))
  with check (estook.puede_editar('accion.configurar_appcc', local_id));
create policy appcc_equipo_se_cambia on estook.appcc_equipo
  for update using (estook.puede_editar('accion.configurar_appcc', local_id))
  with check (estook.puede_editar('accion.configurar_appcc', local_id));
create policy appcc_zona_se_cambia on estook.appcc_zona
  for update using (estook.puede_editar('accion.configurar_appcc', local_id))
  with check (estook.puede_editar('accion.configurar_appcc', local_id));
create policy appcc_encargado_se_quita on estook.appcc_encargado
  for delete using (estook.puede_editar('accion.configurar_appcc', local_id));
create policy appcc_plan_aprobado_se_aprueba on estook.appcc_plan_aprobado
  for insert with check (
    aprobado_por = estook.persona_actual() and estook.puede_editar('accion.configurar_appcc', local_id)
  );

-- Lo apuntado, siempre a nombre de quien lo hace.
create policy appcc_registro_se_apunta on estook.appcc_registro
  for insert with check (persona_id = estook.persona_actual() and estook.apunta_en_el_appcc(local_id));
create policy appcc_problema_se_apunta on estook.appcc_problema
  for insert with check (abierto_por = estook.persona_actual() and estook.apunta_en_el_appcc(local_id));
create policy appcc_paso_se_apunta on estook.appcc_paso
  for insert with check (persona_id = estook.persona_actual() and estook.apunta_en_el_appcc(local_id));
create policy appcc_foto_se_apunta on estook.appcc_foto
  for insert with check (persona_id = estook.persona_actual() and estook.apunta_en_el_appcc(local_id));

revoke all on estook.appcc_plan from public;
revoke all on estook.appcc_plan_aprobado from public;
revoke all on estook.appcc_equipo from public;
revoke all on estook.appcc_zona from public;
revoke all on estook.appcc_encargado from public;
revoke all on estook.appcc_registro from public;
revoke all on estook.appcc_problema from public;
revoke all on estook.appcc_paso from public;
revoke all on estook.appcc_foto from public;

grant select, insert, update on estook.appcc_plan, estook.appcc_equipo, estook.appcc_zona to estook_api;
grant select, insert, delete on estook.appcc_encargado to estook_api;
-- Sin `update` ni `delete`: lo apuntado no se cambia ni se borra.
grant select, insert on
  estook.appcc_plan_aprobado, estook.appcc_registro, estook.appcc_problema, estook.appcc_paso, estook.appcc_foto
  to estook_api;

-- ── E · Los avisos ───────────────────────────────────────────────────────────
--
-- Las dos listas, copiadas enteras de la 0156 con `appcc.problema` y `appcc.sin_resolver`.

alter table estook.aviso drop constraint aviso_tipo_conocido;
alter table estook.aviso add constraint aviso_tipo_conocido check (tipo in (
  'pedido.empezado', 'pedido.mandado', 'pedido.invitacion', 'pedido.listo',
  'albaran.incidencias', 'merma.grande', 'precio.subida', 'carta.publicada', 'tablon.nota',
  'pedido.toca', 'almacen.bajo_minimo', 'informe.dia', 'informe.semana', 'informe.mes',
  'google.nota',
  'fichaje.corregido',
  'horario.publicado', 'horario.cambiado',
  'turno.entras', 'lote.caduca', 'pedido.no_llega', 'fichaje.sin_apuntar',
  'chat.confirmar',
  'inventario.toca', 'inventario.contado', 'inventario.recontar',
  'inventario.falta',
  'plato.raya',
  'fogon.revision',
  'documento.rechazado',
  'caja.descuadre',
  'nomina.subida',
  'vacaciones.pedidas', 'vacaciones.respondidas',
  'calendario.recordatorio', 'calendario.nota',
  'tarjeta.alta',
  'caja.otro_dia',
  'appcc.problema', 'appcc.sin_resolver'
));
alter table estook.preferencia_de_aviso drop constraint preferencia_tipo_conocido;
alter table estook.preferencia_de_aviso add constraint preferencia_tipo_conocido check (tipo in (
  'pedido.empezado', 'pedido.mandado', 'pedido.invitacion', 'pedido.listo',
  'albaran.incidencias', 'merma.grande', 'precio.subida', 'carta.publicada', 'tablon.nota',
  'pedido.toca', 'almacen.bajo_minimo', 'informe.dia', 'informe.semana', 'informe.mes',
  'google.nota',
  'fichaje.corregido',
  'horario.publicado', 'horario.cambiado',
  'turno.entras', 'lote.caduca', 'pedido.no_llega', 'fichaje.sin_apuntar',
  'chat.confirmar',
  'inventario.toca', 'inventario.contado', 'inventario.recontar',
  'inventario.falta',
  'plato.raya',
  'fogon.revision',
  'documento.rechazado',
  'caja.descuadre',
  'nomina.subida',
  'vacaciones.pedidas', 'vacaciones.respondidas',
  'calendario.recordatorio', 'calendario.nota',
  'tarjeta.alta',
  'caja.otro_dia',
  'appcc.problema', 'appcc.sin_resolver'
));

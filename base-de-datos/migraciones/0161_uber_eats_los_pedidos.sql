-- 0161 · Uber Eats, los pedidos (M29 · 1 · 2; decisiones 0180 y 0183)
--
-- Lo comprobado en la documentación de Uber está en la 0183. Aquí, lo que guarda la base:
--
--   1. **La tienda de Uber de cada local** (`tienda_de_uber`): cuál es, si acepta sola, si está
--      pausada o va con retraso y el tiempo que se le mandó. Una tienda, un local.
--   2. **La conexión a medias** (`conexion_con_uber`): entre «Entrar en Uber Eats» y «Conectar esta
--      tienda». Guarda el token del dueño **quince minutos como mucho**: se borra al conectar, al
--      cancelar o con el reloj.
--   3. **Los avisos de Uber** (`plataforma.aviso_de_uber`), uno por `event_id`: repetido, no hace
--      nada. Y **el token de Estook** (`plataforma.token_de_uber`), que dura treinta días.
--   4. **El pedido de Uber** (`pedido_de_uber`): lo que entra, con sus platos tal como los manda Uber
--      hasta M29 · 2. **Aceptarlo abre una cuenta de tipo `reparto`** (Anexo, 7.1) y la manda a cocina.
--   5. **Las ventas cuentan el reparto**: un pedido de Uber no pasa por el cobro (lo pagó el cliente a
--      Uber, que factura en nombre del local; 0183, apartado 1), así que cuenta como vendido sin cobro.
--   6. **El aviso** en los ajustes del TPV: dónde suena y si se imprime al aceptar.
--   7. **El reloj de Uber**: cada minuto, si queda algo por traer o por decirle a Uber.
--
-- Lo de antes no cambia: sin tienda conectada, nada de esto se usa.

-- ── 1 · La tienda de cada local ─────────────────────────────────────────────────

create table estook.tienda_de_uber (
  local_id         uuid         primary key references estook.local (id) on delete cascade,
  -- El identificador de la tienda en Uber, y en qué Uber (el de pruebas o el de verdad).
  tienda_id        text         not null,
  entorno          text         not null default 'pruebas',
  nombre           text         not null,
  aceptar_solos    boolean      not null default false,
  conectada_en     timestamptz  not null default now(),
  conectada_por    uuid         references estook.persona (id) on delete set null,
  -- Pausada en Uber hasta esa hora (nulo: abierta).
  pausada_hasta    timestamptz,
  -- «Vamos con retraso»: cuántos minutos más y hasta cuándo.
  retraso_minutos  smallint,
  retraso_hasta    timestamptz,
  -- El tiempo de preparación que se le mandó a Uber la última vez, en minutos.
  tiempo_mandado   smallint,
  version          integer      not null default 1,

  constraint tienda_de_uber_entorno_conocido check (entorno in ('pruebas', 'real')),
  constraint tienda_de_uber_id_corto check (char_length(btrim(tienda_id)) between 1 and 80),
  constraint tienda_de_uber_nombre_corto check (char_length(btrim(nombre)) between 1 and 120),
  constraint tienda_de_uber_retraso_en_rango check (retraso_minutos is null or retraso_minutos between 5 and 30),
  constraint tienda_de_uber_retraso_entero check ((retraso_minutos is null) = (retraso_hasta is null)),
  -- Una tienda de Uber no la aceptan dos locales a la vez.
  constraint tienda_de_uber_una_vez unique (tienda_id, entorno)
);

comment on table estook.tienda_de_uber is
  'La tienda de Uber Eats de cada local (0183): cuál es, si acepta sola, si está pausada o con retraso y el tiempo que se le mandó.';

create trigger tienda_de_uber_sube_version before update on estook.tienda_de_uber
  for each row execute function estook.subir_version();

alter table estook.tienda_de_uber enable row level security;

-- La ven quienes llevan el servicio del local (el tablero enseña si está abierta).
create policy tienda_de_uber_lectura on estook.tienda_de_uber
  for select using (estook.lleva_el_servicio(local_id) or estook.es_el_sistema());
-- La escribe la API como el sistema, con el permiso ya mirado en cada comando.
create policy tienda_de_uber_el_sistema on estook.tienda_de_uber
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on estook.tienda_de_uber from public;
grant select, insert, update, delete on estook.tienda_de_uber to estook_api;

-- ── 2 · La conexión a medias ────────────────────────────────────────────────────

create table estook.conexion_con_uber (
  -- El `state` del código de autorización: al azar, y solo vale una vez.
  estado           text         primary key,
  local_id         uuid         not null references estook.local (id) on delete cascade,
  persona_id       uuid         references estook.persona (id) on delete cascade,
  -- Adónde se vuelve después de entrar en Uber (Estook TPV o Estook).
  volver_a         text         not null,
  creada_en        timestamptz  not null default now(),
  -- Tras la vuelta: las tiendas del dueño, la propuesta por la dirección y su token.
  vuelta_en        timestamptz,
  tiendas          jsonb,
  propuesta        text,
  token_del_dueno  text,
  fallo            text,

  constraint conexion_estado_largo check (char_length(estado) between 32 and 80),
  constraint conexion_volver_a_corto check (char_length(volver_a) between 8 and 300),
  constraint conexion_fallo_corto check (fallo is null or char_length(fallo) <= 200)
);

comment on table estook.conexion_con_uber is
  'Conectar Uber Eats, a medias (0183): entre entrar en Uber y elegir la tienda. El token del dueño vive aquí quince minutos como mucho y se borra al conectar.';

create index conexion_con_uber_por_edad on estook.conexion_con_uber (creada_en);

alter table estook.conexion_con_uber enable row level security;

create policy conexion_con_uber_el_sistema on estook.conexion_con_uber
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on estook.conexion_con_uber from public;
grant select, insert, update, delete on estook.conexion_con_uber to estook_api;

-- ── 3 · Los avisos y el token de Estook ─────────────────────────────────────────

create table plataforma.aviso_de_uber (
  -- `event_id`: un aviso repetido no hace nada dos veces.
  id           text         primary key,
  tipo         text         not null,
  -- El pedido (`meta.resource_id`) y la tienda (`meta.user_id`), que dice de qué local es.
  recurso      text,
  tienda       text,
  recibido_en  timestamptz  not null default now(),
  atendido_en  timestamptz,
  intentos     smallint     not null default 0,
  fallo        text,

  constraint aviso_de_uber_tipo_corto check (char_length(tipo) between 1 and 120),
  constraint aviso_de_uber_fallo_corto check (fallo is null or char_length(fallo) <= 300)
);

comment on table plataforma.aviso_de_uber is
  'Los avisos de Uber Eats ya recibidos, por su event_id (0183). Sin atender: el reloj los vuelve a intentar.';

create index aviso_de_uber_sin_atender on plataforma.aviso_de_uber (recibido_en)
  where atendido_en is null;

create table plataforma.token_de_uber (
  entorno    text         primary key,
  token      text         not null,
  caduca_en  timestamptz  not null,
  constraint token_de_uber_entorno_conocido check (entorno in ('pruebas', 'real'))
);

comment on table plataforma.token_de_uber is
  'El token de Estook en Uber (credenciales de cliente): dura treinta días y Uber no da más de cien por hora, así que se guarda (0183).';

alter table plataforma.aviso_de_uber enable row level security;
alter table plataforma.token_de_uber enable row level security;

create policy aviso_de_uber_el_sistema on plataforma.aviso_de_uber
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());
create policy token_de_uber_el_sistema on plataforma.token_de_uber
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on plataforma.aviso_de_uber, plataforma.token_de_uber from public;
grant select, insert, update, delete on plataforma.aviso_de_uber to estook_api;
grant select, insert, update, delete on plataforma.token_de_uber to estook_api;

-- ── 4 · El pedido de Uber ───────────────────────────────────────────────────────

create table estook.pedido_de_uber (
  -- El identificador del pedido en Uber.
  id                 text         primary key,
  local_id           uuid         not null references estook.local (id) on delete cascade,
  -- La cuenta de tipo «reparto», al aceptarlo.
  cuenta_id          uuid         unique references estook.cuenta (id) on delete set null,
  -- El código corto que se canta (`display_id`).
  codigo             text         not null,
  estado             text         not null default 'nuevo',
  programado         boolean      not null default false,
  para_cuando        timestamptz,
  -- `DELIVERY_BY_UBER`, que reparta el local o que lo recoja el cliente.
  entrega            text,
  -- Como lo enseña Uber («Laura G.»).
  cliente            text,
  -- Los platos tal como los manda Uber: nombre, cantidad, opciones, nota y alergia.
  platos             jsonb        not null default '[]'::jsonb,
  notas              text,
  total_centimos     integer,
  llego_en           timestamptz  not null default now(),
  aceptado_en        timestamptz,
  aceptado_por       uuid         references estook.persona (id) on delete set null,
  rechazado_en       timestamptz,
  rechazado_por      uuid         references estook.persona (id) on delete set null,
  motivo_de_rechazo  text,
  listo_en           timestamptz,
  -- Cuándo supo Uber que está listo; nulo con `listo_en`: se le vuelve a decir con el reloj.
  listo_dicho_en     timestamptz,
  recogido_en        timestamptz,
  cancelado_en       timestamptz,
  por_que_fallo      text,
  -- Un programado se acepta dos veces (0183): la segunda, sola, al llegar su aviso de pedido.
  reaceptado_en      timestamptz,
  datos_borrados_en  timestamptz,
  version            integer      not null default 1,

  constraint pedido_de_uber_estado_conocido check (
    estado in ('nuevo', 'aceptado', 'rechazado', 'cancelado')
  ),
  constraint pedido_de_uber_codigo_corto check (char_length(btrim(codigo)) between 1 and 20),
  constraint pedido_de_uber_cliente_corto check (cliente is null or char_length(cliente) <= 80),
  constraint pedido_de_uber_notas_cortas check (notas is null or char_length(notas) <= 800),
  constraint pedido_de_uber_total_en_rango check (total_centimos is null or total_centimos between 0 and 100000000),
  constraint pedido_de_uber_platos_lista check (jsonb_typeof(platos) = 'array'),
  constraint pedido_de_uber_motivo_conocido check (
    motivo_de_rechazo is null
    or motivo_de_rechazo in ('falta_un_plato', 'cocina_a_tope', 'vamos_a_cerrar', 'otro')
  ),
  constraint pedido_de_uber_rechazado_con_motivo check ((estado = 'rechazado') = (motivo_de_rechazo is not null)),
  constraint pedido_de_uber_aceptado_con_cuenta check (estado <> 'aceptado' or cuenta_id is not null)
);

comment on table estook.pedido_de_uber is
  'Un pedido de Uber Eats (0183): entra «nuevo»; aceptarlo abre su cuenta de tipo reparto y la manda a cocina. Sin ticket de Estook: lo factura Uber en nombre del local.';
comment on column estook.pedido_de_uber.datos_borrados_en is
  'Cuándo el reloj borró el nombre del cliente y las notas (a los ocho meses, como las entregas, RGPD art. 5).';

create index pedido_de_uber_por_local on estook.pedido_de_uber (local_id, llego_en desc);
create index pedido_de_uber_listo_sin_decir on estook.pedido_de_uber (listo_en)
  where listo_en is not null and listo_dicho_en is null;

create trigger pedido_de_uber_sube_version before update on estook.pedido_de_uber
  for each row execute function estook.subir_version();

alter table estook.pedido_de_uber enable row level security;

create policy pedido_de_uber_lectura on estook.pedido_de_uber
  for select using (estook.lleva_el_servicio(local_id) or estook.es_el_sistema());
-- La sala lo acepta, lo rechaza y lo da por listo; la cocina también lo da por listo.
create policy pedido_de_uber_cambio on estook.pedido_de_uber
  for update using (
    estook.puede_editar('accion.tomar_nota', local_id) or estook.puede_editar('accion.cocinar', local_id)
  )
  with check (
    estook.puede_editar('accion.tomar_nota', local_id) or estook.puede_editar('accion.cocinar', local_id)
  );
-- Lo trae el sistema con los avisos de Uber, y lo cancela si lo cancela el cliente.
create policy pedido_de_uber_el_sistema on estook.pedido_de_uber
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on estook.pedido_de_uber from public;
grant select, insert, update on estook.pedido_de_uber to estook_api;

-- Lo que cancela el cliente después de aceptarlo: la cuenta de reparto se anula, con su motivo, y
-- la cocina la ve anulada. Solo el sistema y solo una cuenta de reparto.
create policy cuenta_de_reparto_la_anula_el_sistema on estook.cuenta
  for update using (estook.es_el_sistema() and tipo = 'reparto')
  with check (estook.es_el_sistema() and tipo = 'reparto');

-- ── 5 · Las ventas cuentan el reparto ───────────────────────────────────────────
--
-- Las dos funciones de la 0154 y de la 0144, enteras, con un cambio cada una: **una cuenta de reparto
-- cuenta como cobrada** si no se anuló. El cliente pagó a la plataforma y no hay cobro en Estook.

create or replace function estook.las_lineas_vendidas(p_local uuid, p_desde date, p_hasta date)
returns table (
  linea_id         uuid,
  cuenta_id        uuid,
  plato_id         uuid,
  menu_id          uuid,
  parte_de         uuid,
  nombre           text,
  seccion          text,
  destino          text,
  cantidad         integer,
  precio_centimos  integer,
  pase             smallint,
  pedida_en        timestamptz,
  mandada_en       timestamptz,
  marchado_en      timestamptz,
  salio_en         timestamptz,
  quitada_en       timestamptz,
  motivo_de_quitar text,
  cambiada         boolean,
  estaba_hecho     boolean,
  vuelve_en        timestamptz,
  motivo_de_vuelve text,
  camarero_id      uuid,
  jornada          date,
  hora             integer,
  dia_de_semana    integer,
  -- Desde la 0144: si se cobró, con su ticket en pie, y cuántos se devolvieron de él.
  cobrada          boolean,
  devueltas        numeric
)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not estook.puede_ver('dato.ventas', p_local) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  return query
    with el_local as (
      select l.zona_horaria, l.hora_de_corte from estook.local l where l.id = p_local
    ), cuentas as (
      select c.id, c.tipo, c.camarero_id, c.liberada_en,
             ((coalesce(c.liberada_en, c.abierta_en) at time zone el.zona_horaria)
               - el.hora_de_corte::interval)::date as jornada
        from estook.cuenta c, el_local el
       where c.local_id = p_local
         and c.anulada_en is null
         -- Juntada con otra: sus platos ya están en la otra.
         and c.unida_a is null
    )
    select ld.id, ld.cuenta_id, ld.plato_id, ld.menu_id, ld.parte_de, ld.nombre,
           coalesce(sc.nombre, case when ld.menu_id is not null then 'Menús' end),
           ld.destino, ld.cantidad, ld.precio_centimos, ld.pase,
           ld.pedida_en, ld.mandada_en, pa.marchado_en, ld.salio_en,
           ld.quitada_en, ld.motivo_de_quitar, ld.cambiada_por is not null, ld.estaba_hecho,
           ld.vuelve_en, ld.motivo_de_vuelve,
           cu.camarero_id, cu.jornada,
           extract(hour from (ld.pedida_en at time zone el.zona_horaria))::integer,
           extract(isodow from (ld.pedida_en at time zone el.zona_horaria))::integer,
           -- Cobrada: algún cobro la lleva y su ticket no se anuló (un ticket anulado nunca debió
           -- existir); o la mesa, cobrada a partes iguales, ya está libre. Desde la 0154 un plato
           -- puede ir en varios cobros (1 caña y luego 3): se mira sin repetir el plato. Desde la
           -- 0161, **el reparto**: lo pagó el cliente a la plataforma, y la cuenta no está anulada.
           case
             when cu.tipo = 'reparto' then true
             when exists (select 1 from estook.cobro_de_linea cl where cl.linea_id = ld.id) then
               exists (select 1 from estook.cobro_de_linea cl
                         join estook.cobro co on co.id = cl.cobro_id
                        where cl.linea_id = ld.id and facturacion.sigue_en_pie(co.documento_id))
             else cu.liberada_en is not null and exists (
               select 1 from estook.cobro pt
                where pt.cuenta_id = ld.cuenta_id and pt.parte is not null
                  and facturacion.sigue_en_pie(pt.documento_id)
             )
           end,
           -- Lo devuelto de este plato: las devoluciones en pie de su ticket, que dicen su sitio en
           -- el ticket (0121). Lo de dentro de un menú va con su menú (lo reparte la API). Lo devuelto
           -- sobre una factura que junta tickets lleva otro orden de líneas: resta dinero, no platos.
           coalesce((
             select sum((x ->> 'cantidad')::numeric)
               from estook.cobro_de_linea cl
               join estook.cobro co on co.id = cl.cobro_id
               join facturacion.rectificacion r on r.documento_id = co.documento_id
               cross join lateral jsonb_array_elements(r.lineas) x
              where cl.linea_id = ld.id
                and r.clase = 'devolucion'
                and facturacion.sigue_en_pie(r.rectificativa_id)
                and (x ->> 'linea')::integer = cl.posicion
           ), 0)
      from estook.linea_de_cuenta ld
      join cuentas cu on cu.id = ld.cuenta_id
      cross join el_local el
      left join estook.plato p on p.id = ld.plato_id
      left join estook.seccion_de_carta sc on sc.id = p.seccion_id
      left join estook.pase pa on pa.cuenta_id = ld.cuenta_id and pa.numero = ld.pase
     where ld.local_id = p_local
       and cu.jornada between p_desde and p_hasta;
end;
$$;

create or replace function estook.las_mesas_del_servicio(p_local uuid, p_desde date, p_hasta date)
returns table (
  cuenta_id        uuid,
  tipo             text,
  personas         smallint,
  camarero_id      uuid,
  abierta_en       timestamptz,
  liberada_en      timestamptz,
  anulada_en       timestamptz,
  motivo_de_anular text,
  jornada          date,
  -- Desde la 0144: si tiene algún cobro con su ticket en pie.
  cobrada          boolean
)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not estook.puede_ver('dato.ventas', p_local) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  return query
    select c.id, c.tipo, c.personas, c.camarero_id, c.abierta_en, c.liberada_en, c.anulada_en,
           c.motivo_de_anular,
           ((coalesce(c.liberada_en, c.anulada_en, c.abierta_en) at time zone l.zona_horaria)
             - l.hora_de_corte::interval)::date as jornada,
           -- Cobrada: con algún cobro en pie que lleve platos; o, a partes iguales, ya libre. Desde la
           -- 0161, el reparto sin anular: lo pagó el cliente a la plataforma.
           (c.tipo = 'reparto' and c.anulada_en is null)
           or exists (select 1 from estook.cobro co
                       where co.cuenta_id = c.id and facturacion.sigue_en_pie(co.documento_id)
                         and (c.liberada_en is not null
                              or exists (select 1 from estook.cobro_de_linea cl
                                          where cl.cobro_id = co.id)))
      from estook.cuenta c
      join estook.local l on l.id = c.local_id
     where c.local_id = p_local
       and c.unida_a is null
       and ((coalesce(c.liberada_en, c.anulada_en, c.abierta_en) at time zone l.zona_horaria)
             - l.hora_de_corte::interval)::date between p_desde and p_hasta;
end;
$$;

-- ── 6 · El aviso, en los ajustes del TPV ────────────────────────────────────────

alter table estook.ajustes_del_tpv
  add column aviso_de_llevar_suena_en  text     not null default 'todos',
  add column imprimir_al_aceptar       boolean  not null default true,
  add constraint ajustes_aviso_de_llevar_conocido check (aviso_de_llevar_suena_en in ('todos', 'caja'));

comment on column estook.ajustes_del_tpv.aviso_de_llevar_suena_en is
  'Dónde suena el aviso de un pedido nuevo de una plataforma: en todos los aparatos de sala o solo en la caja (0183).';
comment on column estook.ajustes_del_tpv.imprimir_al_aceptar is
  'Si un pedido de una plataforma sale en papel en la cocina al aceptarlo, si la cocina trabaja en papel (0183).';

-- ── 7 · El reloj de Uber ────────────────────────────────────────────────────────
--
-- Cada minuto, **solo si hay algo**: un aviso sin atender de hace más de medio minuto (al aviso se
-- le contesta al momento y el pedido se trae justo después: esto es para lo que falló), o un «listo»
-- que Uber aún no sabe.

do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron')
     or not exists (select 1 from pg_extension where extname = 'pg_net') then
    return;
  end if;

  begin
    perform cron.schedule(
      'estook-uber',
      '* * * * *',
      $cron$
        select net.http_post(
          url := (select replace(r.url, '/tareas/latir', '/tareas/uber') from plataforma.reloj r where r.unica),
          headers := jsonb_build_object(
            'content-type', 'application/json',
            'x-reloj', (select d.decrypted_secret from vault.decrypted_secrets d where d.name = 'estook_reloj')
          ),
          body := '{}'::jsonb,
          timeout_milliseconds := 50000
        )
         where exists (
           select 1 from plataforma.aviso_de_uber a
            where a.atendido_en is null and a.intentos < 10
              and a.recibido_en <= now() - interval '30 seconds'
              and a.recibido_en > now() - interval '1 day'
         )
            or exists (
              select 1 from estook.pedido_de_uber p
               where p.listo_en is not null and p.listo_dicho_en is null
                 and p.listo_en > now() - interval '1 day'
            )
      $cron$
    );
  exception when others then
    raise notice 'El reloj de Uber no se ha podido programar: %. Lo dirá bd:comprobar-api.', sqlerrm;
  end;
end;
$$;

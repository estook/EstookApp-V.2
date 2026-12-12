-- 0162 · Glovo, los pedidos (M29 · Glovo · 1; decisión 0184)
--
-- Lo comprobado en la documentación de Glovo (su Partners API) está en la 0184. Aquí, lo que guarda
-- la base, a imagen de la 0161 de Uber Eats:
--
--   1. **La tienda de Glovo de cada local** (`tienda_de_glovo`): **el código que le da Estook** (el
--      `store_id` que Glovo manda en cada pedido), si acepta sola, desde cuándo llegan pedidos y si
--      está cerrada un rato. Un código, un local.
--   2. **Los avisos de Glovo** (`plataforma.aviso_de_glovo`), uno por pedido y por tipo: repetido, no
--      hace nada. Glovo manda el pedido entero en el aviso, así que se guarda hasta atenderlo y
--      **se borra al atenderlo** (lleva datos del cliente).
--   3. **El pedido de Glovo** (`pedido_de_glovo`): lo que entra, con sus platos tal como los manda
--      Glovo hasta Glovo · 2. **Aceptarlo abre una cuenta de tipo `reparto`**, como uno de Uber, y la
--      manda a cocina. Lo que Glovo aún no sabe (aceptado, listo, entregado…) se le vuelve a decir.
--   4. **El reloj de Glovo**: cada minuto, si queda algo por atender o por decirle a Glovo.
--
-- Las ventas ya cuentan una cuenta de reparto como vendida (0161, apartado 5): no se toca. Sin tienda
-- conectada, nada de esto se usa, y la API funciona igual sin estas tablas (lección 225).

-- ── 1 · La tienda de cada local ─────────────────────────────────────────────────

create table estook.tienda_de_glovo (
  local_id        uuid         primary key references estook.local (id) on delete cascade,
  -- El código que Estook le da al local para Glovo («EST-7K2QX9»): llega como `store_id`.
  codigo          text         not null,
  entorno         text         not null default 'pruebas',
  aceptar_solos   boolean      not null default false,
  conectada_en    timestamptz  not null default now(),
  conectada_por   uuid         references estook.persona (id) on delete set null,
  -- Cuándo llegó el primer pedido con ese código: hasta entonces, «Esperando a Glovo».
  activa_en       timestamptz,
  -- Cerrada en Glovo hasta esa hora (nulo: abierta, con su horario).
  cerrada_hasta   timestamptz,
  version         integer      not null default 1,

  constraint tienda_de_glovo_entorno_conocido check (entorno in ('pruebas', 'real')),
  constraint tienda_de_glovo_codigo_como_se_da check (codigo ~ '^EST-[0-9A-Z]{6}$'),
  -- Un código no lo tienen dos locales.
  constraint tienda_de_glovo_codigo_unico unique (codigo)
);

comment on table estook.tienda_de_glovo is
  'La tienda de Glovo de cada local (0184): el código que le da Estook (su store_id en Glovo), si acepta sola y si está cerrada un rato.';

create trigger tienda_de_glovo_sube_version before update on estook.tienda_de_glovo
  for each row execute function estook.subir_version();

alter table estook.tienda_de_glovo enable row level security;

-- La ven quienes llevan el servicio del local (el tablero enseña si está abierta).
create policy tienda_de_glovo_lectura on estook.tienda_de_glovo
  for select using (estook.lleva_el_servicio(local_id) or estook.es_el_sistema());
-- La escribe la API como el sistema, con el permiso ya mirado en cada comando.
create policy tienda_de_glovo_el_sistema on estook.tienda_de_glovo
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on estook.tienda_de_glovo from public;
grant select, insert, update, delete on estook.tienda_de_glovo to estook_api;

-- ── 2 · Los avisos ──────────────────────────────────────────────────────────────

create table plataforma.aviso_de_glovo (
  -- «pedido:<order_id>», «recogido:<order_id>» o «cancelado:<order_id>»: repetido, no hace nada.
  id           text         primary key,
  tipo         text         not null,
  pedido       text         not null,
  tienda       text         not null,
  -- Lo que mandó Glovo, hasta atenderlo. Atendido, se borra: lleva el nombre del cliente.
  cuerpo       jsonb,
  recibido_en  timestamptz  not null default now(),
  atendido_en  timestamptz,
  intentos     smallint     not null default 0,
  fallo        text,

  constraint aviso_de_glovo_tipo_conocido check (tipo in ('pedido', 'recogido', 'cancelado')),
  constraint aviso_de_glovo_pedido_corto check (char_length(pedido) between 1 and 40),
  constraint aviso_de_glovo_tienda_corta check (char_length(tienda) between 1 and 60),
  constraint aviso_de_glovo_fallo_corto check (fallo is null or char_length(fallo) <= 300),
  constraint aviso_de_glovo_sin_cuerpo_al_atenderlo check (atendido_en is null or cuerpo is null)
);

comment on table plataforma.aviso_de_glovo is
  'Los avisos de Glovo ya recibidos, uno por pedido y tipo (0184). Sin atender: el reloj los vuelve a intentar.';

create index aviso_de_glovo_sin_atender on plataforma.aviso_de_glovo (recibido_en)
  where atendido_en is null;

alter table plataforma.aviso_de_glovo enable row level security;

create policy aviso_de_glovo_el_sistema on plataforma.aviso_de_glovo
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on plataforma.aviso_de_glovo from public;
grant select, insert, update, delete on plataforma.aviso_de_glovo to estook_api;

-- ── 3 · El pedido de Glovo ──────────────────────────────────────────────────────

create table estook.pedido_de_glovo (
  -- `order_id`: el del pedido en Glovo.
  id                     text         primary key,
  local_id               uuid         not null references estook.local (id) on delete cascade,
  -- La cuenta de tipo «reparto», al aceptarlo.
  cuenta_id              uuid         unique references estook.cuenta (id) on delete set null,
  -- `order_code`: el de su factura y su soporte («BA7DWBUL»).
  codigo                 text         not null,
  -- `pick_up_code`: las tres cifras que dice el repartidor (o el cliente) al llegar.
  codigo_de_recogida     text,
  estado                 text         not null default 'nuevo',
  -- Quién se lo lleva: su repartidor, el cliente o el repartidor del local.
  quien_lo_lleva         text         not null default 'glovo',
  -- `CASH`: el repartidor de Glovo le paga el pedido al local al recogerlo.
  paga_el_repartidor     boolean      not null default false,
  cliente                text,
  telefono               text,
  direccion              text,
  alergia                text,
  notas                  text,
  cubiertos              boolean      not null default false,
  platos                 jsonb        not null default '[]'::jsonb,
  -- Lo que vende el local (`partner_discounted_products_total`).
  total_centimos         integer      not null default 0,
  -- Con el repartidor del local: lo que paga el cliente en la puerta y con cuánto.
  paga_el_cliente_centimos integer,
  paga_con_centimos      integer,
  hecho_en               timestamptz,
  -- Cuándo llega el repartidor de Glovo (o pasa el cliente); la que se movió con «+5», si se movió.
  llega_en               timestamptz,
  -- La ventana en la que Glovo deja mover la hora; nula sin ella.
  ventana_desde          timestamptz,
  ventana_hasta          timestamptz,
  llego_en               timestamptz  not null default now(),
  aceptado_en            timestamptz,
  aceptado_por           uuid         references estook.persona (id) on delete set null,
  -- Cuándo supo Glovo que está aceptado; nulo con `aceptado_en`: se le vuelve a decir con el reloj.
  aceptado_dicho_en      timestamptz,
  rechazado_en           timestamptz,
  rechazado_por          uuid         references estook.persona (id) on delete set null,
  motivo_de_rechazo      text,
  listo_en               timestamptz,
  listo_dicho_en         timestamptz,
  -- Reparto del local: salió y se entregó (Glovo lo sabe por `out_for_delivery` y `delivered`).
  en_reparto_en          timestamptz,
  entregado_en           timestamptz,
  entregado_dicho_en     timestamptz,
  -- Lo recogió el repartidor de Glovo (su aviso) o el cliente (lo dice el local).
  recogido_en            timestamptz,
  cancelado_en           timestamptz,
  -- Lo que dice Glovo al cancelarlo: su motivo y si le paga los platos al local.
  motivo_de_cancelacion  text,
  paga_los_platos        boolean,
  datos_borrados_en      timestamptz,
  version                integer      not null default 1,

  constraint pedido_de_glovo_estado_conocido check (
    estado in ('nuevo', 'aceptado', 'rechazado', 'cancelado')
  ),
  constraint pedido_de_glovo_quien_conocido check (quien_lo_lleva in ('glovo', 'cliente', 'local')),
  constraint pedido_de_glovo_codigo_corto check (char_length(btrim(codigo)) between 1 and 20),
  constraint pedido_de_glovo_recogida_corta check (codigo_de_recogida is null or char_length(codigo_de_recogida) <= 6),
  constraint pedido_de_glovo_cliente_corto check (cliente is null or char_length(cliente) <= 80),
  constraint pedido_de_glovo_telefono_corto check (telefono is null or char_length(telefono) <= 40),
  constraint pedido_de_glovo_direccion_corta check (direccion is null or char_length(direccion) <= 300),
  constraint pedido_de_glovo_alergia_corta check (alergia is null or char_length(alergia) <= 300),
  constraint pedido_de_glovo_notas_cortas check (notas is null or char_length(notas) <= 300),
  constraint pedido_de_glovo_platos_lista check (jsonb_typeof(platos) = 'array'),
  constraint pedido_de_glovo_total_en_rango check (total_centimos between 0 and 100000000),
  constraint pedido_de_glovo_motivo_conocido check (
    motivo_de_rechazo is null
    or motivo_de_rechazo in ('falta_un_plato', 'cocina_a_tope', 'vamos_a_cerrar', 'otro')
  ),
  constraint pedido_de_glovo_rechazado_con_motivo check ((estado = 'rechazado') = (motivo_de_rechazo is not null)),
  constraint pedido_de_glovo_aceptado_con_cuenta check (estado <> 'aceptado' or cuenta_id is not null)
);

comment on table estook.pedido_de_glovo is
  'Un pedido de Glovo (0184): entra «nuevo»; aceptarlo abre su cuenta de tipo reparto y la manda a cocina. Su ticket llega con Glovo · 2.';
comment on column estook.pedido_de_glovo.datos_borrados_en is
  'Cuándo el reloj borró el nombre, el teléfono, la dirección, la alergia y las notas (a los ocho meses, como las entregas, RGPD art. 5).';

create index pedido_de_glovo_por_local on estook.pedido_de_glovo (local_id, llego_en desc);
create index pedido_de_glovo_sin_decir on estook.pedido_de_glovo (llego_en)
  where (aceptado_en is not null and aceptado_dicho_en is null)
     or (listo_en is not null and listo_dicho_en is null)
     or (entregado_en is not null and entregado_dicho_en is null);

create trigger pedido_de_glovo_sube_version before update on estook.pedido_de_glovo
  for each row execute function estook.subir_version();

alter table estook.pedido_de_glovo enable row level security;

create policy pedido_de_glovo_lectura on estook.pedido_de_glovo
  for select using (estook.lleva_el_servicio(local_id) or estook.es_el_sistema());
-- La sala lo acepta, lo cancela, lo da por listo y por recogido; la cocina también lo da por listo.
create policy pedido_de_glovo_cambio on estook.pedido_de_glovo
  for update using (
    estook.puede_editar('accion.tomar_nota', local_id) or estook.puede_editar('accion.cocinar', local_id)
  )
  with check (
    estook.puede_editar('accion.tomar_nota', local_id) or estook.puede_editar('accion.cocinar', local_id)
  );
-- Lo trae el sistema con los avisos de Glovo, y lo cancela si lo cancela Glovo.
create policy pedido_de_glovo_el_sistema on estook.pedido_de_glovo
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on estook.pedido_de_glovo from public;
grant select, insert, update on estook.pedido_de_glovo to estook_api;

-- ── 4 · El reloj de Glovo ───────────────────────────────────────────────────────
--
-- Cada minuto, **solo si hay algo**: un aviso sin atender de hace más de medio minuto (al aviso se
-- le contesta al momento y se atiende justo después: esto es para lo que falló), o algo que Glovo aún
-- no sabe (aceptado, listo o entregado).

do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron')
     or not exists (select 1 from pg_extension where extname = 'pg_net') then
    return;
  end if;

  begin
    perform cron.schedule(
      'estook-glovo',
      '* * * * *',
      $cron$
        select net.http_post(
          url := (select replace(r.url, '/tareas/latir', '/tareas/glovo') from plataforma.reloj r where r.unica),
          headers := jsonb_build_object(
            'content-type', 'application/json',
            'x-reloj', (select d.decrypted_secret from vault.decrypted_secrets d where d.name = 'estook_reloj')
          ),
          body := '{}'::jsonb,
          timeout_milliseconds := 50000
        )
         where exists (
           select 1 from plataforma.aviso_de_glovo a
            where a.atendido_en is null and a.intentos < 10
              and a.recibido_en <= now() - interval '30 seconds'
              and a.recibido_en > now() - interval '1 day'
         )
            or exists (
              select 1 from estook.pedido_de_glovo p
               where p.llego_en > now() - interval '1 day'
                 and p.estado = 'aceptado'
                 and ((p.aceptado_en is not null and p.aceptado_dicho_en is null)
                   or (p.listo_en is not null and p.listo_dicho_en is null)
                   or (p.entregado_en is not null and p.entregado_dicho_en is null))
            )
      $cron$
    );
  exception when others then
    raise notice 'El reloj de Glovo no se ha podido programar: %. Lo dirá bd:comprobar-api.', sqlerrm;
  end;
end;
$$;

-- 0216 · Pedidos online, la parte 2: pagar online con Tapaya (decisión 0267)
--
-- El cliente paga con tarjeta al pedir. El dinero **se retiene** y solo se cobra cuando el local acepta; si no
-- lo acepta, se suelta. Estook nunca lo toca: va de Tapaya a la cuenta del restaurante.
--
--   A · El alta en Tapaya dice también si el local puede cobrar por internet.
--   B · Cómo se paga en la tienda: aquí (al recoger o en la puerta), online, o las dos.
--   C · Un pedido puede esperar a que se pague (`sin_pagar`), y no entra en la caja hasta entonces.
--   D · `pago_online`        el pago de un pedido: retenido, cobrado o soltado.
--   E · `devolucion_online`  lo que se devuelve a la tarjeta.
--   F · En el cierre: lo pagado en la web es tarjeta, y no está en el datáfono.
--   G · El repaso del reloj, por si un aviso de Tapaya no llega.

-- ═══ A · El alta ═════════════════════════════════════════════════════════════════

alter table estook.cobro_con_tarjeta
  add column internet text not null default 'no_pedido',
  add constraint cobro_con_tarjeta_internet_conocido
    check (internet in ('no_pedido', 'revisando', 'activado', 'rechazado'));
comment on column estook.cobro_con_tarjeta.internet is
  'Si Tapaya le deja cobrar por internet (0267). Las altas de antes solo pidieron el local: «no_pedido», y Tapaya no deja añadirlo después.';

-- Quien pide no tiene cuenta, y la base no le deja leer el plan de nadie: esto contesta por un local, y solo
-- al sistema.
create function estook.quien_cobra_por_internet(p_local uuid)
returns table (cuenta text, plan text)
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select o.codigo::text, s.plan::text
    from estook.local l
    join estook.organizacion o on o.id = l.organizacion_id
    left join estook.suscripcion s on s.organizacion_id = o.id
   where l.id = p_local and estook.es_el_sistema()
$$;
comment on function estook.quien_cobra_por_internet(uuid) is
  'La cuenta y el plan de un local, para saber si puede cobrar por internet (0267). Solo contesta al sistema.';
revoke all on function estook.quien_cobra_por_internet(uuid) from public;
grant execute on function estook.quien_cobra_por_internet(uuid) to estook_api;

-- ═══ B · Cómo se paga ════════════════════════════════════════════════════════════

alter table estook.tienda_online
  add column paga_aqui   boolean not null default true,
  add column paga_online boolean not null default true;
comment on column estook.tienda_online.paga_aqui is
  'Se puede pagar al recogerlo o en la puerta (0267).';
comment on column estook.tienda_online.paga_online is
  'Se puede pagar con tarjeta al pedir (0267). Solo cuenta si el local tiene Estook Pay y Tapaya le deja cobrar por internet.';

-- ═══ C · Un pedido que espera a que se pague ═════════════════════════════════════

alter table estook.pedido_online drop constraint pedido_online_estado_conocido;
alter table estook.pedido_online add constraint pedido_online_estado_conocido check (
  estado in ('sin_pagar', 'no_pagado', 'nuevo', 'aceptado', 'rechazado', 'cancelado', 'caducado')
);
comment on column estook.pedido_online.estado is
  '«sin_pagar»: está en la página de pago, y la caja no lo ve. «no_pagado»: no llegó a pagar, y no entró nunca. Lo demás, como en la 0265.';

-- ═══ D · El pago ═════════════════════════════════════════════════════════════════

create table estook.pago_online (
  pedido_id        uuid         primary key references estook.pedido_online (id) on delete cascade,
  local_id         uuid         not null references estook.local (id) on delete cascade,
  -- «abierto»: puede pagar. «retenido»: reservado en su tarjeta. «cobrado»: es del local. «soltado»: nada.
  estado           text         not null default 'abierto',
  importe          integer      not null,
  -- En qué Tapaya: el de pruebas no es dinero.
  entorno          text         not null,
  -- Su página de pago (`cs_…`) y su pago, que es con lo que se cobra, se suelta y se devuelve.
  sesion           text         not null,
  enlace           text         not null,
  tapaya_pago      text,
  retenido_en      timestamptz,
  -- Hasta cuándo se puede cobrar lo retenido. Después lo suelta el banco.
  vence_en         timestamptz,
  cobrado_en       timestamptz,
  soltado_en       timestamptz,
  -- El cobro de la caja, con su ticket. Uno, y una vez.
  cobro_id         uuid         unique references estook.cobro (id) on delete restrict,
  -- El repaso del reloj: cuántas veces se ha mirado y qué dijo la última que falló.
  intentos         integer      not null default 0,
  ultimo_fallo     text,
  creado_en        timestamptz  not null default now(),
  actualizado_en   timestamptz  not null default now(),
  constraint pago_online_estado_conocido check (estado in ('abierto', 'retenido', 'cobrado', 'soltado')),
  constraint pago_online_importe_en_rango check (importe between 1 and 300000),
  constraint pago_online_entorno_conocido check (entorno in ('pruebas', 'real')),
  constraint pago_online_retenido_con_su_pago check (estado not in ('retenido', 'cobrado') or tapaya_pago is not null),
  constraint pago_online_cobrado_con_hora check ((estado = 'cobrado') = (cobrado_en is not null)),
  constraint pago_online_en_la_caja_ya_cobrado check (cobro_id is null or estado = 'cobrado')
);
comment on table estook.pago_online is
  'El pago con tarjeta de un pedido online (0267): se retiene al pedir y se cobra al aceptar. El dinero no pasa por Estook. Ni la tarjeta ni nada de ella se guarda.';
create index pago_online_por_local on estook.pago_online (local_id, creado_en desc);
create index pago_online_a_medias on estook.pago_online (creado_en)
  where estado in ('abierto', 'retenido') or (estado = 'cobrado' and cobro_id is null);

create trigger pago_online_actualizado before update on estook.pago_online
  for each row execute function estook.marcar_actualizado();

alter table estook.pago_online enable row level security;
-- Quien atiende ve si está pagado. Lo escribe solo el sistema: ni el cliente ni la caja dicen que se ha cobrado.
create policy pago_online_lectura on estook.pago_online
  for select using (estook.lleva_el_servicio(local_id) or estook.es_el_sistema());
create policy pago_online_el_sistema on estook.pago_online
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());
revoke all on estook.pago_online from public;
grant select, insert, update on estook.pago_online to estook_api;

-- ═══ E · Lo que se devuelve ══════════════════════════════════════════════════════

create table estook.devolucion_online (
  id              uuid         primary key default gen_random_uuid(),
  pedido_id       uuid         not null references estook.pago_online (pedido_id) on delete cascade,
  local_id        uuid         not null references estook.local (id) on delete cascade,
  -- El documento que la explica (la rectificativa o el ticket anulado). Nulo: no llegó a haber ticket.
  documento_id    uuid         references facturacion.documento (id),
  importe         integer      not null,
  estado          text         not null default 'pendiente',
  tapaya_devolucion text,
  intentos        integer      not null default 0,
  ultimo_fallo    text,
  pedida_en       timestamptz  not null default now(),
  hecha_en        timestamptz,
  constraint devolucion_online_estado_conocido check (estado in ('pendiente', 'hecha', 'fallida')),
  constraint devolucion_online_importe_en_rango check (importe between 1 and 300000),
  constraint devolucion_online_hecha_con_hora check ((estado = 'hecha') = (hecha_en is not null))
);
comment on table estook.devolucion_online is
  'Lo que se devuelve a la tarjeta de un pedido pagado online (0267). Cada una se le pide a Tapaya una vez, con su propio número.';
create index devolucion_online_por_pedido on estook.devolucion_online (pedido_id);
create index devolucion_online_por_local on estook.devolucion_online (local_id);
create index devolucion_online_pendiente on estook.devolucion_online (pedida_en) where estado = 'pendiente';
-- Un documento devuelve una vez lo de cada pedido (una factura puede juntar varios tickets).
create unique index devolucion_online_por_documento on estook.devolucion_online (documento_id, pedido_id);
-- Sin ticket solo puede haber una: la de un pedido que se anuló con el cobro ya hecho.
create unique index devolucion_online_sin_ticket on estook.devolucion_online (pedido_id) where documento_id is null;

alter table estook.devolucion_online enable row level security;
create policy devolucion_online_lectura on estook.devolucion_online
  for select using (estook.lleva_el_servicio(local_id) or estook.es_el_sistema());
create policy devolucion_online_el_sistema on estook.devolucion_online
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());
revoke all on estook.devolucion_online from public;
grant select, insert, update on estook.devolucion_online to estook_api;

-- ═══ F · En la caja ══════════════════════════════════════════════════════════════

alter table estook.turno_de_caja
  add column tarjeta_en_la_web integer;
comment on column estook.turno_de_caja.tarjeta_en_la_web is
  'De la tarjeta, lo que entró por la tienda online menos lo devuelto por ahí (0267), al cerrar. El datáfono no lo lleva. Puede ser negativo: se devuelve hoy lo de la semana pasada.';

-- ═══ G · El repaso del reloj ═════════════════════════════════════════════════════

alter table estook.al_movil_programado drop constraint programado_tipo_conocido;
alter table estook.al_movil_programado add constraint programado_tipo_conocido check (
  tipo in (
    'turno.entras', 'lote.caduca', 'pedido.no_llega', 'chat.confirmar',
    'calendario.recordatorio', 'calendario.nota',
    'reserva.sin_confirmar', 'reserva.recordatorio',
    'appcc.tiempo',
    'pedido_online.espera', 'pedido_online.caduca', 'pedido_online.correo', 'pedido_online.pago'
  )
);

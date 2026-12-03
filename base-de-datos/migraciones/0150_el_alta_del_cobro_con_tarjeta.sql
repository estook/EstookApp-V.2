-- 0150 · Estook Pay · 2 · 1 · El alta del cobro con tarjeta (decisión 0161)
--
-- Cada local de Pay da de alta su cobro con tarjeta con Tapaya desde Ajustes, con el
-- formulario de Estook. **Aquí solo se guarda en qué punto está**: los datos del DNI, el IBAN
-- y los documentos se mandan a Tapaya y no se quedan en Estook (0161, 5).
--
--   A · `estook.cobro_con_tarjeta`: una fila por local que lo ha empezado (sin fila, «sin
--       empezar»), con su identificador en Tapaya, su estado y lo que falta
--   B · `plataforma.aviso_de_tapaya`: cada aviso de Tapaya, una vez, por su identificador
--   C · quién lee y quién escribe
--   D · el aviso «tarjeta.alta», a la campana y al correo

-- ═══════════════════════════════════════════════════════════════════════════
-- A · El cobro con tarjeta de cada local
-- ═══════════════════════════════════════════════════════════════════════════

create table estook.cobro_con_tarjeta (
  local_id         uuid         primary key references estook.local (id) on delete restrict,
  organizacion_id  uuid         not null references estook.organizacion (id) on delete restrict,
  -- «revisando», «falta_algo», «activado» o «rechazado»: los de la maqueta (apartados 2 y 3).
  estado           text         not null default 'revisando',
  -- Su identificador del comercio en Tapaya (`merchantId`). El nuestro (`merchantToken`) es
  -- el del local.
  tapaya_comercio  text         unique,
  -- En qué Tapaya se dio de alta: el de pruebas no sirve para cobrar de verdad.
  entorno          text         not null default 'pruebas',
  -- Lo que dice Tapaya cuando falta algo o lo rechaza, para enseñarlo tal cual.
  motivo           text,
  -- Lo que pide cuando falta algo (sus `actionRequired.items`), para contestarlo desde Estook.
  lo_que_falta     jsonb        not null default '[]'::jsonb,
  -- Las cuatro últimas cifras de la cuenta donde cobra («A la cuenta acabada en 7781», la
  -- maqueta, apartado 3). El IBAN entero va a Tapaya y no se guarda.
  cuenta_acaba_en  text,
  -- Cuándo se subió el último papel, para la línea «Los documentos» de «Estamos revisando».
  papeles_en       timestamptz,
  empezado_en      timestamptz  not null default now(),
  empezado_por     uuid         references estook.persona (id),
  activado_en      timestamptz,
  rechazado_en     timestamptz,
  actualizado_en   timestamptz  not null default now(),
  constraint cobro_con_tarjeta_estado_conocido
    check (estado in ('revisando', 'falta_algo', 'activado', 'rechazado')),
  constraint cobro_con_tarjeta_entorno_conocido check (entorno in ('pruebas', 'real')),
  constraint cobro_con_tarjeta_cuatro_cifras
    check (cuenta_acaba_en is null or cuenta_acaba_en ~ '^[0-9]{4}$'),
  constraint cobro_con_tarjeta_activado_con_fecha
    check (estado <> 'activado' or activado_en is not null),
  constraint cobro_con_tarjeta_rechazado_con_fecha
    check (estado <> 'rechazado' or rechazado_en is not null)
);

comment on table estook.cobro_con_tarjeta is
  'El alta del cobro con tarjeta de cada local de Pay (0161): su comercio en Tapaya, su estado y lo que falta. Sin fila, sin empezar. Los datos personales y bancarios no se guardan aquí: van a Tapaya.';

create index cobro_con_tarjeta_por_organizacion on estook.cobro_con_tarjeta (organizacion_id);

create trigger cobro_con_tarjeta_actualizado before update on estook.cobro_con_tarjeta
  for each row execute function estook.marcar_actualizado();

-- ═══════════════════════════════════════════════════════════════════════════
-- B · Cada aviso de Tapaya, una vez
-- ═══════════════════════════════════════════════════════════════════════════

-- Tapaya reintenta con el mismo identificador («Retries keep the same id»): repetirlo no hace
-- nada. Y no llegan en orden: por eso cada aviso se confirma contra su API (0161, 5).
create table plataforma.aviso_de_tapaya (
  id           text         primary key,
  tipo         text         not null,
  comercio     text,
  recibido_en  timestamptz  not null default now()
);

comment on table plataforma.aviso_de_tapaya is
  'Los avisos de Tapaya ya recibidos, por su identificador: repetirlos no hace nada (0161).';

-- ═══════════════════════════════════════════════════════════════════════════
-- C · Quién lee y quién escribe
-- ═══════════════════════════════════════════════════════════════════════════

alter table estook.cobro_con_tarjeta  enable row level security;
alter table plataforma.aviso_de_tapaya enable row level security;

-- Lo ve quien ve la organización (el TPV tiene que saber si enseña «Tarjeta»), y el sistema,
-- que es quien lo mueve con los avisos de Tapaya.
create policy cobro_con_tarjeta_lectura on estook.cobro_con_tarjeta
  for select using (
    estook.es_el_sistema()
    or organizacion_id in (select organizacion_id from estook.organizaciones_visibles())
  );

-- Lo empieza y lo contesta quien lleva la facturación; lo mueve el sistema.
create policy cobro_con_tarjeta_escritura on estook.cobro_con_tarjeta
  for all using (
    estook.es_el_sistema()
    or estook.nivel_de_permiso_en_organizacion(
      estook.persona_actual(), organizacion_id, 'dato.facturacion'
    ) = 'ver_y_editar'
  )
  with check (
    estook.es_el_sistema()
    or estook.nivel_de_permiso_en_organizacion(
      estook.persona_actual(), organizacion_id, 'dato.facturacion'
    ) = 'ver_y_editar'
  );

create policy aviso_de_tapaya_el_sistema on plataforma.aviso_de_tapaya
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on estook.cobro_con_tarjeta, plataforma.aviso_de_tapaya from public;
grant select, insert, update on estook.cobro_con_tarjeta to estook_api;
grant select, insert on plataforma.aviso_de_tapaya to estook_api;

-- ═══════════════════════════════════════════════════════════════════════════
-- D · El aviso del alta
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Las dos listas, copiadas enteras de la 0131 con `tarjeta.alta`: activado, rechazado o que
-- falta algo, a quien lleva la facturación de la cuenta.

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
  'tarjeta.alta'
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
  'tarjeta.alta'
));

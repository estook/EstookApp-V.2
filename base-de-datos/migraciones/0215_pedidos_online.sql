-- 0215 · Pedidos online, la parte 1 (decisiones 0262 y 0265; su maqueta aprobada el 31-dic)
--
-- El cliente pide desde `estook.com/pedir/<local>`, para recoger o a domicilio, y paga en el local o en la
-- puerta. El pedido entra en «Para llevar» del TPV y, al aceptarlo, **nace una cuenta como las demás**: no
-- hay otro sistema de pedidos ni otra carta. Lo nuevo de la base:
--
--   A · `tienda_online`   cómo es la tienda de cada local: cómo se entrega, el precio, el horario, el envase,
--                         hasta dónde se reparte, su aspecto y si está en pausa. El envío y el pedido mínimo
--                         **no** están aquí: son los de siempre (`carta_online`, 0170), para no tener dos.
--   B · `plato_online`    qué platos se venden online y el precio puesto a mano. **Sin fila, no se vende**:
--                         nada sale a la venta solo.
--   C · `pedido_online`   lo que entra, con sus platos y sus precios congelados al pedir.
--   D · En Uber Eats, un plato nuevo ya no entra solo (cambia la 0192): lo que hoy va, se queda apuntado.
--   E · Los idiomas de la carta que elige el local (`carta_online.idiomas_elegidos`).
--   F · El aviso al móvil si nadie lo acepta, lo que caduca solo y el freno a quien pida sin parar.
--
-- **La tienda abierta o cerrada no se guarda**: sale de la caja (si hay una abierta y su aparato da señales),
-- del horario y de la pausa. Así no puede quedarse «abierta» con el local a oscuras.

-- ═══ A · La tienda ═══════════════════════════════════════════════════════════════

create table estook.tienda_online (
  local_id             uuid          primary key references estook.local (id) on delete cascade,
  organizacion_id      uuid          not null references estook.organizacion (id) on delete cascade,
  -- La primera vez, «¿Con qué platos empiezas?». Nulo: la tienda no existe todavía para nadie de fuera.
  empezada_en          timestamptz,
  empezada_de          text,
  -- Cómo se entrega. Las dos apagadas: no se puede pedir.
  recoger              boolean       not null default true,
  a_domicilio          boolean       not null default false,
  -- La regla del precio, como en Uber (0168): el de sala más este tanto por ciento, redondeado.
  subida_porcentaje    numeric(5, 2) not null default 0,
  redondeo_centimos    smallint      not null default 10,
  -- El horario: el de Google (de serie) o el propio, siete días del lunes al domingo.
  horario_de_google    boolean       not null default true,
  horario              jsonb,
  pausada_hasta        timestamptz,
  -- «Hasta que la abra yo»: la hora no cuenta.
  pausada_sin_fin      boolean       not null default false,
  -- Solo el reparto: falla el repartidor y se sigue vendiendo para recoger.
  domicilio_pausado_hasta timestamptz,
  domicilio_sin_fin    boolean       not null default false,
  -- El envase: no se cobra, un precio por pedido o uno por plato. Vale para todo lo de llevar.
  envase               text          not null default 'no',
  envase_centimos      integer       not null default 0,
  -- A domicilio: hasta dónde se llega y desde cuánto es gratis el envío.
  codigos_postales     text[]        not null default '{}',
  envio_gratis_desde   integer,
  -- Con qué se puede pagar en la puerta.
  formas_en_la_puerta  text[]        not null default '{efectivo,tarjeta}',
  -- Su aspecto. Nulo: el color del local y el diseño de su QR.
  color                text,
  diseno               text,
  portada_clave        text,
  portada_plato_id     uuid          references estook.plato (id) on delete set null,
  frase                text,
  boton                text          not null default 'Pedir online',
  actualizado_en       timestamptz   not null default now(),
  actualizado_por      uuid          references estook.persona (id) on delete set null,
  version              integer       not null default 1,

  constraint tienda_online_empezada_de_conocido check (
    (empezada_en is null) = (empezada_de is null)
    and (empezada_de is null or empezada_de in ('todo', 'uber', 'uno_a_uno'))
  ),
  constraint tienda_online_subida_razonable check (subida_porcentaje between 0 and 100),
  constraint tienda_online_redondeo_conocido check (redondeo_centimos in (10, 50, 100)),
  constraint tienda_online_horario_de_siete_dias check (
    horario is null or (jsonb_typeof(horario) = 'array' and jsonb_array_length(horario) = 7)
  ),
  constraint tienda_online_envase_conocido check (envase in ('no', 'pedido', 'plato')),
  constraint tienda_online_envase_razonable check (envase_centimos between 0 and 1000),
  constraint tienda_online_codigos_razonables check (cardinality(codigos_postales) <= 200),
  constraint tienda_online_gratis_razonable check (
    envio_gratis_desde is null or envio_gratis_desde between 1 and 100000
  ),
  constraint tienda_online_formas_conocidas check (
    formas_en_la_puerta <@ array['efectivo', 'tarjeta', 'bizum'] and cardinality(formas_en_la_puerta) >= 1
  ),
  constraint tienda_online_color_de_verdad check (color is null or color ~ '^#[0-9a-f]{6}$'),
  constraint tienda_online_diseno_conocido check (
    diseno is null or diseno in ('desenfadada', 'con_fotos', 'clasica', 'de_noche')
  ),
  constraint tienda_online_una_portada check (portada_clave is null or portada_plato_id is null),
  constraint tienda_online_frase_corta check (frase is null or char_length(btrim(frase)) between 1 and 60),
  constraint tienda_online_boton_corto check (char_length(btrim(boton)) between 1 and 30)
);

comment on table estook.tienda_online is
  'La tienda online de un local, estook.com/pedir/<local> (0265): entrega, precio, horario, envase, hasta dónde se reparte y su aspecto. El envío y el mínimo son los de carta_online.';
comment on column estook.tienda_online.empezada_en is
  'Cuándo dijo el local con qué platos empieza. Nulo: nadie puede pedir aún.';
comment on column estook.tienda_online.envase is
  'Cómo se cobra el envase en todo lo de llevar (Ley 7/2022, art. 55.2): no, un precio por pedido o uno por plato de comida.';

create index tienda_online_por_organizacion on estook.tienda_online (organizacion_id);
create index tienda_online_por_plato on estook.tienda_online (portada_plato_id) where portada_plato_id is not null;

create trigger tienda_online_sube_version before update on estook.tienda_online
  for each row execute function estook.subir_version();

alter table estook.tienda_online enable row level security;

create policy tienda_online_lectura on estook.tienda_online
  for select using (local_id in (select local_id from estook.locales_visibles()) or estook.es_el_sistema());
-- La escribe la API como el sistema, con el permiso de la carta (o el del TPV) ya mirado en el comando.
create policy tienda_online_el_sistema on estook.tienda_online
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on estook.tienda_online from public;
grant select, insert, update on estook.tienda_online to estook_api;

-- ═══ B · Qué platos se venden online ═════════════════════════════════════════════

create table estook.plato_online (
  plato_id         uuid     primary key references estook.plato (id) on delete cascade,
  local_id         uuid     not null references estook.local (id) on delete cascade,
  va               boolean  not null default false,
  -- El precio puesto a mano; nulo, el de la regla. Se queda aunque se deje de vender: si vuelve, vuelve igual.
  precio_centimos  integer,
  constraint plato_online_precio_en_rango check (precio_centimos is null or precio_centimos between 0 and 100000000)
);

comment on table estook.plato_online is
  'Cada plato en los pedidos online (0265): si se vende y su precio puesto a mano. Sin fila, no se vende.';

create index plato_online_por_local on estook.plato_online (local_id);

alter table estook.plato_online enable row level security;

create policy plato_online_lectura on estook.plato_online
  for select using (local_id in (select local_id from estook.locales_visibles()) or estook.es_el_sistema());
create policy plato_online_el_sistema on estook.plato_online
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on estook.plato_online from public;
grant select, insert, update, delete on estook.plato_online to estook_api;

-- ═══ C · El pedido ═══════════════════════════════════════════════════════════════

create table estook.pedido_online (
  -- Nace en el móvil del cliente: dos toques a «Pedir», o la respuesta que se pierde, no hacen dos.
  id                 uuid         primary key,
  local_id           uuid         not null references estook.local (id) on delete cascade,
  -- La llave de su página de seguimiento: solo la tiene quien pidió.
  clave              text         not null,
  estado             text         not null default 'nuevo',
  -- La cuenta de «Para llevar», al aceptarlo.
  cuenta_id          uuid         unique references estook.cuenta (id) on delete set null,
  como               text         not null,
  nombre             text,
  telefono           text,
  correo             text,
  direccion          text,
  piso               text,
  codigo_postal      text,
  nota               text,
  forma_prevista     text,
  paga_con           integer,
  -- A qué hora lo quiere (la de recogerlo, o la de llegar a su casa). Nulo: lo antes posible.
  para_las           timestamptz,
  -- Cada plato como se pidió: nombre, cantidad, precio con sus opciones, alérgenos, destino y nota.
  platos             jsonb        not null,
  platos_centimos    integer      not null,
  envase_cantidad    integer      not null default 0,
  envase_centimos    integer      not null default 0,
  envio_centimos     integer      not null default 0,
  total_centimos     integer      not null,
  idioma             estook.idioma not null default 'es',
  -- Por dónde entró: su enlace, Google, un QR o la web del local. La puerta, no la persona.
  puerta             text         not null default 'enlace',
  llego_en           timestamptz  not null default now(),
  caduca_en          timestamptz  not null,
  aceptado_en        timestamptz,
  aceptado_por       uuid         references estook.persona (id) on delete set null,
  rechazado_en       timestamptz,
  rechazado_por      uuid         references estook.persona (id) on delete set null,
  motivo_de_rechazo  text,
  cancelado_en       timestamptz,
  caducado_en        timestamptz,
  datos_borrados_en  timestamptz,
  version            integer      not null default 1,

  constraint pedido_online_estado_conocido check (
    estado in ('nuevo', 'aceptado', 'rechazado', 'cancelado', 'caducado')
  ),
  constraint pedido_online_clave_larga check (clave ~ '^[A-Za-z0-9_-]{22,64}$'),
  constraint pedido_online_como_conocido check (como in ('recoge', 'domicilio')),
  constraint pedido_online_nombre_corto check (nombre is null or char_length(btrim(nombre)) between 1 and 40),
  constraint pedido_online_telefono_corto check (telefono is null or char_length(btrim(telefono)) between 6 and 20),
  constraint pedido_online_correo_corto check (correo is null or char_length(correo) between 3 and 120),
  constraint pedido_online_direccion_corta check (
    direccion is null or char_length(btrim(direccion)) between 3 and 120
  ),
  constraint pedido_online_piso_corto check (piso is null or char_length(btrim(piso)) between 1 and 40),
  constraint pedido_online_codigo_postal_de_cinco check (codigo_postal is null or codigo_postal ~ '^[0-9]{5}$'),
  constraint pedido_online_nota_corta check (nota is null or char_length(btrim(nota)) between 1 and 120),
  constraint pedido_online_forma_conocida check (
    forma_prevista is null or forma_prevista in ('efectivo', 'tarjeta', 'bizum')
  ),
  constraint pedido_online_paga_con_en_efectivo check (
    paga_con is null or (forma_prevista = 'efectivo' and paga_con between 1 and 100000)
  ),
  constraint pedido_online_con_platos check (jsonb_typeof(platos) = 'array' and jsonb_array_length(platos) between 1 and 100),
  constraint pedido_online_importes_en_rango check (
    platos_centimos between 0 and 100000000 and envase_centimos between 0 and 1000
    and envase_cantidad between 0 and 9999 and envio_centimos between 0 and 50000
  ),
  -- El total es la suma de lo que se enseña: ni un céntimo que el cliente no haya leído.
  constraint pedido_online_total_cuadra check (
    total_centimos = platos_centimos + envase_cantidad * envase_centimos + envio_centimos
  ),
  constraint pedido_online_puerta_conocida check (puerta in ('enlace', 'google', 'qr', 'web')),
  constraint pedido_online_motivo_conocido check (
    motivo_de_rechazo is null
    or motivo_de_rechazo in ('falta_un_plato', 'cocina_a_tope', 'vamos_a_cerrar', 'otro')
  ),
  constraint pedido_online_rechazado_con_motivo check ((estado = 'rechazado') = (motivo_de_rechazo is not null)),
  constraint pedido_online_aceptado_con_hora check ((estado = 'aceptado') = (aceptado_en is not null)),
  constraint pedido_online_con_sus_datos check (
    datos_borrados_en is not null
    or (nombre is not null and telefono is not null and (como <> 'domicilio' or direccion is not null))
  )
);

comment on table estook.pedido_online is
  'Un pedido de la tienda online (0265): entra «nuevo»; aceptarlo abre su cuenta de Para llevar. Sin aceptar, caduca solo. Los precios los pone el servidor al pedir y no cambian después.';
comment on column estook.pedido_online.clave is
  'La llave de la página de seguimiento, al azar. No sale en ninguna consulta de la app ni del TPV.';
comment on column estook.pedido_online.datos_borrados_en is
  'Cuándo el reloj borró el nombre, el teléfono, el correo, la dirección y las notas (a los ocho meses, RGPD art. 5).';

create index pedido_online_por_local on estook.pedido_online (local_id, llego_en desc);
create index pedido_online_sin_aceptar on estook.pedido_online (local_id, llego_en) where estado = 'nuevo';
create index pedido_online_por_borrar on estook.pedido_online (llego_en) where datos_borrados_en is null;

create trigger pedido_online_sube_version before update on estook.pedido_online
  for each row execute function estook.subir_version();
-- Gestión no lleva Estook TPV: lo niega también la base (0231).
create trigger pedido_online_no_en_gestion before insert on estook.pedido_online
  for each row execute function estook.gestion_no_lo_lleva();

alter table estook.pedido_online enable row level security;

create policy pedido_online_lectura on estook.pedido_online
  for select using (estook.lleva_el_servicio(local_id) or estook.es_el_sistema());
-- La sala lo acepta o lo rechaza.
create policy pedido_online_cambio on estook.pedido_online
  for update using (estook.puede_editar('accion.tomar_nota', local_id))
  with check (estook.puede_editar('accion.tomar_nota', local_id));
-- Lo trae el sistema (el cliente no tiene sesión), y lo cancela, lo caduca y le borra los datos.
create policy pedido_online_el_sistema on estook.pedido_online
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on estook.pedido_online from public;
grant select, insert, update on estook.pedido_online to estook_api;

-- **Cómo va un pedido, para quien lo pidió**: con su id y su llave, y nada más. La página lo pregunta cada
-- poco: una consulta por índice, sin abrir al sistema las cuentas ni sus líneas. Sin la llave, nada.
create function estook.como_va_el_pedido_online(p_id uuid, p_clave text)
returns table (
  local_id        uuid,
  estado          text,
  como            text,
  nombre          text,
  direccion       text,
  forma_prevista  text,
  platos          jsonb,
  platos_centimos integer,
  envase_cantidad integer,
  envase_centimos integer,
  envio_centimos  integer,
  total_centimos  integer,
  idioma          text,
  llego_en        timestamptz,
  caduca_en       timestamptz,
  pedido_para     timestamptz,
  motivo          text,
  numero          integer,
  para_las        timestamptz,
  llega_a_las     timestamptz,
  aceptado_en     timestamptz,
  listo           boolean,
  en_camino       boolean,
  entregado       boolean,
  anulado         boolean
)
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select p.local_id, p.estado, p.como, p.nombre, p.direccion, p.forma_prevista, p.platos,
         p.platos_centimos, p.envase_cantidad, p.envase_centimos, p.envio_centimos, p.total_centimos,
         p.idioma::text, p.llego_en, p.caduca_en, p.para_las, p.motivo_de_rechazo,
         c.numero_de_llevar::integer, c.para_las, e.llega_a_las, p.aceptado_en,
         coalesce(e.lista_en is not null or (
           -- Lo mismo que «Para llevar»: la cocina lo ha sacado todo, o la barra si solo hay bebidas.
           select bool_and(l.salio_en is not null)
             from estook.linea_de_cuenta l
            where l.cuenta_id = c.id and l.quitada_en is null and l.mandada_en is not null
              and l.destino = case when exists (
                    select 1 from estook.linea_de_cuenta k
                     where k.cuenta_id = c.id and k.quitada_en is null and k.mandada_en is not null
                       and k.destino = 'cocina') then 'cocina' else 'barra' end
         ), false),
         exists (select 1 from estook.pedido_en_reparto r
                  where r.cuenta_id = c.id and r.dejado_en is null and r.no_entregado_en is null),
         coalesce(c.liberada_en is not null and c.anulada_en is null, false)
           or exists (select 1 from estook.pedido_en_reparto r
                       where r.cuenta_id = c.id and r.entregado_en is not null),
         c.anulada_en is not null
    from estook.pedido_online p
    left join estook.cuenta c on c.id = p.cuenta_id
    left join estook.entrega_de_la_cuenta e on e.cuenta_id = c.id
   where p.id = p_id and p.clave = p_clave and p.datos_borrados_en is null
$$;

comment on function estook.como_va_el_pedido_online(uuid, text) is
  'Cómo va un pedido online, para la página del cliente (0265): solo con su id y su llave.';
revoke all on function estook.como_va_el_pedido_online(uuid, text) from public;
grant execute on function estook.como_va_el_pedido_online(uuid, text) to estook_api;

-- ═══ D · En Uber, lo que hoy va, apuntado ════════════════════════════════════════
--
-- Hasta hoy, un plato sin fila iba a Uber. Desde ahora, sin fila no va. Para que **nadie pierda nada de lo
-- que ya vende**, a cada local que ya empezó su carta en Uber se le apunta lo que hoy va solo.

insert into estook.plato_en_plataforma (plato_id, canal, local_id, va)
select p.id, c.canal, p.local_id, true
  from estook.carta_en_plataforma c
  join estook.plato p on p.local_id = c.local_id
 where c.empezada_en is not null
on conflict (plato_id, canal) do nothing;

alter table estook.plato_en_plataforma alter column va set default false;
comment on column estook.plato_en_plataforma.va is
  'Si se vende ahí. Desde la 0215, sin fila no va: nada sale a la venta solo.';

-- **Hasta que la abra yo**, también en Uber Eats y Glovo. Los dos piden siempre una hora: se les manda un día
-- entero y, mientras la marca siga puesta, el reloj de Estook la renueva antes de que venza.
alter table estook.tienda_de_uber add column pausada_sin_fin boolean not null default false;
alter table estook.tienda_de_glovo add column pausada_sin_fin boolean not null default false;
comment on column estook.tienda_de_uber.pausada_sin_fin is
  'En pausa hasta que el local la abra (0265): el reloj renueva `pausada_hasta` en Uber antes de que venza.';
comment on column estook.tienda_de_glovo.pausada_sin_fin is
  'Cerrada hasta que el local la abra (0265): el reloj renueva `cerrada_hasta` en Glovo antes de que venza.';

-- ═══ E · Los idiomas de la carta ═════════════════════════════════════════════════

alter table estook.carta_online add column idiomas_elegidos estook.idioma[];

comment on column estook.carta_online.idiomas_elegidos is
  'En qué idiomas sale la carta (el QR y la de pedir), además del castellano, que está siempre. Nulo: lo de antes, el inglés si `idiomas` está encendido.';

-- ═══ F · El aviso, lo que caduca y el freno ══════════════════════════════════════

alter table estook.intento_en_la_web_de_reservas drop constraint intento_en_la_web_de_reservas_clase;
alter table estook.intento_en_la_web_de_reservas add constraint intento_en_la_web_de_reservas_clase
  check (clase in ('reservar', 'buscar', 'avisame', 'pedir'));

alter table estook.al_movil_programado drop constraint programado_tipo_conocido;
alter table estook.al_movil_programado add constraint programado_tipo_conocido check (
  tipo in (
    'turno.entras', 'lote.caduca', 'pedido.no_llega', 'chat.confirmar',
    'calendario.recordatorio', 'calendario.nota',
    'reserva.sin_confirmar', 'reserva.recordatorio',
    'appcc.tiempo',
    'pedido_online.espera', 'pedido_online.caduca', 'pedido_online.correo'
  )
);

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
  'appcc.problema', 'appcc.sin_resolver', 'appcc.tiempo', 'appcc.papel',
  'pedido_online.espera'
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
  'appcc.problema', 'appcc.sin_resolver', 'appcc.tiempo', 'appcc.papel',
  'pedido_online.espera'
));

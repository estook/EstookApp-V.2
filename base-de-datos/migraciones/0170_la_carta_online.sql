-- 0170 · M12 · La carta online (decisión 0185, apartado 6; la 0194; su maqueta aprobada el 18-dic)
--
-- Lo que abre el QR de la mesa, `estook.com/carta/<dirección>`: la carta de Estook con uno de sus
-- cuatro diseños, o la que subió el local. Lo nuevo de la base:
--
--   · `carta_online`        lo que eligió cada local en Carta › Carta online: el diseño, qué abre el
--                           QR, qué no se enseña, los interruptores (alérgenos, agotados, idiomas y
--                           los cuatro botones) y Para llevar, con el envío y el pedido mínimo.
--                           **Sin fila, lo de serie**: todo a la vista, y el QR abre lo de hoy (la
--                           carta subida si la hay).
--   · `traduccion.del_texto` el castellano del que salió cada traducción: si el plato cambia de
--                           nombre, Fogón la vuelve a hacer; si la corrigió una persona, no.
--
-- Las traducciones las escribe ahora la API (Fogón al traducir, y quien las corrige en «La carta en
-- inglés»): como el sistema, con el permiso ya mirado en cada comando (`app.carta`). **Borrar no**: un
-- plato no se borra (se desactiva), y la prueba del alta cuenta con que la API no las borra.

-- ═══ Lo que eligió cada local ════════════════════════════════════════════════════

create table estook.carta_online (
  local_id                uuid         primary key references estook.local (id) on delete cascade,
  organizacion_id         uuid         not null references estook.organizacion (id) on delete cascade,
  diseno                  text         not null default 'con_fotos',
  -- Qué abre el QR: la carta de Estook o la que subió el local (PDF o fotos, 0049).
  abre                    text         not null default 'estook',
  -- Las secciones de Comida y los tipos de Bebidas que no se enseñan.
  ocultas                 uuid[]       not null default '{}',
  menu_del_dia            boolean      not null default true,
  alergenos               boolean      not null default true,
  agotados                boolean      not null default true,
  idiomas                 boolean      not null default true,
  boton_reservar          boolean      not null default true,
  boton_alergenos         boolean      not null default true,
  boton_llamar            boolean      not null default true,
  boton_web               boolean      not null default true,
  -- Para llevar, del propio local con sus repartidores (Richi, 18-dic): en pequeño al final.
  para_llevar             boolean      not null default false,
  envio_centimos          integer,
  pedido_minimo_centimos  integer,
  actualizado_en          timestamptz  not null default now(),
  actualizado_por         uuid         references estook.persona (id) on delete set null,
  version                 integer      not null default 1,
  constraint carta_online_diseno_conocido check (
    diseno in ('desenfadada', 'con_fotos', 'clasica', 'de_noche')
  ),
  constraint carta_online_abre_conocido check (abre in ('estook', 'subida')),
  constraint carta_online_envio_razonable check (
    envio_centimos is null or envio_centimos between 0 and 50000
  ),
  constraint carta_online_minimo_razonable check (
    pedido_minimo_centimos is null or pedido_minimo_centimos between 0 and 50000
  )
);

comment on table estook.carta_online is
  'Lo que eligió cada local para su carta online (el QR de la mesa): diseño, qué abre, qué no se enseña, los interruptores y Para llevar (M12, 0185 apartado 6). Sin fila, lo de serie.';
comment on column estook.carta_online.ocultas is
  'Las secciones de la carta y los tipos de bebida que no se enseñan en la carta online.';

create index carta_online_por_organizacion on estook.carta_online (organizacion_id);

create trigger carta_online_sube_version before update on estook.carta_online
  for each row execute function estook.subir_version();

alter table estook.carta_online enable row level security;

create policy carta_online_lectura on estook.carta_online
  for select using (local_id in (select local_id from estook.locales_visibles()) or estook.es_el_sistema());
-- La escribe la API como el sistema, con el permiso de la carta ya mirado en el comando.
create policy carta_online_el_sistema on estook.carta_online
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on estook.carta_online from public;
grant select, insert, update on estook.carta_online to estook_api;

-- ═══ Las traducciones, de qué castellano salen ═══════════════════════════════════

alter table estook.traduccion add column del_texto text;

comment on column estook.traduccion.del_texto is
  'El texto en castellano del que salió la traducción. Si cambia y nadie la corrigió (propuesta_por_ia), Fogón la vuelve a hacer.';

-- El sistema las lee (la carta pública, sin sesión) y las escribe (Fogón desde el reloj, y quien las
-- corrige, con el permiso mirado). La política de siempre, la de la organización, se queda.
create policy traduccion_el_sistema on estook.traduccion
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

grant insert, update on estook.traduccion to estook_api;

-- ═══ Fogón traduce la carta ═════════════════════════════════════════════════════
-- Copiada de la 0128 entera, con `traducir_carta` añadido.

alter table estook.llamada_a_fogon drop constraint llamada_a_fogon_que;
alter table estook.llamada_a_fogon add constraint llamada_a_fogon_que check (que in (
  'preguntar', 'rellenar_escandallo', 'escribir_pasos',
  'leer_albaran', 'leer_cierre', 'leer_merma_foto', 'leer_merma_voz',
  'revisar_datos', 'ajustar_pedido', 'hacer_cuadrante', 'responder_resena',
  'leer_carta', 'analizar_zona', 'leer_contrato', 'leer_nominas', 'traducir_carta'
));

-- La traduce también el reloj, cada hora, y no se apunta a nadie: como la revisión de noche (0075),
-- de la que se copia la política.
drop policy llamada_a_fogon_alta on estook.llamada_a_fogon;
create policy llamada_a_fogon_alta on estook.llamada_a_fogon
  for insert with check (
    (persona_id = estook.persona_actual()
      or (persona_id is null and que in ('revisar_datos', 'traducir_carta')))
    and estook.puede_ver('app.fogon', local_id)
  );

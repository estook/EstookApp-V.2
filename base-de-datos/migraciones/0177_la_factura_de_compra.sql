-- 0177 · La factura de compra, entera (decisión 0199, apartados 22 y 25)
--
-- Hasta hoy la factura del proveedor se escribía a mano, no se guardaba su papel y, una vez
-- comparada con sus compras, ya no se podía cambiar nada. Ahora:
--
--   · **Se guarda el papel tal como llegó, 6 años** (Código de Comercio, art. 30; el PDF, en PDF:
--     Real Decreto 1619/2012, arts. 19 a 21), en un cubo privado y dentro de la carpeta del local.
--   · **Se puede cambiar qué compras cubre, y quitarla.** Quien se equivoca lo arregla, y queda
--     apuntado quién lo hizo. Quitarla no borra la fila: deja de contar.
--   · **Se reclama y se da por resuelta.** Un abono puede ser la respuesta a una reclamación.
--   · Sabe qué albaranes lista el papel, y si falta alguno por registrar.
--
-- No mueve género ni toca el libro: el género entró con su albarán.

-- ── 1 · Lo que se sabe de cada factura ──────────────────────────────────────

alter table estook.factura_de_compra
  -- Lo que cobra y no es un producto: portes, envases, un descuento de todo el papel (con signo).
  -- Está explicado: no es «te cobran de más».
  add column cargos_centimos bigint not null default 0,
  -- Los albaranes que lista el papel: [{numero, fecha, importe_centimos, como, albaran_id}].
  -- «como»: unida, falta, no_ha_llegado, en_otra o sin_marcar.
  add column albaranes_del_papel jsonb not null default '[]'::jsonb,
  -- Cuántos de esos albaranes no están registrados todavía.
  add column faltan smallint not null default 0,
  -- El abono que arregla lo que cobró de más otra factura.
  add column arregla_a uuid references estook.factura_de_compra (id) on delete set null,
  add column reclamada_en timestamptz,
  add column reclamada_por uuid references estook.persona (id) on delete set null,
  add column resuelta_en timestamptz,
  add column resuelta_por uuid references estook.persona (id) on delete set null,
  -- 'a_mano', o 'abono' si la ha cerrado un abono.
  add column resuelta_como text,
  add column quitada_en timestamptz,
  add column quitada_por uuid references estook.persona (id) on delete set null,
  add constraint factura_albaranes_del_papel_es_lista
    check (jsonb_typeof(albaranes_del_papel) = 'array'),
  add constraint factura_faltan_no_negativo check (faltan >= 0),
  add constraint factura_resuelta_como
    check (resuelta_como is null or resuelta_como in ('a_mano', 'abono')),
  add constraint factura_resuelta_con_su_como check ((resuelta_en is null) = (resuelta_como is null)),
  add constraint factura_solo_un_abono_arregla check (arregla_a is null or tipo = 'abono');

comment on column estook.factura_de_compra.cargos_centimos is
  'Portes, envases y descuentos de todo el papel, con signo y sin IVA: van en la base y no son de ninguna compra (0199).';
comment on column estook.factura_de_compra.quitada_en is
  'La quito una persona: deja de contar y sus compras vuelven a estar sin factura. No se borra la fila (0199).';

create index factura_que_espera_un_albaran on estook.factura_de_compra (proveedor_id)
  where faltan > 0 and quitada_en is null;
create index factura_que_arregla on estook.factura_de_compra (arregla_a)
  where arregla_a is not null;

-- La misma factura dos veces, no. Pero una quitada deja sitio a la buena, y hay proveedores que
-- vuelven a empezar a contar cada enero.
alter table estook.factura_de_compra drop constraint factura_una_por_numero;
create unique index factura_una_por_numero on estook.factura_de_compra
  (proveedor_id, tipo, numero, (extract(year from fecha)))
  where quitada_en is null;

-- ── 2 · Se puede corregir ───────────────────────────────────────────────────
--
-- Antes, una comparada era un estado final. Pero la compara una persona o la lee una máquina, y
-- las dos se equivocan. Lo que no cambia nunca: de qué local es y quién la apuntó. Y una quitada
-- ya no se toca.
create or replace function estook.factura_guardian()
returns trigger
language plpgsql
as $$
declare
  sin_quien estook.factura_de_compra;
begin
  if old.quitada_en is not null then
    -- Si se borra a una persona, su nombre se vacía también aquí: eso sí puede pasar.
    sin_quien := new;
    sin_quien.registrada_por := old.registrada_por;
    sin_quien.conciliada_por := old.conciliada_por;
    sin_quien.reclamada_por := old.reclamada_por;
    sin_quien.resuelta_por := old.resuelta_por;
    sin_quien.quitada_por := old.quitada_por;
    sin_quien.arregla_a := old.arregla_a;
    if sin_quien is distinct from old then
      raise exception 'Esa factura ya no está: se quitó.'
        using errcode = '42501';
    end if;
    return new;
  end if;
  if new.local_id <> old.local_id
     or new.registrada_en <> old.registrada_en
     or (new.registrada_por is distinct from old.registrada_por
         and new.registrada_por is not null) then
    raise exception 'De una factura no se cambia de qué local es ni quién la apuntó.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

-- ── 3 · El papel, 6 años ────────────────────────────────────────────────────

create table estook.papel_de_factura (
  id          uuid         primary key default gen_random_uuid(),
  local_id    uuid         not null references estook.local (id) on delete cascade,
  -- Los ficheros de una misma factura se suben de uno en uno y se unen a ella todos a la vez.
  envio_id    uuid         not null,
  pagina      smallint     not null,
  clave       text         not null,
  tipo        text         not null,
  nombre      text         not null,
  bytes       integer      not null,
  -- Nula mientras no se ha guardado la factura.
  factura_id  uuid         references estook.factura_de_compra (id) on delete set null,
  borrar_el   timestamptz  not null,
  subido_por  uuid         references estook.persona (id) on delete set null,
  creado_en   timestamptz  not null default now(),
  constraint papel_de_factura_pagina check (pagina between 1 and 12),
  constraint papel_de_factura_tipo
    check (tipo in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  constraint papel_de_factura_nombre check (length(btrim(nombre)) between 1 and 160),
  constraint papel_de_factura_bytes check (bytes between 1 and 10485760),
  -- La clave empieza por el cubo y el local: un fichero de otro local no se puede apuntar aquí.
  constraint papel_de_factura_clave_de_su_local
    check (clave like 'facturas-de-compra/' || local_id::text || '/%'),
  constraint papel_de_factura_una_clave unique (clave),
  constraint papel_de_factura_una_por_pagina unique (envio_id, pagina)
);

comment on table estook.papel_de_factura is
  'El PDF o las fotos de una factura de compra, tal como llegaron, en el cubo privado facturas-de-compra. Se guardan 6 anos; si no se guarda la factura, se borran al dia siguiente (0199).';

create index papel_de_factura_por_borrar on estook.papel_de_factura (borrar_el);
create index papel_de_factura_por_factura on estook.papel_de_factura (factura_id)
  where factura_id is not null;
create index papel_de_factura_por_envio on estook.papel_de_factura (local_id, envio_id);

alter table estook.papel_de_factura enable row level security;

-- La factura es dinero entero: la ve quien ve los precios de compra, y la sube quien los cambia.
create policy papel_de_factura_lo_ve_quien_ve_precios on estook.papel_de_factura
  for select using (estook.puede_ver('dato.precio_de_compra', local_id));

create policy papel_de_factura_lo_sube_quien_lleva_facturas on estook.papel_de_factura
  for insert with check (estook.puede_editar('dato.precio_de_compra', local_id));

create policy papel_de_factura_lo_une_quien_lleva_facturas on estook.papel_de_factura
  for update using (estook.puede_editar('dato.precio_de_compra', local_id))
  with check (estook.puede_editar('dato.precio_de_compra', local_id));

-- Borrarlo, solo el reloj.
create policy papel_de_factura_lo_borra_el_reloj on estook.papel_de_factura
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on estook.papel_de_factura from public;
grant select, insert, update, delete on estook.papel_de_factura to estook_api;

-- El cubo, privado y solo donde hay almacén de Supabase (en la base de pruebas no hay).
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('facturas-de-compra', 'facturas-de-compra', false, 10 * 1024 * 1024,
            array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;
  end if;
end;
$$;

-- ── 4 · Fogón lee la factura ────────────────────────────────────────────────

alter table estook.llamada_a_fogon drop constraint llamada_a_fogon_que;
alter table estook.llamada_a_fogon add constraint llamada_a_fogon_que check (que in (
  'preguntar', 'rellenar_escandallo', 'escribir_pasos',
  'leer_albaran', 'leer_cierre', 'leer_merma_foto', 'leer_merma_voz',
  'revisar_datos', 'ajustar_pedido', 'hacer_cuadrante', 'responder_resena',
  'leer_carta', 'analizar_zona', 'leer_contrato', 'leer_nominas', 'traducir_carta', 'leer_factura'
));

-- ── 5 · El buscador dice cómo está cada una, y las quitadas no salen ────────
--
-- Copia de la 0068: solo cambia el bloque de las facturas.
create or replace function estook.buscar(p_texto text, p_limite int default 20)
returns table (
  tipo       text,
  id         uuid,
  titulo     text,
  subtitulo  text,
  local_id   uuid,
  parecido   real
)
language sql
stable
set search_path = estook, public, pg_catalog, pg_temp
as $$
  with busqueda as (
    select estook.sin_acentos(btrim(p_texto)) as texto
  ),

  -- Dónde tiene Almacén y si tiene Equipo quien pregunta (0084): una vez, y no fila
  -- a fila, que con trescientos productos serían trescientas preguntas.
  con_almacen as (
    select v.local_id from estook.locales_visibles() v
     where estook.puede_ver('app.almacen', v.local_id)
  ),

  con_equipo as (
    select 1 from estook.locales_visibles() v
     where estook.puede_ver('app.equipo', v.local_id)
     limit 1
  ),

  -- Los platos, a quien tiene Carta en ese local (0068): es donde se abren.
  con_carta as (
    select v.local_id from estook.locales_visibles() v
     where estook.puede_ver('app.carta', v.local_id)
  ),

  -- Las facturas son dinero entero (0067): a quien tiene Almacén y ve los precios de
  -- compra en ese local, que es quien abre Compras › Facturas.
  con_precios as (
    select a.local_id from con_almacen a
     where estook.puede_ver('dato.precio_de_compra', a.local_id)
  ),

  -- Si lo escrito es un número —«12», «nº 12», «#12», «pedido 12», «F-2026/0045»—,
  -- sus cifras sin ceros delante, para buscar pedidos y facturas por su número
  -- (0067). Si no lo es, nulo.
  el_numero as (
    select case
             when b.texto ~ '^[a-zº°#. -]{0,8}[0-9][0-9/ .-]*$'
             then nullif(ltrim(regexp_replace(b.texto, '[^0-9]', '', 'g'), '0'), '')
           end as cifras
      from busqueda b
  ),

  -- Locales. Se busca por nombre y por codigo: hay quien tiene el codigo mas a
  -- mano que el nombre.
  locales as (
    select
      'local'::text as tipo,
      l.id,
      l.nombre as titulo,
      coalesce(a.nombre || ' · ', '') || o.nombre as subtitulo,
      l.id as local_id,
      greatest(
        estook.parecido_al_buscar(l.nombre, b.texto),
        estook.parecido_al_buscar(l.codigo, b.texto)
      ) as parecido
    from estook.local l
    cross join busqueda b
    join estook.organizacion o on o.id = l.organizacion_id
    left join estook.area a on a.id = l.area_id
    where l.activo
      and l.id in (select local_id from estook.locales_visibles())
  ),

  -- Personas. Por nombre entero y por correo: al invitar a alguien se busca por
  -- correo, y al mirar un cuadrante, por nombre.
  personas as (
    select
      'persona'::text as tipo,
      p.id,
      p.nombre || coalesce(' ' || p.apellidos, '') as titulo,
      p.correo as subtitulo,
      null::uuid as local_id,
      greatest(
        estook.parecido_al_buscar(p.nombre || ' ' || coalesce(p.apellidos, ''), b.texto),
        estook.parecido_al_buscar(p.correo, b.texto)
      ) as parecido
    from estook.persona p
    cross join busqueda b
    where p.activa
      and p.id in (select persona_id from estook.personas_visibles())
      -- Las personas, a quien lleva Equipo en alguno de sus locales (0084): es
      -- donde se abre su ficha, y un correo no es para cualquiera del local.
      and exists (select 1 from con_equipo)
  ),

  organizaciones as (
    select
      'organizacion'::text as tipo,
      o.id,
      o.nombre as titulo,
      'Organizacion'::text as subtitulo,
      null::uuid as local_id,
      estook.parecido_al_buscar(o.nombre, b.texto) as parecido
    from estook.organizacion o
    cross join busqueda b
    where o.id in (select organizacion_id from estook.organizaciones_visibles())
  ),

  areas as (
    select
      'area'::text as tipo,
      a.id,
      a.nombre as titulo,
      o.nombre as subtitulo,
      null::uuid as local_id,
      estook.parecido_al_buscar(a.nombre, b.texto) as parecido
    from estook.area a
    cross join busqueda b
    join estook.organizacion o on o.id = a.organizacion_id
    where a.organizacion_id in (select organizacion_id from estook.organizaciones_visibles())
  ),

  -- ── M6 · el genero ─────────────────────────────────────────────────────────
  --
  -- Se busca por nombre y por codigo de barras: quien escanea uno espera llegar
  -- a su producto, no a una lista. Y los desactivados no salen, porque «ninguna
  -- lista ensena elementos desactivados, salvo en el historico» (Auditoria,
  -- parte 3).
  --
  -- Ojo con lo que **no** entra: el catalogo de referencia. Ese buscador busca
  -- cosas tuyas, y meter trescientas referencias que no estan en tu camara haria
  -- imposible encontrar la tuya.
  productos as (
    select
      'producto'::text as tipo,
      pr.id,
      pr.nombre as titulo,
      coalesce(c.nombre, pr.formato, 'Producto') as subtitulo,
      pr.local_id,
      greatest(
        estook.parecido_al_buscar(pr.nombre, b.texto),
        estook.parecido_al_buscar(coalesce(pr.codigo_de_barras, ''), b.texto)
      ) as parecido
    from estook.producto pr
    cross join busqueda b
    left join estook.categoria_de_producto c on c.id = pr.categoria_id
    where pr.activo
      -- El género, a quien tiene Almacén en ese local (0084): es donde se abre, y el
      -- camarero que no lo tiene no busca productos.
      and pr.local_id in (select local_id from con_almacen)
  ),

  proveedores as (
    select
      'proveedor'::text as tipo,
      pv.id,
      pv.nombre as titulo,
      'Proveedor'::text as subtitulo,
      pv.local_id,
      estook.parecido_al_buscar(pv.nombre, b.texto) as parecido
    from estook.proveedor pv
    cross join busqueda b
    where pv.activo
      and pv.local_id in (select local_id from con_almacen)
  ),

  -- ── 0067 · los pedidos y las facturas ──────────────────────────────────────
  --
  -- Por su número o por su proveedor (Richi, 15-oct: «encontrar pedidos y facturas
  -- por número o por proveedor, que cada resultado abra su ficha»). Por el número,
  -- todos; por el proveedor, **los tres últimos de cada uno**: «makro» no puede
  -- llenar la lista con dos años de pedidos y tapar al proveedor mismo. Y un poco
  -- por debajo del proveedor (× 0,9), que sale primero.
  pedidos_todos as (
    select
      'pedido'::text as tipo,
      p.id,
      'Pedido ' || p.numero || ' · ' || pv.nombre as titulo,
      case p.estado
        -- Como los llama Compras (`NOMBRE_DEL_ESTADO_DEL_PEDIDO`).
        when 'borrador' then 'Borrador'
        when 'enviado' then coalesce('Llega el ' || to_char(p.llega_el, 'DD/MM'), 'Mandado')
        when 'recibido' then 'Recibido'
        when 'recibido_con_incidencias' then 'Recibido con incidencias'
        else 'Cancelado'
      end as subtitulo,
      p.local_id,
      (n.cifras is not null and p.numero::text = n.cifras) as por_numero,
      estook.parecido_al_buscar(pv.nombre, b.texto) * 0.9 as por_proveedor,
      row_number() over (partition by p.proveedor_id order by p.creado_en desc) as reciente
    from estook.pedido_de_compra p
    cross join busqueda b
    cross join el_numero n
    join estook.proveedor pv on pv.id = p.proveedor_id
    where p.local_id in (select local_id from con_almacen)
  ),

  pedidos as (
    select tipo, id, titulo, subtitulo, local_id,
           (case when por_numero then 1 else por_proveedor end)::real as parecido
      from pedidos_todos
     where por_numero or reciente <= 3
  ),

  facturas_todas as (
    select
      'factura'::text as tipo,
      f.id,
      case f.tipo when 'abono' then 'Abono ' else 'Factura ' end
        || f.numero || ' · ' || pv.nombre as titulo,
      -- Como la llama Compras (0177): si está resuelta, si falta un albarán, y si cuadra.
      to_char(f.fecha, 'DD/MM/YYYY') || ' · ' || case
        when f.resuelta_en is not null then 'Resuelta'
        when f.faltan > 0 then 'Falta un albarán'
        when f.estado = 'sin_conciliar' then 'Sin sus compras'
        when f.estado = 'conciliada' or abs(f.diferencia_centimos) <= 5 then 'Cuadra'
        when f.reclamada_en is not null then 'Reclamada'
        else 'No cuadra'
      end as subtitulo,
      f.local_id,
      greatest(
        estook.parecido_al_buscar(f.numero, b.texto),
        case
          when n.cifras is null then 0
          when ltrim(regexp_replace(f.numero, '[^0-9]', '', 'g'), '0') = n.cifras then 1
          when strpos(regexp_replace(f.numero, '[^0-9]', '', 'g'), n.cifras) > 0 then 0.7
          else 0
        end
      )::real as por_numero,
      estook.parecido_al_buscar(pv.nombre, b.texto) * 0.9 as por_proveedor,
      row_number() over (partition by f.proveedor_id order by f.fecha desc, f.registrada_en desc)
        as reciente
    from estook.factura_de_compra f
    cross join busqueda b
    cross join el_numero n
    join estook.proveedor pv on pv.id = f.proveedor_id
    where f.local_id in (select local_id from con_precios)
      and f.quitada_en is null
  ),

  facturas as (
    select tipo, id, titulo, subtitulo, local_id,
           greatest(por_numero, case when reciente <= 3 then por_proveedor else 0 end)::real
             as parecido
      from facturas_todas
     where por_numero >= 0.18 or reciente <= 3
  ),

  -- ── 0068 · los platos de la carta ────────────────────────────────────────
  --
  -- Por su nombre, como un producto; los archivados no salen, igual que los
  -- productos desactivados. Su sección, de subtítulo.
  platos as (
    select
      'plato'::text as tipo,
      pl.id,
      pl.nombre as titulo,
      coalesce(sc.nombre, 'Sin sección') as subtitulo,
      pl.local_id,
      estook.parecido_al_buscar(pl.nombre, b.texto) as parecido
    from estook.plato pl
    cross join busqueda b
    left join estook.seccion_de_carta sc on sc.id = pl.seccion_id
    where pl.activo
      and pl.local_id in (select local_id from con_carta)
  ),

  todo as (
    select * from locales
    union all select * from personas
    union all select * from organizaciones
    union all select * from areas
    union all select * from productos
    union all select * from proveedores
    union all select * from pedidos
    union all select * from facturas
    union all select * from platos
  ),

  -- 0,18 deja pasar una errata o dos sin llenar la lista de ruido. Se eligio
  -- probandolo: con 0,3 «Migel» no encontraba a «Miguel».
  pasan as (
    select t.*, max(t.parecido) over () as el_mejor
      from todo t
     where t.parecido >= 0.18
  )

  -- Y si algo encaja de verdad (una palabra que empieza por lo escrito), lo que se
  -- parece menos de la mitad no sale: «santi» encuentra a Santiago, no a todo el que
  -- lleva una «s» y una «t» en el correo (0084).
  select p.tipo, p.id, p.titulo, p.subtitulo, p.local_id, p.parecido
  from pasan p
  where p.parecido >= p.el_mejor * 0.5
  order by p.parecido desc, p.titulo
  limit least(greatest(p_limite, 1), 50)
$$;

-- Deshace la 0177. Las facturas, sus compras y sus precios se quedan; se olvida lo que listaba el
-- papel, lo reclamado y lo resuelto. **Las quitadas vuelven a verse**: sin su columna no hay forma de
-- saberlo. Dos con el mismo número no caben en la regla de antes, así que las quitadas repetidas
-- llevan su identificador detrás.

drop index estook.factura_una_por_numero;
alter table estook.factura_de_compra disable trigger factura_guardada;
update estook.factura_de_compra f
   set numero = f.numero || ' · ' || left(f.id::text, 8)
 where exists (
   select 1 from estook.factura_de_compra o
    where o.proveedor_id = f.proveedor_id and o.tipo = f.tipo and o.numero = f.numero
      and o.id <> f.id
      and (f.quitada_en is not null or (o.quitada_en is null and o.id < f.id))
 );
alter table estook.factura_de_compra enable trigger factura_guardada;
alter table estook.factura_de_compra
  add constraint factura_una_por_numero unique (proveedor_id, tipo, numero);

-- La función del buscador, la de la 0068.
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
      to_char(f.fecha, 'DD/MM/YYYY') || ' · ' || case f.estado
        when 'conciliada' then 'Cuadra'
        when 'con_diferencia' then 'Con diferencia'
        else 'Sin comprobar'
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

delete from estook.llamada_a_fogon where que = 'leer_factura';
alter table estook.llamada_a_fogon drop constraint llamada_a_fogon_que;
alter table estook.llamada_a_fogon add constraint llamada_a_fogon_que check (que in (
  'preguntar', 'rellenar_escandallo', 'escribir_pasos',
  'leer_albaran', 'leer_cierre', 'leer_merma_foto', 'leer_merma_voz',
  'revisar_datos', 'ajustar_pedido', 'hacer_cuadrante', 'responder_resena',
  'leer_carta', 'analizar_zona', 'leer_contrato', 'leer_nominas', 'traducir_carta'
));

drop table estook.papel_de_factura;

do $$
begin
  -- En dos pasos: en una sola condición, Postgres lee storage.objects aunque no exista.
  if to_regclass('storage.objects') is not null then
    if not exists (select 1 from storage.objects where bucket_id = 'facturas-de-compra') then
      delete from storage.buckets where id = 'facturas-de-compra';
    end if;
  end if;
end;
$$;

create or replace function estook.factura_guardian()
returns trigger
language plpgsql
as $$
begin
  if old.estado <> 'sin_conciliar' then
    raise exception 'Una factura conciliada ya no se cambia. Si hay algo que corregir, es un abono.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop index estook.factura_que_arregla;
drop index estook.factura_que_espera_un_albaran;
alter table estook.factura_de_compra
  drop column cargos_centimos,
  drop column albaranes_del_papel,
  drop column faltan,
  drop column arregla_a,
  drop column reclamada_en,
  drop column reclamada_por,
  drop column resuelta_en,
  drop column resuelta_por,
  drop column resuelta_como,
  drop column quitada_en,
  drop column quitada_por;

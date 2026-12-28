-- 0202 · El APPCC, entrega 3: Sanidad (decisiones 0236 y 0239)
--
-- Los papeles del local y la formación del equipo, las instrucciones que se leen, el repaso del mes, y retirar
-- un producto paso a paso. El plan escrito no necesita tabla: se calcula del plan y de la carta, y lo aprobado
-- se guarda entero en `appcc_plan_aprobado` (0200).
--
--   · **Un papel no se cambia**: se pone otro, o se quita y queda quién lo quitó. Lo leído, el repaso y los
--     pasos de una retirada solo se añaden.
--   · **La formación es de una persona**: la ven quien lleva el APPCC y ella. Nadie más del equipo.
--   · **De un lote al plato es un cálculo**: Estook gasta antes lo que antes caduca. Las dos funciones de abajo
--     lo dicen sin un precio, a quien lleva el APPCC, aunque no tenga el Almacén.

-- ── A · Los papeles ──────────────────────────────────────────────────────────

create table estook.appcc_papel (
  id           uuid         primary key default gen_random_uuid(),
  local_id     uuid         not null references estook.local (id) on delete cascade,
  que          text         not null,
  -- De quién es la formación.
  persona_id   uuid         references estook.persona (id) on delete cascade,
  -- La empresa que lo firma, el proveedor o el producto de limpieza.
  de           text,
  fecha        date         not null,
  -- Solo si caduca de verdad: casi ninguno lo hace.
  caduca_el    date,
  detalle      text,
  -- El PDF o la foto, si lo hay: un termómetro comprobado con agua y hielo no tiene papel.
  clave        text,
  tipo         text,
  puesto_por   uuid         references estook.persona (id) on delete set null,
  puesto_en    timestamptz  not null default now(),
  quitado_por  uuid         references estook.persona (id) on delete set null,
  quitado_en   timestamptz,
  constraint appcc_papel_que check (que in (
    'registro_sanitario', 'plagas', 'aceite_usado', 'termometro', 'limpieza', 'anisakis', 'agua', 'formacion',
    'formacion_appcc', 'otro'
  )),
  constraint appcc_papel_de_quien check ((que in ('formacion', 'formacion_appcc')) = (persona_id is not null)),
  constraint appcc_papel_de check (de is null or char_length(btrim(de)) between 1 and 120),
  constraint appcc_papel_detalle check (detalle is null or char_length(btrim(detalle)) between 1 and 200),
  constraint appcc_papel_caduca check (caduca_el is null or caduca_el >= fecha),
  constraint appcc_papel_fichero check ((clave is null) = (tipo is null)),
  constraint appcc_papel_tipo
    check (tipo is null or tipo in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  -- La clave empieza por el cubo y el local: un fichero de otro local no se puede apuntar aquí.
  constraint appcc_papel_clave_de_su_local
    check (clave is null or clave like 'papeles-del-appcc/' || local_id::text || '/%'),
  constraint appcc_papel_una_clave unique (clave)
);

comment on table estook.appcc_papel is
  'Los papeles que pide Sanidad y la formación de cada persona, con su fichero en el cubo privado papeles-del-appcc. No se cambian: se ponen y se quitan (0202).';

create index appcc_papel_por_local on estook.appcc_papel (local_id, que, fecha desc) where quitado_en is null;
create index appcc_papel_que_caduca on estook.appcc_papel (caduca_el)
  where caduca_el is not null and quitado_en is null;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('papeles-del-appcc', 'papeles-del-appcc', false, 10 * 1024 * 1024,
            array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;
  end if;
end;
$$;

-- ── B · Las instrucciones que se leen ────────────────────────────────────────

create table estook.appcc_leido (
  local_id     uuid         not null references estook.local (id) on delete cascade,
  persona_id   uuid         not null references estook.persona (id) on delete cascade,
  instruccion  text         not null,
  leido_en     timestamptz  not null default now(),
  primary key (local_id, persona_id, instruccion),
  constraint appcc_leido_instruccion check (instruccion ~ '^[a-z_]{2,40}$')
);

comment on table estook.appcc_leido is
  'Quién ha leído cada instrucción de higiene, y cuándo. Los textos están en el código (0202).';

-- ── C · El repaso del mes ────────────────────────────────────────────────────

create table estook.appcc_repaso (
  local_id    uuid         not null references estook.local (id) on delete cascade,
  mes         date         not null,
  -- Cómo estaba al repasarlo: los porcentajes y lo que había que mirar.
  contenido   jsonb        not null,
  persona_id  uuid         references estook.persona (id) on delete set null,
  hecho_en    timestamptz  not null default now(),
  primary key (local_id, mes),
  constraint appcc_repaso_mes check (extract(day from mes) = 1),
  constraint appcc_repaso_es_objeto check (jsonb_typeof(contenido) = 'object')
);

comment on table estook.appcc_repaso is
  'El repaso de cada mes, con lo que se vio y quién lo hizo. Solo se añade (0202).';

-- ── D · Han retirado un producto ─────────────────────────────────────────────

create table estook.appcc_retirada (
  id           uuid         primary key default gen_random_uuid(),
  local_id     uuid         not null references estook.local (id) on delete cascade,
  dia          date         not null,
  producto_id  uuid         references estook.producto (id) on delete set null,
  nombre       text         not null,
  codigo       text,
  proveedor    text,
  -- Quién ha avisado.
  aviso        text         not null,
  -- Los lotes del Almacén a los que afecta, y lo que se sabía al abrirla: lo que quedaba y lo servido.
  lotes        uuid[]       not null default '{}',
  contenido    jsonb        not null default '{}',
  abierta_por  uuid         references estook.persona (id) on delete set null,
  abierta_en   timestamptz  not null default now(),
  constraint appcc_retirada_del_local unique (id, local_id),
  constraint appcc_retirada_aviso check (aviso in ('proveedor', 'sanidad', 'nuestro')),
  constraint appcc_retirada_nombre check (char_length(btrim(nombre)) between 1 and 120),
  constraint appcc_retirada_es_objeto check (jsonb_typeof(contenido) = 'object')
);

comment on table estook.appcc_retirada is
  'Un producto que hay que retirar: de quién vino el aviso, sus lotes y en qué platos salió. Sus pasos, en appcc_retirada_paso (0202).';

create index appcc_retirada_por_local on estook.appcc_retirada (local_id, abierta_en desc);

create table estook.appcc_retirada_paso (
  retirada_id  uuid         not null,
  local_id     uuid         not null references estook.local (id) on delete cascade,
  paso         text         not null,
  como         text         not null,
  texto        text,
  persona_id   uuid         references estook.persona (id) on delete set null,
  hecho_en     timestamptz  not null default now(),
  primary key (retirada_id, paso),
  constraint appcc_retirada_paso_de_la_retirada foreign key (retirada_id, local_id)
    references estook.appcc_retirada (id, local_id) on delete cascade,
  constraint appcc_retirada_paso_paso check (paso in ('venta', 'apartar', 'sanidad', 'destino', 'expediente')),
  constraint appcc_retirada_paso_como check (como in ('hecho', 'no_hace_falta', 'devuelto', 'destruido')),
  constraint appcc_retirada_paso_texto check (texto is null or char_length(btrim(texto)) between 1 and 400)
);

comment on table estook.appcc_retirada_paso is
  'Lo que se ha hecho con un producto retirado, paso a paso y con quién. Solo se añade (0202).';

-- ── E · Quién ve y quién apunta ──────────────────────────────────────────────

alter table estook.appcc_papel enable row level security;
alter table estook.appcc_leido enable row level security;
alter table estook.appcc_repaso enable row level security;
alter table estook.appcc_retirada enable row level security;
alter table estook.appcc_retirada_paso enable row level security;

-- El permiso, una vez por restaurante y no fila a fila (lección 413). Un año de registros de un local son miles
-- de filas, y con veinte locales el Centro de control tardaba siete segundos. Es la misma regla de la 0200.
create function estook.locales_de_su_appcc()
returns setof uuid
language plpgsql
stable
security definer
rows 5
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  return query
    select distinct l.id
      from estook.membresia m
      join estook.local l on l.organizacion_id = m.organizacion_id
     where m.persona_id = estook.persona_actual()
       and (estook.puede_ver('accion.llevar_appcc', l.id) or estook.apunta_en_el_appcc(l.id));
end
$$;

comment on function estook.locales_de_su_appcc() is
  'Los locales donde quien pregunta lleva el APPCC o tiene algo asignado, de una vez para toda la lectura (0202).';

revoke all on function estook.locales_de_su_appcc() from public;
grant execute on function estook.locales_de_su_appcc() to estook_api;

do $$
declare
  t text;
begin
  foreach t in array array[
    'plan', 'plan_aprobado', 'equipo', 'zona', 'encargado', 'registro', 'problema', 'paso', 'foto',
    'freidora', 'proceso', 'proceso_fin', 'etiqueta', 'etiqueta_lote', 'plato_revisado'
  ] loop
    execute format(
      'alter policy appcc_%1$s_se_lee on estook.appcc_%1$s using ((select estook.es_el_sistema()) or local_id in (select estook.locales_de_su_appcc()))', t);
  end loop;
end
$$;

create policy appcc_papel_se_lee on estook.appcc_papel
  for select using (
    (select estook.es_el_sistema())
    or local_id in (select estook.locales_donde_ve('accion.llevar_appcc'))
    or persona_id = (select estook.persona_actual())
  );
create policy appcc_papel_se_pone on estook.appcc_papel
  for insert with check (
    puesto_por = estook.persona_actual() and quitado_en is null and quitado_por is null
    and estook.puede_editar('accion.llevar_appcc', local_id)
  );
create policy appcc_papel_se_quita on estook.appcc_papel
  for update using (quitado_en is null and estook.puede_editar('accion.llevar_appcc', local_id))
  with check (
    quitado_en is not null and quitado_por = estook.persona_actual()
    and estook.puede_editar('accion.llevar_appcc', local_id)
  );

create policy appcc_leido_se_lee on estook.appcc_leido
  for select using ((select estook.es_el_sistema()) or local_id in (select estook.locales_de_su_appcc()));
create policy appcc_leido_se_apunta on estook.appcc_leido
  for insert with check (persona_id = estook.persona_actual() and estook.apunta_en_el_appcc(local_id));

create policy appcc_repaso_se_lee on estook.appcc_repaso
  for select using (
    (select estook.es_el_sistema()) or local_id in (select estook.locales_donde_ve('accion.llevar_appcc'))
  );
create policy appcc_repaso_se_apunta on estook.appcc_repaso
  for insert with check (
    persona_id = estook.persona_actual() and estook.puede_editar('accion.llevar_appcc', local_id)
  );

create policy appcc_retirada_se_lee on estook.appcc_retirada
  for select using (
    (select estook.es_el_sistema()) or local_id in (select estook.locales_donde_ve('accion.llevar_appcc'))
  );
create policy appcc_retirada_se_abre on estook.appcc_retirada
  for insert with check (
    abierta_por = estook.persona_actual() and estook.puede_editar('accion.llevar_appcc', local_id)
  );
create policy appcc_retirada_paso_se_lee on estook.appcc_retirada_paso
  for select using (
    (select estook.es_el_sistema()) or local_id in (select estook.locales_donde_ve('accion.llevar_appcc'))
  );
create policy appcc_retirada_paso_se_apunta on estook.appcc_retirada_paso
  for insert with check (
    persona_id = estook.persona_actual() and estook.puede_editar('accion.llevar_appcc', local_id)
  );

revoke all on estook.appcc_papel,
  estook.appcc_leido,
  estook.appcc_repaso,
  estook.appcc_retirada,
  estook.appcc_retirada_paso from public;
-- Sin `delete`, y de un papel solo se cambia si está quitado.
grant select, insert on
  estook.appcc_papel, estook.appcc_leido, estook.appcc_repaso, estook.appcc_retirada, estook.appcc_retirada_paso
  to estook_api;
grant update (quitado_por, quitado_en) on estook.appcc_papel to estook_api;

-- ── F · El equipo que toca comida, para su formación ─────────────────────────
--
-- El nombre, el puesto y desde cuándo está. Quien lleva el APPCC puede no ver las fichas de Equipo, y aquí no
-- sale nada más de ellas. Los de la central (gestoría, recursos humanos), solo si hacen algo del APPCC.

create function estook.appcc_el_equipo(p_local uuid)
returns table (persona_id uuid, nombre text, rol text, desde date)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not estook.es_el_sistema() and not estook.puede_ver('accion.llevar_appcc', p_local) then
    return;
  end if;
  return query
    select p.id, p.nombre, min(m.rol::text), min(m.desde)
      from estook.membresia m
      join estook.persona p on p.id = m.persona_id
      join estook.local l on l.id = p_local
     where (m.hasta is null or m.hasta >= current_date)
       and (m.revocada_en is null or m.revocada_en > now())
       and (m.local_id = p_local
        or (m.local_id is null and m.organizacion_id = l.organizacion_id
            and (exists (select 1 from estook.appcc_encargado e where e.local_id = p_local and e.persona_id = p.id)
                 or exists (select 1 from estook.appcc_zona z
                             where z.local_id = p_local and z.persona_id = p.id and z.hasta is null)
                 or exists (select 1 from estook.appcc_registro r
                             where r.local_id = p_local and r.persona_id = p.id))))
     group by p.id, p.nombre
     order by p.nombre;
end
$$;

comment on function estook.appcc_el_equipo(uuid) is
  'Quién trabaja en el local, con su puesto y desde cuándo, para saber a quién le falta la formación (0202).';

revoke all on function estook.appcc_el_equipo(uuid) from public;
grant execute on function estook.appcc_el_equipo(uuid) to estook_api;

-- Los nombres de los platos de la carta y de lo que se elabora: de ahí salen los peligros del plan.
create function estook.appcc_lo_que_se_cocina(p_local uuid)
returns table (que text, nombre text)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not estook.es_el_sistema() and not estook.puede_ver('accion.llevar_appcc', p_local) then
    return;
  end if;
  return query
    select 'plato'::text, p.nombre from estook.plato p
     where p.local_id = p_local and p.activo and not p.es_ejemplo
    union all
    select 'elaboracion'::text, e.nombre from estook.elaboracion e
     where e.local_id = p_local and e.activo and not e.es_ejemplo
     order by 1 desc, 2;
end
$$;

comment on function estook.appcc_lo_que_se_cocina(uuid) is
  'Los nombres de los platos y de las elaboraciones de un local, para los peligros de su plan (0202).';

revoke all on function estook.appcc_lo_que_se_cocina(uuid) from public;
grant execute on function estook.appcc_lo_que_se_cocina(uuid) to estook_api;

-- ── G · De un lote al plato ──────────────────────────────────────────────────

-- Sin ellos, buscar un lote leía los de todos los restaurantes.
create index lote_por_local on estook.lote (local_id, recibido_el);
create index linea_de_albaran_por_lote on estook.linea_de_albaran (lote_id, id) where lote_id is not null;

-- Los lotes que se llaman así, los de ese producto o proveedor, y los de lo que se hizo con esa etiqueta
-- («CR-2712»). O unos ya sabidos, por su id. Sin un precio.
create function estook.appcc_buscar_lotes(p_local uuid, p_texto text, p_lotes uuid[] default null)
returns table (
  lote_id uuid, producto_id uuid, producto text, codigo text, unidad text, recibido_el date, caduca_el date,
  congelado_el date, cantidad numeric, queda numeric, quitado text, albaran_id uuid, albaran text, proveedor text,
  llego_en timestamptz
)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  buscado text := estook.sin_acentos(btrim(coalesce(p_texto, '')));
begin
  if not estook.es_el_sistema() and not estook.puede_ver('accion.llevar_appcc', p_local) then
    return;
  end if;
  if p_lotes is null and char_length(buscado) < 2 then
    return;
  end if;
  return query
    select l.id, p.id, p.nombre, l.codigo, p.unidad_de_uso::text, l.recibido_el, l.caduca_el, l.congelado_el,
           coalesce(l.cantidad, la.cantidad), l.queda, l.como_se_retiro::text, a.id, a.numero, pr.nombre,
           a.recibido_en
      from estook.lote l
      join estook.producto p on p.id = l.producto_id
      left join lateral (
        select x.albaran_id, x.cantidad from estook.linea_de_albaran x where x.lote_id = l.id order by x.id limit 1
      ) la on true
      left join estook.albaran a on a.id = la.albaran_id
      left join estook.proveedor pr on pr.id = a.proveedor_id
     where l.local_id = p_local and not l.es_ejemplo
       and case when p_lotes is not null then l.id = any (p_lotes)
                else position(buscado in estook.sin_acentos(coalesce(l.codigo, ''))) > 0
                     or position(buscado in estook.sin_acentos(p.nombre)) > 0
                     or position(buscado in estook.sin_acentos(coalesce(pr.nombre, ''))) > 0
                     or exists (select 1 from estook.appcc_etiqueta_lote el
                                  join estook.appcc_etiqueta e on e.id = el.etiqueta_id
                                 where el.lote_id = l.id and e.local_id = p_local
                                   and estook.sin_acentos(e.codigo) = buscado) end
     order by (estook.sin_acentos(coalesce(l.codigo, '')) = buscado) desc, l.recibido_el desc, p.nombre, l.id
     limit case when p_lotes is null then 60 end;
end
$$;

comment on function estook.appcc_buscar_lotes(uuid, text, uuid[]) is
  'Los lotes de un local por su código, su producto, su proveedor o la etiqueta de lo que se hizo, con el albarán en que llegaron y sin un precio (0202).';

revoke all on function estook.appcc_buscar_lotes(uuid, text, uuid[]) from public;
grant execute on function estook.appcc_buscar_lotes(uuid, text, uuid[]) to estook_api;

-- Todo lo que llegó entre dos días, con su lote: el apartado de trazabilidad para Sanidad.
create function estook.appcc_lotes_recibidos(p_local uuid, p_desde date, p_hasta date)
returns table (
  dia date, proveedor text, albaran text, producto text, codigo text, caduca_el date, cantidad numeric, unidad text
)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not estook.es_el_sistema() and not estook.puede_ver('accion.llevar_appcc', p_local) then
    return;
  end if;
  return query
    select b.recibido_el, b.proveedor, b.albaran, b.producto, b.codigo, b.caduca_el, b.cantidad, b.unidad
      from estook.appcc_buscar_lotes(p_local, null, array(
             select l.id from estook.lote l
              where l.local_id = p_local and l.recibido_el between p_desde and p_hasta)) b
     order by b.recibido_el desc, b.proveedor nulls last, b.producto
     limit 5000;
end
$$;

comment on function estook.appcc_lotes_recibidos(uuid, date, date) is
  'Lo que llegó al local entre dos días, con su proveedor, su albarán y su lote, y sin un precio (0202).';

revoke all on function estook.appcc_lotes_recibidos(uuid, date, date) from public;
grant execute on function estook.appcc_lotes_recibidos(uuid, date, date) to estook_api;

-- Los platos cobrados que gastaron de esos lotes, por días. Una venta que gastó de dos lotes cuenta en los dos.
create function estook.appcc_servido_de_los_lotes(p_local uuid, p_lotes uuid[])
returns table (plato_id uuid, plato text, dia date, servidos numeric)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not estook.es_el_sistema() and not estook.puede_ver('accion.llevar_appcc', p_local) then
    return;
  end if;
  return query
    with ventas as (
      select distinct m.id, m.referencia -> 'lineas' as lineas,
             1 - coalesce((
               select sum(v.cantidad) from estook.movimiento_de_stock v
                where v.local_id = p_local and v.producto_id = m.producto_id and v.cantidad > 0
                  and v.referencia ->> 'vuelve_de' = m.id::text), 0) / -m.cantidad as queda
        from estook.salida_de_lote s
        join estook.movimiento_que_cuenta m on m.id = s.movimiento_id
       where s.local_id = p_local and s.lote_id = any (p_lotes)
         and m.tipo = 'consumo' and m.origen = 'venta' and m.cantidad < 0
    ),
    lineas as (
      select b.linea_id, b.plato_id as el_plato, min(b.nombre) as como, b.jornada, max(b.cantidad * v.queda) as cuantos
        from ventas v
        cross join lateral jsonb_each_text(v.lineas) l
        join estook.linea_bajada b on b.linea_id = l.key::uuid and b.local_id = p_local
       group by b.linea_id, b.plato_id, b.jornada
    )
    select x.el_plato, coalesce(min(pl.nombre), min(x.como)), x.jornada, sum(x.cuantos)
      from lineas x left join estook.plato pl on pl.id = x.el_plato
     where x.cuantos > 0
     group by x.el_plato, case when x.el_plato is null then x.como end, x.jornada
     order by x.jornada, 2;
end
$$;

comment on function estook.appcc_servido_de_los_lotes(uuid, uuid[]) is
  'Cuántos platos cobrados gastaron de esos lotes cada día, según lo que Estook bajó del almacén (0202).';

revoke all on function estook.appcc_servido_de_los_lotes(uuid, uuid[]) from public;
grant execute on function estook.appcc_servido_de_los_lotes(uuid, uuid[]) to estook_api;

-- ── H · Fogón lee el papel, y el aviso de lo que caduca ──────────────────────

alter table estook.llamada_a_fogon drop constraint llamada_a_fogon_que;
alter table estook.llamada_a_fogon add constraint llamada_a_fogon_que check (que in (
  'preguntar', 'rellenar_escandallo', 'escribir_pasos',
  'leer_albaran', 'leer_cierre', 'leer_merma_foto', 'leer_merma_voz',
  'revisar_datos', 'ajustar_pedido', 'hacer_cuadrante', 'responder_resena',
  'leer_carta', 'analizar_zona', 'leer_contrato', 'leer_nominas', 'traducir_carta', 'leer_factura', 'leer_papel'
));

-- Las dos listas, copiadas enteras de la 0201.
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
  'appcc.problema', 'appcc.sin_resolver', 'appcc.tiempo', 'appcc.papel'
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
  'appcc.problema', 'appcc.sin_resolver', 'appcc.tiempo', 'appcc.papel'
));

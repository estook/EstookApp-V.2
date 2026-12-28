-- 0201 · El APPCC, entrega 2: la cocina (decisiones 0236 y 0238)
--
-- Lo que se enfría, se recalienta, se congela y se descongela, con su cuenta de tiempo; el aceite de las
-- freidoras; las etiquetas, que son el registro de lo que se prepara; los alérgenos revisados de cada plato;
-- la tablet de cocina y la impresora de pegatinas.
--
--   · **Lo apuntado no se cambia ni se borra**, como en la 0200: solo leer y añadir. Un proceso acaba con otra
--     fila (`appcc_proceso_fin`), no cambiando la suya.
--   · **Etiquetar es registrar**: la etiqueta guarda qué se hizo, quién, cuándo caduca y **de qué lotes** se
--     hizo (`appcc_etiqueta_lote`). Es lo que deja seguir unas croquetas hasta su jamón.
--   · **La tablet no tiene a nadie dentro**: vale por su llave, y lo apuntado va a nombre de quien pulsa el suyo.

-- ── A · Quién se encarga de la cocina, y las freidoras ───────────────────────

alter table estook.appcc_encargado drop constraint appcc_encargado_que;
alter table estook.appcc_encargado add constraint appcc_encargado_que
  check (que in ('abrir', 'cerrar', 'genero', 'cocina'));

create table estook.appcc_freidora (
  id        uuid      primary key default gen_random_uuid(),
  local_id  uuid      not null references estook.local (id) on delete cascade,
  nombre    text      not null,
  orden     smallint  not null default 0,
  desde     date      not null,
  hasta     date,
  constraint appcc_freidora_del_local unique (id, local_id),
  constraint appcc_freidora_nombre check (char_length(btrim(nombre)) between 1 and 60),
  constraint appcc_freidora_fechas check (hasta is null or hasta >= desde)
);

comment on table estook.appcc_freidora is
  'Las freidoras del local, para mirar su aceite cada día y saber cuándo se cambió (0201).';

create index appcc_freidora_por_local on estook.appcc_freidora (local_id, desde);

-- El aceite es un registro más del día, con su freidora y lo que se hizo.
alter table estook.appcc_registro
  add column freidora_id uuid,
  add column aceite      text,
  -- Los compuestos polares que dice la tira, en tanto por ciento.
  add column polares     numeric(4, 1),
  add constraint appcc_registro_freidora foreign key (freidora_id, local_id)
    references estook.appcc_freidora (id, local_id) on delete cascade;
alter table estook.appcc_registro drop constraint appcc_registro_que;
alter table estook.appcc_registro add constraint appcc_registro_que check (
  que in ('temperatura', 'vistazo', 'limpieza', 'genero', 'sin_revisar', 'no_se_abre', 'cierre', 'aceite')
);
alter table estook.appcc_registro add constraint appcc_registro_aceite check (
  (que = 'aceite') = (freidora_id is not null) and (que = 'aceite') = (aceite is not null)
  and (aceite is null or aceite in ('sigue_bien', 'cambiado', 'medido'))
  and (polares is not null) = (aceite is not null and aceite = 'medido')
  and (polares is null or polares between 0 and 100)
);
create index appcc_registro_por_freidora on estook.appcc_registro (freidora_id, dia) where freidora_id is not null;

-- ── B · Lo que lleva su tiempo ───────────────────────────────────────────────

create table estook.appcc_proceso (
  -- Lo pone quien lo apunta: sin internet se puede acabar lo que aún no ha subido.
  id              uuid           primary key default gen_random_uuid(),
  local_id        uuid           not null references estook.local (id) on delete cascade,
  dia             date           not null,
  que             text           not null,
  nombre          text           not null,
  elaboracion_id  uuid           references estook.elaboracion (id) on delete set null,
  plato_id        uuid           references estook.plato (id) on delete set null,
  producto_id     uuid           references estook.producto (id) on delete set null,
  lote_id         uuid           references estook.lote (id) on delete set null,
  -- Dónde se deja: «En la cámara de pescado».
  equipo_id       uuid,
  -- La temperatura a la que tiene que llegar, y antes de cuándo (o desde cuándo, si es congelar).
  limite          numeric(4, 1),
  hasta           timestamptz    not null,
  persona_id      uuid           references estook.persona (id) on delete set null,
  empezo_en       timestamptz    not null,
  apuntado_en     timestamptz    not null default now(),
  constraint appcc_proceso_del_local unique (id, local_id),
  constraint appcc_proceso_equipo foreign key (equipo_id, local_id)
    references estook.appcc_equipo (id, local_id) on delete cascade,
  constraint appcc_proceso_que check (que in ('enfriar', 'recalentar', 'descongelar', 'anisakis')),
  constraint appcc_proceso_nombre check (char_length(btrim(nombre)) between 1 and 120),
  constraint appcc_proceso_tiempo check (hasta > empezo_en and hasta <= empezo_en + interval '15 days')
);

comment on table estook.appcc_proceso is
  'Lo que se enfría, se recalienta, se descongela o se congela contra el anisakis, con su hora límite. No se cambia: acaba en appcc_proceso_fin (0201).';

create index appcc_proceso_por_dia on estook.appcc_proceso (local_id, dia);

create table estook.appcc_proceso_fin (
  proceso_id   uuid           primary key,
  local_id     uuid           not null references estook.local (id) on delete cascade,
  como         text           not null,
  grados       numeric(4, 1),
  persona_id   uuid           references estook.persona (id) on delete set null,
  hecho_en     timestamptz    not null,
  apuntado_en  timestamptz    not null default now(),
  constraint appcc_proceso_fin_del_proceso foreign key (proceso_id, local_id)
    references estook.appcc_proceso (id, local_id) on delete cascade,
  constraint appcc_proceso_fin_como check (como in ('bien', 'mal', 'quitado'))
);

comment on table estook.appcc_proceso_fin is
  'Cómo acabó cada proceso: a cuántos grados, si llegó a tiempo y quién lo miró (0201).';

alter table estook.appcc_problema
  add column proceso_id uuid,
  add constraint appcc_problema_proceso foreign key (proceso_id, local_id)
    references estook.appcc_proceso (id, local_id) on delete cascade;
alter table estook.appcc_problema drop constraint appcc_problema_de_que;
alter table estook.appcc_problema add constraint appcc_problema_de_que
  check (de_que in ('equipo', 'limpieza', 'genero', 'otro', 'proceso', 'aceite'));

-- ── C · Las etiquetas ────────────────────────────────────────────────────────

create table estook.appcc_etiqueta (
  id              uuid           primary key default gen_random_uuid(),
  local_id        uuid           not null references estook.local (id) on delete cascade,
  dia             date           not null,
  tipo            text           not null,
  nombre          text           not null,
  elaboracion_id  uuid           references estook.elaboracion (id) on delete set null,
  plato_id        uuid           references estook.plato (id) on delete set null,
  producto_id     uuid           references estook.producto (id) on delete set null,
  -- El lote del Almacén que se abre, se congela o se descongela.
  lote_id         uuid           references estook.lote (id) on delete set null,
  proceso_id      uuid,
  -- El código que lleva escrito: el del Almacén, o el que le pone Estook a lo elaborado.
  codigo          text           not null,
  cantidad        text,
  alergenos       text[]         not null default '{}',
  -- A cuántos grados se guarda, si la ley lo dice.
  limite          numeric(4, 1),
  llego_el        date,
  hecho_en        timestamptz    not null,
  caduca_en       timestamptz    not null,
  -- Con hora: lo que solo dura 24 horas. Lo demás caduca al acabar ese día.
  con_hora        boolean        not null default false,
  pegatinas       smallint       not null default 1,
  persona_id      uuid           references estook.persona (id) on delete set null,
  apuntado_en     timestamptz    not null default now(),
  constraint appcc_etiqueta_del_local unique (id, local_id),
  constraint appcc_etiqueta_proceso foreign key (proceso_id, local_id)
    references estook.appcc_proceso (id, local_id) on delete cascade,
  constraint appcc_etiqueta_tipo check (tipo in ('elaborado', 'abierto', 'congelado', 'descongelado', 'muestra')),
  constraint appcc_etiqueta_nombre check (char_length(btrim(nombre)) between 1 and 120),
  constraint appcc_etiqueta_codigo check (char_length(btrim(codigo)) between 1 and 64),
  constraint appcc_etiqueta_cantidad check (cantidad is null or char_length(btrim(cantidad)) between 1 and 40),
  constraint appcc_etiqueta_caduca check (caduca_en > hecho_en and caduca_en <= hecho_en + interval '3 years'),
  constraint appcc_etiqueta_pegatinas check (pegatinas between 0 and 99)
);

comment on table estook.appcc_etiqueta is
  'Lo elaborado, abierto, congelado o descongelado, y la muestra de los encargos: etiquetarlo es apuntarlo. Solo se añade (0201).';

create index appcc_etiqueta_por_dia on estook.appcc_etiqueta (local_id, dia);
create index appcc_etiqueta_por_codigo on estook.appcc_etiqueta (local_id, codigo);
create trigger appcc_etiqueta_alergenos before insert on estook.appcc_etiqueta
  for each row execute function estook.alergenos_conocidos();

-- De qué se hizo: los lotes que había abiertos de lo que lleva su receta. Es un cálculo, no una certeza.
create table estook.appcc_etiqueta_lote (
  etiqueta_id  uuid  not null,
  local_id     uuid  not null references estook.local (id) on delete cascade,
  producto_id  uuid  not null references estook.producto (id) on delete cascade,
  lote_id      uuid  not null references estook.lote (id) on delete cascade,
  primary key (etiqueta_id, lote_id),
  constraint appcc_etiqueta_lote_de_la_etiqueta foreign key (etiqueta_id, local_id)
    references estook.appcc_etiqueta (id, local_id) on delete cascade
);

comment on table estook.appcc_etiqueta_lote is
  'Los lotes que había en uso al elaborar algo, según su receta. Para ir de un lote a lo que se hizo con él (0201).';

create index appcc_etiqueta_lote_por_lote on estook.appcc_etiqueta_lote (lote_id);

-- ── D · Los alérgenos, revisados ─────────────────────────────────────────────

create table estook.appcc_plato_revisado (
  id           uuid         primary key default gen_random_uuid(),
  local_id     uuid         not null references estook.local (id) on delete cascade,
  plato_id     uuid         not null references estook.plato (id) on delete cascade,
  -- Lo que llevaba al revisarlo, y las trazas que se pusieron. Las trazas son voluntarias.
  alergenos    text[]       not null default '{}',
  trazas       text[]       not null default '{}',
  -- Lo que entraba en su receta, con sus alérgenos: para decir qué ha cambiado desde entonces.
  lleva        jsonb        not null default '[]',
  persona_id   uuid         references estook.persona (id) on delete set null,
  revisado_en  timestamptz  not null default now(),
  constraint appcc_plato_revisado_lleva check (jsonb_typeof(lleva) = 'array'),
  constraint appcc_plato_revisado_trazas check (not (alergenos && trazas))
);

comment on table estook.appcc_plato_revisado is
  'Cada vez que alguien revisa los alérgenos de un plato: qué llevaba, sus trazas y quién. Vale la última (0201).';

create index appcc_plato_revisado_por_plato on estook.appcc_plato_revisado (plato_id, revisado_en desc);
create index appcc_plato_revisado_por_local on estook.appcc_plato_revisado (local_id);
create trigger appcc_plato_revisado_alergenos before insert on estook.appcc_plato_revisado
  for each row execute function estook.alergenos_conocidos();

-- ── E · Quién ve y quién apunta ──────────────────────────────────────────────

alter table estook.appcc_freidora enable row level security;
alter table estook.appcc_proceso enable row level security;
alter table estook.appcc_proceso_fin enable row level security;
alter table estook.appcc_etiqueta enable row level security;
alter table estook.appcc_etiqueta_lote enable row level security;
alter table estook.appcc_plato_revisado enable row level security;

create policy appcc_freidora_se_lee on estook.appcc_freidora
  for select using (
    estook.es_el_sistema() or estook.puede_ver('accion.llevar_appcc', local_id) or estook.apunta_en_el_appcc(local_id)
  );
create policy appcc_proceso_se_lee on estook.appcc_proceso
  for select using (
    estook.es_el_sistema() or estook.puede_ver('accion.llevar_appcc', local_id) or estook.apunta_en_el_appcc(local_id)
  );
create policy appcc_proceso_fin_se_lee on estook.appcc_proceso_fin
  for select using (
    estook.es_el_sistema() or estook.puede_ver('accion.llevar_appcc', local_id) or estook.apunta_en_el_appcc(local_id)
  );
create policy appcc_etiqueta_se_lee on estook.appcc_etiqueta
  for select using (
    estook.es_el_sistema() or estook.puede_ver('accion.llevar_appcc', local_id) or estook.apunta_en_el_appcc(local_id)
  );
create policy appcc_etiqueta_lote_se_lee on estook.appcc_etiqueta_lote
  for select using (
    estook.es_el_sistema() or estook.puede_ver('accion.llevar_appcc', local_id) or estook.apunta_en_el_appcc(local_id)
  );
create policy appcc_plato_revisado_se_lee on estook.appcc_plato_revisado
  for select using (
    estook.es_el_sistema() or estook.puede_ver('accion.llevar_appcc', local_id) or estook.apunta_en_el_appcc(local_id)
  );

create policy appcc_freidora_se_pone on estook.appcc_freidora
  for insert with check (estook.puede_editar('accion.configurar_appcc', local_id));
create policy appcc_freidora_se_cambia on estook.appcc_freidora
  for update using (estook.puede_editar('accion.configurar_appcc', local_id))
  with check (estook.puede_editar('accion.configurar_appcc', local_id));

create policy appcc_proceso_se_apunta on estook.appcc_proceso
  for insert with check (persona_id = estook.persona_actual() and estook.apunta_en_el_appcc(local_id));
create policy appcc_proceso_fin_se_apunta on estook.appcc_proceso_fin
  for insert with check (persona_id = estook.persona_actual() and estook.apunta_en_el_appcc(local_id));
create policy appcc_etiqueta_se_apunta on estook.appcc_etiqueta
  for insert with check (persona_id = estook.persona_actual() and estook.apunta_en_el_appcc(local_id));
create policy appcc_etiqueta_lote_se_apunta on estook.appcc_etiqueta_lote
  for insert with check (
    estook.apunta_en_el_appcc(local_id)
    and exists (select 1 from estook.lote l where l.id = lote_id and l.local_id = appcc_etiqueta_lote.local_id)
  );
-- Los alérgenos los revisa quien lleva el APPCC.
create policy appcc_plato_revisado_se_apunta on estook.appcc_plato_revisado
  for insert with check (
    persona_id = estook.persona_actual() and estook.puede_editar('accion.llevar_appcc', local_id)
    and exists (select 1 from estook.plato p where p.id = plato_id and p.local_id = appcc_plato_revisado.local_id)
  );

revoke all on estook.appcc_freidora,
  estook.appcc_proceso,
  estook.appcc_proceso_fin,
  estook.appcc_etiqueta,
  estook.appcc_etiqueta_lote,
  estook.appcc_plato_revisado from public;
grant select, insert, update on estook.appcc_freidora to estook_api;
-- Sin `update` ni `delete`: lo apuntado no se cambia ni se borra.
grant select, insert on
  estook.appcc_proceso, estook.appcc_proceso_fin, estook.appcc_etiqueta, estook.appcc_etiqueta_lote,
  estook.appcc_plato_revisado
  to estook_api;

-- ── F · La tablet de cocina ──────────────────────────────────────────────────
--
-- La lee con su llave y sin nadie dentro: la API mira la llave y lee como el sistema, acotado a su local. Las
-- dos funciones de la 0200, copiadas enteras, contestan también al sistema.

create or replace function estook.appcc_llegadas(p_local uuid, p_desde date, p_hasta date)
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
  if not estook.es_el_sistema() and not estook.apunta_en_el_appcc(p_local) and not estook.puede_ver('accion.llevar_appcc', p_local) then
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

create or replace function estook.appcc_dias_sin_abrir(p_local uuid, p_desde date, p_hasta date)
returns setof date
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not estook.es_el_sistema() and not estook.apunta_en_el_appcc(p_local) and not estook.puede_ver('accion.llevar_appcc', p_local) then
    return;
  end if;
  return query
    select c.fecha_operativa from estook.cierre_de_caja c
     where c.local_id = p_local and c.no_se_abrio and c.fecha_operativa between p_desde and p_hasta;
end
$$;

alter table estook.terminal drop constraint terminal_funcion_conocida;
alter table estook.terminal add constraint terminal_funcion_conocida check (
  funcion in ('caja', 'comandero', 'cocina', 'barra', 'fichar', 'appcc')
);

-- **Los nombres de quien apunta**, y para la tablet, además, sus caras y quién ha fichado. Un cocinero no lee
-- las fichas del equipo, y la tablet no es nadie: aquí sale el nombre y nada más de cada uno.
create function estook.appcc_las_caras(p_local uuid, p_dia date default null)
returns table (persona_id uuid, nombre text, foto_clave text, asignado boolean, fichado boolean)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not estook.es_el_sistema() and not estook.apunta_en_el_appcc(p_local)
     and not estook.puede_ver('accion.llevar_appcc', p_local) then
    return;
  end if;
  return query
    select p.id, p.nombre,
           case when estook.es_el_sistema() then p.foto_clave end,
           exists (select 1 from estook.appcc_encargado e
                    where e.local_id = p_local and e.persona_id = p.id)
           or exists (select 1 from estook.appcc_zona z
                       where z.local_id = p_local and z.persona_id = p.id and z.hasta is null),
           estook.es_el_sistema() and exists (
             select 1 from estook.fichaje f
              where f.local_id = p_local and f.persona_id = p.id
                and (f.salio_en is null or f.fecha_operativa = p_dia))
      from estook.persona p
     where exists (select 1 from estook.membresia m join estook.local l on l.id = p_local
                    where m.persona_id = p.id
                      and (m.local_id = p_local
                           or (m.local_id is null and m.organizacion_id = l.organizacion_id)));
end
$$;

comment on function estook.appcc_las_caras(uuid, date) is
  'El nombre de quien trabaja en el local, para decir quién apuntó cada cosa; a la tablet, también su foto y si ha fichado (0201).';

revoke all on function estook.appcc_las_caras(uuid, date) from public;
grant execute on function estook.appcc_las_caras(uuid, date) to estook_api;

-- La tablet la pone y la quita quien configura el APPCC, y solo ese aparato: los demás son de los ajustes.
create policy terminal_del_appcc_se_ve on estook.terminal
  for select using (funcion = 'appcc' and estook.puede_editar('accion.configurar_appcc', local_id));
create policy terminal_del_appcc_se_pone on estook.terminal
  for insert with check (
    funcion = 'appcc' and creado_por = estook.persona_actual() and persona_id is null and cajon_id is null
    and estook.puede_editar('accion.configurar_appcc', local_id)
  );
create policy terminal_del_appcc_se_quita on estook.terminal
  for update using (funcion = 'appcc' and estook.puede_editar('accion.configurar_appcc', local_id))
  with check (funcion = 'appcc' and estook.puede_editar('accion.configurar_appcc', local_id));

-- El APPCC entra en todos los planes, y su tablet también: en Gestión siguen sin entrar los aparatos del TPV.
drop trigger terminal_no_en_gestion on estook.terminal;
create trigger terminal_no_en_gestion before insert on estook.terminal
  for each row when (new.funcion not in ('fichar', 'appcc')) execute function estook.gestion_no_lo_lleva();

-- ── G · La impresora de pegatinas ────────────────────────────────────────────

alter table estook.impresora drop constraint impresora_imprime_conocido;
alter table estook.impresora add constraint impresora_imprime_conocido
  check (imprime <@ array['cocina', 'barra', 'caja', 'etiquetas']::text[]);

alter table estook.trabajo_de_impresion drop constraint trabajo_tipo_conocido;
alter table estook.trabajo_de_impresion add constraint trabajo_tipo_conocido check (
  tipo in ('comanda', 'precuenta', 'prueba', 'cajon', 'ticket', 'justificante', 'informe', 'etiqueta')
);

-- Un cocinero no toma nota: ve por dónde salen sus etiquetas y deja las suyas, y nada más.
create policy impresora_de_etiquetas on estook.impresora
  for select using (estook.apunta_en_el_appcc(local_id));
create policy trabajo_de_etiqueta_se_lee on estook.trabajo_de_impresion
  for select using (tipo = 'etiqueta' and estook.apunta_en_el_appcc(local_id));
create policy trabajo_de_etiqueta_se_deja on estook.trabajo_de_impresion
  for insert with check (
    tipo = 'etiqueta' and cuenta_id is null and pedido_por = estook.persona_actual()
    and estook.apunta_en_el_appcc(local_id)
    and exists (
      select 1 from estook.impresora i
       where i.id = impresora_id and i.local_id = trabajo_de_impresion.local_id
         and i.retirada_en is null
    )
  );

-- ── H · Los avisos ───────────────────────────────────────────────────────────
--
-- `appcc.tiempo`: lo que se enfría o se recalienta, un cuarto de hora antes de que se le pase. Lo programa quien
-- lo empieza y sale a su hora, como los demás de la 0054. Las dos listas, copiadas enteras de la 0200.

alter table estook.al_movil_programado drop constraint programado_tipo_conocido;
alter table estook.al_movil_programado add constraint programado_tipo_conocido check (
  tipo in (
    'turno.entras', 'lote.caduca', 'pedido.no_llega', 'chat.confirmar',
    'calendario.recordatorio', 'calendario.nota',
    'reserva.sin_confirmar', 'reserva.recordatorio',
    'appcc.tiempo'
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
  'appcc.problema', 'appcc.sin_resolver', 'appcc.tiempo'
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
  'appcc.problema', 'appcc.sin_resolver', 'appcc.tiempo'
));

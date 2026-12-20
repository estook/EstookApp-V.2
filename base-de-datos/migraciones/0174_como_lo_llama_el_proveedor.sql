-- 0174 · Cómo llama cada proveedor a tus productos (decisión 0199, apartado 18)
--
-- La IA copia el albarán y Estook comprueba. Lo que no se puede saber se pregunta: «GAMBON
-- 20/30 CJ», ¿es tu Gambón?, ¿cuánto trae cada caja? **Lo que contesta una persona se guarda
-- aquí**, y al albarán siguiente de ese proveedor ya no se pregunta.
--
-- Es de cada local: lo que aprende uno no lo ve ni lo usa otro.

create table estook.como_lo_llama_el_proveedor (
  local_id      uuid           not null references estook.local (id) on delete cascade,
  proveedor_id  uuid           not null references estook.proveedor (id) on delete cascade,
  -- Lo que pone el papel, en minúsculas y sin signos, y su unidad («cj», «kg» o vacía).
  texto         text           not null,
  unidad        text           not null default '',
  producto_id   uuid           not null references estook.producto (id) on delete cascade,
  -- Cuánto trae cada unidad del papel, en la unidad en que se guarda. Nulo: solo se sabe cuál es.
  por_unidad    numeric(14, 4),
  dicho_en      timestamptz    not null default now(),
  primary key (proveedor_id, texto, unidad),
  constraint como_lo_llama_texto check (length(texto) between 1 and 160),
  constraint como_lo_llama_unidad check (length(unidad) <= 20),
  constraint como_lo_llama_por_unidad check (por_unidad is null or por_unidad > 0)
);

comment on table estook.como_lo_llama_el_proveedor is
  'Lo que escribe cada proveedor en su albaran y a que producto tuyo corresponde, con cuanto trae cada unidad. Lo confirma una persona al registrar la compra (0199).';

create index como_lo_llama_por_producto on estook.como_lo_llama_el_proveedor (producto_id);
create index como_lo_llama_por_local on estook.como_lo_llama_el_proveedor (local_id);

alter table estook.como_lo_llama_el_proveedor enable row level security;

create policy como_lo_llama_lectura on estook.como_lo_llama_el_proveedor
  for select using (estook.puede_ver('app.almacen', local_id));

create policy como_lo_llama_alta on estook.como_lo_llama_el_proveedor
  for insert with check (
    estook.puede_editar('app.almacen', local_id)
    and exists (select 1 from estook.proveedor p where p.id = como_lo_llama_el_proveedor.proveedor_id and p.local_id = como_lo_llama_el_proveedor.local_id)
    and exists (select 1 from estook.producto p where p.id = como_lo_llama_el_proveedor.producto_id and p.local_id = como_lo_llama_el_proveedor.local_id)
  );

create policy como_lo_llama_cambio on estook.como_lo_llama_el_proveedor
  for update using (estook.puede_editar('app.almacen', local_id))
  with check (
    estook.puede_editar('app.almacen', local_id)
    and exists (select 1 from estook.producto p where p.id = como_lo_llama_el_proveedor.producto_id and p.local_id = como_lo_llama_el_proveedor.local_id)
  );

revoke all on estook.como_lo_llama_el_proveedor from public;
grant select, insert, update on estook.como_lo_llama_el_proveedor to estook_api;

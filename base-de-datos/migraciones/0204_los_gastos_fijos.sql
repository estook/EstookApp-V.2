-- 0204 · Los gastos fijos del local (Servicio y Negocio, entrega 2; decisión 0242)
--
-- El alquiler, la luz, los seguros: lo que se paga cada mes se venda o no. **Opcionales** (Richi, 28-dic): sin
-- ellos, Negocio dice lo que queda igual y avisa de que no los cuenta.
--
--   · Se ponen **al mes** y se reparten por días.
--   · **Lo pasado no cambia**: al subir el alquiler, el de antes se queda con su fecha de fin y empieza otro.
--   · `desde` nulo es desde siempre: quien los pone en diciembre ve bien también sus meses anteriores.

create table estook.gasto_fijo (
  id            uuid         primary key default gen_random_uuid(),
  local_id      uuid         not null references estook.local (id) on delete cascade,
  -- El mismo en todas las cifras de un gasto: el alquiler de antes y el de ahora son el mismo gasto.
  gasto_id      uuid         not null default gen_random_uuid(),
  nombre        text         not null,
  -- Al mes, sin IVA, en céntimos.
  centimos      integer      not null,
  desde         date,
  -- El último día que cuenta. Nulo: sigue.
  hasta         date,
  puesto_en     timestamptz  not null default now(),
  puesto_por    uuid         references estook.persona (id) on delete set null,
  version       integer      not null default 1,

  constraint gasto_fijo_con_nombre check (length(btrim(nombre)) between 1 and 60),
  -- De 1 € a 1.000.000 € al mes.
  constraint gasto_fijo_en_rango check (centimos between 100 and 100000000),
  constraint gasto_fijo_fechas_en_orden check (desde is null or hasta is null or hasta >= desde)
);

comment on table estook.gasto_fijo is
  'Lo que paga el local cada mes se venda o no: alquiler, luz, seguros (0242). Al mes, sin IVA, y se reparte por días. Al cambiar un importe, el de antes se cierra y empieza otro.';

create index gasto_fijo_por_local on estook.gasto_fijo (local_id, hasta);
-- De cada gasto, uno en marcha.
create unique index gasto_fijo_uno_en_marcha on estook.gasto_fijo (local_id, gasto_id) where hasta is null;

create trigger gasto_fijo_sube_version before update on estook.gasto_fijo
  for each row execute function estook.subir_version();

alter table estook.gasto_fijo enable row level security;

-- Los ve y los pone quien lleva el local: los mismos que ponen los objetivos. Con el local cerrado (0234) se
-- siguen mirando.
create policy gasto_fijo_lectura on estook.gasto_fijo
  for select using (estook.puede_ver('accion.poner_objetivos', local_id));

create policy gasto_fijo_escritura on estook.gasto_fijo
  for all using (estook.puede_editar('accion.poner_objetivos', local_id))
  with check (estook.puede_editar('accion.poner_objetivos', local_id));

revoke all on estook.gasto_fijo from public;
grant select, insert, update, delete on estook.gasto_fijo to estook_api;

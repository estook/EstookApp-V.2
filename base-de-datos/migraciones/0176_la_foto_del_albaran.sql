-- 0176 · La foto del albarán, 3 meses (decisión 0199, apartado 21)
--
-- Al registrar una compra con una foto o un PDF, sus hojas se guardan para mirarlas si algo no
-- cuadra. **Solo 3 meses**: los datos de la compra se quedan 6 años, pero la foto no sustituye al
-- papel (para eso haría falta un programa homologado por Hacienda) y guardarla más no sirve de
-- nada. Los plazos, en `docs/legal/conservacion-de-datos.md`.
--
-- Cómo funciona:
--
--   · Al leer el papel, el servidor guarda sus hojas en el cubo privado `compras`, dentro de la
--     carpeta de su local, y apunta aquí una fila por hoja, **sin compra y para borrar al día
--     siguiente**: si al final no se registra, no se queda nada.
--   · Al registrarla, las filas se unen a su compra y su borrado pasa a 3 meses después.
--   · El reloj borra cada hora lo que ha caducado: primero el fichero, después la fila.
--
-- Nadie de fuera del local la ve, y dentro solo quien ve precios: el papel los lleva escritos.

create table estook.hoja_de_compra (
  id          uuid         primary key default gen_random_uuid(),
  local_id    uuid         not null references estook.local (id) on delete cascade,
  -- Las hojas de una misma lectura: se unen a la compra todas a la vez.
  lectura_id  uuid         not null,
  pagina      smallint     not null,
  clave       text         not null,
  -- Nula mientras no se ha registrado la compra.
  albaran_id  uuid         references estook.albaran (id) on delete cascade,
  borrar_el   timestamptz  not null,
  creado_en   timestamptz  not null default now(),
  constraint hoja_de_compra_pagina check (pagina between 1 and 6),
  -- La clave empieza por el cubo y el local: un fichero de otro local no se puede apuntar aquí.
  constraint hoja_de_compra_clave_de_su_local
    check (clave like 'compras/' || local_id::text || '/%'),
  constraint hoja_de_compra_una_clave unique (clave),
  constraint hoja_de_compra_una_por_pagina unique (lectura_id, pagina)
);

comment on table estook.hoja_de_compra is
  'Las fotos de las hojas de una compra, en el cubo privado compras. Se borran solas: al dia siguiente si no se registra, a los 3 meses si se registra (0199).';

create index hoja_de_compra_por_borrar on estook.hoja_de_compra (borrar_el);
create index hoja_de_compra_por_compra on estook.hoja_de_compra (albaran_id)
  where albaran_id is not null;
create index hoja_de_compra_por_lectura on estook.hoja_de_compra (local_id, lectura_id);

alter table estook.hoja_de_compra enable row level security;

-- Verla: quien ve las compras **y** los precios del local.
create policy hoja_de_compra_la_ve_quien_ve_precios on estook.hoja_de_compra
  for select using (
    estook.puede_ver('app.almacen', local_id)
    and estook.puede_ver('dato.precio_de_compra', local_id)
  );

-- Apuntarla y unirla a su compra: quien registra compras en ese local.
create policy hoja_de_compra_la_sube_quien_registra on estook.hoja_de_compra
  for insert with check (estook.puede_editar('app.almacen', local_id));

create policy hoja_de_compra_la_une_quien_registra on estook.hoja_de_compra
  for update using (estook.puede_editar('app.almacen', local_id))
  with check (estook.puede_editar('app.almacen', local_id));

-- Borrarla, solo el reloj.
create policy hoja_de_compra_la_borra_el_reloj on estook.hoja_de_compra
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on estook.hoja_de_compra from public;
grant select, insert, update, delete on estook.hoja_de_compra to estook_api;

-- El cubo, privado y solo donde hay almacén de Supabase (en la base de pruebas no hay).
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('compras', 'compras', false, 2 * 1024 * 1024, array['image/jpeg', 'image/webp'])
    on conflict (id) do nothing;
  end if;
end;
$$;

-- Registrar una compra, quien ve los precios de compra (0199, apartado 21; Richi, 21-dic): el precio
-- viene escrito en el papel que tiene en la mano, y sin verlo no puede comprobar si cuadra. En
-- hostelería la registra el jefe de cocina o el gerente; el cocinero firma en la puerta y deja el
-- papel. Una devolución es un albarán al revés: también la apuntan solo ellos (Richi: «albaranes y
-- tickets no los tocan los trabajadores normales»).
drop policy albaran_alta on estook.albaran;
create policy albaran_alta on estook.albaran
  for insert with check (
    estook.puede_editar('app.almacen', local_id)
    and estook.puede_editar('dato.precio_de_compra', local_id)
  );

-- 0220 · El logo del local en el ticket y en la factura (decisión 0280)
--
-- Cómo sale y los puntos que imprime la impresora, ya hechos para el papel de 80 y el de 58 mm. La caja los guarda
-- en su disco: al cobrar no se pide ni se calcula nada.
create table estook.logo_del_ticket (
  local_id        uuid         primary key references estook.local (id) on delete cascade,
  puesto          boolean      not null default false,
  tamano          text         not null default 'mediano',
  sitio           text         not null default 'arriba',
  -- {anchoEnBytes, alto, filas}: una fila detrás de otra, en base64.
  para_80         jsonb,
  para_58         jsonb,
  -- La clave del logo del que se sacaron: si el local lo cambia, se sabe que son los de antes.
  de_logo         text,
  -- Cambia con cada guardado. La caja dice cuál tiene y solo baja el nuevo.
  version         uuid         not null default gen_random_uuid(),
  actualizado_en  timestamptz  not null default now(),

  constraint logo_del_ticket_tamano check (tamano in ('pequeno', 'mediano', 'grande')),
  constraint logo_del_ticket_sitio check (sitio in ('arriba', 'al_final')),
  constraint logo_del_ticket_puesto_con_puntos check (
    not puesto or (para_80 is not null and para_58 is not null and de_logo is not null)
  ),
  -- 44 mm de lado son unos 21 KB: de ahí no pasa.
  constraint logo_del_ticket_no_pesa check (
    coalesce(pg_column_size(para_80), 0) < 40000 and coalesce(pg_column_size(para_58), 0) < 40000
  )
);
comment on table estook.logo_del_ticket is
  'El logo del local en el ticket y en la factura: si sale, su tamaño, su sitio y sus puntos para cada papel (0280). Una fila por local.';

alter table estook.logo_del_ticket enable row level security;

-- Lo pone quien lleva los Ajustes del TPV. La caja lo lee con su llave, y la API, como el sistema.
create policy logo_del_ticket_lectura on estook.logo_del_ticket
  for select using (estook.puede_ver('accion.ajustes_del_tpv', local_id) or estook.es_el_sistema());
create policy logo_del_ticket_alta on estook.logo_del_ticket
  for insert with check (estook.puede_editar('accion.ajustes_del_tpv', local_id));
create policy logo_del_ticket_cambio on estook.logo_del_ticket
  for update using (estook.puede_editar('accion.ajustes_del_tpv', local_id))
  with check (estook.puede_editar('accion.ajustes_del_tpv', local_id));

revoke all on estook.logo_del_ticket from public;
revoke all on estook.logo_del_ticket from estook_api;
grant select, insert, update on estook.logo_del_ticket to estook_api;

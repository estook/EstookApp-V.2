-- 0158 · Los descuentos al cobrar (decisión 0173, R3 · 2 · 2)
--
-- Richi, 9-dic: «una opción en ajustes de descuentos en formas de pago… que se pueda activar o
-- desactivar». La base cambia en:
--
--   1. **El ajuste**: `ajustes_del_tpv.con_descuentos`, apagado de fábrica.
--   2. **El cobro con su descuento**: `cobro.descuento` (lo quitado, en céntimos) y `cobro.descuento_como`
--      («10 %», «5,00 €»). **`cobro.importe` sigue siendo lo que el cobro salda de la cuenta** (lo de la
--      carta): así lo que queda por cobrar, y las reglas de 0154 (nada se cobra dos veces), no cambian.
--      Lo que paga el cliente es `importe - descuento`, y es lo que suman sus pagos y su ticket.
--   3. **El efectivo que deja un comandero, con su descuento**: lo mismo en `cobro_pendiente`, y la caja
--      ve como pendiente lo que de verdad queda (`los_cobros_pendientes_de_la_caja`, copiada entera de la
--      0117 con un solo cambio: resta el descuento).
--
-- No se pierde ningún dato: todo lo de antes queda con descuento 0.

-- ── 1 · El ajuste ───────────────────────────────────────────────────────────────

alter table estook.ajustes_del_tpv
  add column con_descuentos boolean not null default false;

comment on column estook.ajustes_del_tpv.con_descuentos is
  'Ajustes del TPV › Formas de pago › Descuentos (0173): encendido, al cobrar sale «Aplicar descuento» (5, 10, 20 % u otro). Apagado de fábrica.';

-- ── 2 · El cobro con su descuento ───────────────────────────────────────────────

alter table estook.cobro
  add column descuento      integer not null default 0,
  add column descuento_como text,
  add constraint cobro_descuento_en_rango check (descuento >= 0 and descuento < importe or descuento = 0),
  add constraint cobro_descuento_dicho check ((descuento = 0) = (descuento_como is null)),
  add constraint cobro_descuento_como_corto check (descuento_como is null or length(descuento_como) <= 20);

comment on column estook.cobro.descuento is
  'Lo descontado al cobrar, en céntimos (0173). El cliente paga importe - descuento: eso suman sus pagos y su ticket, con el descuento repartido entre las líneas (VERI*FACTU no tiene campo de descuento, Anexo 4.9).';
comment on column estook.cobro.descuento_como is
  'Cómo se dijo el descuento, para el cierre de caja y el papel: «10 %» o «5,00 €» (0173). Nulo sin descuento.';

-- ── 3 · El efectivo pendiente en la caja, con su descuento ─────────────────────

alter table estook.cobro_pendiente
  add column descuento      integer not null default 0,
  add column descuento_como text,
  add constraint pendiente_descuento_en_rango check (descuento >= 0 and descuento < importe or descuento = 0),
  add constraint pendiente_descuento_dicho check ((descuento = 0) = (descuento_como is null)),
  add constraint pendiente_descuento_como_corto check (descuento_como is null or length(descuento_como) <= 20);

comment on column estook.cobro_pendiente.descuento is
  'Lo descontado en el comandero al dejar el efectivo para la caja (0173): la caja cobra importe - descuento - lo ya pagado.';
comment on column estook.cobro_pendiente.descuento_como is
  'Cómo se dijo el descuento del efectivo pendiente: «10 %» o «5,00 €» (0173).';

-- La caja ve el efectivo pendiente ya con su descuento. Copiada entera de la 0117; solo cambia
-- `- p.descuento`.
create or replace function estook.los_cobros_pendientes_de_la_caja(p_local uuid)
returns table (
  id           uuid,
  cuenta_id    uuid,
  tipo         text,
  mesa         text,
  nombre       text,
  en_efectivo  integer,
  por          text,
  desde        timestamptz
)
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select p.id, p.cuenta_id, c.tipo, m.nombre, c.nombre,
         (p.importe - p.descuento - coalesce((select sum((y.v ->> 'importe')::integer)
                                  from jsonb_array_elements(p.ya_pagado) as y(v)), 0))::integer,
         split_part(btrim(q.nombre), ' ', 1),
         p.marcado_en
    from estook.cobro_pendiente p
    join estook.cuenta c on c.id = p.cuenta_id
    left join estook.mesa m on m.id = c.mesa_id
    join estook.persona q on q.id = p.marcado_por
   where estook.es_el_sistema()
     and p.local_id = p_local and p.cobro_id is null and p.quitado_en is null
   order by p.marcado_en
$$;

revoke all on function estook.los_cobros_pendientes_de_la_caja(uuid) from public;
grant execute on function estook.los_cobros_pendientes_de_la_caja(uuid) to estook_api;

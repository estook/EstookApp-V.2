-- Deshace la 0158 · Los descuentos al cobrar (decisión 0173).

-- La función de los pendientes, como la dejó la 0117 (copiada entera).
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
         (p.importe - coalesce((select sum((y.v ->> 'importe')::integer)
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

alter table estook.cobro_pendiente
  drop constraint pendiente_descuento_como_corto,
  drop constraint pendiente_descuento_dicho,
  drop constraint pendiente_descuento_en_rango,
  drop column descuento_como,
  drop column descuento;

alter table estook.cobro
  drop constraint cobro_descuento_como_corto,
  drop constraint cobro_descuento_dicho,
  drop constraint cobro_descuento_en_rango,
  drop column descuento_como,
  drop column descuento;

alter table estook.ajustes_del_tpv
  drop column con_descuentos;

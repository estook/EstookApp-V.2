-- 0153 · El rediseño del TPV de cristal · 4 · La entrada (decisión 0162)
--
-- Richi, 5-dic: en la pantalla de entrada, «esos pequeños detalles abajo, para dar más info y no
-- dejarlo vacío». Una de las tarjetas es la caja: «Abierta · desde las 12:02 · Ricardo». Lo demás
-- (la sala, lo conectado, las reservas) el latido ya lo puede leer; el nombre de quien abrió no,
-- porque la tabla de personas no se abre al sistema.
--
-- Como los cobros que esperan (0117): una función que da **solo esto** —la hora y el nombre de pila—,
-- solo de la caja de ese aparato y solo para el sistema (el latido, que va sin sesión).

create function estook.quien_abrio_la_caja(p_terminal uuid)
returns table (
  desde  timestamptz,
  por    text
)
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select c.abierta_en, split_part(btrim(p.nombre), ' ', 1)
    from estook.turno_de_caja c
    join estook.terminal t on t.cajon_id = c.cajon_id
    join estook.persona p on p.id = c.abierta_por
   where estook.es_el_sistema()
     and t.id = p_terminal and c.cerrada_en is null
   order by c.abierta_en desc
   limit 1
$$;

revoke all on function estook.quien_abrio_la_caja(uuid) from public;
grant execute on function estook.quien_abrio_la_caja(uuid) to estook_api;

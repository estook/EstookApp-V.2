-- 0214 · Un solo cobro (decisión 0260)
--
-- Richi, 30-dic: «si pone en efectivo, debería preguntar ya de una cuánto me han dado y calcular el cambio».
--
--   1. **Con cuánto paga** (`cobro_pendiente.entregado`): el camarero lo dice en su móvil al dejar el
--      efectivo para la caja, y allí el cambio ya sale hecho. Nulo: no lo dijo, y se pregunta en la caja.
--   2. **La propina que dejan** (`cobro_pendiente.propina`), del cambio: «quédate con la vuelta» se lo dicen
--      al camarero, no a quien está en la caja. Es lo que se propone; la apunta el cobro, como siempre.
--   3. **El número del día, también en la venta rápida** («Rápida 23»): va en `cuenta.numero_de_llevar`,
--      el de lo de llevar (0211), para que en un día no haya dos iguales. No cambia ninguna columna.
--   4. **Dos personas de la misma mesa pueden pagar en efectivo a la vez** (por platos o cada una su
--      importe): hasta ahora solo cabía un efectivo esperando por cuenta, salvo a partes iguales. La cuenta
--      entera y cada parte siguen siendo una; que dos no se pisen lo mira la API con la cuenta bloqueada.
--
-- Lo dejado antes se queda como está. El disparador de la 0117 ya cuida que no se reescriba.

alter table estook.cobro_pendiente
  add column entregado integer,
  add column propina   integer not null default 0,
  add constraint pendiente_entregado_en_rango check (entregado is null or entregado between 1 and 10000000),
  add constraint pendiente_propina_en_rango check (propina between 0 and 100000),
  add constraint pendiente_propina_del_cambio check (propina = 0 or entregado is not null);

drop index estook.pendiente_uno_por_parte;
create unique index pendiente_uno_por_parte on estook.cobro_pendiente (cuenta_id, que, coalesce(parte, 0))
  where cobro_id is null and quitado_en is null and que in ('toda', 'parte');
-- Los que esperan en la caja para una cuenta, que se miran en cada cobro.
create index pendiente_por_cuenta on estook.cobro_pendiente (cuenta_id)
  where cobro_id is null and quitado_en is null;

comment on column estook.cobro_pendiente.entregado is
  'Con cuánto paga el cliente, en céntimos (0260): lo dice el camarero en su móvil. Nulo si no lo dijo.';
comment on column estook.cobro_pendiente.propina is
  'Lo que el cliente deja del cambio (0260), en céntimos. Se propone al cobrarlo en la caja, que es donde se apunta.';
comment on column estook.cuenta.numero_de_llevar is
  'El número del día de un pedido para llevar del local (0253) y de una venta rápida (0260), en el mismo contador: empieza en 1 cada jornada. Nulo en una mesa, en lo de una plataforma y en lo de antes.';
comment on column estook.cuenta.de_la_rapida is
  'Si salió de la venta rápida (el cliente está delante) o de «Para llevar del local». Nulo: de antes de la 0211.';

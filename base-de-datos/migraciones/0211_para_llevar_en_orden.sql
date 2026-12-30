-- 0211 · Para llevar, claro y en orden (el reparto del local, entrega 1; decisión 0253)
--
-- Richi, 30-dic: «confunden un poco los pedidos rápidos para entregar y los para enviar».
--
--   1. **El número del día** (`cuenta.numero_de_llevar`): 1, 2, 3… en cada local, desde su hora de corte.
--      Es el que se canta, el que sale en la comanda y el que distingue una bolsa de otra. Lo da el
--      servidor al abrir el pedido; un hueco (uno que se deshizo sin cobrar) no molesta a nadie.
--   2. **De dónde viene** (`cuenta.de_la_rapida`): de la venta rápida, o de «Para llevar del local». Antes
--      no se sabía, y lo de Rápida salía como «Lo recoge». Nulo: un pedido de antes.
--   3. **La hora de llegar** (`entrega_de_la_cuenta.llega_a_las`): lo programado a domicilio. En
--      `cuenta.para_las` sigue la hora a la que **sale**, que es la que miran la cocina y los papeles.
--   4. **Lo que se tarda en llegar** (`ajustes_del_tpv.minutos_de_reparto`), de fábrica diez minutos.
--
-- Van en `cuenta` porque la pantalla de cocina, que no lee a las personas, también los enseña. Lo de antes
-- se queda como está: sin número y sin saber de dónde vino.

alter table estook.cuenta
  add column numero_de_llevar  smallint,
  add column dia_de_llevar     date,
  add column de_la_rapida      boolean,
  add constraint cuenta_numero_con_su_dia check ((numero_de_llevar is null) = (dia_de_llevar is null)),
  add constraint cuenta_numero_desde_uno check (numero_de_llevar is null or numero_de_llevar > 0);

comment on column estook.cuenta.numero_de_llevar is
  'El número del día de un pedido para llevar del local (0253): empieza en 1 cada jornada. Nulo en una mesa, en lo de una plataforma y en lo de antes.';
comment on column estook.cuenta.dia_de_llevar is
  'La jornada de ese número, con la hora de corte del local.';
comment on column estook.cuenta.de_la_rapida is
  'Si un pedido para llevar salió de la venta rápida (el cliente está delante) o de «Para llevar del local». Nulo: de antes de la 0211.';

-- Uno solo con cada número: si dos se abren a la vez, el servidor los pone en fila y esto lo asegura. El
-- mismo índice encuentra el último del día.
create unique index cuenta_numero_del_dia
  on estook.cuenta (local_id, dia_de_llevar, numero_de_llevar)
  where numero_de_llevar is not null;

alter table estook.entrega_de_la_cuenta
  add column llega_a_las timestamptz,
  add constraint entrega_llega_a_domicilio check (llega_a_las is null or como = 'domicilio');

comment on column estook.entrega_de_la_cuenta.llega_a_las is
  'Lo programado a domicilio: a qué hora se le ha dicho al cliente que llega. La hora de salir es cuenta.para_las.';

alter table estook.ajustes_del_tpv
  add column minutos_de_reparto smallint not null default 10,
  add constraint ajustes_minutos_de_reparto_razonables check (minutos_de_reparto between 0 and 90);

comment on column estook.ajustes_del_tpv.minutos_de_reparto is
  'Lo que se tarda en llegar a casa del cliente (0253): se suma a la hora de salir para decirle a qué hora llega.';

-- Vuelta atrás de la 0214. **Se pierde** con cuánto pagaba el cliente y la propina en el efectivo que aún
-- espera en la caja: se vuelven a preguntar allí. Los cobros, sus cambios y sus propinas se quedan.

comment on column estook.cuenta.numero_de_llevar is
  'El número del día de un pedido para llevar del local (0253): empieza en 1 cada jornada. Nulo en una mesa, en lo de una plataforma y en lo de antes.';
comment on column estook.cuenta.de_la_rapida is
  'Si un pedido para llevar salió de la venta rápida (el cliente está delante) o de «Para llevar del local». Nulo: de antes de la 0211.';

-- Si una cuenta tiene varios esperando, se queda el primero y los demás se quitan: antes solo cabía uno.
update estook.cobro_pendiente p
   set quitado_en = now(), quitado_por = p.marcado_por
 where p.cobro_id is null and p.quitado_en is null
   and exists (
     select 1 from estook.cobro_pendiente q
      where q.cuenta_id = p.cuenta_id and coalesce(q.parte, 0) = coalesce(p.parte, 0)
        and q.cobro_id is null and q.quitado_en is null
        and (q.marcado_en, q.id) < (p.marcado_en, p.id)
   );
drop index estook.pendiente_por_cuenta;
drop index estook.pendiente_uno_por_parte;
create unique index pendiente_uno_por_parte on estook.cobro_pendiente (cuenta_id, coalesce(parte, 0))
  where cobro_id is null and quitado_en is null;

alter table estook.cobro_pendiente
  drop constraint pendiente_propina_del_cambio,
  drop constraint pendiente_propina_en_rango,
  drop constraint pendiente_entregado_en_rango,
  drop column propina,
  drop column entregado;

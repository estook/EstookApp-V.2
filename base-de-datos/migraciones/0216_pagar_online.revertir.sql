-- Vuelta atrás de la 0216. **Se pierde** qué se pagó por internet y lo pendiente de cobrar, soltar o devolver
-- en Tapaya: antes de deshacerla con pagos de verdad, se mira que no quede ninguno a medias. Los cobros y sus
-- tickets se quedan, como tarjeta.

delete from estook.al_movil_programado where tipo = 'pedido_online.pago';
alter table estook.al_movil_programado drop constraint programado_tipo_conocido;
alter table estook.al_movil_programado add constraint programado_tipo_conocido check (
  tipo in (
    'turno.entras', 'lote.caduca', 'pedido.no_llega', 'chat.confirmar',
    'calendario.recordatorio', 'calendario.nota',
    'reserva.sin_confirmar', 'reserva.recordatorio',
    'appcc.tiempo',
    'pedido_online.espera', 'pedido_online.caduca', 'pedido_online.correo'
  )
);

alter table estook.turno_de_caja drop column tarjeta_en_la_web;

drop table estook.devolucion_online;
drop table estook.pago_online;

-- Lo que no llegó a pagarse no entró nunca en la caja: sin la 0216, es un pedido cancelado.
update estook.pedido_online
   set estado = 'cancelado', cancelado_en = coalesce(cancelado_en, now())
 where estado in ('sin_pagar', 'no_pagado');
alter table estook.pedido_online drop constraint pedido_online_estado_conocido;
alter table estook.pedido_online add constraint pedido_online_estado_conocido check (
  estado in ('nuevo', 'aceptado', 'rechazado', 'cancelado', 'caducado')
);
comment on column estook.pedido_online.estado is null;

alter table estook.tienda_online
  drop column paga_aqui,
  drop column paga_online;

drop function estook.quien_cobra_por_internet(uuid);
alter table estook.cobro_con_tarjeta
  drop constraint cobro_con_tarjeta_internet_conocido,
  drop column internet;

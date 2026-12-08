-- 0156 · La caja y la sala a fondo (decisión 0170)
--
-- Richi, 7-dic, después de la 0169. La base cambia en:
--
--   1. **«A revisar» a las 2 h 30, y cada local lo cambia.** La mesa abierta demasiado (el borde rojo
--      de puntos) avisaba a las 6 h fijas. Ahora 150 minutos de fábrica, en Ajustes del TPV › Colores
--      («bajarlo a 2,5 horas predeterminado y configurable en la app»).
--   2. **«Liberar la mesa» desmarcado de fábrica**, y en todos los locales que ya lo tenían de
--      fábrica: «mejor confundirse y no liberarla». Quien lo quiera marcado lo enciende en Ajustes ›
--      La caja.
--   3. **Liberar con platos por servir, preguntando.** Si aun así se libera, la cocina lo sigue (se lo
--      llevan) o lo deja: la cuenta apunta cuándo lo dejó la cocina, para que su tarjeta pase a
--      «Acabados» sin anular la cuenta, que está cobrada.
--   4. **El cierre de caja, día a día.** Una caja que se queda abierta varios días (se olvidó cerrar
--      el sábado) cuenta cada día por separado, con la hora de corte del local: al cerrarla, lo
--      cobrado se reparte en sus días (`dia_de_la_caja`) y cada día tiene su cierre. El cajón se
--      cuenta una vez. Nunca se cierra sola: se avisa al entrar en el TPV y en la campana
--      (`caja.otro_dia`).
--   5. **El cajón no se abre tarde.** La orden de abrirlo que lleva más de 20 segundos sin salir (la
--      caja estaba apagada o sin red) ya no se abre: `la_cola_de_la_caja`, copiada entera de la 0093.
--
-- No se pierde ningún dato, ni se reescribe ningún cierre pasado: una caja cerrada antes de la 0156
-- no tiene días y cuenta entera en el día que se abrió, como hasta hoy.

-- ── 1 · Los minutos de «A revisar» ──────────────────────────────────────────────

alter table estook.ajustes_del_tpv
  add column minutos_para_revisar smallint not null default 150,
  add constraint ajustes_minutos_para_revisar_razonables
    check (minutos_para_revisar between 30 and 720);

comment on column estook.ajustes_del_tpv.minutos_para_revisar is
  'A los cuántos minutos abierta va la mesa a «A revisar», con el borde rojo de puntos (0170): 150 de fábrica.';

-- ── 2 · «Liberar la mesa», desmarcado ───────────────────────────────────────────

alter table estook.ajustes_del_tpv
  alter column liberar_al_cobrar set default false;

-- Hasta hoy nadie podía haberlo apagado sin querer: venía encendido. Todos pasan a desmarcado, como
-- pide Richi; quien lo quiera, lo vuelve a encender.
update estook.ajustes_del_tpv set liberar_al_cobrar = false where liberar_al_cobrar;

comment on column estook.ajustes_del_tpv.liberar_al_cobrar is
  'La casilla «Liberar mesa después del cobro», desmarcada de fábrica (0170; antes marcada, 0167). Aun marcada, una mesa con algo por cobrar o por servir no se libera sin preguntar.';

-- ── 3 · La cocina deja la mesa liberada ─────────────────────────────────────────

alter table estook.cuenta
  add column cocina_la_deja_en timestamptz;

comment on column estook.cuenta.cocina_la_deja_en is
  'Se liberó la mesa con algo por servir y se eligió «Que la cocina lo anule» (0170): su tarjeta pasa a «Acabados» con «Mesa liberada». La cuenta no se anula: está cobrada.';

-- ── 4 · El cierre de caja, día a día ────────────────────────────────────────────

create table estook.dia_de_la_caja (
  turno_id   uuid     not null references estook.turno_de_caja (id) on delete restrict,
  local_id   uuid     not null references estook.local (id) on delete cascade,
  -- El día del restaurante, con la hora de corte del local, en que se cobró.
  fecha      date     not null,
  efectivo   integer  not null default 0,
  tarjeta    integer  not null default 0,
  bizum      integer  not null default 0,
  cheque     integer  not null default 0,
  tickets    integer  not null default 0,
  -- Lo que salió del cajón al devolver en efectivo ese día.
  devuelto   integer  not null default 0,
  primary key (turno_id, fecha),
  constraint dia_de_la_caja_sin_negativos check (
    efectivo >= 0 and tarjeta >= 0 and bizum >= 0 and cheque >= 0 and tickets >= 0 and devuelto >= 0
  )
);

comment on table estook.dia_de_la_caja is
  'Lo cobrado por una caja cada día del restaurante (0170): se escribe al cerrarla (o entregarla) y no cambia, como su Z. Una caja de varios días se reparte en ellos y cada día tiene su cierre. Una caja sin filas aquí (cerrada antes de la 0156) cuenta entera en su fecha_operativa.';

create index dia_de_la_caja_por_dia on estook.dia_de_la_caja (local_id, fecha);

-- **Lo de un día de una caja no se toca ni se borra**: es parte de su Z.
create function estook.el_dia_de_la_caja_no_se_toca()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Lo de cada día de una caja no se toca: es parte de su Z (0170)'
    using errcode = 'P0001';
end;
$$;

create trigger dia_de_la_caja_no_se_toca before update or delete on estook.dia_de_la_caja
  for each row execute function estook.el_dia_de_la_caja_no_se_toca();

alter table estook.dia_de_la_caja enable row level security;

create policy dia_de_la_caja_lectura on estook.dia_de_la_caja
  for select using (estook.ve_la_caja(local_id));
create policy dia_de_la_caja_alta on estook.dia_de_la_caja
  for insert with check (estook.puede_llevar_la_caja(local_id) or estook.es_el_sistema());

revoke all on estook.dia_de_la_caja from public;
grant select, insert on estook.dia_de_la_caja to estook_api;

-- **El aviso de la caja de otro día**: las dos listas, copiadas enteras de la 0150 con
-- `caja.otro_dia` («La caja del sábado 5 sigue abierta»), al gerente, una vez por caja.

alter table estook.aviso drop constraint aviso_tipo_conocido;
alter table estook.aviso add constraint aviso_tipo_conocido check (tipo in (
  'pedido.empezado', 'pedido.mandado', 'pedido.invitacion', 'pedido.listo',
  'albaran.incidencias', 'merma.grande', 'precio.subida', 'carta.publicada', 'tablon.nota',
  'pedido.toca', 'almacen.bajo_minimo', 'informe.dia', 'informe.semana', 'informe.mes',
  'google.nota',
  'fichaje.corregido',
  'horario.publicado', 'horario.cambiado',
  'turno.entras', 'lote.caduca', 'pedido.no_llega', 'fichaje.sin_apuntar',
  'chat.confirmar',
  'inventario.toca', 'inventario.contado', 'inventario.recontar',
  'inventario.falta',
  'plato.raya',
  'fogon.revision',
  'documento.rechazado',
  'caja.descuadre',
  'nomina.subida',
  'vacaciones.pedidas', 'vacaciones.respondidas',
  'calendario.recordatorio', 'calendario.nota',
  'tarjeta.alta',
  'caja.otro_dia'
));
alter table estook.preferencia_de_aviso drop constraint preferencia_tipo_conocido;
alter table estook.preferencia_de_aviso add constraint preferencia_tipo_conocido check (tipo in (
  'pedido.empezado', 'pedido.mandado', 'pedido.invitacion', 'pedido.listo',
  'albaran.incidencias', 'merma.grande', 'precio.subida', 'carta.publicada', 'tablon.nota',
  'pedido.toca', 'almacen.bajo_minimo', 'informe.dia', 'informe.semana', 'informe.mes',
  'google.nota',
  'fichaje.corregido',
  'horario.publicado', 'horario.cambiado',
  'turno.entras', 'lote.caduca', 'pedido.no_llega', 'fichaje.sin_apuntar',
  'chat.confirmar',
  'inventario.toca', 'inventario.contado', 'inventario.recontar',
  'inventario.falta',
  'plato.raya',
  'fogon.revision',
  'documento.rechazado',
  'caja.descuadre',
  'nomina.subida',
  'vacaciones.pedidas', 'vacaciones.respondidas',
  'calendario.recordatorio', 'calendario.nota',
  'tarjeta.alta',
  'caja.otro_dia'
));

-- ── 5 · El cajón no se abre tarde ───────────────────────────────────────────────
-- La función entera de la 0093, con una cosa más al principio: el cajón que ya no se abre.

create or replace function estook.la_cola_de_la_caja(p_terminal uuid, p_ahora timestamptz)
returns table (
  trabajo_id          uuid,
  tipo                text,
  papel               jsonb,
  intentos            smallint,
  impresora_id        uuid,
  impresora           text,
  direccion           text,
  ancho_mm            smallint,
  reserva_id          uuid,
  reserva_direccion   text,
  reserva_ancho_mm    smallint,
  creado_en           timestamptz
)
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
-- Lo que devuelve se llama como las columnas: dentro, cada nombre es la columna.
#variable_conflict use_column
begin
  if not estook.es_una_caja_viva(p_terminal) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;

  -- El cajón no se abre tarde (0170): el que lleva más de 20 segundos sin salir (la caja estaba
  -- apagada o sin red) ya no se abre. Abrirlo minutos después, sin nadie delante, no es lo pedido.
  update estook.trabajo_de_impresion t
     set estado = 'error', error = 'El cajón no se abre tarde: pasaron más de 20 segundos'
    from estook.impresora i
   where i.id = t.impresora_id and i.terminal_id = p_terminal
     and t.tipo = 'cajon' and t.estado in ('pendiente', 'entregado')
     and t.creado_en < p_ahora - interval '20 seconds';

  update estook.trabajo_de_impresion t
     set estado = 'error', error = 'No salió en cinco intentos'
    from estook.impresora i
   where i.id = t.impresora_id and i.terminal_id = p_terminal
     and t.estado in ('pendiente', 'entregado') and t.intentos >= 5
     and (t.estado = 'pendiente' or t.entregado_en < p_ahora - interval '1 minute');

  return query
  with dados as (
    update estook.trabajo_de_impresion t
       set estado = 'entregado', entregado_en = p_ahora, intentos = t.intentos + 1
      from estook.impresora i
     where i.id = t.impresora_id and i.terminal_id = p_terminal and i.retirada_en is null
       and (t.estado = 'pendiente'
            or (t.estado = 'entregado' and t.entregado_en < p_ahora - interval '1 minute'))
       and t.id in (
         select x.id from estook.trabajo_de_impresion x
          join estook.impresora xi on xi.id = x.impresora_id and xi.terminal_id = p_terminal
          where x.estado in ('pendiente', 'entregado')
          order by x.creado_en
          limit 50
       )
    returning t.id, t.tipo, t.papel, t.intentos, t.impresora_id, t.creado_en
  )
  select d.id, d.tipo, d.papel, d.intentos, i.id, i.nombre, i.direccion, i.ancho_mm,
         r.id, r.direccion, r.ancho_mm, d.creado_en
    from dados d
    join estook.impresora i on i.id = d.impresora_id
    left join estook.impresora r
      on r.id = i.reserva_id and r.terminal_id = p_terminal and r.retirada_en is null
   order by d.creado_en;
end;
$$;

comment on function estook.la_cola_de_la_caja(uuid, timestamptz) is
  'Lo que tiene que imprimir esa caja (0119), en orden, con la dirección de sus impresoras. Lo marca entregado. El cajón que lleva más de 20 s sin salir ya no se abre (0170). Solo la ejecuta estook_api, después de mirar la llave.';

revoke all on function estook.la_cola_de_la_caja(uuid, timestamptz) from public;
grant execute on function estook.la_cola_de_la_caja(uuid, timestamptz) to estook_api;

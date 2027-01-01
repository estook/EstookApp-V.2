-- 0217 · Los Ajustes nuevos (decisión 0272)
--
--   A · `local.ajustes_para_otro_dia`  lo que se ha dejado con «Ahora no» en la Puesta en marcha.
--   B · `uber_soltado`                 cuándo se soltó la tienda de Uber Eats sin que lo pidiera el local.
--   C · El aviso de que Uber Eats se ha desconectado.

-- ═══ A · «Ahora no» ══════════════════════════════════════════════════════════════

alter table estook.local
  add column ajustes_para_otro_dia text[] not null default '{}',
  add constraint local_ajustes_para_otro_dia_conocidos
    check (ajustes_para_otro_dia <@ array['google', 'tu-marca', 'carta-online']::text[]);
comment on column estook.local.ajustes_para_otro_dia is
  'Lo opcional que el local ha dejado con «Ahora no» en la Puesta en marcha (0272): no cuenta en el número de Ajustes. Lo que hace falta para trabajar no se puede dejar.';

-- ═══ B · Uber Eats, desconectado sin que lo pida el local ════════════════════════

-- Otro programa se queda la tienda, o alguien la quita en Uber: Uber avisa y Estook borraba la conexión sin
-- decirlo. Se guarda cuándo, para enseñarlo en Ajustes hasta que se vuelva a conectar o se diga que ya no.
create table estook.uber_soltado (
  local_id    uuid         primary key references estook.local (id) on delete cascade,
  nombre      text         not null,
  soltada_en  timestamptz  not null default now(),

  constraint uber_soltado_nombre_corto check (char_length(btrim(nombre)) between 1 and 120)
);
comment on table estook.uber_soltado is
  'La tienda de Uber Eats que se desconectó sin pedirlo el local, y cuándo (0272). Se borra al volver a conectarla o al decir que ya no se usa.';

alter table estook.uber_soltado enable row level security;

create policy uber_soltado_lectura on estook.uber_soltado
  for select using (estook.lleva_el_servicio(local_id) or estook.es_el_sistema());
-- La escribe la API como el sistema: cuando avisa Uber no hay nadie delante.
create policy uber_soltado_el_sistema on estook.uber_soltado
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on estook.uber_soltado from public;
grant select, insert, update, delete on estook.uber_soltado to estook_api;

-- ═══ C · El aviso ════════════════════════════════════════════════════════════════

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
  'caja.otro_dia',
  'appcc.problema', 'appcc.sin_resolver', 'appcc.tiempo', 'appcc.papel',
  'pedido_online.espera',
  'uber.desconectado'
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
  'caja.otro_dia',
  'appcc.problema', 'appcc.sin_resolver', 'appcc.tiempo', 'appcc.papel',
  'pedido_online.espera',
  'uber.desconectado'
));

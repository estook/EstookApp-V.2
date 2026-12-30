-- 0212 · Quién lo lleva y su dinero (el reparto del local, entrega 2; decisiones 0253 y 0255)
--
-- Richi, 30-dic: «como vas a pagarlo tú en tu caja si el cliente está en su casa». A domicilio se paga en la
-- puerta, y hasta hoy Estook no sabía quién llevaba cada pedido ni qué dinero tenía que traer.
--
--   1. **El interruptor** (`ajustes_del_tpv.apuntar_el_reparto`), apagado de fábrica: sin encenderlo, Para
--      llevar es el de hoy.
--   2. **La salida** (`salida_de_reparto`): lo que lleva una persona de la caja, desde que coge el primer
--      pedido hasta que entrega el dinero. Una abierta por persona. La cierra la caja al recibirlo.
--   3. **El cambio** (`cambio_del_reparto`): con cuánto sale, y lo que se le corrige. Cada apunte tiene su
--      movimiento de caja: el cajón cuadra con la cuenta de siempre, que no cambia.
--   4. **Cada pedido que se lleva alguien** (`pedido_en_reparto`): quién, cuándo salió, cuándo lo entregó, cómo
--      pagó, o por qué volvió. Un pedido lo lleva una sola persona a la vez: lo asegura un índice.
--   5. **El ticket de la bolsa** (`facturacion.ticket_del_reparto`): de qué pedido es un ticket que sale antes
--      de cobrarse. Solo se inserta. El cobro se le une después y Estook no hace otro.
--   6. **La llave del reparto** (`turno_del_operador.solo_reparto`): el turno que se da al móvil al salir. Vale
--      solo para lo suyo, y muere al entregar el dinero, a las 16 horas (lo que dura un turno) o al
--      desvincular el aparato.
--
-- No se sigue por GPS a nadie: se guarda cuándo salió y cuándo entregó, nada más. La calle y el teléfono
-- siguen donde estaban (`entrega_de_la_cuenta`), y se borran a los ocho meses como hasta hoy.

-- ═══ 1 · El interruptor ═════════════════════════════════════════════════════════

alter table estook.ajustes_del_tpv
  add column apuntar_el_reparto boolean not null default false;

comment on column estook.ajustes_del_tpv.apuntar_el_reparto is
  'Apuntar quién lleva cada pedido a domicilio y su dinero (0255). Apagado de fábrica: Para llevar, como antes.';

-- ═══ 2 · La salida ══════════════════════════════════════════════════════════════

create table estook.salida_de_reparto (
  id           uuid         primary key default gen_random_uuid(),
  local_id     uuid         not null references estook.local (id) on delete cascade,
  persona_id   uuid         not null references estook.persona (id) on delete restrict,
  empezo_en    timestamptz  not null,
  -- Al recibir la caja su dinero, o al dejarlo sin haber llevado nada.
  acabo_en     timestamptz,
  acabo_por    uuid         references estook.persona (id) on delete restrict,
  -- Lo que entregó y lo que tenía que entregar, en céntimos. Nulo si no hubo dinero.
  entrego      integer,
  tenia_que    integer,

  constraint salida_acabada_entera check ((acabo_en is null) = (acabo_por is null)),
  constraint salida_dinero_al_acabar check (
    (entrego is null) = (tenia_que is null) and (entrego is null or acabo_en is not null)
  ),
  constraint salida_dinero_en_rango check (
    entrego is null or (entrego between 0 and 10000000 and tenia_que between 0 and 10000000)
  )
);

comment on table estook.salida_de_reparto is
  'Lo que una persona lleva de la caja mientras reparte (0255): empieza al coger el primer pedido y acaba al entregar el dinero. Una abierta por persona y local.';

create unique index salida_una_por_persona on estook.salida_de_reparto (local_id, persona_id)
  where acabo_en is null;
create index salida_por_local on estook.salida_de_reparto (local_id, empezo_en desc);

-- ═══ 3 · El cambio ══════════════════════════════════════════════════════════════

create table estook.cambio_del_reparto (
  id             uuid         primary key default gen_random_uuid(),
  salida_id      uuid         not null references estook.salida_de_reparto (id) on delete cascade,
  local_id       uuid         not null references estook.local (id) on delete cascade,
  -- Lo que coge, en céntimos; en negativo, lo que se corrige de menos.
  importe        integer      not null,
  movimiento_id  uuid         not null unique references estook.movimiento_de_caja (id) on delete restrict,
  hecho_por      uuid         not null references estook.persona (id) on delete restrict,
  en             timestamptz  not null,
  -- Cuándo lo dio la caja: hasta entonces dice «Dale 20,00 € de cambio».
  dado_en        timestamptz,

  constraint cambio_en_rango check (importe <> 0 and importe between -10000000 and 10000000)
);

comment on table estook.cambio_del_reparto is
  'Con cuánto cambio sale quien reparte (0255), por lo que dice él. Cada apunte, con su movimiento de caja.';

create index cambio_por_salida on estook.cambio_del_reparto (salida_id);

-- ═══ 4 · Cada pedido que se lleva alguien ═══════════════════════════════════════

create table estook.pedido_en_reparto (
  id               uuid         primary key default gen_random_uuid(),
  salida_id        uuid         not null references estook.salida_de_reparto (id) on delete cascade,
  local_id         uuid         not null references estook.local (id) on delete cascade,
  cuenta_id        uuid         not null references estook.cuenta (id) on delete cascade,
  persona_id       uuid         not null references estook.persona (id) on delete restrict,
  -- Lo que hay que cobrar en la puerta, en céntimos. Cero si ya estaba pagado.
  importe          integer      not null,
  salio_en         timestamptz  not null,
  salio_por        uuid         not null references estook.persona (id) on delete restrict,

  -- Cobrado y entregado: cuándo, quién lo apuntó y cómo pagó.
  entregado_en     timestamptz,
  entregado_por    uuid         references estook.persona (id) on delete restrict,
  forma            text,
  -- En efectivo queda pendiente a su nombre hasta que la caja lo recibe (0145); lo demás, su cobro.
  pendiente_id     uuid         references estook.cobro_pendiente (id) on delete restrict,
  cobro_id         uuid         references estook.cobro (id) on delete restrict,

  -- No se ha podido entregar, y vuelve. Resuelto: la caja lo vuelve a sacar o lo anula.
  no_entregado_en  timestamptz,
  motivo           text,
  resuelto_en      timestamptz,
  -- Al final lo lleva otro.
  dejado_en        timestamptz,

  constraint reparto_importe_en_rango check (importe between 0 and 300000),
  constraint reparto_forma_conocida check (forma is null or forma in ('efectivo', 'tarjeta', 'bizum')),
  constraint reparto_entregado_entero check ((entregado_en is null) = (entregado_por is null)),
  constraint reparto_cobrado_al_entregar check (
    entregado_en is not null or (forma is null and pendiente_id is null and cobro_id is null)
  ),
  constraint reparto_motivo_conocido check (
    motivo is null or motivo in ('no_contesta', 'direccion_mal', 'no_lo_quiere', 'no_puede_pagar')
  ),
  constraint reparto_no_entregado_con_motivo check ((no_entregado_en is null) = (motivo is null)),
  constraint reparto_resuelto_si_volvio check (resuelto_en is null or no_entregado_en is not null),
  constraint reparto_acaba_de_una_manera check (
    (entregado_en is not null)::integer + (no_entregado_en is not null)::integer
      + (dejado_en is not null)::integer <= 1
  )
);

comment on table estook.pedido_en_reparto is
  'Quién lleva cada pedido a domicilio (0255): cuándo salió, cuándo lo entregó y cómo pagó, o por qué volvió. Uno en marcha por pedido.';

-- **Lo lleva uno solo**: dos que lo cogen a la vez, gana el primero. Y lo entregado no se vuelve a coger.
create unique index reparto_uno_por_pedido on estook.pedido_en_reparto (cuenta_id)
  where dejado_en is null and no_entregado_en is null;
create index reparto_por_salida on estook.pedido_en_reparto (salida_id);
create index reparto_por_cuenta on estook.pedido_en_reparto (cuenta_id, salio_en desc);
create index reparto_por_pendiente on estook.pedido_en_reparto (pendiente_id) where pendiente_id is not null;

-- ═══ Quién lo ve y quién lo escribe ═════════════════════════════════════════════

do $$
declare
  la_tabla text;
begin
  foreach la_tabla in array array['salida_de_reparto', 'cambio_del_reparto', 'pedido_en_reparto']
  loop
    execute format('alter table estook.%I enable row level security', la_tabla);
    execute format('revoke all on estook.%I from public', la_tabla);
    -- Lo ven quienes llevan el servicio de su local, como el pedido. Lo escribe solo el servidor, en sus
    -- comandos: la caja apunta lo de otra persona, y lo de cada uno no se cambia por fuera.
    execute format(
      'create policy %I on estook.%I for select using ((select estook.es_el_sistema()) or estook.lleva_el_servicio(local_id))',
      la_tabla || '_lectura', la_tabla
    );
    execute format(
      'create policy %I on estook.%I for insert with check (estook.es_el_sistema())',
      la_tabla || '_alta', la_tabla
    );
    execute format(
      'create policy %I on estook.%I for update using (estook.es_el_sistema()) with check (estook.es_el_sistema())',
      la_tabla || '_cambio', la_tabla
    );
  end loop;
end;
$$;

-- Los permisos, tabla a tabla y con su nombre: así los lee la prueba que los compara (0089).
grant select, insert, update on estook.salida_de_reparto to estook_api;
grant select, insert, update on estook.cambio_del_reparto to estook_api;
grant select, insert, update on estook.pedido_en_reparto to estook_api;

-- ═══ 5 · El ticket de la bolsa ══════════════════════════════════════════════════

create table facturacion.ticket_del_reparto (
  documento_id  uuid         primary key references facturacion.documento (id),
  cuenta_id     uuid         not null unique references estook.cuenta (id) on delete restrict,
  en            timestamptz  not null
);

comment on table facturacion.ticket_del_reparto is
  'De qué pedido a domicilio es un ticket que sale antes de cobrarse (0255): va en la bolsa, y el cobro se le une después. Uno por pedido. Solo se inserta.';

create trigger ticket_del_reparto_solo_se_inserta before update or delete on facturacion.ticket_del_reparto
  for each row execute function facturacion.solo_se_inserta();
create trigger ticket_del_reparto_no_se_vacia before truncate on facturacion.ticket_del_reparto
  for each statement execute function facturacion.solo_se_inserta();

alter table facturacion.ticket_del_reparto enable row level security;
revoke all on facturacion.ticket_del_reparto from public;
grant select on facturacion.ticket_del_reparto to estook_api;

create policy ticket_del_reparto_lo_ve_quien_ve_el_documento on facturacion.ticket_del_reparto
  for select using (exists (select 1 from facturacion.documento d where d.id = documento_id));

create function facturacion.apuntar_el_ticket_del_reparto(
  p_documento  uuid,
  p_cuenta     uuid,
  p_en         timestamptz
)
returns void
language plpgsql
volatile
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
declare
  el_local   uuid;
  el_origen  text;
  el_tipo    text;
begin
  select d.local_id, d.origen, d.tipo into el_local, el_origen, el_tipo
    from facturacion.documento d where d.id = p_documento;
  if el_local is null
     or not exists (select 1 from estook.cuenta c
                     where c.id = p_cuenta and c.local_id = el_local and c.tipo = 'para_llevar') then
    raise exception 'no_existe' using errcode = 'P0001';
  end if;
  if not (estook.es_el_sistema() or estook.puede_editar('accion.cobrar', el_local)) then
    raise exception 'sin_permiso' using errcode = 'P0001';
  end if;
  if el_origen <> 'cobro' or el_tipo <> 'F2'
     or exists (select 1 from estook.cobro c where c.documento_id = p_documento) then
    raise exception 'faltan_datos' using errcode = 'P0001';
  end if;
  insert into facturacion.ticket_del_reparto (documento_id, cuenta_id, en)
  values (p_documento, p_cuenta, p_en);
end;
$$;

comment on function facturacion.apuntar_el_ticket_del_reparto(uuid, uuid, timestamptz) is
  'Une un ticket sin cobrar a su pedido a domicilio, al salir (0255). Uno por pedido.';

revoke all on function facturacion.apuntar_el_ticket_del_reparto(uuid, uuid, timestamptz) from public;
grant execute on function facturacion.apuntar_el_ticket_del_reparto(uuid, uuid, timestamptz) to estook_api;

-- ═══ 6 · La llave del reparto ═══════════════════════════════════════════════════

alter table estook.turno_del_operador
  add column solo_reparto boolean not null default false,
  drop constraint turno_motivo_conocido,
  add constraint turno_motivo_conocido check (
    por_que_acabo is null
    or por_que_acabo in ('bloqueo', 'otro_operador', 'salir', 'desvinculado', 'reparto')
  );

comment on column estook.turno_del_operador.solo_reparto is
  'El turno que se da al móvil al salir a repartir (0255): solo sirve para sus entregas. Lo demás sigue pidiendo el PIN.';

-- La de la 0199, entera, con si el turno es solo del reparto.
drop function estook.turno_activo(text, text);
create function estook.turno_activo(p_huella_turno text, p_huella_llave text)
 RETURNS TABLE(sesion_id uuid, persona_id uuid, organizacion_id uuid, local_id uuid, doble_factor_superado boolean, debe_cambiar_clave boolean, es_demostracion boolean, para_admin boolean, terminal_id uuid, funcion text, es_personal boolean, local_cerrado boolean, local_sirve_hasta timestamp with time zone, solo_reparto boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
AS $function$
#variable_conflict use_column
begin
  return query
    select o.id, o.persona_id, l.organizacion_id, o.local_id, true, false, false, false,
           t.id, t.funcion, t.persona_id is not null,
           not l.activo, estook.hasta_cuando_sirve(l.id), o.solo_reparto
      from estook.turno_del_operador o
      join estook.terminal t
        on t.id = o.terminal_id and t.huella = p_huella_llave and t.retirado_en is null
      -- También el de un local cerrado: qué se le deja lo dice la API (lo cobrado sin internet entra).
      join estook.local l on l.id = o.local_id
      join estook.persona p on p.id = o.persona_id and p.activa
     where o.huella = p_huella_turno
       and o.hasta is null
       -- Un turno no pasa de un servicio largo: al día siguiente se vuelve a teclear.
       -- En uno cerrado vale el que había, para subir lo cobrado sin internet (se admite un mes).
       and o.desde > now() - case when l.activo then interval '16 hours' else interval '31 days' end
       and (t.persona_id is null or t.persona_id = o.persona_id);
end
$function$;

revoke all on function estook.turno_activo(text, text) from public;
grant execute on function estook.turno_activo(text, text) to estook_api;

-- ═══ 7 · La pantalla del PIN ════════════════════════════════════════════════════

-- La de la 0158, entera, sin lo del reparto: ese dinero va por la calle, y la caja lo recibe junto, de cada
-- persona. En la pantalla del PIN parecería que ya está para cobrar.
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
     and not exists (select 1 from estook.pedido_en_reparto r where r.pendiente_id = p.id)
   order by p.marcado_en
$$;

revoke all on function estook.los_cobros_pendientes_de_la_caja(uuid) from public;
grant execute on function estook.los_cobros_pendientes_de_la_caja(uuid) to estook_api;

-- ═══ 8 · Un pedido listo lo puede decir un camarero ═════════════════════════════

-- La de la 0125, entera. **Tachar plato a plato sigue siendo de la cocina.** Pero «Listo» y «Entregado» de un
-- pedido para llevar son de quien lo da, y a un camarero se lo negaba la base con la cocina en pantalla. Los
-- escribe el servidor en sus comandos, que piden el permiso de tomar nota, y queda a nombre de quien lo hizo.
create or replace function estook.lo_mandado_no_se_reescribe()
returns trigger
language plpgsql
set search_path = estook, public, pg_catalog, pg_temp
as $$
declare
  v_persona uuid := estook.persona_actual();
  -- Una persona o la pantalla del local: alguien que sirve, no una migración (0116).
  v_alguien boolean := estook.persona_actual() is not null or estook.pantalla_actual() is not null;
begin
  -- Lo quitado se queda como se quitó.
  if old.quitada_en is not null
     and (new.quitada_en, new.quitada_por, new.motivo_de_quitar, new.salio_en, new.nota, new.cantidad)
         is distinct from
         (old.quitada_en, old.quitada_por, old.motivo_de_quitar, old.salio_en, old.nota, old.cantidad) then
    raise exception 'linea_quitada: un plato quitado ya no se cambia'
      using errcode = 'P0001';
  end if;

  if old.mandada_en is not null then
    -- Lo que es, cuántos, a qué precio y a dónde va no cambia una vez en cocina.
    if (new.plato_id, new.menu_id, new.parte_de, new.nombre, new.cantidad, new.precio_centimos,
        new.destino, new.mandada_en)
       is distinct from
       (old.plato_id, old.menu_id, old.parte_de, old.nombre, old.cantidad, old.precio_centimos,
        old.destino, old.mandada_en) then
      raise exception 'linea_mandada: lo que ya está en cocina no se reescribe; se quita con motivo y se pide otra vez'
        using errcode = 'P0001';
    end if;
    -- Quitar lo que está en cocina pide motivo y el permiso de quitarlo, o la
    -- aprobación de quien lo tiene (0107).
    if old.quitada_en is null and new.quitada_en is not null then
      if new.motivo_de_quitar is null then
        raise exception 'falta_motivo: quitar lo que ya está en cocina pide un motivo'
          using errcode = 'P0001';
      end if;
      if v_alguien
         and not estook.puede_editar('accion.quitar_de_cocina', new.local_id)
         and not exists (
           select 1
             from estook.aprobacion a
            where a.id = new.aprobacion_id
              and a.local_id = new.local_id
              and a.operacion = 'quitar_de_cocina'
              and a.sobre in (new.id, new.parte_de)
              and a.pedida_por = v_persona
              and a.creada_en > now() - interval '2 minutes'
              and estook.nivel_de_permiso(a.aprobada_por, a.local_id, 'accion.quitar_de_cocina') = 'ver_y_editar'
         )
         -- **Un plato cambiado** (0132): lo quita la sala sin PIN, porque en su lugar va otro
         -- de verdad, ya en cocina, de la misma mesa y que dice qué cambió.
         and not (
           new.cambiada_por is not null
           and estook.puede_editar('accion.tomar_nota', new.local_id)
           and exists (
             select 1
               from estook.linea_de_cuenta x
              where x.id = new.cambiada_por
                and x.cuenta_id = new.cuenta_id
                and x.mandada_en is not null
                and x.quitada_en is null
                and x.cambio_de is not null
           )
         ) then
        raise exception 'sin_permiso: quitar lo que ya está en cocina lo aprueba un jefe'
          using errcode = '42501';
      end if;
    end if;
  elsif new.mandada_en is null
        and (new.salio_en is not null or new.vuelve_en is not null) then
    raise exception 'linea_sin_mandar: no se tacha lo que no ha llegado a cocina'
      using errcode = 'P0001';
  end if;

  -- Tachar y destachar es de la cocina. La sala lo destacha al devolverlo («VUELVE»), y
  -- marca lo servido si el local lo deja (0132).
  if v_alguien
     -- Dar por listo o entregar un pedido entero para llevar lo escribe el servidor, con su nombre (0255).
     and not estook.es_el_sistema()
     and new.salio_en is distinct from old.salio_en
     and not estook.puede_editar('accion.cocinar', new.local_id)
     and not (
       new.salio_en is null
       and new.vuelve_en is distinct from old.vuelve_en
       and estook.puede_editar('accion.tomar_nota', new.local_id)
     )
     -- **La sala marca lo servido** (0132) si el local lo deja, o si eso solo sale en papel, y lo de
     -- la barra siempre (0153); y desmarca lo que marcó ella. Lo que tacha la cocina, solo ella.
     and not (
       estook.puede_editar('accion.tomar_nota', new.local_id)
       and (
         (new.salio_en is not null and new.servida_en_sala
          and exists (
            select 1 from estook.local l
             where l.id = new.local_id
               and (l.camareros_marcan_servido
                    or (new.destino = 'cocina' and l.cocina_sale_en = 'papel')
                    -- Lo de la barra lo lleva el camarero: lo marca siempre la sala (0153).
                    or new.destino = 'barra')
          ))
         or (new.salio_en is null and old.servida_en_sala and not new.servida_en_sala)
       )
     ) then
    raise exception 'sin_permiso: tachar lo que sale es de la cocina'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

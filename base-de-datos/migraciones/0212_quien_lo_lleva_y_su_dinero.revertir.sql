-- Vuelta atrás de la 0212. **Se pierden** quién llevó cada pedido, con cuánto cambio salió y cuándo entregó.
-- Los tickets, los cobros y los movimientos de caja se quedan: son de la caja y de Hacienda. **Un pedido que
-- esté en la calle al volver atrás** se queda con su ticket hecho y sin cobrar: primero se cierran todos.

-- La de la 0158, tal cual.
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

-- La de la 0199, tal cual.
drop function estook.turno_activo(text, text);
create function estook.turno_activo(p_huella_turno text, p_huella_llave text)
 RETURNS TABLE(sesion_id uuid, persona_id uuid, organizacion_id uuid, local_id uuid, doble_factor_superado boolean, debe_cambiar_clave boolean, es_demostracion boolean, para_admin boolean, terminal_id uuid, funcion text, es_personal boolean, local_cerrado boolean, local_sirve_hasta timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
AS $function$
#variable_conflict use_column
begin
  return query
    select o.id, o.persona_id, l.organizacion_id, o.local_id, true, false, false, false,
           t.id, t.funcion, t.persona_id is not null,
           not l.activo, estook.hasta_cuando_sirve(l.id)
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

-- Los turnos del reparto se acaban: sin la columna valdrían para todo.
update estook.turno_del_operador set hasta = now(), por_que_acabo = 'reparto'
 where solo_reparto and hasta is null;
alter table estook.turno_del_operador drop constraint turno_motivo_conocido;
update estook.turno_del_operador set por_que_acabo = 'salir' where por_que_acabo = 'reparto';
alter table estook.turno_del_operador
  add constraint turno_motivo_conocido check (
    por_que_acabo is null
    or por_que_acabo in ('bloqueo', 'otro_operador', 'salir', 'desvinculado')
  ),
  drop column solo_reparto;

drop function facturacion.apuntar_el_ticket_del_reparto(uuid, uuid, timestamptz);
drop table facturacion.ticket_del_reparto;
drop table estook.pedido_en_reparto;
drop table estook.cambio_del_reparto;
drop table estook.salida_de_reparto;

alter table estook.ajustes_del_tpv drop column apuntar_el_reparto;

-- La regla de tachar, la de la 0125.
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

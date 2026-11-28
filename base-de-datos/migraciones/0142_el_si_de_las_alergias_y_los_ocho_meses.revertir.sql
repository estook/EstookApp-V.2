-- Deshace la 0142: fuera el sí de las alergias guardado, y las reservas vuelven a pedir siempre teléfono.
--
-- **Para si ya se ha usado**: con reservas a las que el reloj ya les quitó los datos, volver a pedir el
-- teléfono no se puede (ya no está). Se mira antes y no se toca nada.

do $$
begin
  if exists (select 1 from estook.reserva where datos_borrados_en is not null) then
    raise exception 'Hay reservas sin los datos de la persona (los quitó el reloj a los ocho meses): revertir la 0142 no puede devolverles el teléfono. Míralo antes.'
      using errcode = '23514';
  end if;
end;
$$;

-- ═══ B · Las reservas ══════════════════════════════════════════════════════════

-- La de la 0135, tal cual.
create or replace function estook.el_cliente_de_la_reserva()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  v_id uuid;
begin
  -- Se acaba de borrar a su cliente (el derecho de supresión): la reserva se queda sin él.
  if tg_op = 'UPDATE' and new.cliente_id is null and old.cliente_id is not null then
    return new;
  end if;
  -- Cambiar la hora o cuántos son con el mismo teléfono no cambia de cliente.
  if tg_op = 'UPDATE' and new.telefono = old.telefono and new.cliente_id is not null then
    return new;
  end if;
  insert into estook.cliente_del_local (organizacion_id, local_id, cifras, telefono, nombre)
  values (new.organizacion_id, new.local_id,
          right(regexp_replace(new.telefono, '\D', '', 'g'), 9), new.telefono, new.nombre)
  on conflict (local_id, cifras) do update
     set telefono = excluded.telefono, nombre = excluded.nombre
  returning id into v_id;
  new.cliente_id := v_id;
  return new;
end;
$$;

alter table estook.reserva
  drop constraint reserva_sin_telefono_solo_borrada,
  alter column telefono set not null,
  drop column datos_borrados_en;

-- ═══ A · El sí de las alergias ═════════════════════════════════════════════════

drop trigger cliente_del_local_el_si_de_las_alergias on estook.cliente_del_local;
drop function estook.el_si_de_las_alergias();

alter table estook.cliente_del_local
  drop constraint cliente_alergias_con_su_si,
  drop column alergias_si_por,
  drop column alergias_si_en;

-- 0142 · El sí de las alergias, guardado, y lo de los clientes a los ocho meses (la Auditoría 3, M5 y la
-- mejora 4; Richi, 27-nov: «borrar los clientes que no vuelven a los 8 meses»)
--
--   A · **El sí del cliente a guardar sus alergias, demostrable** (RGPD, art. 7.1; son datos de salud,
--       art. 9): cuándo se le preguntó y quién lo apuntó. Lo pone la base al guardar las primeras
--       alergias y lo quita al quitarlas todas: no depende de que el código se acuerde.
--   B · **Las reservas de hace más de ocho meses, sin datos de la persona**: se quedan para contar
--       (cuántos vinieron, a qué hora, en qué mesa) sin su nombre, su teléfono, su correo ni su nota.
--       Lo hace el reloj (`limpiarLoDeLasReservas`), como el sistema. La ficha del cliente que lleva
--       ocho meses sin reservar se borra entera (antes, a los dos años).
--
-- Lo de antes que ya tenía alergias se queda con la fecha de su último cambio y sin quién: es lo único
-- que se sabe, y no se inventa.

-- ═══ A · El sí de las alergias ═════════════════════════════════════════════════

alter table estook.cliente_del_local
  add column alergias_si_en   timestamptz,
  add column alergias_si_por  uuid  references estook.persona (id) on delete set null;

update estook.cliente_del_local
   set alergias_si_en = actualizado_en
 where alergenos <> '{}' and alergias_si_en is null;

alter table estook.cliente_del_local
  add constraint cliente_alergias_con_su_si check ((alergenos = '{}') = (alergias_si_en is null));

comment on column estook.cliente_del_local.alergias_si_en is
  '0142 (M5): cuándo dijo que sí el cliente a guardar sus alergias (RGPD, art. 7.1). Lo pone la base al guardar las primeras y lo quita al quitarlas todas.';
comment on column estook.cliente_del_local.alergias_si_por is
  '0142 (M5): quién lo apuntó, después de preguntárselo. Nulo en lo de antes de la 0142.';

create function estook.el_si_de_las_alergias()
returns trigger
language plpgsql
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if new.alergenos = '{}' then
    new.alergias_si_en := null;
    new.alergias_si_por := null;
  elsif tg_op = 'INSERT' or old.alergenos = '{}' then
    new.alergias_si_en := now();
    new.alergias_si_por := nullif(current_setting('estook.persona_id', true), '')::uuid;
  else
    -- Añadir o quitar una alergia no es otro sí: se queda el de la primera vez.
    new.alergias_si_en := old.alergias_si_en;
    new.alergias_si_por := old.alergias_si_por;
  end if;
  return new;
end;
$$;

comment on function estook.el_si_de_las_alergias() is
  '0142 (M5): apunta cuándo y quién guardó las primeras alergias de un cliente, y lo quita al quitarlas todas.';

create trigger cliente_del_local_el_si_de_las_alergias
  before insert or update of alergenos on estook.cliente_del_local
  for each row execute function estook.el_si_de_las_alergias();

-- ═══ B · Las reservas viejas, sin datos de la persona ══════════════════════════

alter table estook.reserva
  add column datos_borrados_en  timestamptz,
  alter column telefono drop not null,
  add constraint reserva_sin_telefono_solo_borrada check (telefono is not null or datos_borrados_en is not null);

comment on column estook.reserva.datos_borrados_en is
  '0142: a los ocho meses, el reloj le quita el nombre (queda «Cliente»), el teléfono, el correo y la nota. La reserva se queda para contar.';

-- La de la 0135, entera, y una cosa más: una reserva que se queda sin teléfono (el reloj, a los ocho
-- meses) no busca cliente.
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
  -- 0142: sin teléfono (sus datos, borrados a los ocho meses), no hay cliente que buscar.
  if new.telefono is null then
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

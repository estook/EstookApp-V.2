-- Deshace la 0183: la caja de centro vuelve a ser la que lo dice, con la función de la 0098.

create or replace function estook.los_pin_del_centro(p_terminal uuid)
returns table (
  persona_id       uuid,
  nombre           text,
  apellidos        text,
  huella           text,
  bloqueado_hasta  timestamptz,
  dentro_desde     timestamptz,
  pausa_desde      timestamptz
)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
#variable_conflict use_column
begin
  if not exists (
    select 1 from estook.terminal t
     where t.id = p_terminal and t.funcion = 'caja' and t.retirado_en is null
       and t.centro_en is not null
  ) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  return query
  select p.id, p.nombre, p.apellidos, n.huella, n.bloqueado_hasta,
         (select max(f.entro_en) from estook.fichaje f
           where f.persona_id = p.id and f.salio_en is null),
         (select max(pa.empezo_en) from estook.pausa pa
           where pa.persona_id = p.id and pa.acabo_en is null)
    from estook.terminal t
    join estook.pin n on n.local_id = t.local_id
    join estook.persona p on p.id = n.persona_id and p.activa
   where t.id = p_terminal
   order by p.nombre, p.id;
end;
$$;

comment on function estook.los_pin_del_centro(uuid) is
  'Las huellas de los PIN del local de esa caja, para comprobarlos sin internet (0124). Solo para una caja que hace de centro; solo la ejecuta estook_api, después de mirar la llave.';

drop index estook.terminal_un_solo_centro;

alter table estook.terminal
  drop column centro_permitido_por,
  drop column centro_permitido_en;

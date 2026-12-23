-- 0183 · La caja de centro, con permiso (decisión 0211; maqueta aprobada por Richi el 23-dic)
--
-- **La caja de centro guarda los PIN del equipo, cifrados**, para comprobarlos sin internet (0124).
-- Hasta aquí los recibía cualquier caja que dijera en su latido dónde escucha. Desde aquí, **la que un
-- encargado ha permitido** en Ajustes del TPV › Aparatos, una sola vez; y **solo hay una por local**.
--
-- **La que ya hace de centro en cada local lo sigue siendo**, sin tocar nada: la última que dijo dónde
-- escucha, que es la que ya usaban los demás aparatos.

alter table estook.terminal
  add column centro_permitido_en timestamptz,
  add column centro_permitido_por uuid references estook.persona (id) on delete set null;

comment on column estook.terminal.centro_permitido_en is
  'Desde cuándo esta caja es la de centro (0211): solo ella recibe los PIN del equipo. Nula: no lo es, o lo pide.';
comment on column estook.terminal.centro_permitido_por is
  'Quién lo permitió (0211). Nula en la que ya lo era antes de pedir permiso.';

update estook.terminal t
   set centro_permitido_en = now()
  from (
    select distinct on (local_id) id
      from estook.terminal
     where funcion = 'caja' and retirado_en is null and centro_en is not null
     order by local_id, centro_visto_en desc nulls last, id
  ) la_de_cada_local
 where t.id = la_de_cada_local.id;

create unique index terminal_un_solo_centro on estook.terminal (local_id)
  where centro_permitido_en is not null and retirado_en is null;

-- La función de la 0098, con el permiso.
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
       and t.centro_permitido_en is not null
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
  'Las huellas de los PIN del local de esa caja, para comprobarlos sin internet (0124). Solo para la caja de centro que ha permitido un encargado (0211); solo la ejecuta estook_api, después de mirar la llave.';

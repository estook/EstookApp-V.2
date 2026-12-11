-- Deshace la 0159 · Las impresoras de todas las marcas (decisión 0179).

drop function estook.apuntar_la_direccion_nueva(uuid, uuid, text, timestamptz);

-- Las funciones de la caja, como las dejaron la 0156, la 0093 y la 0097 (copiadas enteras).
drop function estook.la_cola_de_la_caja(uuid, timestamptz);

create function estook.la_cola_de_la_caja(p_terminal uuid, p_ahora timestamptz)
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

drop function estook.las_impresoras_de_la_caja(uuid);

create function estook.las_impresoras_de_la_caja(p_terminal uuid)
returns table (impresora_id uuid, impresora text, direccion text)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
#variable_conflict use_column
begin
  if not estook.es_una_caja_viva(p_terminal) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  return query
  select i.id, i.nombre, i.direccion
    from estook.impresora i
   where i.terminal_id = p_terminal and i.retirada_en is null
   order by i.creada_en;
end;
$$;

comment on function estook.las_impresoras_de_la_caja(uuid) is
  'Las impresoras que imprime esa caja, con su dirección (0119). Solo la ejecuta estook_api, después de mirar la llave.';

revoke all on function estook.las_impresoras_de_la_caja(uuid) from public;
grant execute on function estook.las_impresoras_de_la_caja(uuid) to estook_api;

drop function estook.las_impresoras_del_centro(uuid);

create function estook.las_impresoras_del_centro(p_terminal uuid)
returns table (direccion text, ancho_mm smallint, imprime text[])
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
#variable_conflict use_column
begin
  if not estook.es_una_caja_viva(p_terminal) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  return query
  select i.direccion, i.ancho_mm, i.imprime
    from estook.impresora i
   where i.terminal_id = p_terminal and i.retirada_en is null
   order by i.creada_en;
end;
$$;

comment on function estook.las_impresoras_del_centro(uuid) is
  'Las impresoras de esa caja con su dirección, ancho y qué imprimen, para imprimir sin internet (0123). Solo la ejecuta estook_api, después de mirar la llave.';

revoke all on function estook.las_impresoras_del_centro(uuid) from public;
grant execute on function estook.las_impresoras_del_centro(uuid) to estook_api;

-- El papel de 76 mm no existía: pasa a 80, el más cercano.
update estook.impresora set ancho_mm = 80 where ancho_mm = 76;
alter table estook.impresora drop constraint impresora_ancho_conocido;
alter table estook.impresora
  add constraint impresora_ancho_conocido check (ancho_mm in (58, 80));

-- Los cajones sueltos no existían: se retiran.
update estook.impresora set retirada_en = now() where clase = 'cajon' and retirada_en is null;

alter table estook.impresora
  drop constraint impresora_como_con_medida,
  drop constraint impresora_un_cajon_no_imprime,
  drop constraint impresora_clase_conocida,
  drop constraint impresora_camino_conocido,
  drop column direccion_cambiada_en,
  drop column como,
  drop column clase,
  drop column camino;

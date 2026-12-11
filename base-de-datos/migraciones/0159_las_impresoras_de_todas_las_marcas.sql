-- 0159 · Las impresoras de todas las marcas (decisión 0179, la caja para Windows 1.10.0)
--
-- Richi, 10-dic: «es importantísimo que funcionemos con todas las impresoras y cajas registradoras
-- que hay… que siempre se reconozcan y no se pierdan». Hasta ahora una impresora era una dirección
-- de la red que hablaba ESC/POS. Ahora cada una dice:
--
--   1. **Por dónde va** (`camino`): la red; USB directo; una cola de Windows (con el controlador de
--      su marca, o una de oficina); el puerto serie (también Bluetooth y los cajones USB); OPOS (el
--      cajón de un TPV todo en uno). Y, para Estook TPV en Android (T8), la incorporada, USB y
--      Bluetooth: previstos ya, para no volver a tocar la tabla.
--   2. **Qué es** (`clase`): una impresora, o un cajón suelto (USB, serie u OPOS), que no imprime.
--   3. **Cómo se le habla** (`como`): el idioma (ESC/POS, Star Line, Star Graphic o el controlador),
--      si va en letra o como imagen, su tabla de letras, cómo se abre su cajón y si tiene sensor, y
--      **su huella** (la MAC, o el USB por su fabricante, modelo y número de serie) para reconocerla
--      aunque cambie de dirección. Lo lee y lo escribe la caja; la pantalla no lo enseña (Anexo 6.8).
--   4. **El papel de 76 mm**, el de las impresoras de impacto de cocina.
--   5. **Cuándo cambió de dirección** (`direccion_cambiada_en`): la caja la volvió a encontrar por su
--      huella y lo dice Ajustes.
--
-- Lo de antes sigue igual: toda impresora dada de alta es de la red, ESC/POS y en letra, que es lo
-- que era. Las funciones de la caja se copian enteras de la 0156, la 0093 y la 0097, con lo nuevo.

-- ── 1 · La impresora ──────────────────────────────────────────────────────────────

alter table estook.impresora
  add column camino                 text         not null default 'red',
  add column clase                  text         not null default 'impresora',
  add column como                   jsonb        not null default '{}'::jsonb,
  add column direccion_cambiada_en  timestamptz,
  add constraint impresora_camino_conocido check (
    camino in ('red', 'usb', 'windows', 'serie', 'opos', 'integrada', 'bluetooth')
  ),
  add constraint impresora_clase_conocida check (clase in ('impresora', 'cajon')),
  add constraint impresora_un_cajon_no_imprime check (
    clase = 'impresora' or (imprime = '{}'::text[] and tiene_cajon)
  ),
  add constraint impresora_como_con_medida check (
    jsonb_typeof(como) = 'object' and pg_column_size(como) <= 4000
  );

alter table estook.impresora drop constraint impresora_ancho_conocido;
alter table estook.impresora
  add constraint impresora_ancho_conocido check (ancho_mm in (58, 76, 80));

comment on column estook.impresora.camino is
  'Por dónde va (0179): red, usb (directo), windows (una cola de Windows), serie (también Bluetooth y los cajones USB), opos (el cajón de un TPV todo en uno); integrada y bluetooth, para Android (T8).';
comment on column estook.impresora.clase is
  'Una impresora, o un cajón suelto que no imprime (0179).';
comment on column estook.impresora.como is
  'Cómo se le habla (0179): idioma, letras, tabla, el cajón (patilla y sensor) y su huella (MAC o USB). Lo escribe y lo lee la caja que la imprime.';
comment on column estook.impresora.direccion_cambiada_en is
  'La última vez que la caja la encontró en otra dirección por su huella (0179).';

-- ── 2 · Lo que imprime la caja, con cómo se le habla ─────────────────────────────

-- **La de la 0156, entera**, con el camino y el «cómo» de la impresora y de su reserva.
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
  creado_en           timestamptz,
  camino              text,
  como                jsonb,
  reserva_camino      text,
  reserva_como        jsonb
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
         r.id, r.direccion, r.ancho_mm, d.creado_en, i.camino, i.como, r.camino, r.como
    from dados d
    join estook.impresora i on i.id = d.impresora_id
    left join estook.impresora r
      on r.id = i.reserva_id and r.terminal_id = p_terminal and r.retirada_en is null
   order by d.creado_en;
end;
$$;
comment on function estook.la_cola_de_la_caja(uuid, timestamptz) is
  'Lo que tiene que imprimir esa caja (0119), en orden, con la dirección de sus impresoras y cómo se les habla (0179). Lo marca entregado. El cajón que lleva más de 20 s sin salir ya no se abre (0170). Solo la ejecuta estook_api, después de mirar la llave.';

revoke all on function estook.la_cola_de_la_caja(uuid, timestamptz) from public;
grant execute on function estook.la_cola_de_la_caja(uuid, timestamptz) to estook_api;

-- **La de la 0093, entera**, con el camino, el «cómo», el ancho y el cajón.
drop function estook.las_impresoras_de_la_caja(uuid);

create function estook.las_impresoras_de_la_caja(p_terminal uuid)
returns table (
  impresora_id  uuid,
  impresora     text,
  direccion     text,
  camino        text,
  como          jsonb,
  ancho_mm      smallint,
  tiene_cajon   boolean,
  clase         text
)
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
  select i.id, i.nombre, i.direccion, i.camino, i.como, i.ancho_mm, i.tiene_cajon, i.clase
    from estook.impresora i
   where i.terminal_id = p_terminal and i.retirada_en is null
   order by i.creada_en;
end;
$$;
comment on function estook.las_impresoras_de_la_caja(uuid) is
  'Las impresoras y cajones que maneja esa caja, con su dirección y cómo se les habla (0119, 0179). Solo la ejecuta estook_api, después de mirar la llave.';

revoke all on function estook.las_impresoras_de_la_caja(uuid) from public;
grant execute on function estook.las_impresoras_de_la_caja(uuid) to estook_api;

-- **La de la 0097, entera**, con el camino, el «cómo» y el cajón: sin internet se imprime y se abre
-- igual, también el cajón suelto.
drop function estook.las_impresoras_del_centro(uuid);

create function estook.las_impresoras_del_centro(p_terminal uuid)
returns table (
  direccion    text,
  ancho_mm     smallint,
  imprime      text[],
  camino       text,
  como         jsonb,
  tiene_cajon  boolean
)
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
  select i.direccion, i.ancho_mm, i.imprime, i.camino, i.como, i.tiene_cajon
    from estook.impresora i
   where i.terminal_id = p_terminal and i.retirada_en is null
   order by i.creada_en;
end;
$$;
comment on function estook.las_impresoras_del_centro(uuid) is
  'Las impresoras de esa caja con su dirección, ancho, qué imprimen y cómo se les habla, para imprimir sin internet (0123, 0179). Solo la ejecuta estook_api, después de mirar la llave.';

revoke all on function estook.las_impresoras_del_centro(uuid) from public;
grant execute on function estook.las_impresoras_del_centro(uuid) to estook_api;

-- ── 3 · La encontró en otra dirección ─────────────────────────────────────────────

-- **Si el router le cambia la dirección** (0179), la caja la busca por su huella y lo dice aquí. Solo
-- de una impresora suya y del mismo camino: una caja no se lleva la de otra.
create function estook.apuntar_la_direccion_nueva(
  p_terminal   uuid,
  p_impresora  uuid,
  p_direccion  text,
  p_ahora      timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  v_cambiado integer;
begin
  if not estook.es_una_caja_viva(p_terminal) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  if p_direccion is null or char_length(p_direccion) not between 3 and 120 then
    raise exception 'faltan_datos' using errcode = '22023';
  end if;
  update estook.impresora
     set direccion = p_direccion, direccion_cambiada_en = p_ahora
   where id = p_impresora and terminal_id = p_terminal and retirada_en is null
     and direccion is distinct from p_direccion;
  get diagnostics v_cambiado = row_count;
  return v_cambiado > 0;
end;
$$;
comment on function estook.apuntar_la_direccion_nueva(uuid, uuid, text, timestamptz) is
  'La caja encontró una de sus impresoras en otra dirección por su huella (0179). Solo la ejecuta estook_api, después de mirar la llave.';

revoke all on function estook.apuntar_la_direccion_nueva(uuid, uuid, text, timestamptz) from public;
grant execute on function estook.apuntar_la_direccion_nueva(uuid, uuid, text, timestamptz) to estook_api;

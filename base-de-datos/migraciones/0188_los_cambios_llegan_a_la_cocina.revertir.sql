-- Vuelta atrás de la 0188: sin lo de antes de cada cambio, y la función de la 0187, tal cual.

alter table estook.linea_de_cuenta
  drop constraint linea_cambios_es_lista,
  drop column cambios;

alter table estook.cuenta
  drop constraint cuenta_cambios_es_lista,
  drop column cambios;

-- Lo que ya lleve más de 20 intentos se queda en 20: la regla de antes no admitía más.
update estook.trabajo_de_impresion set intentos = 20 where intentos > 20;
alter table estook.trabajo_de_impresion
  drop constraint trabajo_intentos_con_medida,
  add constraint trabajo_intentos_con_medida check (intentos between 0 and 20);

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

  -- **La comanda no se da por perdida a los cinco intentos** (0216): con la impresora apagada, cada
  -- comanda nueva vuelve a probar con todas, y los cinco se gastan en segundos. Se prueba durante tres
  -- horas, y mientras tanto la sala lo ve. Pasadas, ya no: la de anoche no sale por la mañana.
  update estook.trabajo_de_impresion t
     set estado = 'error', error = 'No salió en tres horas'
    from estook.impresora i
   where i.id = t.impresora_id and i.terminal_id = p_terminal
     and t.tipo = 'comanda' and t.estado in ('pendiente', 'entregado')
     and t.creado_en < p_ahora - interval '3 hours'
     and (t.estado = 'pendiente' or t.entregado_en < p_ahora - interval '1 minute');

  update estook.trabajo_de_impresion t
     set estado = 'error', error = 'No salió en cinco intentos'
    from estook.impresora i
   where i.id = t.impresora_id and i.terminal_id = p_terminal
     and t.tipo <> 'comanda' and t.estado in ('pendiente', 'entregado') and t.intentos >= 5
     and (t.estado = 'pendiente' or t.entregado_en < p_ahora - interval '1 minute');

  return query
  with dados as (
    update estook.trabajo_de_impresion t
       -- Sin pasar de lo que cabe: una comanda se prueba muchas veces.
       set estado = 'entregado', entregado_en = p_ahora,
           intentos = least(t.intentos + 1, 1000)::smallint
      from estook.impresora i
     where i.id = t.impresora_id and i.terminal_id = p_terminal and i.retirada_en is null
       and (t.estado = 'pendiente'
            or (t.estado = 'entregado' and t.entregado_en < p_ahora - interval '1 minute'))
       and t.id in (
         -- Hasta 50 **de cada impresora**: lo que espera la que está apagada no deja sin sitio a las demás.
         select y.id from (
           select x.id, row_number() over (partition by x.impresora_id order by x.creado_en) as puesto
             from estook.trabajo_de_impresion x
             join estook.impresora xi
               on xi.id = x.impresora_id and xi.terminal_id = p_terminal and xi.retirada_en is null
            where x.estado in ('pendiente', 'entregado')
         ) y
          where y.puesto <= 50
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

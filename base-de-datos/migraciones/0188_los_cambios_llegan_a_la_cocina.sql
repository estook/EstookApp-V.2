-- 0188 · Los cambios llegan a la cocina (decisión 0218, la A y la B de la 0217)
--
-- Lo que cambia después de mandar sale en papel y en la pantalla con **lo de antes tachado** y lo nuevo en
-- grande. La nota nueva pisaba a la de antes: aquí se guarda. Y **el cambio no sale antes que su plato**.
--
--   · `cambios`, en el plato y en la mesa: qué cambió, cómo estaba, cómo queda, cuándo y quién. Se escribe
--     solo si estaba mandado y por salir. Va con su plato y su mesa: el mismo plazo y la misma seguridad.
--   · La cola de la caja (la de la 0187, entera): si la comanda de una mesa se dio hace menos de un minuto y
--     no se sabe si salió, lo siguiente de esa mesa por esa impresora espera a que se sepa.

alter table estook.linea_de_cuenta
  add column cambios jsonb not null default '[]'::jsonb,
  add constraint linea_cambios_es_lista check (
    jsonb_typeof(cambios) = 'array' and jsonb_array_length(cambios) <= 50
  );

alter table estook.cuenta
  add column cambios jsonb not null default '[]'::jsonb,
  add constraint cuenta_cambios_es_lista check (
    jsonb_typeof(cambios) = 'array' and jsonb_array_length(cambios) <= 50
  );

comment on column estook.linea_de_cuenta.cambios is
  'Lo que cambió del plato ya mandado y por salir (0218): su nota y su pase, con lo de antes, para la cocina.';
comment on column estook.cuenta.cambios is
  'Lo que cambió de la mesa con algo por salir (0218): su sitio, su alergia y su nota para cocina, con lo de antes.';

-- **Los intentos de una comanda** (la 0187 los dejaba llegar a 1.000 y la tabla solo admitía 20): con una
-- impresora apagada, al intento 21 fallaba la cola entera y no imprimía ninguna, tampoco la de los tickets.
alter table estook.trabajo_de_impresion
  drop constraint trabajo_intentos_con_medida,
  add constraint trabajo_intentos_con_medida check (intentos between 0 and 1000);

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
              -- **El cambio no sale antes que su plato** (0218): si la comanda de esa mesa se dio hace
              -- nada y no se sabe si salió, la siguiente espera a que se sepa (un minuto como mucho).
              and not (x.tipo = 'comanda' and x.cuenta_id is not null and exists (
                select 1 from estook.trabajo_de_impresion a
                  join estook.cuenta c on c.id = a.cuenta_id
                 where a.impresora_id = x.impresora_id
                   -- Lo suyo, o lo de la mesa que se juntó a ella.
                   and (c.id = x.cuenta_id or c.unida_a = x.cuenta_id)
                   and a.tipo = 'comanda' and a.estado = 'entregado'
                   and a.entregado_en >= p_ahora - interval '1 minute'
                   and a.creado_en < x.creado_en
              ))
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

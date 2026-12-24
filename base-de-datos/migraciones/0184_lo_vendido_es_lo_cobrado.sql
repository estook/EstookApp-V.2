-- 0184 · Lo vendido es lo cobrado, también con descuento (la auditoría a fondo, parte 3; decisión 0212)
--
-- El Panel, Servicio, Negocio y Empleados leen lo vendido de estas dos funciones. Contaban el plato a su
-- precio de carta y entero, y la caja contaba lo que pagó el cliente. Desde aquí dicen también:
--
--   · `descuento`   lo que se le quitó a cada plato con el descuento de su cobro (0173).
--   · `cobradas`    cuántas de sus unidades se han cobrado: de «4 Cañas» con una pagada, una (0167).
--
-- Y el ticket que rechazó Hacienda y se volvió a hacer (Anexo 4.10) **sigue siendo una venta**: se mira el
-- que lo corrige. Desaparecía del Panel aunque el dinero estaba en la caja.
--
-- Ningún ticket ni factura cambia: solo se leen. La API de antes no conoce las dos columnas, y sigue igual.

create function facturacion.la_venta_sigue_en_pie(p_documento uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = facturacion, pg_catalog, pg_temp
as $$
declare
  este    uuid := p_documento;
  vueltas integer := 0;
begin
  while este is not null and vueltas < 20 loop
    if facturacion.sigue_en_pie(este) then
      return true;
    end if;
    este := (select h.nuevo_id from facturacion.rehecho h where h.original_id = este);
    vueltas := vueltas + 1;
  end loop;
  return false;
end;
$$;

comment on function facturacion.la_venta_sigue_en_pie(uuid) is
  'Si la venta de un ticket sigue valiendo: el ticket está en pie, o lo está el que lo corrige si Hacienda lo rechazó (0212).';
revoke all on function facturacion.la_venta_sigue_en_pie(uuid) from public;
grant execute on function facturacion.la_venta_sigue_en_pie(uuid) to estook_api;

-- **Lo devuelto sobre el documento que sustituye a un ticket** (0212): la factura que pidió el cliente, el
-- que corrige a un rechazado o el que corrige los datos. Sus líneas van en otro orden (los platos iguales
-- se juntan), y lo devuelto restaba dinero pero no se sabía de qué plato: ni «Por producto» ni el
-- almacén se enteraban. Se busca por el nombre y el tipo de la línea, y se reparte en orden entre los
-- platos de sus tickets: primero lo que se devolvió antes.
create function facturacion.lo_devuelto_de_lo_sustituido(p_local uuid, p_tickets uuid[])
returns table (
  rectificativa_id  uuid,
  motivo            text,
  cobro_id          uuid,
  linea_id          uuid,
  posicion          smallint,
  cantidad          integer,
  importe           integer
)
language plpgsql
stable
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
#variable_conflict use_column
begin
  -- Quien ve las ventas de ese local, o el sistema (al devolver, para el almacén).
  if not (estook.es_el_sistema() or estook.puede_ver('dato.ventas', p_local)) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  -- Casi nunca hay nada: lo primero es saberlo, por sus claves.
  if not exists (select 1 from facturacion.canje k where k.ticket_id = any (p_tickets))
     and not exists (select 1 from facturacion.rehecho h where h.original_id = any (p_tickets)) then
    return;
  end if;
  return query
  with recursive arriba (doc) as (
    select unnest(p_tickets)
    union
    select x.id
      from arriba a
     cross join lateral (
       select k.factura_id as id from facturacion.canje k where k.ticket_id = a.doc
       union all
       select h.nuevo_id from facturacion.rehecho h where h.original_id = a.doc
       union all
       select r.rectificativa_id from facturacion.rectificacion r
        where r.documento_id = a.doc and r.clase = 'datos'
     ) x
  ), devoluciones as materialized (
    select r.rectificativa_id, r.documento_id, r.motivo, r.lineas, r.en
      from arriba a
      join facturacion.rectificacion r on r.documento_id = a.doc and r.clase = 'devolucion'
     -- Lo devuelto sobre el mismo ticket ya se sabe de qué plato es: por su sitio.
     where not exists (select 1 from estook.cobro c where c.documento_id = a.doc)
       and facturacion.sigue_en_pie(r.rectificativa_id)
  ), abajo (doc, de) as (
    select distinct d.documento_id, d.documento_id from devoluciones d
    union
    select b.doc, x.id
      from abajo b
     cross join lateral (
       select k.ticket_id as id from facturacion.canje k where k.factura_id = b.de
       union all
       select h.original_id from facturacion.rehecho h where h.nuevo_id = b.de
       union all
       select r.documento_id from facturacion.rectificacion r
        where r.rectificativa_id = b.de and r.clase = 'datos'
     ) x
  ), tickets as materialized (
    select b.doc, c.id as cobro, c.cobrado_en, t.lineas
      from abajo b
      join estook.cobro c on c.documento_id = b.de and c.local_id = p_local
      join facturacion.documento t on t.id = c.documento_id
  ), familias as (
    -- La factura y la que corrige sus datos son de los mismos tickets: se reparten lo mismo.
    select t.doc, min(t.cobro::text) as familia from tickets t group by t.doc
  ), platos as (
    select f.familia, t.cobro, cl.linea_id, cl.posicion,
           concat_ws(' · ', x.l #>> '{menu,nombre}', x.l ->> 'nombre') as nombre, x.l ->> 'tipo' as tipo,
           (x.l ->> 'cantidad')::integer as unidades, t.cobrado_en
      from (select distinct on (cobro) * from tickets) t
      join familias f on f.doc = t.doc
      join estook.cobro_de_linea cl on cl.cobro_id = t.cobro and cl.posicion is not null
     cross join lateral (select t.lineas -> cl.posicion::integer as l) x
     where x.l is not null
  ), con_sitio as (
    select p.*,
           sum(p.unidades) over (partition by p.familia, p.nombre, p.tipo
                                 order by p.cobrado_en, p.cobro, p.posicion) as hasta,
           row_number() over (partition by p.familia, p.nombre, p.tipo
                              order by p.cobrado_en, p.cobro, p.posicion) as orden
      from platos p
  ), partes as (
    select f.familia, d.rectificativa_id, d.motivo,
           concat_ws(' · ', o.l #>> '{menu,nombre}', o.l ->> 'nombre') as nombre, o.l ->> 'tipo' as tipo,
           (e.x ->> 'cantidad')::integer as cuantas, (e.x ->> 'importe')::integer as dinero,
           sum((e.x ->> 'cantidad')::integer) over (
             partition by f.familia, concat_ws(' · ', o.l #>> '{menu,nombre}', o.l ->> 'nombre'), o.l ->> 'tipo'
             order by d.en, d.rectificativa_id, e.n) as hasta
      from devoluciones d
      join familias f on f.doc = d.documento_id
      join facturacion.documento fa on fa.id = d.documento_id
     cross join lateral jsonb_array_elements(d.lineas) with ordinality as e (x, n)
     cross join lateral (select fa.lineas -> (e.x ->> 'linea')::integer as l) o
  )
  select pa.rectificativa_id, pa.motivo, cs.cobro, cs.linea_id, cs.posicion,
         (least(cs.hasta, pa.hasta) - greatest(cs.hasta - cs.unidades, pa.hasta - pa.cuantas))::integer,
         round(pa.dinero::numeric
               * (least(cs.hasta, pa.hasta) - greatest(cs.hasta - cs.unidades, pa.hasta - pa.cuantas))
               / pa.cuantas)::integer
    from partes pa
    join con_sitio cs on cs.familia = pa.familia and cs.nombre = pa.nombre and cs.tipo = pa.tipo
   where pa.cuantas > 0
     and least(cs.hasta, pa.hasta) > greatest(cs.hasta - cs.unidades, pa.hasta - pa.cuantas)
  union all
  -- Lo devuelto solo en dinero («se cobró de más»), sin unidades: al primero de esos platos.
  select pa.rectificativa_id, pa.motivo, cs.cobro, cs.linea_id, cs.posicion, 0, pa.dinero
    from partes pa
    join con_sitio cs on cs.familia = pa.familia and cs.nombre = pa.nombre and cs.tipo = pa.tipo
                     and cs.orden = 1
   where pa.cuantas = 0;
end;
$$;

comment on function facturacion.lo_devuelto_de_lo_sustituido(uuid, uuid[]) is
  'De qué plato es lo devuelto sobre la factura (o la corrección) que sustituye a esos tickets (0212).';
revoke all on function facturacion.lo_devuelto_de_lo_sustituido(uuid, uuid[]) from public;
grant execute on function facturacion.lo_devuelto_de_lo_sustituido(uuid, uuid[]) to estook_api;

-- La de la 0181, entera, con las dos columnas nuevas.
drop function estook.las_lineas_vendidas(uuid, date, date);

CREATE FUNCTION estook.las_lineas_vendidas(p_local uuid, p_desde date, p_hasta date)
 RETURNS TABLE(linea_id uuid, cuenta_id uuid, plato_id uuid, menu_id uuid, parte_de uuid, nombre text, seccion text, destino text, cantidad integer, precio_centimos integer, pase smallint, pedida_en timestamp with time zone, mandada_en timestamp with time zone, marchado_en timestamp with time zone, salio_en timestamp with time zone, quitada_en timestamp with time zone, motivo_de_quitar text, cambiada boolean, estaba_hecho boolean, vuelve_en timestamp with time zone, motivo_de_vuelve text, camarero_id uuid, jornada date, hora integer, dia_de_semana integer, cobrada boolean, devueltas numeric, cobradas integer, descuento integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
 -- Con las fechas de cada vez: a la sexta llamada, la base se quedaba con un camino para «cualquier fecha» que
 -- lee el año entero, y pasaba de 0,4 a 10 segundos (lección 365).
 SET plan_cache_mode TO force_custom_plan
AS $function$
begin
  if not estook.puede_ver('dato.ventas', p_local) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  return query
    with el_local as (
      select l.zona_horaria, l.hora_de_corte from estook.local l where l.id = p_local
    ), cuentas as (
      select c.id, c.tipo, c.camarero_id, c.liberada_en,
             ((coalesce(c.liberada_en, c.abierta_en) at time zone el.zona_horaria)
               - el.hora_de_corte::interval)::date as jornada
        from estook.cuenta c, el_local el
       where c.local_id = p_local
         and c.anulada_en is null
         -- Juntada con otra: sus platos ya están en la otra.
         and c.unida_a is null
         -- Primero, por su índice, las de esos días con holgura; la jornada exacta, después (0181).
         and coalesce(c.liberada_en, c.anulada_en, c.abierta_en)
               >= (p_desde::timestamp at time zone 'UTC') - interval '2 days'
         and coalesce(c.liberada_en, c.anulada_en, c.abierta_en)
               < (p_hasta::timestamp at time zone 'UTC') + interval '3 days'
    ), lineas as materialized (
      select ld.*, cu.tipo as de_que, cu.camarero_id as de_quien, cu.jornada as de_cuando,
             cu.liberada_en as cuenta_liberada_en
        from estook.linea_de_cuenta ld
        join cuentas cu on cu.id = ld.cuenta_id
       where ld.local_id = p_local
         and cu.jornada between p_desde and p_hasta
    ), en_cobros as materialized (
      -- En qué cobros va cada plato. Desde la 0154 puede ir en varios (1 caña y luego 3).
      select cl.linea_id as linea, cl.posicion, co.documento_id as documento, co.id as cobro,
             coalesce(cl.cantidad, li.cantidad) as unidades, co.descuento
        from lineas li
        join estook.cobro_de_linea cl on cl.linea_id = li.id
        join estook.cobro co on co.id = cl.cobro_id
    ), a_partes as materialized (
      select pt.cuenta_id as cuenta, pt.documento_id as documento
        from (select distinct li.cuenta_id from lineas li) x
        join estook.cobro pt on pt.cuenta_id = x.cuenta_id
       where pt.parte is not null
    ), tickets as materialized (
      -- Si cada ticket sigue en pie, **una vez por ticket** y no por cada plato (0181).
      select d.documento, facturacion.la_venta_sigue_en_pie(d.documento) as en_pie
        from (select ec.documento from en_cobros ec union select ap.documento from a_partes ap) d
    ), pagados as (
      -- Y cuántas de sus unidades (0184): de «4 Cañas» con una pagada, una; y si se anula el ticket de
      -- otra, tres.
      select ec.linea, bool_or(tk.en_pie) as en_pie,
             coalesce(sum(ec.unidades) filter (where tk.en_pie), 0)::integer as unidades
        from en_cobros ec join tickets tk on tk.documento = ec.documento
       group by ec.linea
    ), pagadas_a_partes as (
      select distinct ap.cuenta
        from a_partes ap join tickets tk on tk.documento = ap.documento
       where tk.en_pie
    ), con_descuento as materialized (
      select distinct ec.cobro, ec.descuento
        from en_cobros ec join tickets tk on tk.documento = ec.documento
       where ec.descuento > 0 and tk.en_pie
    ), lo_de_cada_descuento as (
      -- **El descuento de cada cobro, entre sus platos** (0184): por lo que vale cada uno, y sumando de
      -- seguido, para que las partes den el descuento justo, sin un céntimo de más ni de menos.
      select x.linea, x.descuento, x.vale,
             sum(x.vale) over (partition by x.cobro order by x.linea) as hasta_aqui,
             sum(x.vale) over (partition by x.cobro) as todo
        from (select cl.linea_id as linea, cd.cobro, cd.descuento,
                     (ld.precio_centimos * coalesce(cl.cantidad, ld.cantidad))::numeric as vale
                from con_descuento cd
                join estook.cobro_de_linea cl on cl.cobro_id = cd.cobro
                join estook.linea_de_cuenta ld on ld.id = cl.linea_id) x
    ), rebajado as (
      select dd.linea,
             sum(round(dd.descuento * dd.hasta_aqui / dd.todo)
                 - round(dd.descuento * (dd.hasta_aqui - dd.vale) / dd.todo))::integer as cuanto
        from lo_de_cada_descuento dd
       where dd.todo > 0
       group by dd.linea
    ), devuelto as (
      -- Lo devuelto de cada plato: las devoluciones en pie de su ticket, que dicen su sitio en el
      -- ticket (0121). Lo de dentro de un menú va con su menú (lo reparte la API). Y lo devuelto sobre
      -- la factura que lo sustituye, que va en otro orden (0184).
      select u.linea, sum(u.cuantas) as cuantas
        from (
          select ec.linea, (x ->> 'cantidad')::numeric as cuantas
            from en_cobros ec
            join facturacion.rectificacion r on r.documento_id = ec.documento
            cross join lateral jsonb_array_elements(r.lineas) x
           where r.clase = 'devolucion'
             and facturacion.sigue_en_pie(r.rectificativa_id)
             and (x ->> 'linea')::integer = ec.posicion
          union all
          select ls.linea_id, ls.cantidad::numeric
            from facturacion.lo_devuelto_de_lo_sustituido(
                   p_local, (select array_agg(tk.documento) from tickets tk)) ls
        ) u
       group by u.linea
    )
    select ld.id, ld.cuenta_id, ld.plato_id, ld.menu_id, ld.parte_de, ld.nombre,
           coalesce(sc.nombre, case when ld.menu_id is not null then 'Menús' end),
           ld.destino, ld.cantidad, ld.precio_centimos, ld.pase,
           ld.pedida_en, ld.mandada_en, pa.marchado_en, ld.salio_en,
           ld.quitada_en, ld.motivo_de_quitar, ld.cambiada_por is not null, ld.estaba_hecho,
           ld.vuelve_en, ld.motivo_de_vuelve,
           ld.de_quien, ld.de_cuando,
           extract(hour from (ld.pedida_en at time zone el.zona_horaria))::integer,
           extract(isodow from (ld.pedida_en at time zone el.zona_horaria))::integer,
           -- Cobrada: algún cobro la lleva y su ticket no se anuló (un ticket anulado nunca debió
           -- existir); o la mesa, cobrada a partes iguales, ya está libre. Desde la 0161, **el
           -- reparto**: lo pagó el cliente a la plataforma, y la cuenta no está anulada.
           case
             when ld.de_que = 'reparto' then true
             when pg.linea is not null then pg.en_pie
             else ld.cuenta_liberada_en is not null and pp.cuenta is not null
           end,
           coalesce(dv.cuantas, 0),
           -- Sin cobros que digan platos (a partes iguales, o el reparto), la línea entera.
           case when pg.linea is null then ld.cantidad
                else least(ld.cantidad, pg.unidades) end,
           coalesce(rb.cuanto, 0)
      from lineas ld
      cross join el_local el
      left join estook.plato p on p.id = ld.plato_id
      left join estook.seccion_de_carta sc on sc.id = p.seccion_id
      left join estook.pase pa on pa.cuenta_id = ld.cuenta_id and pa.numero = ld.pase
      left join pagados pg on pg.linea = ld.id
      left join pagadas_a_partes pp on pp.cuenta = ld.cuenta_id
      left join devuelto dv on dv.linea = ld.id
      left join rebajado rb on rb.linea = ld.id;
end;
$function$;

revoke all on function estook.las_lineas_vendidas(uuid, date, date) from public;
grant execute on function estook.las_lineas_vendidas(uuid, date, date) to estook_api;

comment on function estook.las_lineas_vendidas(uuid, date, date) is
  'Los platos de las mesas de un local entre dos jornadas, quitados incluidos, para Información e Informes (0142); desde la 0144, si se cobraron y cuántos se devolvieron; desde la 0154, un plato una vez aunque se pague en varios cobros. Solo a quien ve las ventas de ese local; solo lee.';

-- La de la 0181, entera, mirando el ticket que corrige al rechazado.
CREATE OR REPLACE FUNCTION estook.las_mesas_del_servicio(p_local uuid, p_desde date, p_hasta date)
 RETURNS TABLE(cuenta_id uuid, tipo text, personas smallint, camarero_id uuid, abierta_en timestamp with time zone, liberada_en timestamp with time zone, anulada_en timestamp with time zone, motivo_de_anular text, jornada date, cobrada boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
 -- Con las fechas de cada vez: a la sexta llamada, la base se quedaba con un camino para «cualquier fecha» que
 -- lee el año entero, y pasaba de 0,4 a 10 segundos (lección 365).
 SET plan_cache_mode TO force_custom_plan
AS $function$
begin
  if not estook.puede_ver('dato.ventas', p_local) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  return query
    select c.id, c.tipo, c.personas, c.camarero_id, c.abierta_en, c.liberada_en, c.anulada_en,
           c.motivo_de_anular,
           ((coalesce(c.liberada_en, c.anulada_en, c.abierta_en) at time zone l.zona_horaria)
             - l.hora_de_corte::interval)::date as jornada,
           -- Cobrada: con algún cobro en pie que lleve platos; o, a partes iguales, ya libre. Desde la
           -- 0161, el reparto sin anular: lo pagó el cliente a la plataforma.
           (c.tipo = 'reparto' and c.anulada_en is null)
           or exists (select 1 from estook.cobro co
                       where co.cuenta_id = c.id and facturacion.la_venta_sigue_en_pie(co.documento_id)
                         and (c.liberada_en is not null
                              or exists (select 1 from estook.cobro_de_linea cl
                                          where cl.cobro_id = co.id)))
      from estook.cuenta c
      join estook.local l on l.id = c.local_id
     where c.local_id = p_local
       and c.unida_a is null
       -- Primero, por su índice, las de esos días con holgura; la jornada exacta, después (0181).
       and coalesce(c.liberada_en, c.anulada_en, c.abierta_en)
             >= (p_desde::timestamp at time zone 'UTC') - interval '2 days'
       and coalesce(c.liberada_en, c.anulada_en, c.abierta_en)
             < (p_hasta::timestamp at time zone 'UTC') + interval '3 days'
       and ((coalesce(c.liberada_en, c.anulada_en, c.abierta_en) at time zone l.zona_horaria)
             - l.hora_de_corte::interval)::date between p_desde and p_hasta;
end;
$function$;

-- **Lo que se cobró de cada plato de unas cuentas** (0212), con su descuento: para la cifra de cada
-- camarero, que no ve las ventas del local. De dentro: la API no la llama, y no es puerta de atrás: lee con
-- los permisos de `lo_que_he_vendido`, que es quien la usa.
create function estook.lo_cobrado_de_unas_cuentas(p_cuentas uuid[])
returns table (linea_id uuid, cobradas integer, descuento integer)
language plpgsql
stable
set search_path = estook, pg_catalog, pg_temp
as $$
#variable_conflict use_column
begin
  return query
    with cobros as materialized (
      select co.id, co.descuento
        from estook.cobro co
       where co.cuenta_id = any (p_cuentas)
         and facturacion.la_venta_sigue_en_pie(co.documento_id)
    ), suyo as (
      select cl.linea_id, c.id as cobro, c.descuento,
             coalesce(cl.cantidad, ld.cantidad) as unidades, ld.cantidad as pedidas,
             (ld.precio_centimos * coalesce(cl.cantidad, ld.cantidad))::numeric as vale
        from cobros c
        join estook.cobro_de_linea cl on cl.cobro_id = c.id
        join estook.linea_de_cuenta ld on ld.id = cl.linea_id
    ), con_su_parte as (
      select s.*, sum(s.vale) over (partition by s.cobro order by s.linea_id) as hasta_aqui,
             sum(s.vale) over (partition by s.cobro) as todo
        from suyo s
    )
    select p.linea_id, least(max(p.pedidas), sum(p.unidades))::integer,
           sum(case when p.todo > 0 then round(p.descuento * p.hasta_aqui / p.todo)
                                         - round(p.descuento * (p.hasta_aqui - p.vale) / p.todo)
                    else 0 end)::integer
      from con_su_parte p
     group by p.linea_id;
end;
$$;

comment on function estook.lo_cobrado_de_unas_cuentas(uuid[]) is
  'Cuántas unidades de cada plato se cobraron y qué descuento le tocó (0212). La usa `lo_que_he_vendido`; la API no.';
revoke all on function estook.lo_cobrado_de_unas_cuentas(uuid[]) from public;

-- La de la 0154, entera, con lo que de verdad se cobró.
create or replace function estook.lo_que_he_vendido(p_local uuid, p_desde date, p_hasta date)
returns table (se_ve boolean, centimos_con_iva bigint, mesas integer)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  v_persona uuid := estook.persona_actual();
begin
  if v_persona is null
     or not estook.puede_ver('app.servicio', p_local)
     or not coalesce((select o.cada_uno_lo_ve from estook.objetivo_de_venta o
                       where o.local_id = p_local and o.persona_id is null), true) then
    -- Sin error: una excepción dejaría la transacción de la API a medias. Se dice que no se ve.
    return query select false, 0::bigint, 0;
    return;
  end if;
  return query
    with el_local as (
      select l.zona_horaria, l.hora_de_corte from estook.local l where l.id = p_local
    ), suyas as (
      select c.id
        from estook.cuenta c, el_local el
       where c.local_id = p_local
         and c.camarero_id = v_persona
         and c.anulada_en is null
         and c.unida_a is null
         and ((coalesce(c.liberada_en, c.abierta_en) at time zone el.zona_horaria)
               - el.hora_de_corte::interval)::date between p_desde and p_hasta
         -- Desde la 0144, solo las cobradas (a partes iguales, cuando ya está libre).
         and exists (select 1 from estook.cobro co
                      where co.cuenta_id = c.id and facturacion.la_venta_sigue_en_pie(co.documento_id)
                        and (c.liberada_en is not null
                             or exists (select 1 from estook.cobro_de_linea cl
                                         where cl.cobro_id = co.id)))
    ), devuelto as (
      select coalesce(sum(-dr.total), 0)::bigint as importe
        from facturacion.rectificacion r
        join facturacion.documento dr on dr.id = r.rectificativa_id
        cross join el_local el
       where r.clase = 'devolucion'
         and dr.local_id = p_local
         and facturacion.sigue_en_pie(dr.id)
         and ((dr.preparado_en at time zone el.zona_horaria) - el.hora_de_corte::interval)::date
               between p_desde and p_hasta
         and exists (
           select 1 from estook.cobro co
             join estook.cuenta cu on cu.id = co.cuenta_id
            where cu.camarero_id = v_persona
              and (co.documento_id = r.documento_id
                   or co.documento_id in (select k.ticket_id from facturacion.canje k
                                           where k.factura_id = r.documento_id))
         )
    )
    select true,
           greatest(0, coalesce(sum(ld.precio_centimos::bigint * coalesce(co.cobradas, ld.cantidad)
                               - coalesce(co.descuento, 0)), 0)
                       - (select d.importe from devuelto d))::bigint,
           (select count(*)::integer from suyas)
      from estook.linea_de_cuenta ld
      join estook.cuenta cu on cu.id = ld.cuenta_id
      -- Lo que se cobró de cada plato, con su descuento (0184).
      left join estook.lo_cobrado_de_unas_cuentas((select array_agg(s.id) from suyas s)) co
             on co.linea_id = ld.id
     where ld.cuenta_id in (select id from suyas)
       and ld.quitada_en is null
       -- Desde la 0154 un plato puede ir en varios cobros: se mira sin repetir el plato.
       and case
             when exists (select 1 from estook.cobro_de_linea cl where cl.linea_id = ld.id) then
               exists (select 1 from estook.cobro_de_linea cl
                         join estook.cobro co on co.id = cl.cobro_id
                        where cl.linea_id = ld.id and facturacion.la_venta_sigue_en_pie(co.documento_id))
             else cu.liberada_en is not null and exists (
               select 1 from estook.cobro pt
                where pt.cuenta_id = ld.cuenta_id and pt.parte is not null
                  and facturacion.la_venta_sigue_en_pie(pt.documento_id)
             )
           end;
end;
$$;

comment on function estook.lo_que_he_vendido(uuid, date, date) is
  'Lo que ha vendido quien pregunta en un local entre dos jornadas, sumado, para su objetivo (0142); desde la 0144, lo cobrado menos lo devuelto; desde la 0154, un plato una vez aunque se pague en varios cobros. Solo lo suyo, y solo si el gerente deja que cada uno lo vea.';

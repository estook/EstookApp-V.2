-- Vuelta atrás de la 0181: las reglas y las dos funciones, como las dejaron la 0179, la 0154 y la 0161.

CREATE OR REPLACE FUNCTION estook.las_lineas_vendidas(p_local uuid, p_desde date, p_hasta date)
 RETURNS TABLE(linea_id uuid, cuenta_id uuid, plato_id uuid, menu_id uuid, parte_de uuid, nombre text, seccion text, destino text, cantidad integer, precio_centimos integer, pase smallint, pedida_en timestamp with time zone, mandada_en timestamp with time zone, marchado_en timestamp with time zone, salio_en timestamp with time zone, quitada_en timestamp with time zone, motivo_de_quitar text, cambiada boolean, estaba_hecho boolean, vuelve_en timestamp with time zone, motivo_de_vuelve text, camarero_id uuid, jornada date, hora integer, dia_de_semana integer, cobrada boolean, devueltas numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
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
    )
    select ld.id, ld.cuenta_id, ld.plato_id, ld.menu_id, ld.parte_de, ld.nombre,
           coalesce(sc.nombre, case when ld.menu_id is not null then 'Menús' end),
           ld.destino, ld.cantidad, ld.precio_centimos, ld.pase,
           ld.pedida_en, ld.mandada_en, pa.marchado_en, ld.salio_en,
           ld.quitada_en, ld.motivo_de_quitar, ld.cambiada_por is not null, ld.estaba_hecho,
           ld.vuelve_en, ld.motivo_de_vuelve,
           cu.camarero_id, cu.jornada,
           extract(hour from (ld.pedida_en at time zone el.zona_horaria))::integer,
           extract(isodow from (ld.pedida_en at time zone el.zona_horaria))::integer,
           -- Cobrada: algún cobro la lleva y su ticket no se anuló (un ticket anulado nunca debió
           -- existir); o la mesa, cobrada a partes iguales, ya está libre. Desde la 0154 un plato
           -- puede ir en varios cobros (1 caña y luego 3): se mira sin repetir el plato. Desde la
           -- 0161, **el reparto**: lo pagó el cliente a la plataforma, y la cuenta no está anulada.
           case
             when cu.tipo = 'reparto' then true
             when exists (select 1 from estook.cobro_de_linea cl where cl.linea_id = ld.id) then
               exists (select 1 from estook.cobro_de_linea cl
                         join estook.cobro co on co.id = cl.cobro_id
                        where cl.linea_id = ld.id and facturacion.sigue_en_pie(co.documento_id))
             else cu.liberada_en is not null and exists (
               select 1 from estook.cobro pt
                where pt.cuenta_id = ld.cuenta_id and pt.parte is not null
                  and facturacion.sigue_en_pie(pt.documento_id)
             )
           end,
           -- Lo devuelto de este plato: las devoluciones en pie de su ticket, que dicen su sitio en
           -- el ticket (0121). Lo de dentro de un menú va con su menú (lo reparte la API). Lo devuelto
           -- sobre una factura que junta tickets lleva otro orden de líneas: resta dinero, no platos.
           coalesce((
             select sum((x ->> 'cantidad')::numeric)
               from estook.cobro_de_linea cl
               join estook.cobro co on co.id = cl.cobro_id
               join facturacion.rectificacion r on r.documento_id = co.documento_id
               cross join lateral jsonb_array_elements(r.lineas) x
              where cl.linea_id = ld.id
                and r.clase = 'devolucion'
                and facturacion.sigue_en_pie(r.rectificativa_id)
                and (x ->> 'linea')::integer = cl.posicion
           ), 0)
      from estook.linea_de_cuenta ld
      join cuentas cu on cu.id = ld.cuenta_id
      cross join el_local el
      left join estook.plato p on p.id = ld.plato_id
      left join estook.seccion_de_carta sc on sc.id = p.seccion_id
      left join estook.pase pa on pa.cuenta_id = ld.cuenta_id and pa.numero = ld.pase
     where ld.local_id = p_local
       and cu.jornada between p_desde and p_hasta;
end;
$function$;

CREATE OR REPLACE FUNCTION estook.las_mesas_del_servicio(p_local uuid, p_desde date, p_hasta date)
 RETURNS TABLE(cuenta_id uuid, tipo text, personas smallint, camarero_id uuid, abierta_en timestamp with time zone, liberada_en timestamp with time zone, anulada_en timestamp with time zone, motivo_de_anular text, jornada date, cobrada boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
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
                       where co.cuenta_id = c.id and facturacion.sigue_en_pie(co.documento_id)
                         and (c.liberada_en is not null
                              or exists (select 1 from estook.cobro_de_linea cl
                                          where cl.cobro_id = co.id)))
      from estook.cuenta c
      join estook.local l on l.id = c.local_id
     where c.local_id = p_local
       and c.unida_a is null
       and ((coalesce(c.liberada_en, c.anulada_en, c.abierta_en) at time zone l.zona_horaria)
             - l.hora_de_corte::interval)::date between p_desde and p_hasta;
end;
$function$;

drop index facturacion.documento_por_su_dia;
drop index estook.movimiento_de_caja_por_su_dia;
drop index estook.cobro_por_su_dia;
drop index estook.cuenta_por_su_dia;

alter policy cuenta_lectura on estook.cuenta
  using (estook.lleva_el_servicio(local_id));
alter policy linea_de_cuenta_lectura on estook.linea_de_cuenta
  using (estook.lleva_el_servicio(local_id));
alter policy pase_lectura on estook.pase
  using (estook.lleva_el_servicio(local_id));
alter policy cobro_lectura on estook.cobro
  using (estook.ve_la_caja(local_id));
alter policy pago_lectura on estook.pago
  using (estook.ve_la_caja(local_id));
alter policy pendiente_lectura on estook.cobro_pendiente
  using (estook.ve_la_caja(local_id));
alter policy turno_lectura on estook.turno_de_caja
  using (estook.ve_la_caja(local_id));
alter policy movimiento_lectura on estook.movimiento_de_caja
  using (estook.ve_la_caja(local_id));
alter policy cambio_de_forma_lectura on estook.cambio_de_forma_de_pago
  using (estook.ve_la_caja(local_id));

drop function estook.locales_del_servicio();
drop function estook.locales_de_la_caja();

alter policy invitacion_lectura on estook.invitacion_a_pedido
  using (pedido_id in (select id from estook.pedido_de_compra));
alter policy paso_lo_ve_quien_ve_la_anulacion on facturacion.paso_de_anulacion
  using (anulacion_id in (select id from facturacion.anulacion));
alter policy respuesta_la_ve_quien_ve_la_peticion on facturacion.respuesta_de_la_caja
  using (peticion_id in (select id from facturacion.peticion_a_la_caja));

alter policy cobro_de_linea_alta on estook.cobro_de_linea
  with check (
    cobro_id in (select c.id from estook.cobro c where estook.puede_editar('accion.cobrar', c.local_id))
    or estook.es_el_sistema()
  );

-- 5 · Las preguntas de permiso, como estaban.

create or replace function estook.locales_visibles(p_persona uuid)
 returns TABLE(local_id uuid)
 language sql
 stable security definer
 set search_path to 'estook', 'pg_catalog', 'pg_temp'
as $function$
  select distinct l.id
  from estook.local l
  join estook.membresia m on m.organizacion_id = l.organizacion_id
  where m.persona_id = p_persona
    and l.activo
    and m.desde <= current_date
    and (m.hasta is null or m.hasta >= current_date)
    and (m.revocada_en is null or m.revocada_en > now())
    and (
      m.alcance = 'organizacion'
      or (m.alcance = 'area' and l.area_id = m.area_id)
      or (m.alcance = 'local' and l.id = m.local_id)
    )
$function$;

create or replace function estook.organizaciones_visibles(p_persona uuid)
 returns TABLE(organizacion_id uuid)
 language sql
 stable security definer
 set search_path to 'estook', 'pg_catalog', 'pg_temp'
as $function$
  select distinct m.organizacion_id
  from estook.membresia m
  where m.persona_id = p_persona
    and m.desde <= current_date
    and (m.hasta is null or m.hasta >= current_date)
    and (m.revocada_en is null or m.revocada_en > now())
$function$;

create or replace function estook.personas_visibles(p_persona uuid)
 returns TABLE(persona_id uuid)
 language sql
 stable security definer
 set search_path to 'estook', 'pg_catalog', 'pg_temp'
as $function$
  select p_persona
  union
  select distinct m.persona_id
  from estook.membresia m
  where m.organizacion_id in (
    select v.organizacion_id from estook.organizaciones_visibles(p_persona) v
  )
$function$;

create or replace function estook.nivel_de_permiso(p_persona uuid, p_local uuid, p_permiso text)
 returns estook.nivel_de_permiso
 language sql
 stable security definer
 set search_path to 'estook', 'pg_catalog', 'pg_temp'
as $function$
  select coalesce(
    (
      select coalesce(rec.nivel, pr.nivel)
      from estook.membresia m
      join estook.local l
        on l.id = p_local
       and l.organizacion_id = m.organizacion_id
      left join estook.permiso_de_rol pr
        on pr.rol = m.rol
       and pr.permiso = p_permiso
      left join estook.recorte_de_permiso rec
        on rec.membresia_id = m.id
       and rec.local_id = p_local
       and rec.permiso = p_permiso
      where m.persona_id = p_persona
        and l.activo
        and m.desde <= current_date
        and (m.hasta is null or m.hasta >= current_date)
        and (m.revocada_en is null or m.revocada_en > now())
        and (
          m.alcance = 'organizacion'
          or (m.alcance = 'area' and l.area_id = m.area_id)
          or (m.alcance = 'local' and l.id = m.local_id)
        )
        and (pr.nivel is not null or rec.nivel is not null)
      order by coalesce(rec.nivel, pr.nivel) desc
      limit 1
    ),
    'sin_acceso'
  )
$function$;

create or replace function estook.nivel_de_permiso_en_organizacion(p_persona uuid, p_organizacion uuid, p_permiso text)
 returns estook.nivel_de_permiso
 language sql
 stable security definer
 set search_path to 'estook', 'pg_catalog', 'pg_temp'
as $function$
  select coalesce(
    (
      select pr.nivel
      from estook.membresia m
      join estook.permiso_de_rol pr
        on pr.rol = m.rol
       and pr.permiso = p_permiso
      where m.persona_id = p_persona
        and m.organizacion_id = p_organizacion
        and m.desde <= current_date
        and (m.hasta is null or m.hasta >= current_date)
        and (m.revocada_en is null or m.revocada_en > now())
      order by pr.nivel desc
      limit 1
    ),
    'sin_acceso'
  )
$function$;

create or replace function estook.puede_llevar_la_caja(p_local uuid)
 returns boolean
 language sql
 stable security definer
 set search_path to 'estook', 'pg_catalog', 'pg_temp'
as $function$
  select estook.puede_editar('accion.llevar_la_caja', p_local)
      or (
        estook.puede_editar('accion.tomar_nota', p_local)
        and exists (
          select 1 from estook.ajustes_del_tpv a
           where a.local_id = p_local and a.caja_la_abren = 'todos'
        )
      )
$function$;

create or replace function estook.manda_mas_que(p_persona uuid, p_organizacion uuid)
 returns boolean
 language sql
 stable security definer
 set search_path to 'estook', 'pg_catalog', 'pg_temp'
as $function$
  with vivas as (
    select m.persona_id, m.rol
      from estook.membresia m
     where m.organizacion_id = p_organizacion
       and m.persona_id in (estook.persona_actual(), p_persona)
       and m.desde <= current_date
       and (m.hasta is null or m.hasta >= current_date)
       and (m.revocada_en is null or m.revocada_en > now())
  )
  select estook.persona_actual() is not null
     and estook.persona_actual() <> p_persona
     and (
       coalesce(estook.su_amplitud(estook.persona_actual(), p_organizacion), -1)
         > coalesce(estook.su_amplitud(p_persona, p_organizacion), -1)
       -- RRHH, a todos menos al propietario (0139).
       or (
         exists (select 1 from vivas where persona_id = estook.persona_actual() and rol = 'rrhh')
         and not exists (select 1 from vivas where persona_id = p_persona and rol = 'direccion')
       )
     )
$function$;

create or replace function estook.a_quien_lleva(p_local uuid)
 returns TABLE(persona_id uuid)
 language sql
 stable security definer
 set search_path to 'estook', 'pg_catalog', 'pg_temp'
as $function$
  with mi_rol as (
    select r.codigo, r.amplitud
      from estook.membresia m
      join estook.rol r on r.codigo = m.rol
      join estook.local l on l.id = p_local
     where m.persona_id = estook.persona_actual()
       and m.organizacion_id = l.organizacion_id
       and (
         m.alcance = 'organizacion'
         or (m.alcance = 'area' and l.area_id = m.area_id)
         or (m.alcance = 'local' and l.id = m.local_id)
       )
       and m.desde <= current_date
       and (m.hasta is null or m.hasta >= current_date)
       and (m.revocada_en is null or m.revocada_en > now())
     order by r.amplitud desc
     limit 1
  ),
  familia as (
    select case (select codigo from mi_rol)
             when 'jefe_de_cocina' then array['cocinero', 'jefe_de_cocina']
             when 'jefe_de_sala'   then array['camarero', 'jefe_de_sala']
             else null
           end as roles
  )
  select estook.persona_actual()
  union
  select distinct m.persona_id
    from estook.membresia m
    join estook.local l on l.id = p_local
   where m.organizacion_id = l.organizacion_id
     and (
       m.alcance = 'organizacion'
       or (m.alcance = 'area' and l.area_id = m.area_id)
       or (m.alcance = 'local' and l.id = m.local_id)
     )
     -- De jefe para arriba. Un cocinero no lleva a nadie: se ve a sí mismo.
     and coalesce((select amplitud from mi_rol), 0) >= 50
     -- El `::text[]` no es adorno: sin él, `any (select …)` se lee como «algún
     -- elemento de esta subconsulta», que devuelve una fila con un array, y
     -- Postgres acaba comparando un texto con un array entero. Con el cast es una
     -- expresión, y `any` recorre el array. Lo cazó la prueba de migraciones.
     and (
       (select roles from familia) is null
       or m.rol = any ((select roles from familia)::text[])
     )
$function$;

create or replace function estook.zonas_que_ve(p_local uuid)
 returns estook.zona_del_producto[]
 language sql
 stable security definer
 set search_path to 'estook', 'pg_catalog', 'pg_temp'
as $function$
  select coalesce(
    (
      select array_agg(distinct z order by z)
        from estook.membresia m
        join estook.local l
          on l.id = p_local
         and l.organizacion_id = m.organizacion_id
        cross join lateral unnest(
          case m.rol
            -- Un cocinero no lleva la barra, y un camarero no lleva la camara.
            -- Los dos limpian, asi que los dos ven lo de limpieza.
            when 'cocinero' then array['cocina', 'limpieza']::estook.zona_del_producto[]
            when 'camarero' then array['sala', 'limpieza']::estook.zona_del_producto[]
            -- De jefe de cocina y jefe de sala para arriba, todo: son los que
            -- piden, los que cuadran y los que responden de lo que falta.
            else enum_range(null::estook.zona_del_producto)
          end
        ) as z
       where m.persona_id = estook.persona_actual()
         and l.activo
         and m.desde <= current_date
         and (m.hasta is null or m.hasta >= current_date)
         and (
           m.alcance = 'organizacion'
           or (m.alcance = 'area' and l.area_id = m.area_id)
           or (m.alcance = 'local' and l.id = m.local_id)
         )
    ),
    array[]::estook.zona_del_producto[]
  )
$function$;

create or replace function estook.es_de_toda_la_organizacion(p_organizacion uuid)
 returns boolean
 language sql
 stable security definer
 set search_path to 'estook', 'pg_catalog', 'pg_temp'
as $function$
  select exists (
    select 1
      from estook.membresia m
     where m.persona_id = estook.persona_actual()
       and m.organizacion_id = p_organizacion
       and m.alcance = 'organizacion'
       and m.desde <= current_date
       and (m.hasta is null or m.hasta >= current_date)
       and (m.revocada_en is null or m.revocada_en > now())
  )
$function$;

create or replace function estook.turno_activo(p_huella_turno text, p_huella_llave text)
 returns TABLE(sesion_id uuid, persona_id uuid, organizacion_id uuid, local_id uuid, doble_factor_superado boolean, debe_cambiar_clave boolean, es_demostracion boolean, para_admin boolean, terminal_id uuid, funcion text, es_personal boolean)
 language sql
 stable security definer
 set search_path to 'estook', 'pg_catalog', 'pg_temp'
as $function$
  select o.id, o.persona_id, l.organizacion_id, o.local_id, true, false, false, false,
         t.id, t.funcion, t.persona_id is not null
    from estook.turno_del_operador o
    join estook.terminal t
      on t.id = o.terminal_id and t.huella = p_huella_llave and t.retirado_en is null
    join estook.local l on l.id = o.local_id and l.activo
    join estook.persona p on p.id = o.persona_id and p.activa
   where o.huella = p_huella_turno
     and o.hasta is null
     -- Un turno no pasa de un servicio largo: al día siguiente se vuelve a teclear.
     and o.desde > now() - interval '16 hours'
     and (t.persona_id is null or t.persona_id = o.persona_id)
$function$;

create or replace function estook.quien_lleva_el_servicio(p_local uuid)
 returns SETOF uuid
 language sql
 stable security definer
 set search_path to 'estook', 'public', 'pg_catalog', 'pg_temp'
as $function$
  select distinct m.persona_id
    from estook.membresia m
    join estook.local l on l.id = p_local and l.organizacion_id = m.organizacion_id
   where (m.hasta is null or m.hasta >= current_date)
     and (estook.es_el_sistema() or p_local in (select local_id from estook.locales_visibles()))
     and (estook.nivel_de_permiso(m.persona_id, p_local, 'accion.tomar_nota') <> 'sin_acceso'
          or estook.nivel_de_permiso(m.persona_id, p_local, 'accion.cocinar') <> 'sin_acceso');
$function$;

create or replace function estook.han_fichado_la_salida(p_local uuid)
 returns SETOF uuid
 language sql
 stable security definer
 set search_path to 'estook', 'pg_catalog', 'pg_temp'
as $function$
  select ultimo.persona_id
    from (
      select distinct on (f.persona_id) f.persona_id, f.salio_en
        from estook.fichaje f
       where f.local_id = p_local and f.entro_en > now() - interval '20 hours'
         and p_local in (select local_id from estook.locales_visibles())
       order by f.persona_id, f.entro_en desc
    ) ultimo
   where ultimo.salio_en is not null
$function$;

create or replace function estook.la_cocina_del_local(p_local uuid)
 returns TABLE(zona_horaria text, hora_de_corte text, aviso_min smallint, tarde_min smallint, suena boolean, camareros_marcan boolean, minutos_para_la_cuenta smallint)
 language sql
 stable security definer
 set search_path to 'estook', 'pg_catalog', 'pg_temp'
as $function$
  select l.zona_horaria, to_char(l.hora_de_corte, 'HH24:MI'), l.cocina_aviso_min,
         l.cocina_tarde_min, l.cocina_suena, l.camareros_marcan_servido, l.minutos_para_la_cuenta
    from estook.local l
   where l.id = p_local
     and (estook.es_la_pantalla_del_local(p_local)
          or p_local in (select local_id from estook.locales_visibles()))
$function$;

create or replace function estook.es_admin_o_el_sistema()
 returns boolean
 language sql
 stable security definer
 set search_path to 'estook', 'plataforma', 'pg_catalog', 'pg_temp'
as $function$
  select estook.es_el_sistema() or plataforma.nivel_de(estook.persona_actual()) is not null
$function$;

create or replace function estook.la_pantalla_apunta_en(p_organizacion uuid, p_local uuid)
 returns boolean
 language sql
 stable security definer
 set search_path to 'estook', 'pg_catalog', 'pg_temp'
as $function$
  select estook.es_la_pantalla_del_local(p_local)
     and exists (select 1 from estook.local l where l.id = p_local and l.organizacion_id = p_organizacion)
$function$;

create or replace function estook.es_la_pantalla_del_local(p_local uuid)
 returns boolean
 language sql
 stable security definer
 set search_path to 'estook', 'pg_catalog', 'pg_temp'
as $function$
  select estook.persona_actual() is null
     and exists (
       select 1 from estook.terminal t
        where t.id = estook.pantalla_actual()
          and t.local_id = p_local
          and t.retirado_en is null
          and t.funcion in ('cocina', 'barra')
     )
$function$;

create or replace function estook.lleva_la_facturacion(p_organizacion uuid)
 returns boolean
 language sql
 stable security definer
 set search_path to 'estook', 'pg_catalog', 'pg_temp'
as $function$
  select exists (
    select 1 from estook.local l
     where l.organizacion_id = p_organizacion
       and estook.puede_editar('accion.alta_de_facturacion', l.id)
  )
$function$;

create or replace function facturacion.locales_que_ve()
 returns SETOF uuid
 language sql
 stable security definer ROWS 10
 set search_path to 'facturacion', 'estook', 'pg_catalog', 'pg_temp'
as $function$
  select v.local_id
    from estook.locales_visibles(estook.persona_actual()) v
   where facturacion.lo_puede_ver(v.local_id)
$function$;

-- Lo de la sección 6: la vista, como la dejó la 0055. El coste vuelve solo al rehacer la función.
create or replace view estook.movimiento_que_cuenta
with (security_invoker = true)
as
  select m.id, m.local_id, m.producto_id, m.tipo, m.cantidad, m.coste_milesimas, m.cantidad_despues,
         m.coste_medio_despues, m.lote_id, m.motivo, m.fecha_operativa, m.ocurrido_en, m.persona_id,
         m.correlacion_id, m.origen, m.referencia, m.es_ejemplo, m.motivo_de_merma
    from estook.movimiento_de_stock m
   where not coalesce(m.referencia ? 'anula', false)
     and not exists (
       select 1
         from estook.movimiento_de_stock a
        where a.referencia ? 'anula'
          and a.referencia ->> 'anula' = m.id::text
     );

drop index if exists estook.movimiento_que_anula;
drop index if exists estook.movimiento_por_su_hora;

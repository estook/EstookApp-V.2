-- Vuelta atrás de la 0199. Un local que estuviera cerrado se queda cerrado (`activo = false`), como antes de ella.

drop function estook.cambiar_el_cierre(uuid, text, timestamptz);
drop function estook.poner_los_cierres_al_dia(uuid);
drop function estook.los_locales_de_la_cuenta(uuid);
drop function estook.los_que_toca_cerrar();
drop function estook.las_plataformas_de_los_cerrados();
drop trigger local_solo_lo_cierra_quien_paga on estook.local;
drop function estook.solo_lo_cierra_quien_paga();

create or replace function estook.locales_visibles(p_persona uuid)
 RETURNS TABLE(local_id uuid)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER ROWS 5
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
AS $function$
#variable_conflict use_column
begin
  return query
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
      );
end
$function$;

create or replace function estook.zonas_que_ve(p_local uuid)
 RETURNS estook.zona_del_producto[]
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
AS $function$
#variable_conflict use_column
begin
  return (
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
  );
end
$function$;

create or replace function estook.nivel_de_permiso(p_persona uuid, p_local uuid, p_permiso text)
 RETURNS estook.nivel_de_permiso
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER COST 10000
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
AS $function$
#variable_conflict use_column
begin
  return (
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
  );
end
$function$;

create or replace function estook.las_cuentas()
 RETURNS TABLE(organizacion_id uuid, codigo text, nombre text, es_ejemplo boolean, estado text, plan text, intervalo text, locales_pagados smallint, locales_activos integer, prueba_hasta date, periodo_hasta timestamp with time zone, cancela_al_acabar boolean, impago_desde timestamp with time zone, de_la_casa boolean, stripe_modo text, stripe_suscripcion text, tarjeta text, correos text[])
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
AS $function$
  select o.id, o.codigo, o.nombre, o.es_ejemplo,
         s.estado::text, s.plan, s.intervalo, s.locales_pagados,
         (select count(*)::integer from estook.local l where l.organizacion_id = o.id and l.activo),
         s.prueba_hasta, s.periodo_hasta, s.cancela_al_acabar, s.impago_desde, s.de_la_casa,
         s.stripe_modo, s.stripe_suscripcion, s.tarjeta,
         coalesce((
           select array_agg(distinct p.correo order by p.correo)
             from estook.membresia m
             join estook.persona p on p.id = m.persona_id
            where m.organizacion_id = o.id
              and m.rol = 'direccion'
              and m.desde <= current_date
              and (m.hasta is null or m.hasta >= current_date)
              and (m.revocada_en is null or m.revocada_en > now())
              and p.activa
         ), '{}')
    from estook.organizacion o
    join estook.suscripcion s on s.organizacion_id = o.id
   where o.activa
   order by o.nombre
$function$;

create or replace function estook.los_clientes()
 RETURNS TABLE(organizacion_id uuid, codigo text, nombre text, es_ejemplo boolean, alta timestamp with time zone, estado text, plan text, intervalo text, locales_pagados smallint, locales_activos integer, prueba_hasta date, periodo_hasta timestamp with time zone, cancela_al_acabar boolean, impago_desde timestamp with time zone, de_la_casa boolean, stripe_suscripcion text, stripe_cliente text, stripe_modo text, tarjeta text, dias_de_prueba smallint, correos text[], ultimo_acceso timestamp with time zone, buscable text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
AS $function$
begin
  if not estook.es_admin_o_el_sistema() then
    raise exception 'Solo el admin lee la lista de clientes.' using errcode = '42501';
  end if;

  return query
    select o.id, o.codigo, o.nombre, o.es_ejemplo, o.creado_en,
           s.estado::text, s.plan, s.intervalo, s.locales_pagados,
           (select count(*)::integer from estook.local l where l.organizacion_id = o.id and l.activo),
           s.prueba_hasta, s.periodo_hasta, s.cancela_al_acabar, s.impago_desde, s.de_la_casa,
           s.stripe_suscripcion, s.stripe_cliente, s.stripe_modo, s.tarjeta, s.dias_de_prueba,
           coalesce((
             select array_agg(distinct p.correo order by p.correo)
               from estook.membresia m
               join estook.persona p on p.id = m.persona_id
              where m.organizacion_id = o.id and m.rol = 'direccion'
                and m.desde <= current_date
                and (m.hasta is null or m.hasta >= current_date)
                and (m.revocada_en is null or m.revocada_en > now())
                and p.activa
           ), '{}'),
           -- La última vez que alguien de su gente entró o tuvo la app abierta, como
           -- `visto_por_ultima_vez` (0042): con la app instalada casi nunca se vuelve a entrar.
           (select max(greatest(p.ultimo_acceso_en, (select max(s2.visto_en) from estook.sesion s2 where s2.persona_id = p.id and not s2.para_admin)))
              from estook.membresia m
              join estook.persona p on p.id = m.persona_id
             where m.organizacion_id = o.id and not p.es_ejemplo),
           -- Lo que se busca: el nombre y el código, sus locales, sus teléfonos y los
           -- correos de su gente. Sin acentos y en minúsculas, como el buscador (0009).
           lower(estook.sin_acentos(concat_ws(' ',
             o.nombre, o.codigo,
             (select string_agg(concat_ws(' ', l.nombre, l.poblacion, l.telefono, l.google_telefono), ' ')
                from estook.local l where l.organizacion_id = o.id),
             (select string_agg(p.correo, ' ')
                from estook.membresia m join estook.persona p on p.id = m.persona_id
               where m.organizacion_id = o.id),
             (select concat_ws(' ', f.responsable, f.telefono, f.correo)
                from plataforma.ficha_comercial f where f.organizacion_id = o.id)
           )))
      from estook.organizacion o
      join estook.suscripcion s on s.organizacion_id = o.id
     where o.activa;
end;
$function$;

create or replace function estook.un_cliente(p_organizacion uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
AS $function$
declare
  resultado jsonb;
begin
  if not estook.es_admin_o_el_sistema() then
    raise exception 'Solo el admin lee la ficha de un cliente.' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'locales', coalesce((
      select jsonb_agg(jsonb_build_object(
               'nombre', l.nombre, 'poblacion', l.poblacion, 'direccion', l.direccion,
               'telefono', coalesce(l.telefono, l.google_telefono), 'activo', l.activo,
               'carta', l.direccion_de_la_carta,
               'altaTerminada', l.onboarding_terminado)
             order by l.creado_en)
        from estook.local l where l.organizacion_id = p_organizacion
    ), '[]'::jsonb),
    'personas', coalesce((
      select jsonb_agg(persona order by (persona ->> 'nombre'))
        from (
          select distinct on (p.id) jsonb_build_object(
                   'id', p.id, 'nombre', p.nombre, 'rol', m.rol::text,
                   'correo', case when m.rol = 'direccion' then p.correo end,
                   'esDireccion', m.rol = 'direccion',
                   'ultimoAcceso', greatest(p.ultimo_acceso_en, (select max(s2.visto_en) from estook.sesion s2 where s2.persona_id = p.id and not s2.para_admin)),
                   'estaSemana', coalesce(greatest(p.ultimo_acceso_en, (select max(s2.visto_en) from estook.sesion s2 where s2.persona_id = p.id and not s2.para_admin)) > now() - interval '7 days', false),
                   'dobleFactor', exists (
                     select 1 from estook.doble_factor d
                      where d.persona_id = p.id and d.confirmado_en is not null),
                   'sesiones', (select count(*) from estook.sesion s
                                 where s.persona_id = p.id and s.cerrada_en is null
                                   and s.caduca_en > now() and not s.para_admin),
                   'creada', p.creado_en
                 ) as persona
            from estook.membresia m
            join estook.persona p on p.id = m.persona_id
           where m.organizacion_id = p_organizacion
             and (m.revocada_en is null or m.revocada_en > now())
             and (m.hasta is null or m.hasta >= current_date)
             and p.activa and not p.es_ejemplo
           order by p.id, (m.rol = 'direccion') desc
        ) gente
    ), '[]'::jsonb),
    -- Lo último que apuntó su gente: qué y cuándo, **sin el contenido** (0041).
    'ultimoApunte', (
      select jsonb_build_object('accion', a.accion, 'entidad', a.entidad, 'en', a.ocurrido_en)
        from estook.auditoria a
       where a.organizacion_id = p_organizacion
         and exists (select 1 from estook.membresia m
                      where m.organizacion_id = p_organizacion and m.persona_id = a.persona_id)
       order by a.ocurrido_en desc
       limit 1
    )
  ) into resultado;

  return resultado;
end;
$function$;

drop function estook.sesion_activa(text);
create function estook.sesion_activa(p_huella text)
returns table (
  sesion_id             uuid,
  persona_id            uuid,
  organizacion_id       uuid,
  local_id              uuid,
  doble_factor_superado boolean,
  debe_cambiar_clave    boolean,
  es_demostracion       boolean,
  para_admin            boolean
)
language plpgsql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  -- Se refresca la actividad, pero solo si hace mas de quince minutos: escribir
  -- una fila en cada peticion, para nada.
  update estook.sesion s
     set ultima_actividad_en = now()
   where s.huella = p_huella
     and s.cerrada_en is null
     and s.caduca_en > now()
     and s.ultima_actividad_en < now() - interval '15 minutes';

  -- El `join` con la persona **y su `activa`** no es decorativo: es lo que hace
  -- que retirarle el acceso a alguien mate sus sesiones al instante, sin esperar
  -- a que caduquen. Estaba en la 0018 y se conserva tal cual.
  return query
    select s.id, s.persona_id, s.organizacion_id, s.local_id, s.doble_factor_superado,
           coalesce(c.debe_cambiarla, false),
           s.es_demostracion,
           s.para_admin
      from estook.sesion s
      join estook.persona p on p.id = s.persona_id and p.activa
      left join estook.credencial c on c.persona_id = s.persona_id
     where s.huella = p_huella
       and s.cerrada_en is null
       and s.caduca_en > now();
end;
$$;

drop function estook.turno_activo(text, text);
create function estook.turno_activo(p_huella_turno text, p_huella_llave text)
 RETURNS TABLE(sesion_id uuid, persona_id uuid, organizacion_id uuid, local_id uuid, doble_factor_superado boolean, debe_cambiar_clave boolean, es_demostracion boolean, para_admin boolean, terminal_id uuid, funcion text, es_personal boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
AS $function$
#variable_conflict use_column
begin
  return query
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
       and (t.persona_id is null or t.persona_id = o.persona_id);
end
$function$;

drop function estook.aparato_por_llave(text);
create function estook.aparato_por_llave(p_huella text)
 RETURNS TABLE(terminal_id uuid, local_id uuid, organizacion_id uuid, nombre text, funcion text, persona_id uuid, nombre_del_dueno text, cajon_id uuid, nombre_del_cajon text, sal_del_pin text, parado boolean, nombre_del_local text, pausas_en_uso boolean, tema_al_segundo text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
AS $function$
  select t.id, t.local_id, l.organizacion_id, t.nombre, t.funcion, t.persona_id, d.nombre,
         t.cajon_id, c.nombre, l.sal_del_pin, coalesce(t.parado_hasta > now(), false),
         l.nombre, l.pausas_en_uso, t.tema_al_segundo
    from estook.terminal t
    join estook.local l on l.id = t.local_id and l.activo
    left join estook.persona d on d.id = t.persona_id
    left join estook.cajon c on c.id = t.cajon_id
   where t.huella = p_huella
     and t.retirado_en is null
     and (
       t.persona_id is null
       or (d.activa and estook.nivel_de_permiso(t.persona_id, t.local_id, 'accion.tomar_nota') <> 'sin_acceso')
     )
$function$;

revoke all on function estook.sesion_activa(text) from public;
grant execute on function estook.sesion_activa(text) to estook_api;
revoke all on function estook.turno_activo(text, text) from public;
grant execute on function estook.turno_activo(text, text) to estook_api;
revoke all on function estook.aparato_por_llave(text) from public;
grant execute on function estook.aparato_por_llave(text) to estook_api;

drop function estook.lo_que_queda_abierto(uuid);
drop function estook.hasta_cuando_sirve(uuid);

alter table estook.local
  drop constraint local_cerrado_no_esta_activo,
  drop column cierra_el,
  drop column cerrado_en,
  drop column cierre_pedido_por,
  drop column cierre_pedido_en;

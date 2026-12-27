-- 0199 · Cerrar un local (decisión 0234)
--
-- Un local se deja de pagar al acabar lo pagado, y ese día se cierra en Estook. **No se borra nada**: se
-- archiva con `activo = false`, como dice la 0020 desde el principio. Sus tickets, facturas, fichajes y
-- nóminas los sigue viendo quien lleva la empresa, en solo lectura.
--
--   · abierto       `activo`, sin `cierra_el`
--   · pedido        `activo`, con `cierra_el` por llegar: todo sigue igual, y se paga
--   · terminando    `activo`, con `cierra_el` pasado: ya no se paga, y espera a la última mesa y a la última caja
--   · cerrado       `activo = false`, con `cerrado_en`
--
-- **Solo lo cierra quien lleva la cuenta** («Plan y facturación» en la empresa), y lo niega la base: esas
-- columnas no las cambia la API a pelo, solo `cambiar_el_cierre`.

alter table estook.local
  add column cierra_el         timestamptz,
  add column cerrado_en        timestamptz,
  add column cierre_pedido_por uuid references estook.persona (id) on delete set null,
  add column cierre_pedido_en  timestamptz,
  add constraint local_cerrado_no_esta_activo check (cerrado_en is null or not activo);

comment on column estook.local.cierra_el is
  'Cuándo acaba lo pagado de un local que se va a cerrar (0199). Vacío si no se ha pedido.';
comment on column estook.local.cerrado_en is
  'Cuándo se cerró en Estook (0199). Con él, `activo` es falso y solo se mira.';

-- **Hasta cuándo se trabaja** en un local al que ya le ha llegado su día: la siguiente hora de corte, el
-- final de ese día de servicio (como la 0198); o cuando se cerró, si fue más tarde. Vacío si no le ha llegado.
create function estook.hasta_cuando_sirve(p_local uuid)
returns timestamptz
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select greatest((c.dia + l.hora_de_corte) at time zone l.zona_horaria, l.cerrado_en)
    from estook.local l
    cross join lateral (
      select date_trunc('day', l.cierra_el at time zone l.zona_horaria)
             + case when (l.cierra_el at time zone l.zona_horaria)::time >= l.hora_de_corte
                    then interval '1 day' else interval '0' end as dia
    ) c
   where l.id = p_local and l.cierra_el <= now()
$$;

comment on function estook.hasta_cuando_sirve(uuid) is
  'El final del servicio del día en que se cierra un local (0199). Vacío si no le ha llegado.';

-- Lo que falta por terminar en un local: sus mesas, sus cajas y quien sigue fichado.
create function estook.lo_que_queda_abierto(p_local uuid)
returns table (mesas integer, cuentas integer, cajas text[], fichados integer)
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select (select count(*)::integer from estook.cuenta c
           where c.local_id = p_local and c.liberada_en is null and c.anulada_en is null
             and c.unida_a is null and c.tipo = 'mesa'),
         -- La barra, para llevar y lo de las plataformas.
         (select count(*)::integer from estook.cuenta c
           where c.local_id = p_local and c.liberada_en is null and c.anulada_en is null
             and c.unida_a is null and c.tipo <> 'mesa'),
         coalesce((select array_agg(k.nombre order by k.nombre)
                     from estook.turno_de_caja t join estook.cajon k on k.id = t.cajon_id
                    where t.local_id = p_local and t.cerrada_en is null), '{}'),
         (select count(*)::integer from estook.fichaje f
           where f.local_id = p_local and f.salio_en is null and not f.es_ejemplo)
$$;

comment on function estook.lo_que_queda_abierto(uuid) is
  'Las mesas, las cajas y los fichajes sin terminar de un local: lo que espera para cerrarse (0199).';

-- ── Quién ve un local cerrado ────────────────────────────────────────────────
--
-- Copiadas de la 0181, con lo del local cerrado.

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
      and (l.activo
           -- Cerrado (0199): lo ve quien lleva la empresa, si ha entrado a verlo; y lo que sube con retraso.
           or (m.alcance = 'organizacion' and l.id::text = current_setting('estook.local_de_la_sesion', true))
           or l.id::text = current_setting('estook.sube_lo_del_cerrado', true))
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
           and (l.activo
                -- Cerrado (0199): lo ve quien lleva la empresa, si ha entrado a verlo; y lo que sube con retraso.
                or (m.alcance = 'organizacion' and l.id::text = current_setting('estook.local_de_la_sesion', true))
                or l.id::text = current_setting('estook.sube_lo_del_cerrado', true))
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
        select case when l.activo or l.id::text = current_setting('estook.sube_lo_del_cerrado', true)
                    then coalesce(rec.nivel, pr.nivel)
                    -- Un local cerrado se mira y no se toca, tampoco llamando a la base a pelo.
                    else least(coalesce(rec.nivel, pr.nivel), 'ver'::estook.nivel_de_permiso)
               end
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
          and (l.activo
               -- Cerrado (0199): lo ve quien lleva la empresa, si ha entrado a verlo; y lo que sube con retraso.
               or (m.alcance = 'organizacion' and l.id::text = current_setting('estook.local_de_la_sesion', true))
               or l.id::text = current_setting('estook.sube_lo_del_cerrado', true))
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

-- ── Por cuántos se paga ──────────────────────────────────────────────────────
--
-- Uno al que ya le ha llegado su día y sigue abierto por el servicio no se paga: sin esto, el reloj lo
-- volvía a cobrar. Copiadas de su última versión.

create or replace function estook.las_cuentas()
 RETURNS TABLE(organizacion_id uuid, codigo text, nombre text, es_ejemplo boolean, estado text, plan text, intervalo text, locales_pagados smallint, locales_activos integer, prueba_hasta date, periodo_hasta timestamp with time zone, cancela_al_acabar boolean, impago_desde timestamp with time zone, de_la_casa boolean, stripe_modo text, stripe_suscripcion text, tarjeta text, correos text[])
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
AS $function$
  select o.id, o.codigo, o.nombre, o.es_ejemplo,
         s.estado::text, s.plan, s.intervalo, s.locales_pagados,
         (select count(*)::integer from estook.local l where l.organizacion_id = o.id and l.activo
            and (l.cierra_el is null or l.cierra_el > now())),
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
           (select count(*)::integer from estook.local l where l.organizacion_id = o.id and l.activo
              and (l.cierra_el is null or l.cierra_el > now())),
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
               'cierraEl', l.cierra_el, 'cerradoEn', l.cerrado_en,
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

-- ── Quién llama, sabiendo si su local está cerrado ───────────────────────────
--
-- Una función que devuelve tabla no se amplía: se sustituye. Copiadas de la 0037, la 0181 y la 0181, con
-- dos columnas más. La API de antes no las lee.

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
  para_admin            boolean,
  local_cerrado         boolean,
  local_sirve_hasta     timestamptz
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
           s.para_admin,
           coalesce(not l.activo, false), estook.hasta_cuando_sirve(l.id)
      from estook.sesion s
      join estook.persona p on p.id = s.persona_id and p.activa
      left join estook.credencial c on c.persona_id = s.persona_id
      left join estook.local l on l.id = s.local_id
     where s.huella = p_huella
       and s.cerrada_en is null
       and s.caduca_en > now();
end;
$$;
comment on function estook.sesion_activa(text) is
  'De la huella del token a quien pregunta. Se llama antes de declarar la identidad, asi que tiene que ver sin ella. Desde M5 dice si la visita es una demostracion, desde la 0037 si la sesion es del admin, y desde la 0199 si su local esta cerrado.';

drop function estook.turno_activo(text, text);
create function estook.turno_activo(p_huella_turno text, p_huella_llave text)
 RETURNS TABLE(sesion_id uuid, persona_id uuid, organizacion_id uuid, local_id uuid, doble_factor_superado boolean, debe_cambiar_clave boolean, es_demostracion boolean, para_admin boolean, terminal_id uuid, funcion text, es_personal boolean, local_cerrado boolean, local_sirve_hasta timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
AS $function$
#variable_conflict use_column
begin
  return query
    select o.id, o.persona_id, l.organizacion_id, o.local_id, true, false, false, false,
           t.id, t.funcion, t.persona_id is not null,
           not l.activo, estook.hasta_cuando_sirve(l.id)
      from estook.turno_del_operador o
      join estook.terminal t
        on t.id = o.terminal_id and t.huella = p_huella_llave and t.retirado_en is null
      -- También el de un local cerrado: qué se le deja lo dice la API (lo cobrado sin internet entra).
      join estook.local l on l.id = o.local_id
      join estook.persona p on p.id = o.persona_id and p.activa
     where o.huella = p_huella_turno
       and o.hasta is null
       -- Un turno no pasa de un servicio largo: al día siguiente se vuelve a teclear.
       -- En uno cerrado vale el que había, para subir lo cobrado sin internet (se admite un mes).
       and o.desde > now() - case when l.activo then interval '16 hours' else interval '31 days' end
       and (t.persona_id is null or t.persona_id = o.persona_id);
end
$function$;

drop function estook.aparato_por_llave(text);
create function estook.aparato_por_llave(p_huella text)
 RETURNS TABLE(terminal_id uuid, local_id uuid, organizacion_id uuid, nombre text, funcion text, persona_id uuid, nombre_del_dueno text, cajon_id uuid, nombre_del_cajon text, sal_del_pin text, parado boolean, nombre_del_local text, pausas_en_uso boolean, tema_al_segundo text, local_cerrado boolean, local_sirve_hasta timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'estook', 'pg_catalog', 'pg_temp'
AS $function$
  select t.id, t.local_id, l.organizacion_id, t.nombre, t.funcion, t.persona_id, d.nombre,
         t.cajon_id, c.nombre, l.sal_del_pin, coalesce(t.parado_hasta > now(), false),
         l.nombre, l.pausas_en_uso, t.tema_al_segundo,
         not l.activo, estook.hasta_cuando_sirve(l.id)
    from estook.terminal t
    -- Un local cerrado no desvincula sus cajas: al volver a abrirlo siguen valiendo.
    join estook.local l on l.id = t.local_id
    left join estook.persona d on d.id = t.persona_id
    left join estook.cajon c on c.id = t.cajon_id
   where t.huella = p_huella
     and t.retirado_en is null
     and (
       t.persona_id is null
       or not l.activo
       or (d.activa and estook.nivel_de_permiso(t.persona_id, t.local_id, 'accion.tomar_nota') <> 'sin_acceso')
     )
$function$;

revoke all on function estook.sesion_activa(text) from public;
grant execute on function estook.sesion_activa(text) to estook_api;
revoke all on function estook.turno_activo(text, text) from public;
grant execute on function estook.turno_activo(text, text) to estook_api;
revoke all on function estook.aparato_por_llave(text) from public;
grant execute on function estook.aparato_por_llave(text) to estook_api;

-- ── Pedirlo, dejarlo, cerrarlo y volver a abrirlo ────────────────────────────

create function estook.solo_lo_cierra_quien_paga()
returns trigger
language plpgsql
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  -- Un gerente edita la ficha de su local y por ahí no se cierra: esto va solo por `cambiar_el_cierre`,
  -- que mira quién lo pide y se ejecuta con otro usuario.
  if current_user = 'estook_api'
     and (new.activo, new.cierra_el, new.cerrado_en, new.cierre_pedido_por, new.cierre_pedido_en)
         is distinct from
         (old.activo, old.cierra_el, old.cerrado_en, old.cierre_pedido_por, old.cierre_pedido_en) then
    raise exception 'Un local lo cierra quien lleva la cuenta.' using errcode = '42501';
  end if;
  return new;
end;
$$;

comment on function estook.solo_lo_cierra_quien_paga() is
  'Nadie cierra ni abre un local editando su ficha (0199).';

create trigger local_solo_lo_cierra_quien_paga
  before update of activo, cierra_el, cerrado_en, cierre_pedido_por, cierre_pedido_en on estook.local
  for each row execute function estook.solo_lo_cierra_quien_paga();

-- `pedir` con su día, `dejarlo`, `abrir` y `cerrar`. Dice si ha cambiado algo. El último que queda no se
-- cierra: eso es darse de baja, y no dejaría a nadie dentro.
create function estook.cambiar_el_cierre(p_local uuid, p_que text, p_el timestamptz default null)
returns boolean
language plpgsql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  la_empresa uuid;
  su_nombre text;
  lo_que_quedaba jsonb;
  cambiado boolean;
begin
  select l.organizacion_id, l.nombre into la_empresa, su_nombre from estook.local l where l.id = p_local;
  if la_empresa is null
     or (not estook.es_el_sistema()
         and (p_que = 'cerrar'
              or estook.nivel_de_permiso_en_organizacion(
                   estook.persona_actual(), la_empresa, 'dato.facturacion') <> 'ver_y_editar')) then
    raise exception 'Un local lo cierra quien lleva la cuenta.' using errcode = '42501';
  end if;

  -- Dos a la vez, uno detrás de otro: si no, se podían cerrar los dos últimos.
  perform 1 from estook.local l where l.organizacion_id = la_empresa order by l.id for update;

  if p_que = 'pedir' then
    if p_el is null then
      raise exception 'Falta el día.' using errcode = '22004';
    end if;
    if not exists (select 1 from estook.local l
                    where l.organizacion_id = la_empresa and l.id <> p_local
                      and l.activo and l.cierra_el is null) then
      raise exception 'Es el único local que queda.' using errcode = '23514';
    end if;
    update estook.local l
       set cierra_el = p_el, cierre_pedido_por = estook.persona_actual(), cierre_pedido_en = now()
     where l.id = p_local and l.activo and l.cierra_el is null;
  elsif p_que = 'dejarlo' then
    update estook.local l
       set cierra_el = null, cierre_pedido_por = null, cierre_pedido_en = null
     where l.id = p_local and l.activo and l.cierra_el > now();
  elsif p_que = 'abrir' then
    update estook.local l
       set activo = true, cierra_el = null, cerrado_en = null, cierre_pedido_por = null, cierre_pedido_en = null
     where l.id = p_local and not l.activo;
  elsif p_que = 'cerrar' then
    select to_jsonb(q) into lo_que_quedaba from estook.lo_que_queda_abierto(p_local) q;
    update estook.local l
       set activo = false, cerrado_en = now()
     where l.id = p_local and l.activo and l.cierra_el <= now();
  else
    raise exception 'No se conoce «%».', p_que using errcode = '22023';
  end if;
  cambiado := found;
  -- Se apunta aquí, y no en la API, para que no haya un cierre sin apuntar: tampoco el que hace el reloj.
  if cambiado then
    insert into estook.auditoria (
      organizacion_id, local_id, persona_id, correlacion_id, accion, entidad, entidad_id, despues
    ) values (
      la_empresa, p_local, estook.persona_actual(),
      nullif(current_setting('estook.correlacion_id', true), '')::uuid,
      case p_que when 'pedir' then 'pedir_el_cierre' when 'dejarlo' then 'dejar_el_cierre'
                 when 'abrir' then 'volver_a_abrir' else 'cerrar' end,
      'local', p_local::text,
      jsonb_strip_nulls(jsonb_build_object('nombre', su_nombre, 'el', p_el, 'quedaba', lo_que_quedaba))
    );
  end if;
  return cambiado;
end;
$$;

comment on function estook.cambiar_el_cierre(uuid, text, timestamptz) is
  'Pide cerrar un local, lo deja, lo cierra o lo vuelve a abrir (0199). Lo primero que mira es quién.';

-- **Los cierres, al día con lo que dice Stripe.** Se llama cada vez que se guarda la suscripción, venga de
-- la pantalla, de un aviso repetido o del reloj: el resultado es el mismo.
create function estook.poner_los_cierres_al_dia(p_organizacion uuid)
returns void
language plpgsql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  s estook.suscripcion;
  siguen integer;
begin
  select * into s from estook.suscripcion x where x.organizacion_id = p_organizacion;
  if s.stripe_suscripcion is null or s.de_la_casa
     or not exists (select 1 from estook.local l
                     where l.organizacion_id = p_organizacion and l.activo and l.cierra_el > now()) then
    return;
  end if;
  select count(*) into siguen from estook.local l
   where l.organizacion_id = p_organizacion and l.activo and l.cierra_el is null;

  if s.cancela_al_acabar then
    -- Se da de baja entera: ese día acaba todo, y ninguno se cierra por su cuenta.
    update estook.local l
       set cierra_el = null, cierre_pedido_por = null, cierre_pedido_en = null
     where l.organizacion_id = p_organizacion and l.activo and l.cierra_el > now();
  elsif s.pide_el is not null then
    -- Lo pagado acaba otro día: se cierran ese.
    update estook.local l set cierra_el = s.pide_el
     where l.organizacion_id = p_organizacion and l.activo and l.cierra_el > now()
       and l.cierra_el <> s.pide_el;
  elsif coalesce(s.locales_pagados, 0) <= siguen then
    -- Ya se paga sin ellos: es hoy.
    update estook.local l set cierra_el = now()
     where l.organizacion_id = p_organizacion and l.activo and l.cierra_el > now();
  end if;
end;
$$;

comment on function estook.poner_los_cierres_al_dia(uuid) is
  'Pone el día de los locales que se van a cerrar igual que lo pedido en Stripe (0199).';

-- ── Lo que enseña Suscripción ────────────────────────────────────────────────

create function estook.los_locales_de_la_cuenta(p_organizacion uuid)
returns table (
  id uuid, nombre text, activo boolean, cierra_el timestamptz, cerrado_en timestamptz,
  zona_horaria text, mesas integer, cuentas integer, cajas text[], fichados integer, reservas integer
)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
#variable_conflict use_column
begin
  -- Uno cerrado no se ve por la política: por eso es una función, y solo para quien lleva la cuenta.
  if not estook.es_el_sistema()
     and estook.nivel_de_permiso_en_organizacion(
           estook.persona_actual(), p_organizacion, 'dato.facturacion') = 'sin_acceso' then
    raise exception 'Los locales de la cuenta los ve quien la lleva.' using errcode = '42501';
  end if;
  return query
    select l.id, l.nombre, l.activo, l.cierra_el, l.cerrado_en, l.zona_horaria,
           coalesce(q.mesas, 0), coalesce(q.cuentas, 0), coalesce(q.cajas, '{}'), coalesce(q.fichados, 0),
           -- Las reservas desde el día que se cierra, o desde el que se cerraría si se pide hoy.
           (select count(*)::integer from estook.reserva r
             where r.local_id = l.id and r.estado = 'reservada' and l.activo
               and r.empieza >= greatest(coalesce(l.cierra_el, s.periodo_hasta, now()), now()))
      from estook.local l
      join estook.suscripcion s on s.organizacion_id = l.organizacion_id
      left join lateral estook.lo_que_queda_abierto(l.id) q on l.activo and l.cierra_el <= now()
     where l.organizacion_id = p_organizacion
     order by l.creado_en, l.nombre;
end;
$$;

comment on function estook.los_locales_de_la_cuenta(uuid) is
  'Los locales de una empresa, abiertos y cerrados, para Ajustes › Suscripción (0199).';

-- ── Lo que hace el reloj ─────────────────────────────────────────────────────

create function estook.los_que_toca_cerrar()
returns table (
  local_id uuid, organizacion_id uuid, nombre text, cierra_el timestamptz,
  mesas integer, cuentas integer, cajas text[], fichados integer
)
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select l.id, l.organizacion_id, l.nombre, l.cierra_el, q.mesas, q.cuentas, q.cajas, q.fichados
    from estook.local l
    cross join lateral estook.lo_que_queda_abierto(l.id) q
   where estook.es_el_sistema() and l.activo and l.cierra_el <= now()
$$;

comment on function estook.los_que_toca_cerrar() is
  'Los locales a los que ya les ha llegado su día, con lo que les queda abierto (0199). Solo el sistema.';

-- Los que ya no trabajan y siguen conectados a Uber Eats o a Glovo.
create function estook.las_plataformas_de_los_cerrados()
returns table (local_id uuid, uber text, uber_entorno text, con_glovo boolean)
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select l.id, u.tienda_id, u.entorno, g.local_id is not null
    from estook.local l
    left join estook.tienda_de_uber u on u.local_id = l.id
    left join estook.tienda_de_glovo g on g.local_id = l.id
   where estook.es_el_sistema()
     and (not l.activo or estook.hasta_cuando_sirve(l.id) <= now())
     and l.cierra_el is not null
     and (u.local_id is not null or g.local_id is not null)
$$;

comment on function estook.las_plataformas_de_los_cerrados() is
  'Las tiendas de Uber Eats y de Glovo que hay que soltar porque su local ha cerrado (0199). Solo el sistema.';

do $$
declare
  la_funcion text;
begin
  foreach la_funcion in array array[
    'estook.hasta_cuando_sirve(uuid)',
    'estook.lo_que_queda_abierto(uuid)',
    'estook.solo_lo_cierra_quien_paga()',
    'estook.cambiar_el_cierre(uuid, text, timestamptz)',
    'estook.poner_los_cierres_al_dia(uuid)',
    'estook.los_locales_de_la_cuenta(uuid)',
    'estook.los_que_toca_cerrar()',
    'estook.las_plataformas_de_los_cerrados()'
  ]
  loop
    execute format('revoke all on function %s from public', la_funcion);
    execute format('grant execute on function %s to estook_api', la_funcion);
  end loop;
end
$$;

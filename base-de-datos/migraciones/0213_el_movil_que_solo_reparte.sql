-- 0213 · El móvil que solo reparte (el reparto del local, entrega 3; decisiones 0253 y 0256)
--
-- Un quinto aparato que se vincula, «Reparto»: el móvil de quien solo reparte. Enseña sus entregas y nada
-- más. Un camarero sigue repartiendo con su comandero, sin cambios.
--
--   1. **La función «reparto»**, en el aparato y en el código con el que se vincula.
--   2. **Siempre es de alguien**: sale a la calle, y en él solo entra su dueño con su PIN.
--   3. **Vale mientras esa persona pueda cobrar** en el local (`aparato_por_llave`). Un comandero personal
--      sigue mirando si toma nota, como hasta hoy.
--
-- No hay tablas nuevas. Lo que puede hacer lo deciden sus comandos, y su turno es siempre el del reparto
-- (`turno_del_operador.solo_reparto`, 0212), que no abre ni la sala, ni la caja, ni los tickets.

-- ═══ 1 y 2 · La función, y de quién es ══════════════════════════════════════════

alter table estook.terminal
  drop constraint terminal_funcion_conocida,
  drop constraint terminal_dueno_en_el_comandero,
  add constraint terminal_funcion_conocida check (
    funcion in ('caja', 'comandero', 'cocina', 'barra', 'fichar', 'appcc', 'reparto')
  ),
  add constraint terminal_dueno_en_el_comandero check (
    persona_id is null or funcion in ('comandero', 'reparto')
  ),
  add constraint terminal_el_de_reparto_es_de_alguien check (
    funcion <> 'reparto' or persona_id is not null
  );

alter table estook.codigo_para_vincular
  drop constraint codigo_funcion_conocida,
  drop constraint codigo_dueno_en_el_comandero,
  add constraint codigo_funcion_conocida check (
    funcion in ('caja', 'comandero', 'cocina', 'barra', 'fichar', 'reparto')
  ),
  add constraint codigo_dueno_en_el_comandero check (
    persona_id is null or funcion in ('comandero', 'reparto')
  ),
  add constraint codigo_el_de_reparto_es_de_alguien check (
    funcion <> 'reparto' or persona_id is not null
  );

comment on table estook.terminal is
  'Un aparato del local con su propia llave y su función (0057, 0068, 0107, 0238, 0256): caja, comandero, pantalla de cocina, pantalla de barra, reparto, fichar o la tablet del APPCC. Desvincularlo lo deja sin valer en la petición siguiente.';
comment on column estook.terminal.persona_id is
  'De quién es, si es un comandero personal o un móvil de reparto: solo entra su PIN. Si deja el local, el aparato deja de valer.';

-- ═══ 3 · Hasta cuándo vale ══════════════════════════════════════════════════════

-- La de la 0199, entera, con el permiso que pide cada aparato.
create or replace function estook.aparato_por_llave(p_huella text)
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
       -- El móvil de reparto es de quien cobra en la puerta; el comandero, de quien toma nota.
       or (d.activa and estook.nivel_de_permiso(
             t.persona_id, t.local_id,
             case when t.funcion = 'reparto' then 'accion.cobrar' else 'accion.tomar_nota' end
           ) <> 'sin_acceso')
     )
$function$;

revoke all on function estook.aparato_por_llave(text) from public;
grant execute on function estook.aparato_por_llave(text) to estook_api;

-- Lo contrario de la 0213. Los móviles de reparto pasan a ser el comandero personal de quien los llevaba. No
-- se borran: sus tickets dicen desde qué aparato salieron. Si no puede tomar nota, su aparato no vale para
-- nada hasta que se vincule otra vez.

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
       or (d.activa and estook.nivel_de_permiso(t.persona_id, t.local_id, 'accion.tomar_nota') <> 'sin_acceso')
     )
$function$;

revoke all on function estook.aparato_por_llave(text) from public;
grant execute on function estook.aparato_por_llave(text) to estook_api;

delete from estook.codigo_para_vincular where funcion = 'reparto';
update estook.terminal set funcion = 'comandero' where funcion = 'reparto';

alter table estook.codigo_para_vincular
  drop constraint codigo_el_de_reparto_es_de_alguien,
  drop constraint codigo_dueno_en_el_comandero,
  drop constraint codigo_funcion_conocida,
  add constraint codigo_dueno_en_el_comandero check (persona_id is null or funcion = 'comandero'),
  add constraint codigo_funcion_conocida check (
    funcion in ('caja', 'comandero', 'cocina', 'barra', 'fichar')
  );

alter table estook.terminal
  drop constraint terminal_el_de_reparto_es_de_alguien,
  drop constraint terminal_dueno_en_el_comandero,
  drop constraint terminal_funcion_conocida,
  add constraint terminal_dueno_en_el_comandero check (persona_id is null or funcion = 'comandero'),
  add constraint terminal_funcion_conocida check (
    funcion in ('caja', 'comandero', 'cocina', 'barra', 'fichar', 'appcc')
  );

comment on table estook.terminal is
  'Un aparato del local con su propia llave y su función (0057, 0068, 0107): caja, comandero, pantalla de cocina, pantalla de barra o fichar. Desvincularlo lo deja sin valer en la petición siguiente.';
comment on column estook.terminal.persona_id is
  'De quién es, si es un comandero personal (su móvil): solo entra su PIN. Si deja el local, el aparato deja de valer.';

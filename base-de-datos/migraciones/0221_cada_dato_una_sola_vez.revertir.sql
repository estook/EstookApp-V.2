-- Deshace la 0221. Se pierde la ficha de la empresa (en Stripe sigue): el NIF se vuelve a escribir en cada sitio.
alter table plataforma.stripe drop column sin_iva;

create or replace function estook.que_haya_quien_venda_online()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not exists (
    select 1 from estook.local l join estook.empresa e on e.id = l.empresa_id
     where l.id = new.local_id and nullif(btrim(e.nif), '') is not null
       and l.correo_para_clientes is not null
  ) then
    raise exception 'falta_quien_vende' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function estook.guardar_la_empresa(
  p_local                 uuid,
  p_empresa               uuid,
  p_nif                   text,
  p_nombre                text,
  p_nombre_comercial      text,
  p_persona               text,
  p_calle                 text,
  p_numero                text,
  p_codigo_postal         text,
  p_municipio             text,
  p_provincia             text,
  p_titular               uuid,
  p_representante_nombre  text,
  p_representante_nif     text
)
returns uuid
language plpgsql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  la_organizacion uuid := estook.la_organizacion_del_alta(p_local);
  la_empresa      uuid;
  la_de_antes     estook.empresa;
  la_quitada      uuid;
  recuperada      boolean := false;
begin
  if p_titular is null
     or estook.nivel_de_permiso(p_titular, p_local, 'accion.alta_de_facturacion') <> 'ver_y_editar' then
    raise exception 'titular_sin_permiso' using errcode = 'P0001';
  end if;

  -- La quitada de esta cuenta con ese NIF vuelve: es la misma empresa (0129).
  if p_empresa is null then
    select e.id into la_quitada from estook.empresa e
     where e.organizacion_id = la_organizacion and e.nif = p_nif
       and not e.de_pruebas and e.quitada_en is not null
     order by e.quitada_en desc
     limit 1;
    if la_quitada is not null then
      if exists (
        select 1 from estook.empresa e
         where e.nif = p_nif and not e.de_pruebas and e.quitada_en is null
      ) then
        raise exception 'nif_de_otra_empresa' using errcode = 'P0001';
      end if;
      update estook.empresa set quitada_en = null, quitada_por = null where id = la_quitada;
      p_empresa := la_quitada;
      recuperada := true;
    end if;
  end if;

  if p_empresa is null then
    if exists (
      select 1 from estook.empresa e where e.nif = p_nif and not e.de_pruebas and e.quitada_en is null
    ) then
      raise exception 'nif_de_otra_empresa' using errcode = 'P0001';
    end if;
    insert into estook.empresa (
      organizacion_id, nif, nombre, nombre_comercial, persona, calle, numero, codigo_postal,
      municipio, provincia, comprobada_en, titular_id, representante_nombre, representante_nif,
      creada_por
    ) values (
      la_organizacion, p_nif, btrim(p_nombre), nullif(btrim(coalesce(p_nombre_comercial, '')), ''),
      p_persona, btrim(p_calle), btrim(p_numero), p_codigo_postal, btrim(p_municipio),
      btrim(p_provincia), now(), p_titular, nullif(btrim(coalesce(p_representante_nombre, '')), ''),
      nullif(btrim(coalesce(p_representante_nif, '')), ''), estook.persona_actual()
    )
    returning id into la_empresa;
  else
    select * into la_de_antes from estook.empresa e
     where e.id = p_empresa and e.organizacion_id = la_organizacion and e.quitada_en is null
     for update;
    if la_de_antes.id is null then
      raise exception 'no_existe' using errcode = 'P0001';
    end if;
    if la_de_antes.de_pruebas then
      raise exception 'empresa_de_pruebas' using errcode = 'P0001';
    end if;
    if la_de_antes.nif <> p_nif and la_de_antes.en_verifacti_en is not null then
      raise exception 'nif_no_se_cambia' using errcode = 'P0001';
    end if;
    update estook.empresa
       set nif = p_nif, nombre = btrim(p_nombre),
           nombre_comercial = nullif(btrim(coalesce(p_nombre_comercial, '')), ''),
           persona = p_persona, calle = btrim(p_calle), numero = btrim(p_numero),
           codigo_postal = p_codigo_postal, municipio = btrim(p_municipio),
           provincia = btrim(p_provincia), comprobada_en = now(), titular_id = p_titular,
           representante_nombre = nullif(btrim(coalesce(p_representante_nombre, '')), ''),
           representante_nif = nullif(btrim(coalesce(p_representante_nif, '')), ''),
           -- Otro domicilio puede ser otra hacienda: el paso 2 se vuelve a contestar.
           foral = case when codigo_postal = p_codigo_postal then foral else null end,
           cambiada_en = now()
     where id = p_empresa;
    la_empresa := p_empresa;
  end if;

  update estook.local set empresa_id = la_empresa where id = p_local;
  perform estook.apuntar_lo_del_alta(
    p_local,
    case when recuperada then 'recuperar' when p_empresa is null then 'crear' else 'modificar' end,
    'empresa', la_empresa,
    jsonb_build_object('nif', p_nif, 'nombre', btrim(p_nombre), 'titular', p_titular)
  );
  return la_empresa;
end;
$$;

drop trigger local_sin_cajas_abiertas on estook.local;
drop trigger empresa_sin_cajas_abiertas on estook.empresa;
drop function estook.sin_cajas_abiertas_al_mudarse();

create or replace function facturacion.preparar_el_documento(
  p_local            uuid,
  p_tipo             text,
  p_fecha_operacion  date,
  p_descripcion      text,
  p_lineas           jsonb,
  p_desglose         jsonb,
  p_base             integer,
  p_cuota            integer,
  p_total            integer,
  p_donde            text,
  p_origen           text,
  p_terminal         uuid,
  -- La hora la pone la API, nunca el reloj de la base (Plan, regla 10).
  p_en               timestamptz,
  p_destinatario     jsonb default null,
  p_vencimiento      date default null,
  p_rehace           uuid default null
)
returns table (id uuid, serie text, numero integer)
language plpgsql
volatile
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
#variable_conflict use_column
declare
  la_empresa   estook.empresa%rowtype;
  el_local     estook.local%rowtype;
  la_serie     facturacion.serie%rowtype;
  el_tipo      text;
  el_texto     text;
  el_numero    integer;
  el_id        uuid;
  la_modalidad text;
begin
  -- Cada origen, con su permiso (0137). El cobro, desde R3 · 1 (0144), con el suyo.
  if p_rehace is not null then
    if not estook.puede_editar('accion.corregir_datos', p_local) then
      raise exception 'sin_permiso' using errcode = 'P0001';
    end if;
    if p_origen not in ('ticket_de_prueba', 'cobro', 'canje', 'a_mano', 'senal', 'devolucion', 'correccion', 'pedida') then
      raise exception 'origen_desconocido' using errcode = 'P0001';
    end if;
  elsif p_origen = 'cobro' then
    if not estook.puede_editar('accion.cobrar', p_local) then
      raise exception 'sin_permiso' using errcode = 'P0001';
    end if;
  elsif p_origen = 'ticket_de_prueba' then
    perform estook.la_organizacion_del_alta(p_local);
  elsif p_origen = 'canje' then
    if not estook.puede_editar('accion.factura_de_un_ticket', p_local) then
      raise exception 'sin_permiso' using errcode = 'P0001';
    end if;
  elsif p_origen = 'pedida' then
    -- La pide el cliente en la página, sin sesión: la API lo hace como el sistema (0141).
    if not estook.es_el_sistema() then
      raise exception 'sin_permiso' using errcode = 'P0001';
    end if;
  elsif p_origen in ('a_mano', 'senal') then
    if not estook.puede_editar('accion.factura_a_mano', p_local) then
      raise exception 'sin_permiso' using errcode = 'P0001';
    end if;
  elsif p_origen = 'devolucion' then
    if not estook.puede_editar('accion.devolver', p_local) then
      raise exception 'sin_permiso' using errcode = 'P0001';
    end if;
  elsif p_origen = 'correccion' then
    if not estook.puede_editar('accion.corregir_datos', p_local) then
      raise exception 'sin_permiso' using errcode = 'P0001';
    end if;
  else
    raise exception 'origen_desconocido' using errcode = 'P0001';
  end if;

  select * into el_local from estook.local l where l.id = p_local;
  if el_local.empresa_id is null then
    raise exception 'falta_la_empresa' using errcode = 'P0001';
  end if;
  select * into la_empresa from estook.empresa e where e.id = el_local.empresa_id;

  -- **Cómo factura de verdad ahora** (T6 · 3, 0158): «sin envío» elegida en un año que empezó con
  -- VERI*FACTU espera al 1 de enero (`modalidad_desde`); hasta entonces se emite con VERI*FACTU.
  la_modalidad := case
    when la_empresa.modalidad = 'sin_envio' and la_empresa.modalidad_desde > p_en then 'verifactu'
    else la_empresa.modalidad
  end;
  -- Lo que pide el alta antes de emitir (Anexo 4.3): sin envío, una caja que firma en el local (si
  -- su certificado ha caducado, el documento espera y se da justificante); con VERI*FACTU, el alta
  -- en Verifacti y la autorización (salvo la de pruebas).
  if la_modalidad = 'sin_envio' and not facturacion.hay_caja_que_firma(p_local) then
    raise exception 'sin_envio_sin_caja' using errcode = 'P0001';
  end if;
  if la_modalidad = 'verifactu' and (
    la_empresa.en_verifacti_en is null
    or (la_empresa.autorizacion <> 'correcta' and not la_empresa.de_pruebas)
  ) then
    raise exception 'empresa_sin_terminar' using errcode = 'P0001';
  end if;
  -- Un ticket de prueba solo en pruebas: en real no se imprime nada de mentira (Anexo 4.12).
  if p_origen = 'ticket_de_prueba' and la_empresa.entorno <> 'pruebas' then
    raise exception 'empresa_en_real' using errcode = 'P0001';
  end if;
  -- La operación puede ser de antes, nunca de después: Verifacti lo rechazaría.
  if p_fecha_operacion > (p_en at time zone el_local.zona_horaria)::date then
    raise exception 'fecha_futura' using errcode = 'P0001';
  end if;

  el_tipo := case when p_tipo = 'F2' then 'ticket'
                  when p_tipo in ('F1', 'F3') then 'factura'
                  else 'rectificativa' end;
  select * into la_serie from facturacion.serie s
   where s.local_id = p_local and s.tipo = el_tipo
   order by s.puesta_en desc
   limit 1;
  if la_serie.id is null or la_serie.empresa_id <> la_empresa.id then
    raise exception 'falta_la_serie' using errcode = 'P0001';
  end if;

  -- **El año en que se hace**, en la hora del local: una factura de enero por una comida de
  -- diciembre no se numera en la serie del año pasado.
  el_texto := la_serie.prefijo || '-'
              || to_char(p_en at time zone el_local.zona_horaria, 'YYYY') || '-';
  -- El candado de **su** serie: dura lo que esta transacción, que son milisegundos.
  perform pg_advisory_xact_lock(
    hashtextextended(la_empresa.id::text || '|' || la_empresa.entorno || '|' || el_texto, 0)
  );
  select coalesce(max(d.numero), 0) + 1 into el_numero
    from facturacion.documento d
   where d.empresa_id = la_empresa.id and d.entorno = la_empresa.entorno and d.serie = el_texto;

  insert into facturacion.documento (
    empresa_id, local_id, serie_id, entorno, modalidad, tipo, serie, numero, fecha_operacion,
    descripcion, lineas, desglose, base, cuota, total, empresa_copia, donde, origen,
    preparado_por, desde_terminal, preparado_en, destinatario, vencimiento
  ) values (
    la_empresa.id, p_local, la_serie.id, la_empresa.entorno, la_modalidad, p_tipo,
    el_texto, el_numero, p_fecha_operacion, p_descripcion, p_lineas, p_desglose, p_base, p_cuota,
    p_total,
    jsonb_build_object(
      'local', coalesce(nullif(btrim(la_empresa.nombre_comercial), ''), el_local.nombre),
      'nombre', la_empresa.nombre,
      'nif', la_empresa.nif,
      'domicilio', la_empresa.calle || ' ' || la_empresa.numero || ', '
                   || la_empresa.codigo_postal || ' ' || la_empresa.municipio,
      'de_pruebas', la_empresa.de_pruebas
    ),
    nullif(btrim(coalesce(p_donde, '')), ''), p_origen, estook.persona_actual(), p_terminal, p_en,
    p_destinatario, p_vencimiento
  )
  returning facturacion.documento.id into el_id;

  return query select el_id, el_texto, el_numero;
end;
$$;

create or replace function facturacion.lo_que_falta_para_vender(p_local uuid, p_en timestamptz)
returns text
language plpgsql
stable
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
declare
  la_empresa   estook.empresa%rowtype;
  la_modalidad text;
  la_serie     facturacion.serie%rowtype;
begin
  if not estook.es_el_sistema() then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  select e.* into la_empresa
    from estook.local l join estook.empresa e on e.id = l.empresa_id
   where l.id = p_local;
  if la_empresa.id is null then
    return 'falta_la_empresa';
  end if;
  la_modalidad := case
    when la_empresa.modalidad = 'sin_envio' and la_empresa.modalidad_desde > p_en then 'verifactu'
    else la_empresa.modalidad
  end;
  if la_modalidad = 'sin_envio' and not facturacion.hay_caja_que_firma(p_local) then
    return 'sin_envio_sin_caja';
  end if;
  if la_modalidad = 'verifactu' and (
    la_empresa.en_verifacti_en is null
    or (la_empresa.autorizacion <> 'correcta' and not la_empresa.de_pruebas)
  ) then
    return 'empresa_sin_terminar';
  end if;
  select s.* into la_serie from facturacion.serie s
   where s.local_id = p_local and s.tipo = 'ticket'
   order by s.puesta_en desc
   limit 1;
  if la_serie.id is null or la_serie.empresa_id <> la_empresa.id then
    return 'falta_la_serie';
  end if;
  return null;
end;
$$;

drop function estook.no_hay_tickets_ahi(estook.empresa, text);
drop function estook.quien_vende_en(uuid);
drop function estook.foral_del_codigo_postal(text);
drop table estook.datos_fiscales;

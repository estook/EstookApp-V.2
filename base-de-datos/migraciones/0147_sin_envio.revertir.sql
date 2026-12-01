-- Deshace la 0147. Solo se puede si ninguna empresa factura sin envío ni hay documentos sin envío: lo
-- firmado es fiscal y no se tira (Anexo 2). Si los hay, falla antes de tocar nada.
do $$
begin
  if exists (select 1 from facturacion.documento where modalidad = 'sin_envio')
     or exists (select 1 from estook.empresa where modalidad = 'sin_envio') then
    raise exception 'Hay documentos o empresas sin envío: la 0147 no se deshace.';
  end if;
end;
$$;

-- Las dos funciones como estaban (la 0116 y la 0099), enteras.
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

  -- Lo que pide el alta antes de emitir (Anexo 4.3): sin envío todavía no existe (T6 · 3), y
  -- con VERI*FACTU hacen falta el alta en Verifacti y la autorización (salvo la de pruebas).
  if la_empresa.modalidad = 'sin_envio' then
    raise exception 'sin_envio_todavia_no' using errcode = 'P0001';
  end if;
  if la_empresa.modalidad = 'verifactu' and (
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
    la_empresa.id, p_local, la_serie.id, la_empresa.entorno, la_empresa.modalidad, p_tipo,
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

create or replace function estook.elegir_la_modalidad(p_local uuid, p_modalidad text)
returns void
language plpgsql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  la_empresa estook.empresa;
begin
  perform estook.la_organizacion_del_alta(p_local);
  select e.* into la_empresa
    from estook.empresa e join estook.local l on l.empresa_id = e.id
   where l.id = p_local
   for update of e;
  if la_empresa.id is null then
    raise exception 'falta_la_empresa' using errcode = 'P0001';
  end if;
  if la_empresa.de_pruebas then
    raise exception 'empresa_de_pruebas' using errcode = 'P0001';
  end if;
  if p_modalidad not in ('verifactu', 'sin_envio') or la_empresa.modalidad = 'fuera_sii' then
    raise exception 'fuera_solo_con_el_sii' using errcode = 'P0001';
  end if;
  if p_modalidad = 'sin_envio' then
    raise exception 'sin_envio_todavia_no' using errcode = 'P0001';
  end if;
  if la_empresa.modalidad = p_modalidad then
    return;
  end if;
  update estook.empresa
     set modalidad = p_modalidad, modalidad_desde = now(), modalidad_por = estook.persona_actual(),
         cambiada_en = now()
   where id = la_empresa.id;
  perform estook.apuntar_lo_del_alta(
    p_local, 'elegir', 'modalidad', la_empresa.id,
    jsonb_build_object('de', la_empresa.modalidad, 'a', p_modalidad)
  );
end;
$$;

drop function facturacion.contestar_a_la_peticion(uuid, uuid, text, integer, text, text, timestamptz);
drop function facturacion.las_firmas_del_periodo(uuid, date, date);
drop function facturacion.lo_que_le_piden_a_la_caja(uuid);
drop function facturacion.pedir_a_la_caja(uuid, text, text, date, date, timestamptz);
drop function facturacion.guardar_el_evento(uuid, bigint, text, text, text, text, timestamptz, text, timestamptz);
drop function facturacion.guardar_la_firma(uuid, uuid, uuid, text, bigint, text, text, text, timestamptz, text, timestamptz);
drop function facturacion.lo_que_hay_que_firmar(uuid, integer);
drop function facturacion.apuntar_la_revocacion(uuid, text, text, timestamptz);
drop function facturacion.poner_la_caja_que_firma(uuid, uuid, text, text, text, text, text, timestamptz, timestamptz, timestamptz);
drop function facturacion.la_caja_de_la_terminal(uuid);
drop function facturacion.hay_caja_que_firma(uuid);
drop function facturacion.la_caja_que_firma_en(uuid, timestamptz);

drop table facturacion.respuesta_de_la_caja;
drop table facturacion.peticion_a_la_caja;
drop table facturacion.evento_de_la_caja;
drop table facturacion.firma;
drop table facturacion.revocacion_mirada;
drop table facturacion.certificado_de_la_caja;
drop table facturacion.caja_que_firma;

alter table facturacion.documento drop constraint documento_modalidad_conocida;
alter table facturacion.documento add constraint documento_modalidad_conocida
  check (modalidad in ('verifactu', 'fuera_sii'));

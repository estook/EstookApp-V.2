-- 0148 · El ticket de verdad sin internet, en «sin envío» (T6 · 3, decisión 0159)
--
-- En «sin envío» el sistema de facturación es la caja del local: tiene el certificado y su cadena. Sin
-- internet ya no da un justificante, sino **el ticket**, numerado y firmado allí en el momento, como pide
-- la ley: el registro «de forma simultánea o inmediatamente anterior a la expedición de cada factura»
-- (RD 1007/2023, art. 9) y la factura «en el momento de realizarse la operación» (RD 1619/2012, art.
-- 11.1). Lo numera **en una serie suya**, la del ticket del local con «-C» delante del año
-- («T-LUR-C-2027-000012»), en la que Estook no numera nunca.
--
-- Al volver internet, la caja sube cada uno **con su documento**, en el orden de su cadena:
--
--   1. `facturacion.ticket_sin_internet`: une el documento al código del cobro que lo pagó (el mismo
--      `J-…` que traerá el cobro al subir desde su aparato). No es un justificante: el cliente se
--      llevó el ticket.
--   2. `facturacion.guardar_lo_firmado_sin_internet`: guarda el documento con el número de la caja si
--      encaja (su serie, el número siguiente, la fecha del registro, la caja que firmaba entonces con
--      su certificado en vigor) y su firma en la cadena (`guardar_la_firma`, 0147). Repetido igual, no
--      hace nada. La API comprueba antes la firma, la huella y que el registro dice lo mismo.
--   3. **El sistema ve las series** (como la empresa en la 0146): la caja recoge con su llave, sin
--      persona dentro, el prefijo de los tickets del local para su serie. Solo leer.

-- ═══ 0 · El sistema ve las series ═══════════════════════════════════════════════

alter policy serie_la_ve_quien_ve_el_local on facturacion.serie
  using (
    estook.es_el_sistema()
    or local_id in (select local_id from estook.locales_visibles(estook.persona_actual()))
  );

-- ═══ 1 · El código del cobro ════════════════════════════════════════════════════

create table facturacion.ticket_sin_internet (
  documento_id  uuid         primary key references facturacion.documento (id),
  -- El código que nació en el aparato al cobrar: con él, el cobro encuentra su ticket al subir.
  codigo        text         not null unique,
  firmado_en    timestamptz  not null,
  constraint ticket_sin_internet_codigo_con_forma check (codigo ~ '^J-[0-9A-F]{10}$')
);
comment on table facturacion.ticket_sin_internet is
  'El ticket que la caja firmó sin internet en «sin envío» (0159), con el código del cobro que lo pagó. Solo se inserta.';

create trigger ticket_sin_internet_solo_se_inserta before update or delete on facturacion.ticket_sin_internet
  for each row execute function facturacion.solo_se_inserta();
create trigger ticket_sin_internet_no_se_vacia before truncate on facturacion.ticket_sin_internet
  for each statement execute function facturacion.solo_se_inserta();
alter table facturacion.ticket_sin_internet enable row level security;
revoke all on facturacion.ticket_sin_internet from public;
grant select on facturacion.ticket_sin_internet to estook_api;
create policy ticket_sin_internet_lo_ve_quien_ve_el_documento on facturacion.ticket_sin_internet
  for select using (documento_id in (select id from facturacion.documento));

-- ═══ 2 · Guardar lo firmado sin internet ════════════════════════════════════════

create function facturacion.guardar_lo_firmado_sin_internet(
  p_terminal        uuid,
  p_codigo          text,
  p_serie           text,
  p_numero          integer,
  p_fecha           date,
  p_lineas          jsonb,
  p_desglose        jsonb,
  p_base            integer,
  p_cuota           integer,
  p_total           integer,
  p_donde           text,
  p_orden           bigint,
  p_xml             text,
  p_huella          text,
  p_huella_anterior text,
  p_generado_en     timestamptz,
  p_qr              text,
  p_en              timestamptz
)
returns boolean
language plpgsql
volatile
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
declare
  la_caja      facturacion.caja_que_firma;
  el_local     estook.local;
  la_empresa   estook.empresa;
  la_serie     facturacion.serie%rowtype;
  ya           facturacion.documento;
  el_ultimo    integer;
  el_id        uuid;
begin
  la_caja := facturacion.la_caja_de_la_terminal(p_terminal);
  if la_caja.id is null then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  select l.* into el_local from estook.local l where l.id = la_caja.local_id;
  select e.* into la_empresa from estook.empresa e where e.id = el_local.empresa_id;
  if la_empresa.id is null or la_empresa.id <> la_caja.empresa_id then
    raise exception 'falta_la_empresa' using errcode = 'P0001';
  end if;

  -- Firmó esta caja con un certificado suyo en vigor en ese momento (aunque después se haya puesto
  -- otro: renovarlo al volver internet no deja sin subir lo firmado con el anterior), y no después
  -- de ahora.
  if not exists (
    select 1 from facturacion.certificado_de_la_caja k
     where k.caja_id = la_caja.id and k.desde <= p_generado_en and k.hasta > p_generado_en
  ) then
    raise exception 'certificado_fuera_de_plazo' using errcode = 'P0001';
  end if;
  if p_generado_en > p_en + interval '5 minutes' then
    raise exception 'fecha_futura' using errcode = 'P0001';
  end if;
  -- La fecha del ticket es la del registro, en la hora del local.
  if p_fecha <> (p_generado_en at time zone el_local.zona_horaria)::date then
    raise exception 'faltan_datos' using errcode = 'P0001';
  end if;
  if p_codigo !~ '^J-[0-9A-F]{10}$' then
    raise exception 'faltan_datos' using errcode = 'P0001';
  end if;

  -- **Su serie**: la de tickets del local (la de entonces o una anterior) con «-C» y el año del
  -- registro. Ninguna otra: en las de Estook solo numera Estook.
  select s.* into la_serie from facturacion.serie s
   where s.local_id = la_caja.local_id and s.tipo = 'ticket'
     and s.prefijo || '-C-' || to_char(p_generado_en at time zone el_local.zona_horaria, 'YYYY') || '-'
         = p_serie
   order by s.puesta_en desc
   limit 1;
  if la_serie.id is null then
    raise exception 'serie_de_otro' using errcode = 'P0001';
  end if;

  -- Un reintento de lo mismo (la caja reintenta si no le llega la respuesta): ya está.
  select d.* into ya from facturacion.documento d
   where d.empresa_id = la_empresa.id and d.entorno = la_empresa.entorno
     and d.serie = p_serie and d.numero = p_numero;
  if ya.id is not null then
    if exists (
      select 1 from facturacion.firma f
       where f.documento_id = ya.id and f.clase = 'alta' and f.huella = p_huella
         and f.caja_id = la_caja.id
    ) then
      return false;
    end if;
    raise exception 'ya_firmado' using errcode = 'P0001';
  end if;

  -- **El número siguiente**, con el mismo candado que la serie de Estook: sin huecos.
  perform pg_advisory_xact_lock(
    hashtextextended(la_empresa.id::text || '|' || la_empresa.entorno || '|' || p_serie, 0)
  );
  select coalesce(max(d.numero), 0) into el_ultimo
    from facturacion.documento d
   where d.empresa_id = la_empresa.id and d.entorno = la_empresa.entorno and d.serie = p_serie;
  if p_numero <> el_ultimo + 1 then
    raise exception 'no_encaja_en_la_serie' using errcode = 'P0001';
  end if;

  insert into facturacion.documento (
    empresa_id, local_id, serie_id, entorno, modalidad, tipo, serie, numero, fecha_operacion,
    descripcion, lineas, desglose, base, cuota, total, empresa_copia, donde, origen,
    preparado_por, desde_terminal, preparado_en, destinatario, vencimiento
  ) values (
    la_empresa.id, la_caja.local_id, la_serie.id, la_empresa.entorno, 'sin_envio', 'F2',
    p_serie, p_numero, p_fecha, 'Servicio de restauración', p_lineas, p_desglose, p_base, p_cuota,
    p_total,
    jsonb_build_object(
      'local', coalesce(nullif(btrim(la_empresa.nombre_comercial), ''), el_local.nombre),
      'nombre', la_empresa.nombre,
      'nif', la_empresa.nif,
      'domicilio', la_empresa.calle || ' ' || la_empresa.numero || ', '
                   || la_empresa.codigo_postal || ' ' || la_empresa.municipio,
      'de_pruebas', la_empresa.de_pruebas
    ),
    nullif(btrim(coalesce(p_donde, '')), ''), 'cobro', null, p_terminal, p_generado_en, null, null
  )
  returning facturacion.documento.id into el_id;

  -- Su firma, en la cadena de la caja: el siguiente sitio y enganchado al anterior (0147).
  perform facturacion.guardar_la_firma(
    p_terminal, el_id, null, 'alta', p_orden, p_xml, p_huella, p_huella_anterior, p_generado_en,
    p_qr, p_en
  );
  insert into facturacion.ticket_sin_internet (documento_id, codigo, firmado_en)
  values (el_id, p_codigo, p_generado_en);
  return true;
end;
$$;

comment on function facturacion.guardar_lo_firmado_sin_internet(
  uuid, text, text, integer, date, jsonb, jsonb, integer, integer, integer, text, bigint, text, text,
  text, timestamptz, text, timestamptz
) is
  'Guarda el ticket que la caja firmó sin internet (0159), con su número de la caja y su firma en la cadena. Repetido igual, no hace nada.';

revoke all on function facturacion.guardar_lo_firmado_sin_internet(
  uuid, text, text, integer, date, jsonb, jsonb, integer, integer, integer, text, bigint, text, text,
  text, timestamptz, text, timestamptz
) from public;
grant execute on function facturacion.guardar_lo_firmado_sin_internet(
  uuid, text, text, integer, date, jsonb, jsonb, integer, integer, integer, text, bigint, text, text,
  text, timestamptz, text, timestamptz
) to estook_api;

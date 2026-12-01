-- 0147 · T6 · 3 · Sin envío, la modalidad «NO VERI*FACTU» (decisión 0158; maqueta aprobada el 30-nov)
--
-- Sin envío, cada registro lo crea **y lo firma la caja del local** con el certificado del restaurante,
-- que nunca sube a Estook (Orden HAC/1177/2024, art. 14; especificación de firma de la AEAT v0.1.5,
-- apartado 3). Estook numera como siempre (`preparar_el_documento`) y guarda **una copia** de lo que la
-- caja firma: aquí no se firma nada ni se guarda ninguna clave.
--
--   1. `documento.modalidad` admite `sin_envio`.
--   2. **La caja que firma** cada local (`caja_que_firma`), con su número de instalación, que no se repite
--      nunca (aclaraciones a desarrolladores de la AEAT, punto 4), y **lo que se sabe de su certificado**
--      (`certificado_de_la_caja`: de quién es, quién lo emitió, hasta cuándo vale) y de su revocación
--      (`revocacion_mirada`). Nunca la clave ni la contraseña.
--   3. **La copia de cada firma** (`firma`): el registro XML tal cual lo firmó la caja, su huella y su
--      sitio en la cadena. Al llegar, el documento queda «Firmado» (un `registro` con su QR de cotejo);
--      si es una anulación, queda anulado.
--   4. **El registro de eventos** de cada caja (`evento_de_la_caja`), encadenado y firmado (art. 9).
--   5. **Lo que se le pide a la caja** desde Estook (`peticion_a_la_caja`, `respuesta_de_la_caja`):
--      contestar a un requerimiento de Hacienda (art. 18) o descargar un periodo (art. 8.2).
--   6. `elegir_la_modalidad` deja elegir «sin envío» (con la caja y el certificado), y empieza el 1 de
--      enero si ese año ya se facturó con VERI*FACTU (RD 1007/2023, art. 16.5).
--   7. `preparar_el_documento` emite sin envío cuando toca, y sin caja que firme no deja.
--
-- Todo lo nuevo es de solo inserción, como lo fiscal (Anexo 2): lo ve quien lleva la facturación y el
-- sistema, y se escribe solo con las funciones de abajo.

alter table facturacion.documento drop constraint documento_modalidad_conocida;
alter table facturacion.documento add constraint documento_modalidad_conocida
  check (modalidad in ('verifactu', 'fuera_sii', 'sin_envio'));

-- ═══ La caja que firma ══════════════════════════════════════════════════════════

create table facturacion.caja_que_firma (
  id                  uuid         primary key default gen_random_uuid(),
  empresa_id          uuid         not null references estook.empresa (id),
  local_id            uuid         not null references estook.local (id),
  terminal_id         uuid         not null references estook.terminal (id),
  -- «20261130180500»: cuándo se instaló, como recomienda la AEAT. Cada caja el suyo, para siempre.
  numero_instalacion  text         not null,
  desde               timestamptz  not null,
  puesta_por          uuid         references estook.persona (id),
  constraint caja_que_firma_numero_con_forma check (numero_instalacion ~ '^[0-9A-Za-z-]{1,100}$'),
  constraint caja_que_firma_numero_unico unique (empresa_id, numero_instalacion)
);
comment on table facturacion.caja_que_firma is
  'La caja que firma los registros de «sin envío» de un local (0158), con su número de instalación (aclaraciones de la AEAT, punto 4). La que vale es la última de una caja viva. Solo se inserta.';
create index caja_que_firma_del_local on facturacion.caja_que_firma (local_id, desde desc);

create table facturacion.certificado_de_la_caja (
  id               bigint       generated always as identity primary key,
  caja_id          uuid         not null references facturacion.caja_que_firma (id),
  -- El NIF del titular a efectos de facturar: el de la empresa, o el de la persona si no hay.
  nif              text         not null,
  nombre           text         not null,
  emisor           text         not null,
  numero_de_serie  text         not null,
  desde            timestamptz  not null,
  hasta            timestamptz  not null,
  puesto_por       uuid         references estook.persona (id),
  puesto_en        timestamptz  not null,
  constraint certificado_nif_con_forma check (nif ~ '^[0-9A-Z]{9}$'),
  constraint certificado_fechas_en_orden check (desde < hasta),
  constraint certificado_textos_caben check (
    char_length(nombre) <= 300 and char_length(emisor) <= 500 and char_length(numero_de_serie) <= 100
  )
);
comment on table facturacion.certificado_de_la_caja is
  'Lo que se sabe del certificado puesto en una caja que firma (0158): de quién es, quién lo emitió y hasta cuándo vale. La clave y la contraseña nunca salen de la caja. Solo se inserta.';
create index certificado_de_la_caja_ultimo on facturacion.certificado_de_la_caja (caja_id, puesto_en desc);

create table facturacion.revocacion_mirada (
  id              bigint       generated always as identity primary key,
  certificado_id  bigint       not null references facturacion.certificado_de_la_caja (id),
  -- Lo que contestó el emisor por OCSP, ya comprobada su firma en la caja.
  estado          text         not null,
  detalle         text,
  mirada_en       timestamptz  not null,
  constraint revocacion_estado_conocido check (estado in ('bueno', 'revocado', 'desconocido', 'no_vale')),
  constraint revocacion_detalle_cabe check (detalle is null or char_length(detalle) <= 300)
);
comment on table facturacion.revocacion_mirada is
  'Cada vez que la caja pregunta al emisor si el certificado está revocado (0158). Solo se inserta.';
create index revocacion_del_certificado on facturacion.revocacion_mirada (certificado_id, mirada_en desc);

-- ═══ Las firmas y los eventos ═══════════════════════════════════════════════════

create table facturacion.firma (
  id              bigint       generated always as identity primary key,
  documento_id    uuid         not null references facturacion.documento (id),
  caja_id         uuid         not null references facturacion.caja_que_firma (id),
  clase           text         not null,
  -- Su sitio en la cadena de esa caja: 1, 2, 3… sin huecos.
  orden           bigint       not null,
  xml             text         not null,
  huella          text         not null,
  huella_anterior text,
  generado_en     timestamptz  not null,
  subido_en       timestamptz  not null,
  constraint firma_clase_conocida check (clase in ('alta', 'anulacion')),
  constraint firma_orden_positivo check (orden > 0),
  constraint firma_huella_con_forma check (huella ~ '^[0-9A-F]{64}$'),
  constraint firma_huella_anterior_con_forma check (
    huella_anterior is null or huella_anterior ~ '^[0-9A-F]{64}$'
  ),
  constraint firma_primera_sin_anterior check ((orden = 1) = (huella_anterior is null)),
  constraint firma_xml_cabe check (char_length(xml) between 100 and 200000),
  constraint firma_sitio_unico unique (caja_id, orden),
  constraint firma_una_por_clase unique (documento_id, clase)
);
comment on table facturacion.firma is
  'La copia de cada registro de «sin envío» tal cual lo firmó la caja (0158), con su sitio en la cadena. Solo se inserta.';
create index firma_por_fecha on facturacion.firma (caja_id, generado_en);

create table facturacion.evento_de_la_caja (
  id              bigint       generated always as identity primary key,
  caja_id         uuid         not null references facturacion.caja_que_firma (id),
  orden           bigint       not null,
  -- El código de la AEAT (TipoEventoType): 01 a 10 y 90.
  tipo            text         not null,
  xml             text         not null,
  huella          text         not null,
  huella_anterior text,
  generado_en     timestamptz  not null,
  -- Lo que se enseña en la lista: «38 tickets · sin nada raro».
  resumen         text         not null,
  subido_en       timestamptz  not null,
  constraint evento_tipo_conocido check (
    tipo in ('01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '90')
  ),
  constraint evento_orden_positivo check (orden > 0),
  constraint evento_huella_con_forma check (huella ~ '^[0-9A-F]{64}$'),
  constraint evento_primero_sin_anterior check ((orden = 1) = (huella_anterior is null)),
  constraint evento_xml_cabe check (char_length(xml) between 100 and 100000),
  constraint evento_resumen_cabe check (char_length(resumen) <= 200),
  constraint evento_sitio_unico unique (caja_id, orden)
);
comment on table facturacion.evento_de_la_caja is
  'El registro de eventos de cada caja que firma (Orden HAC/1177/2024, art. 9; 0158), encadenado y firmado en la caja. Solo se inserta.';
create index evento_de_la_caja_por_fecha on facturacion.evento_de_la_caja (caja_id, generado_en desc);

-- ═══ Lo que se le pide a la caja ════════════════════════════════════════════════

create table facturacion.peticion_a_la_caja (
  id          uuid         primary key default gen_random_uuid(),
  empresa_id  uuid         not null references estook.empresa (id),
  local_id    uuid         not null references estook.local (id),
  clase       text         not null,
  -- La referencia de la carta de Hacienda (RefRequerimiento, hasta 18 caracteres).
  referencia  text,
  desde       date         not null,
  hasta       date         not null,
  pedida_por  uuid         references estook.persona (id),
  pedida_en   timestamptz  not null,
  constraint peticion_clase_conocida check (clase in ('requerimiento', 'descarga')),
  constraint peticion_referencia check (
    (clase = 'requerimiento') = (referencia is not null)
    and (referencia is null or referencia ~ '^[0-9A-Za-z]{1,18}$')
  ),
  constraint peticion_fechas_en_orden check (desde <= hasta)
);
comment on table facturacion.peticion_a_la_caja is
  'Contestar a un requerimiento de Hacienda (art. 18) o descargar un periodo (art. 8.2): lo hace la caja, que tiene el certificado (0158). Solo se inserta.';

create table facturacion.respuesta_de_la_caja (
  id           bigint       generated always as identity primary key,
  peticion_id  uuid         not null references facturacion.peticion_a_la_caja (id),
  resultado    text         not null,
  registros    integer      not null,
  -- La respuesta de Hacienda, tal cual, o el fichero de la descarga.
  contenido    text,
  mensaje      text,
  en           timestamptz  not null,
  constraint respuesta_resultado_conocido check (
    resultado in ('mandado', 'rechazado', 'descargado', 'fallo')
  ),
  constraint respuesta_registros check (registros >= 0),
  constraint respuesta_mensaje_cabe check (mensaje is null or char_length(mensaje) <= 1000),
  constraint respuesta_una_por_peticion unique (peticion_id)
);
comment on table facturacion.respuesta_de_la_caja is
  'Lo que pasó con cada petición a la caja (0158). Solo se inserta.';

do $$
declare
  la_tabla text;
begin
  foreach la_tabla in array array['caja_que_firma', 'certificado_de_la_caja', 'revocacion_mirada', 'firma',
                                  'evento_de_la_caja', 'peticion_a_la_caja', 'respuesta_de_la_caja']
  loop
    execute format(
      'create trigger %1$s_solo_se_inserta before update or delete on facturacion.%1$s
         for each row execute function facturacion.solo_se_inserta()', la_tabla);
    execute format(
      'create trigger %1$s_no_se_vacia before truncate on facturacion.%1$s
         for each statement execute function facturacion.solo_se_inserta()', la_tabla);
    execute format('alter table facturacion.%s enable row level security', la_tabla);
    execute format('revoke all on facturacion.%s from public', la_tabla);
    execute format('grant select on facturacion.%s to estook_api', la_tabla);
  end loop;
end;
$$;

-- Quién lo ve: quien lleva la facturación del local (0128) y el sistema, como los documentos.
create policy caja_que_firma_la_ve_quien_la_lleva on facturacion.caja_que_firma
  for select using (
    estook.es_el_sistema() or estook.puede_editar('accion.alta_de_facturacion', local_id)
  );
create policy certificado_lo_ve_quien_ve_la_caja on facturacion.certificado_de_la_caja
  for select using (caja_id in (select id from facturacion.caja_que_firma));
create policy revocacion_la_ve_quien_ve_el_certificado on facturacion.revocacion_mirada
  for select using (certificado_id in (select id from facturacion.certificado_de_la_caja));
create policy firma_la_ve_quien_ve_la_caja on facturacion.firma
  for select using (caja_id in (select id from facturacion.caja_que_firma));
create policy evento_lo_ve_quien_ve_la_caja on facturacion.evento_de_la_caja
  for select using (caja_id in (select id from facturacion.caja_que_firma));
create policy peticion_la_ve_quien_la_lleva on facturacion.peticion_a_la_caja
  for select using (
    estook.es_el_sistema() or estook.puede_editar('accion.alta_de_facturacion', local_id)
  );
create policy respuesta_la_ve_quien_ve_la_peticion on facturacion.respuesta_de_la_caja
  for select using (peticion_id in (select id from facturacion.peticion_a_la_caja));

-- ═══ Qué caja firma ahora ═══════════════════════════════════════════════════════

-- **La caja que firma en un local en un momento**: la última puesta de una caja viva, con un
-- certificado en vigor ese día. Nula si no hay: entonces no se emite sin envío.
create function facturacion.la_caja_que_firma_en(p_local uuid, p_en timestamptz)
returns uuid
language sql
stable
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
  select c.id
    from facturacion.caja_que_firma c
   where c.local_id = p_local
     and estook.es_una_caja_viva(c.terminal_id)
     and exists (
       select 1 from (
         select k.desde, k.hasta from facturacion.certificado_de_la_caja k
          where k.caja_id = c.id order by k.puesto_en desc limit 1
       ) el_ultimo
        where el_ultimo.desde <= p_en and el_ultimo.hasta > p_en
     )
   order by c.desde desc
   limit 1
$$;

-- **Si el local tiene caja que firma**, aunque su certificado haya caducado: con ella se sigue
-- emitiendo (con justificante) mientras quien lleva la facturación decide (0158, la 2A de Richi).
create function facturacion.hay_caja_que_firma(p_local uuid)
returns boolean
language sql
stable
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
  select exists (
    select 1 from facturacion.caja_que_firma c
     where c.local_id = p_local and estook.es_una_caja_viva(c.terminal_id)
       and exists (select 1 from facturacion.certificado_de_la_caja k where k.caja_id = c.id)
  )
$$;

-- La caja que firma de una terminal (la última que puso), viva. Nula si no es una.
create function facturacion.la_caja_de_la_terminal(p_terminal uuid)
returns facturacion.caja_que_firma
language sql
stable
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
  select c.*
    from facturacion.caja_que_firma c
   where c.terminal_id = p_terminal and estook.es_una_caja_viva(p_terminal)
   order by c.desde desc
   limit 1
$$;

-- ═══ Poner la caja que firma y su certificado ═══════════════════════════════════

-- **Lo pone quien lleva la facturación** desde la propia caja (su sesión en Estook TPV): la caja ya
-- ha abierto el fichero y comprobado el certificado; aquí se apunta lo que se ve de él. Si la caja
-- ya firmaba con ese número, solo cambia el certificado; si es otro número, es otra instalación
-- (otra cadena).
create function facturacion.poner_la_caja_que_firma(
  p_local             uuid,
  p_terminal          uuid,
  p_numero            text,
  p_nif               text,
  p_nombre            text,
  p_emisor            text,
  p_numero_de_serie   text,
  p_desde             timestamptz,
  p_hasta             timestamptz,
  p_en                timestamptz
)
returns uuid
language plpgsql
volatile
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
declare
  la_empresa  estook.empresa;
  la_caja     facturacion.caja_que_firma;
begin
  perform estook.la_organizacion_del_alta(p_local);
  select e.* into la_empresa
    from estook.empresa e join estook.local l on l.empresa_id = e.id
   where l.id = p_local;
  if la_empresa.id is null then
    raise exception 'falta_la_empresa' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from estook.terminal t
     where t.id = p_terminal and t.local_id = p_local and t.funcion = 'caja' and t.retirado_en is null
  ) then
    raise exception 'no_es_una_caja' using errcode = 'P0001';
  end if;
  if upper(p_nif) <> upper(la_empresa.nif) then
    raise exception 'certificado_de_otro' using errcode = 'P0001';
  end if;
  if p_hasta <= p_en or p_desde > p_en then
    raise exception 'certificado_fuera_de_plazo' using errcode = 'P0001';
  end if;

  select c.* into la_caja from facturacion.caja_que_firma c
   where c.empresa_id = la_empresa.id and c.numero_instalacion = p_numero;
  if la_caja.id is not null and la_caja.terminal_id <> p_terminal then
    raise exception 'instalacion_de_otra_caja' using errcode = 'P0001';
  end if;
  if la_caja.id is null then
    insert into facturacion.caja_que_firma (empresa_id, local_id, terminal_id, numero_instalacion, desde, puesta_por)
    values (la_empresa.id, p_local, p_terminal, p_numero, p_en, estook.persona_actual())
    returning * into la_caja;
  end if;
  insert into facturacion.certificado_de_la_caja (
    caja_id, nif, nombre, emisor, numero_de_serie, desde, hasta, puesto_por, puesto_en
  ) values (
    la_caja.id, upper(p_nif), left(p_nombre, 300), left(p_emisor, 500), left(p_numero_de_serie, 100),
    p_desde, p_hasta, estook.persona_actual(), p_en
  );
  perform estook.apuntar_lo_del_alta(
    p_local, 'poner', 'certificado', la_empresa.id,
    jsonb_build_object('caja', la_caja.id, 'instalacion', p_numero, 'emisor', left(p_emisor, 500),
                       'hasta', p_hasta)
  );
  return la_caja.id;
end;
$$;

-- **Lo que dijo el emisor** del certificado de esta caja (OCSP), ya comprobado en la caja.
create function facturacion.apuntar_la_revocacion(
  p_terminal  uuid,
  p_estado    text,
  p_detalle   text,
  p_en        timestamptz
)
returns void
language plpgsql
volatile
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
declare
  la_caja        facturacion.caja_que_firma;
  el_certificado bigint;
begin
  la_caja := facturacion.la_caja_de_la_terminal(p_terminal);
  if la_caja.id is null then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  select k.id into el_certificado from facturacion.certificado_de_la_caja k
   where k.caja_id = la_caja.id order by k.puesto_en desc limit 1;
  if el_certificado is null then
    raise exception 'sin_certificado' using errcode = 'P0001';
  end if;
  insert into facturacion.revocacion_mirada (certificado_id, estado, detalle, mirada_en)
  values (el_certificado, p_estado, left(p_detalle, 300), p_en);
end;
$$;

-- ═══ Lo que hay que firmar y lo firmado ═════════════════════════════════════════

-- **Lo que espera a la caja**, en el orden en que se numeró: las altas sin envío del local que aún no
-- tienen firma, y las anulaciones pedidas de documentos ya firmados que aún no la tienen.
create function facturacion.lo_que_hay_que_firmar(p_terminal uuid, p_cuantos integer)
returns table (clase text, documento_id uuid, anulacion_id uuid, preparado_en timestamptz)
language plpgsql
stable
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
#variable_conflict use_column
declare
  la_caja facturacion.caja_que_firma;
begin
  la_caja := facturacion.la_caja_de_la_terminal(p_terminal);
  if la_caja.id is null then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  return query
  select * from (
    select 'alta'::text, d.id, null::uuid, d.preparado_en
      from facturacion.documento d
      join estook.empresa e on e.id = d.empresa_id
     where d.local_id = la_caja.local_id and d.modalidad = 'sin_envio'
       -- Si se volvió a VERI*FACTU antes de firmarlo, lo manda Verifacti y la caja ya no (0158).
       and e.modalidad = 'sin_envio'
       and not exists (select 1 from facturacion.envio v where v.documento_id = d.id)
       and not exists (select 1 from facturacion.firma f where f.documento_id = d.id and f.clase = 'alta')
    union all
    select 'anulacion'::text, a.documento_id, a.id, a.en
      from facturacion.anulacion a
      join facturacion.documento d on d.id = a.documento_id
     where d.local_id = la_caja.local_id and d.modalidad = 'sin_envio'
       and exists (select 1 from facturacion.firma f where f.documento_id = d.id and f.clase = 'alta')
       and not exists (select 1 from facturacion.firma f where f.documento_id = d.id and f.clase = 'anulacion')
       and a.en = (select max(x.en) from facturacion.anulacion x where x.documento_id = a.documento_id)
  ) todo
  order by 4, 1
  limit greatest(1, least(p_cuantos, 100));
end;
$$;

-- **Guardar lo que firmó la caja**, si encaja en su cadena: el siguiente sitio y enganchado al
-- anterior. Repetido igual (la caja reintenta si no le llega la respuesta), no hace nada. Al llegar,
-- el documento queda «Firmado» con su QR de cotejo, o anulado si es una anulación.
create function facturacion.guardar_la_firma(
  p_terminal        uuid,
  p_documento       uuid,
  p_anulacion       uuid,
  p_clase           text,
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
  la_caja       facturacion.caja_que_firma;
  el_documento  facturacion.documento;
  la_anterior   facturacion.firma;
  ya            facturacion.firma;
begin
  la_caja := facturacion.la_caja_de_la_terminal(p_terminal);
  if la_caja.id is null then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  select d.* into el_documento from facturacion.documento d where d.id = p_documento;
  if el_documento.id is null or el_documento.local_id <> la_caja.local_id
     or el_documento.modalidad <> 'sin_envio' then
    raise exception 'documento_de_otro' using errcode = 'P0001';
  end if;
  if p_clase = 'alta' and exists (select 1 from facturacion.envio v where v.documento_id = p_documento) then
    raise exception 'ya_firmado' using errcode = 'P0001';
  end if;
  if p_clase = 'anulacion' and not exists (
    select 1 from facturacion.anulacion a where a.id = p_anulacion and a.documento_id = p_documento
  ) then
    raise exception 'anulacion_no_pedida' using errcode = 'P0001';
  end if;

  -- Un reintento de lo mismo: ya está.
  select f.* into ya from facturacion.firma f where f.documento_id = p_documento and f.clase = p_clase;
  if ya.id is not null then
    if ya.huella = p_huella and ya.caja_id = la_caja.id then
      return false;
    end if;
    raise exception 'ya_firmado' using errcode = 'P0001';
  end if;

  -- El candado de la cadena de esta caja: una firma detrás de otra.
  perform pg_advisory_xact_lock(hashtextextended('firma|' || la_caja.id::text, 0));
  select f.* into la_anterior from facturacion.firma f
   where f.caja_id = la_caja.id order by f.orden desc limit 1;
  if p_orden <> coalesce(la_anterior.orden, 0) + 1
     or p_huella_anterior is distinct from la_anterior.huella then
    raise exception 'no_encaja_en_la_cadena' using errcode = 'P0001';
  end if;

  insert into facturacion.firma (
    documento_id, caja_id, clase, orden, xml, huella, huella_anterior, generado_en, subido_en
  ) values (
    p_documento, la_caja.id, p_clase, p_orden, p_xml, p_huella, p_huella_anterior, p_generado_en, p_en
  );
  if p_clase = 'alta' then
    insert into facturacion.registro (documento_id, en, uuid, estado, url, huella, por)
    values (p_documento, p_en, 'caja:' || la_caja.numero_instalacion, 'Firmado', p_qr, p_huella, 'alta');
  else
    insert into facturacion.paso_de_anulacion (anulacion_id, en, uuid, estado, queda, por)
    values (p_anulacion, p_en, 'caja:' || la_caja.numero_instalacion, 'Anulado en la caja', 'anulada', 'alta');
    insert into facturacion.registro (documento_id, en, uuid, estado, huella, por)
    values (p_documento, p_en, 'caja:' || la_caja.numero_instalacion, 'Anulado', p_huella, 'alta');
  end if;
  return true;
end;
$$;

-- **Guardar un evento** de la caja, si encaja en su cadena de eventos.
create function facturacion.guardar_el_evento(
  p_terminal        uuid,
  p_orden           bigint,
  p_tipo            text,
  p_xml             text,
  p_huella          text,
  p_huella_anterior text,
  p_generado_en     timestamptz,
  p_resumen         text,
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
  el_anterior  facturacion.evento_de_la_caja;
  ya           facturacion.evento_de_la_caja;
begin
  la_caja := facturacion.la_caja_de_la_terminal(p_terminal);
  if la_caja.id is null then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  select e.* into ya from facturacion.evento_de_la_caja e
   where e.caja_id = la_caja.id and e.orden = p_orden;
  if ya.id is not null then
    if ya.huella = p_huella then
      return false;
    end if;
    raise exception 'no_encaja_en_la_cadena' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('evento|' || la_caja.id::text, 0));
  select e.* into el_anterior from facturacion.evento_de_la_caja e
   where e.caja_id = la_caja.id order by e.orden desc limit 1;
  if p_orden <> coalesce(el_anterior.orden, 0) + 1
     or p_huella_anterior is distinct from el_anterior.huella then
    raise exception 'no_encaja_en_la_cadena' using errcode = 'P0001';
  end if;
  insert into facturacion.evento_de_la_caja (
    caja_id, orden, tipo, xml, huella, huella_anterior, generado_en, resumen, subido_en
  ) values (
    la_caja.id, p_orden, p_tipo, p_xml, p_huella, p_huella_anterior, p_generado_en, left(p_resumen, 200), p_en
  );
  return true;
end;
$$;

-- ═══ Lo que se le pide a la caja ════════════════════════════════════════════════

create function facturacion.pedir_a_la_caja(
  p_local       uuid,
  p_clase       text,
  p_referencia  text,
  p_desde       date,
  p_hasta       date,
  p_en          timestamptz
)
returns uuid
language plpgsql
volatile
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
declare
  la_empresa uuid;
  el_id      uuid;
begin
  perform estook.la_organizacion_del_alta(p_local);
  select l.empresa_id into la_empresa from estook.local l where l.id = p_local;
  if la_empresa is null then
    raise exception 'falta_la_empresa' using errcode = 'P0001';
  end if;
  insert into facturacion.peticion_a_la_caja (empresa_id, local_id, clase, referencia, desde, hasta, pedida_por, pedida_en)
  values (la_empresa, p_local, p_clase, nullif(btrim(coalesce(p_referencia, '')), ''), p_desde, p_hasta,
          estook.persona_actual(), p_en)
  returning id into el_id;
  perform estook.apuntar_lo_del_alta(
    p_local, 'pedir', 'peticion_a_la_caja', la_empresa,
    jsonb_build_object('clase', p_clase, 'desde', p_desde, 'hasta', p_hasta)
  );
  return el_id;
end;
$$;

-- Lo pedido a la caja de esta terminal que aún no tiene respuesta, lo más viejo primero.
create function facturacion.lo_que_le_piden_a_la_caja(p_terminal uuid)
returns table (id uuid, clase text, referencia text, desde date, hasta date)
language plpgsql
stable
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
#variable_conflict use_column
declare
  la_caja facturacion.caja_que_firma;
begin
  la_caja := facturacion.la_caja_de_la_terminal(p_terminal);
  if la_caja.id is null then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  return query
  select p.id, p.clase, p.referencia, p.desde, p.hasta
    from facturacion.peticion_a_la_caja p
   where p.local_id = la_caja.local_id
     and not exists (select 1 from facturacion.respuesta_de_la_caja r where r.peticion_id = p.id)
   order by p.pedida_en
   limit 10;
end;
$$;

-- **Los registros de un periodo**, tal cual se firmaron, de todas las cajas que firmaron en el local
-- (si se cambió de ordenador, también los de la caja de antes): lo que se manda a Hacienda.
create function facturacion.las_firmas_del_periodo(p_terminal uuid, p_desde date, p_hasta date)
returns table (orden bigint, clase text, xml text, generado_en timestamptz, instalacion text)
language plpgsql
stable
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
#variable_conflict use_column
declare
  la_caja facturacion.caja_que_firma;
  la_zona text;
begin
  la_caja := facturacion.la_caja_de_la_terminal(p_terminal);
  if la_caja.id is null then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  select l.zona_horaria into la_zona from estook.local l where l.id = la_caja.local_id;
  return query
  select f.orden, f.clase, f.xml, f.generado_en, c.numero_instalacion
    from facturacion.firma f
    join facturacion.caja_que_firma c on c.id = f.caja_id
   where c.local_id = la_caja.local_id
     and (f.generado_en at time zone la_zona)::date between p_desde and p_hasta
   order by c.desde, f.orden
   limit 10000;
end;
$$;

create function facturacion.contestar_a_la_peticion(
  p_terminal   uuid,
  p_peticion   uuid,
  p_resultado  text,
  p_registros  integer,
  p_contenido  text,
  p_mensaje    text,
  p_en         timestamptz
)
returns void
language plpgsql
volatile
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
declare
  la_caja facturacion.caja_que_firma;
begin
  la_caja := facturacion.la_caja_de_la_terminal(p_terminal);
  if la_caja.id is null then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  if not exists (
    select 1 from facturacion.peticion_a_la_caja p where p.id = p_peticion and p.local_id = la_caja.local_id
  ) then
    raise exception 'peticion_de_otro' using errcode = 'P0001';
  end if;
  insert into facturacion.respuesta_de_la_caja (peticion_id, resultado, registros, contenido, mensaje, en)
  values (p_peticion, p_resultado, p_registros, p_contenido, left(p_mensaje, 1000), p_en)
  on conflict (peticion_id) do nothing;
end;
$$;

do $$
declare
  la_funcion text;
begin
  foreach la_funcion in array array[
    'facturacion.la_caja_que_firma_en(uuid, timestamptz)',
    'facturacion.hay_caja_que_firma(uuid)',
    'facturacion.la_caja_de_la_terminal(uuid)',
    'facturacion.poner_la_caja_que_firma(uuid, uuid, text, text, text, text, text, timestamptz, timestamptz, timestamptz)',
    'facturacion.apuntar_la_revocacion(uuid, text, text, timestamptz)',
    'facturacion.lo_que_hay_que_firmar(uuid, integer)',
    'facturacion.guardar_la_firma(uuid, uuid, uuid, text, bigint, text, text, text, timestamptz, text, timestamptz)',
    'facturacion.guardar_el_evento(uuid, bigint, text, text, text, text, timestamptz, text, timestamptz)',
    'facturacion.pedir_a_la_caja(uuid, text, text, date, date, timestamptz)',
    'facturacion.lo_que_le_piden_a_la_caja(uuid)',
    'facturacion.las_firmas_del_periodo(uuid, date, date)',
    'facturacion.contestar_a_la_peticion(uuid, uuid, text, integer, text, text, timestamptz)'
  ]
  loop
    execute format('revoke all on function %s from public', la_funcion);
    execute format('grant execute on function %s to estook_api', la_funcion);
  end loop;
end;
$$;

-- ═══ Elegir «sin envío» y emitir sin envío ══════════════════════════════════════

-- La función de la 0099, entera, con «sin envío» elegible (y el 1 de enero si toca).
create or replace function estook.elegir_la_modalidad(p_local uuid, p_modalidad text)
returns void
language plpgsql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  la_empresa estook.empresa;
  el_desde   timestamptz;
  la_zona    text;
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
  -- **Sin envío** (T6 · 3, 0158): hace falta la caja que firma en el local, con su certificado en
  -- vigor. Y quien factura de verdad con VERI*FACTU se queda en ella hasta el 31 de diciembre
  -- (RD 1007/2023, art. 16.5): se puede elegir ya, y empieza el 1 de enero en la hora del local.
  if p_modalidad = 'sin_envio' and facturacion.la_caja_que_firma_en(p_local, now()) is null then
    raise exception 'sin_envio_sin_caja' using errcode = 'P0001';
  end if;
  if la_empresa.modalidad = p_modalidad then
    return;
  end if;
  el_desde := now();
  if p_modalidad = 'sin_envio' and la_empresa.modalidad = 'verifactu'
     and la_empresa.entorno = 'real' and la_empresa.en_verifacti_en is not null then
    select l.zona_horaria into la_zona from estook.local l where l.id = p_local;
    if extract(year from la_empresa.modalidad_desde at time zone la_zona)
       >= extract(year from now() at time zone la_zona) then
      el_desde := (date_trunc('year', now() at time zone la_zona) + interval '1 year')
                  at time zone la_zona;
    end if;
  end if;
  update estook.empresa
     set modalidad = p_modalidad, modalidad_desde = el_desde, modalidad_por = estook.persona_actual(),
         cambiada_en = now()
   where id = la_empresa.id;
  -- **Volver a VERI*FACTU con algo sin firmar** (0158, la 2A de Richi: el certificado caducó y se
  -- elige VERI*FACTU): lo que esperaba a la caja lo manda Verifacti, por la cola del reloj.
  if p_modalidad = 'verifactu' and la_empresa.modalidad = 'sin_envio' then
    insert into facturacion.por_repasar (documento_id, desde)
    select d.id, now()
      from facturacion.documento d
     where d.empresa_id = la_empresa.id and d.modalidad = 'sin_envio'
       and not exists (select 1 from facturacion.firma f where f.documento_id = d.id and f.clase = 'alta')
    on conflict (documento_id) do nothing;
  end if;
  perform estook.apuntar_lo_del_alta(
    p_local, 'elegir', 'modalidad', la_empresa.id,
    jsonb_build_object('de', la_empresa.modalidad, 'a', p_modalidad, 'desde', el_desde)
  );
end;
$$;

-- La función de la 0116, entera, con «sin envío» de verdad: la modalidad que toca ese día y la
-- caja que firma.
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

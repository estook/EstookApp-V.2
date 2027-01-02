-- 0221 · Cada dato, una sola vez (decisión 0281)
--
--   A · `estook.datos_fiscales`    la ficha de la empresa: lo que se escribe al pagar, y de donde lo cogen los demás.
--   B · Dónde no hay tickets        la base también lo niega, y con una caja abierta no se cambia.
--   C · Quién vende                 con la ficha, sin esperar a que esté hecha la facturación.
--   D · `plataforma.stripe.sin_iva` lo que lleva la cuota de Estook en Canarias, Ceuta y Melilla.

-- ═══ A · La ficha de la empresa ══════════════════════════════════════════════════

-- Una por cuenta: a quién le hace Estook su factura. `estook.empresa` es otra cosa: quien emite los tickets de un
-- local, comprobada en Hacienda, y una cuenta puede tener varias. Casi siempre es la misma, y por eso la una
-- rellena la otra.
create table estook.datos_fiscales (
  organizacion_id  uuid         primary key references estook.organizacion (id) on delete cascade,
  nif              text         not null,
  nombre           text         not null,
  calle            text         not null,
  numero           text         not null,
  codigo_postal    text         not null,
  municipio        text         not null,
  provincia        text         not null,
  cambiados_en     timestamptz  not null default now(),
  cambiados_por    uuid         references estook.persona (id) on delete set null,

  constraint datos_fiscales_nif_con_forma check (nif ~ '^[0-9A-Z][0-9]{7}[0-9A-Z]$'),
  constraint datos_fiscales_nombre_cabe check (length(btrim(nombre)) between 1 and 150),
  constraint datos_fiscales_codigo_postal check (codigo_postal ~ '^(0[1-9]|[1-4][0-9]|5[0-2])[0-9]{3}$'),
  constraint datos_fiscales_caben check (
    length(calle) between 1 and 200 and length(numero) <= 20
    and length(municipio) between 1 and 80 and length(provincia) between 1 and 80
  )
);
comment on table estook.datos_fiscales is
  'La ficha de la empresa (0281): el NIF, el nombre y el domicilio que se escriben una vez, al pagar o en la facturación, y que cogen la factura de Estook, los tickets, el cobro con tarjeta y la tienda online. Una por cuenta.';

alter table estook.datos_fiscales enable row level security;

-- La ve quien lleva la cuenta o la facturación; la cambia quien lleva la cuenta, y quien lleva la facturación al
-- guardar la empresa. El sistema, cuando Stripe avisa de que se ha cambiado allí.
create policy datos_fiscales_lectura on estook.datos_fiscales
  for select using (
    estook.es_el_sistema()
    or estook.nivel_de_permiso_en_organizacion(
         estook.persona_actual(), organizacion_id, 'dato.facturacion') <> 'sin_acceso'
    or estook.lleva_la_facturacion(organizacion_id)
  );
create policy datos_fiscales_alta on estook.datos_fiscales
  for insert with check (
    estook.es_el_sistema()
    or estook.nivel_de_permiso_en_organizacion(
         estook.persona_actual(), organizacion_id, 'dato.facturacion') = 'ver_y_editar'
  );
create policy datos_fiscales_cambio on estook.datos_fiscales
  for update using (
    estook.es_el_sistema()
    or estook.nivel_de_permiso_en_organizacion(
         estook.persona_actual(), organizacion_id, 'dato.facturacion') = 'ver_y_editar'
  )
  with check (
    estook.es_el_sistema()
    or estook.nivel_de_permiso_en_organizacion(
         estook.persona_actual(), organizacion_id, 'dato.facturacion') = 'ver_y_editar'
  );

revoke all on estook.datos_fiscales from public;
revoke all on estook.datos_fiscales from estook_api;
grant select, insert, update on estook.datos_fiscales to estook_api;

-- Las cuentas que ya tienen la facturación puesta, con una sola empresa. Con dos no se sabe cuál paga Estook.
insert into estook.datos_fiscales (
  organizacion_id, nif, nombre, calle, numero, codigo_postal, municipio, provincia
)
select e.organizacion_id, e.nif, btrim(e.nombre), left(btrim(e.calle), 200), left(btrim(e.numero), 20),
       e.codigo_postal, left(btrim(e.municipio), 80), left(btrim(e.provincia), 80)
  from estook.empresa e
 where not e.de_pruebas and e.quitada_en is null
   and e.codigo_postal ~ '^(0[1-9]|[1-4][0-9]|5[0-2])[0-9]{3}$'
   and not exists (
     select 1 from estook.empresa otra
      where otra.organizacion_id = e.organizacion_id and otra.id <> e.id
        and not otra.de_pruebas and otra.quitada_en is null
   );

-- ═══ B · Dónde no hay tickets ════════════════════════════════════════════════════

-- La hacienda foral de un código postal. Nula, ninguna. Lo mismo que `foralDelCodigoPostal` en `@estook/dominio`.
create function estook.foral_del_codigo_postal(p_codigo text)
returns text
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select case left(p_codigo, 2)
           when '01' then 'alava' when '20' then 'gipuzkoa' when '48' then 'bizkaia' when '31' then 'navarra'
         end
$$;
comment on function estook.foral_del_codigo_postal(text) is
  'La hacienda foral de un código postal, o nula (0281).';
revoke all on function estook.foral_del_codigo_postal(text) from public;
grant execute on function estook.foral_del_codigo_postal(text) to estook_api;

-- **Lo mismo que `laParada`**, con una cosa más: si todavía no se ha contestado dónde tributa, lo dice su código
-- postal. Una prueba compara las dos.
create function estook.no_hay_tickets_ahi(la_empresa estook.empresa, el_territorio text)
returns boolean
language plpgsql
immutable
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  la_foral text := coalesce(la_empresa.foral, estook.foral_del_codigo_postal(la_empresa.codigo_postal), 'no');
begin
  if el_territorio in ('ceuta', 'melilla') then
    return true;
  end if;
  if la_empresa.de_pruebas then
    return false;
  end if;
  return la_foral in ('alava', 'gipuzkoa', 'bizkaia')
      or (la_foral = 'navarra' and la_empresa.en_sii is not true);
end;
$$;
comment on function estook.no_hay_tickets_ahi(estook.empresa, text) is
  'Si con esa empresa y en ese territorio Estook todavía no puede hacer tickets: País Vasco, Navarra sin el SII, Ceuta y Melilla (0277 y 0281).';
revoke all on function estook.no_hay_tickets_ahi(estook.empresa, text) from public;
grant execute on function estook.no_hay_tickets_ahi(estook.empresa, text) to estook_api;

-- La de la 0218, entera, con una cosa más: dónde.
create or replace function facturacion.lo_que_falta_para_vender(p_local uuid, p_en timestamptz)
returns text
language plpgsql
stable
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
declare
  la_empresa   estook.empresa%rowtype;
  el_sitio     text;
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
  select l.territorio::text into el_sitio from estook.local l where l.id = p_local;
  if estook.no_hay_tickets_ahi(la_empresa, el_sitio) then
    return 'sin_tickets_ahi';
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

-- La de la 0147, entera, con una cosa más: dónde.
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
  -- Lo nuevo no se emite donde no se puede (0281). Devolver, corregir o canjear algo ya emitido, sí: es de antes.
  if p_rehace is null and p_origen in ('cobro', 'ticket_de_prueba', 'a_mano', 'senal')
     and estook.no_hay_tickets_ahi(la_empresa, el_local.territorio::text) then
    raise exception 'sin_tickets_ahi' using errcode = 'P0001';
  end if;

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

-- **El cambio espera, no las mesas**: mudarse a un sitio sin tickets con una caja abierta dejaría sin cobrar a quien
-- está cenando. Primero se cierra la caja.
create function estook.sin_cajas_abiertas_al_mudarse()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  la_empresa estook.empresa%rowtype;
  la_de_antes estook.empresa%rowtype;
begin
  if tg_table_name = 'empresa' then
    if exists (
      select 1 from estook.local l join estook.turno_de_caja t on t.local_id = l.id
       where l.empresa_id = new.id and t.cerrada_en is null
         and estook.no_hay_tickets_ahi(new, l.territorio::text)
         and not estook.no_hay_tickets_ahi(old, l.territorio::text)
    ) then
      raise exception 'hay_una_caja_abierta' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if new.empresa_id is null
     or (new.territorio = old.territorio and new.empresa_id is not distinct from old.empresa_id) then
    return new;
  end if;
  select e.* into la_empresa from estook.empresa e where e.id = new.empresa_id;
  select e.* into la_de_antes from estook.empresa e where e.id = old.empresa_id;
  if estook.no_hay_tickets_ahi(la_empresa, new.territorio::text)
     and not estook.no_hay_tickets_ahi(la_de_antes, old.territorio::text)
     and exists (
       select 1 from estook.turno_de_caja t where t.local_id = new.id and t.cerrada_en is null
     ) then
    raise exception 'hay_una_caja_abierta' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
comment on function estook.sin_cajas_abiertas_al_mudarse() is
  'No se pasa a un sitio donde no hay tickets con una caja abierta: se cobraría sin poder dar el ticket (0281).';
revoke all on function estook.sin_cajas_abiertas_al_mudarse() from public;
grant execute on function estook.sin_cajas_abiertas_al_mudarse() to estook_api;
create trigger empresa_sin_cajas_abiertas before update of foral, codigo_postal, en_sii on estook.empresa
  for each row execute function estook.sin_cajas_abiertas_al_mudarse();
create trigger local_sin_cajas_abiertas before update of territorio, empresa_id on estook.local
  for each row execute function estook.sin_cajas_abiertas_al_mudarse();

-- ═══ A otra vez · La empresa de la facturación rellena la ficha ══════════════════

-- La de la 0102, entera, con dos cosas más: guarda la ficha, y mudarse dentro de la misma hacienda no obliga a
-- contestar otra vez dónde tributa.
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
           -- Otro domicilio puede ser otra hacienda: entonces, el paso 2 se vuelve a contestar.
           foral = case
             when estook.foral_del_codigo_postal(codigo_postal)
                  is not distinct from estook.foral_del_codigo_postal(p_codigo_postal) then foral
             else null end,
           cambiada_en = now()
     where id = p_empresa;
    la_empresa := p_empresa;
  end if;

  -- La ficha, con lo que ha dicho Hacienda. La de otra empresa de la misma cuenta no se toca.
  insert into estook.datos_fiscales as f (
    organizacion_id, nif, nombre, calle, numero, codigo_postal, municipio, provincia, cambiados_por
  ) values (
    la_organizacion, p_nif, btrim(p_nombre), btrim(p_calle), btrim(p_numero), p_codigo_postal,
    btrim(p_municipio), btrim(p_provincia), estook.persona_actual()
  )
  on conflict (organizacion_id) do update
     set nombre = excluded.nombre, calle = excluded.calle, numero = excluded.numero,
         codigo_postal = excluded.codigo_postal, municipio = excluded.municipio,
         provincia = excluded.provincia, cambiados_en = now(), cambiados_por = excluded.cambiados_por
   where f.nif = excluded.nif;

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

-- ═══ C · Quién vende ═════════════════════════════════════════════════════════════

-- La empresa del local. Sin ella, la ficha de la cuenta, **salvo que la cuenta tenga otra empresa con otro NIF**:
-- entonces no se sabe de cuál es este local, y no se dice ninguna.
create function estook.quien_vende_en(p_local uuid)
returns table (nombre text, nif text, calle text, numero text, codigo_postal text, municipio text)
language plpgsql
stable
set search_path = estook, pg_catalog, pg_temp
as $$
#variable_conflict use_column
declare
  la_empresa      uuid;
  la_organizacion uuid;
begin
  select l.empresa_id, l.organizacion_id into la_empresa, la_organizacion
    from estook.local l where l.id = p_local;
  if la_empresa is not null then
    return query
      select e.nombre, e.nif, e.calle, e.numero, e.codigo_postal, e.municipio
        from estook.empresa e where e.id = la_empresa;
    return;
  end if;
  return query
    select f.nombre, f.nif, f.calle, f.numero, f.codigo_postal, f.municipio
      from estook.datos_fiscales f
     where f.organizacion_id = la_organizacion
       and not exists (
         select 1 from estook.empresa otra
          where otra.organizacion_id = la_organizacion and otra.nif <> f.nif
            and not otra.de_pruebas and otra.quitada_en is null
       );
end;
$$;
comment on function estook.quien_vende_en(uuid) is
  'Quién vende en un local: su empresa o, sin ella, la ficha de su cuenta (0281).';
revoke all on function estook.quien_vende_en(uuid) from public;
grant execute on function estook.quien_vende_en(uuid) to estook_api;

-- La de la 0218, entera, con quien vende de la ficha.
create or replace function estook.que_haya_quien_venda_online()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not exists (
    select 1 from estook.local l cross join lateral estook.quien_vende_en(l.id) v
     where l.id = new.local_id and nullif(btrim(v.nif), '') is not null
       and l.correo_para_clientes is not null
  ) then
    raise exception 'falta_quien_vende' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- ═══ D · La cuota de Estook, sin IVA donde no toca ═══════════════════════════════

alter table plataforma.stripe add column sin_iva text;
comment on column plataforma.stripe.sin_iva is
  'El tipo del 0 % de Stripe para quien está en Canarias, Ceuta o Melilla: el servicio no está sujeto al IVA (Ley 37/1992, arts. 3 y 69.Uno.1.º; 0281).';

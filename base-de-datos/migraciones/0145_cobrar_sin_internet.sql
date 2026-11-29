-- 0145 · M20C · 2 · Cobrar sin internet (decisión 0157; maqueta aprobada el 29-nov, pestañas 3 a 5)
--
-- Sin internet, la caja para Windows cobra con un **justificante provisional de venta** que lleva un
-- código nacido en el aparato («J-4F7A2C91B0»). Al volver, el cobro sube y Estook emite su ticket: el
-- código queda unido a ese ticket, para que el cliente lo recoja en estook.com/factura, y el ticket va a
-- Hacienda **con la incidencia marcada** (Anexo 4.11; AEAT, preguntas frecuentes de VERI*FACTU).
--
-- Dos cosas, sin borrar nada de lo que lee la API de antes:
--
--   1. `facturacion.justificante.sin_conexion`: el justificante se dio en el local, sin internet. Es lo
--      que dice que su primer envío lleva la incidencia. Los de antes (Verifacti no respondía) siguen
--      igual, con `false`. La tabla sigue siendo solo de inserción: añadir una columna no toca filas.
--   2. `facturacion.apuntar_el_justificante`: une el código que trae el cobro a su ticket. Lo puede
--      quien cobra en ese local, solo para un ticket de un cobro, una vez. Si el ticket ya se mandó
--      (el cobro llegó a Estook justo antes del corte y la pantalla no se enteró), el código se une
--      igual, para que el cliente lo recoja, pero sin la marca: ese envío ya se hizo a su hora.

-- ═══ 1 · El justificante que se dio sin internet ═══════════════════════════════

alter table facturacion.justificante
  add column sin_conexion boolean not null default false;

comment on column facturacion.justificante.sin_conexion is
  'El justificante se dio en el local sin internet, con un código nacido en el aparato (0157): su ticket va a Hacienda con la incidencia.';

-- ═══ 2 · Unir el código a su ticket ════════════════════════════════════════════

create function facturacion.apuntar_el_justificante(
  p_documento  uuid,
  p_codigo     text,
  p_dado_en    timestamptz
)
returns void
language plpgsql
volatile
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
declare
  el_local   uuid;
  el_origen  text;
  el_tipo    text;
begin
  select d.local_id, d.origen, d.tipo into el_local, el_origen, el_tipo
    from facturacion.documento d where d.id = p_documento;
  if el_local is null then
    raise exception 'no_existe' using errcode = 'P0001';
  end if;
  if not (estook.es_el_sistema() or estook.puede_editar('accion.cobrar', el_local)) then
    raise exception 'sin_permiso' using errcode = 'P0001';
  end if;
  -- Solo el ticket de un cobro: una factura no se da con justificante.
  if el_origen <> 'cobro' or el_tipo <> 'F2' then
    raise exception 'faltan_datos' using errcode = 'P0001';
  end if;
  if p_codigo !~ '^J-[0-9A-F]{10}$' then
    raise exception 'faltan_datos' using errcode = 'P0001';
  end if;
  -- Una vez por documento.
  if exists (select 1 from facturacion.justificante j where j.documento_id = p_documento) then
    raise exception 'ya_hecho' using errcode = 'P0001';
  end if;
  insert into facturacion.justificante (documento_id, codigo, dado_en, sin_conexion)
  values (p_documento, p_codigo, p_dado_en,
          not exists (select 1 from facturacion.envio e where e.documento_id = p_documento));
end;
$$;

comment on function facturacion.apuntar_el_justificante(uuid, text, timestamptz) is
  'Une a su ticket el código del justificante que se dio sin internet (0157). Una vez, solo para el ticket de un cobro.';

revoke all on function facturacion.apuntar_el_justificante(uuid, text, timestamptz) from public;
grant execute on function facturacion.apuntar_el_justificante(uuid, text, timestamptz) to estook_api;

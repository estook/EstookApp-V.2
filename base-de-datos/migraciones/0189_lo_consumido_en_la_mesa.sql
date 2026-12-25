-- 0189 · Lo consumido en la mesa (decisión 0220)
--
-- Un ticket a partes iguales dice «Servicio de restauración · Mesa 12 · parte 1 de 2» y nada más. Debajo
-- lleva ahora los platos de toda la mesa, con sus precios, **como información**. No va en las líneas del
-- documento: no cambia el total, el impuesto, el QR ni lo que va a Hacienda.
--
--   · `facturacion.lo_consumido`: la lista de un ticket, tal como estaba la mesa al cobrarlo. Una por
--     ticket, y solo se inserta: reimprimir dice siempre lo mismo. **Los tickets de antes no la tienen y no
--     se tocan**: salen como salieron.
--   · `facturacion.apuntar_lo_consumido`: la pone quien cobra, en el mismo cobro.
--
-- No lleva datos de nadie: platos, cantidades y precios. Se guarda lo mismo que su ticket.

create table facturacion.lo_consumido (
  documento_id  uuid         primary key references facturacion.documento (id),
  lo            jsonb        not null,
  en            timestamptz  not null,
  constraint lo_consumido_con_platos check (
    jsonb_typeof(lo -> 'platos') = 'array' and jsonb_array_length(lo -> 'platos') between 1 and 300
  )
);

comment on table facturacion.lo_consumido is
  'Los platos de toda la mesa, debajo de un ticket que no dice platos (0220). Solo informa. Solo se inserta.';

create trigger lo_consumido_solo_se_inserta before update or delete on facturacion.lo_consumido
  for each row execute function facturacion.solo_se_inserta();
create trigger lo_consumido_no_se_vacia before truncate on facturacion.lo_consumido
  for each statement execute function facturacion.solo_se_inserta();

alter table facturacion.lo_consumido enable row level security;
revoke all on facturacion.lo_consumido from public;
grant select on facturacion.lo_consumido to estook_api;

-- Quien ve el ticket ve lo que lleva debajo. Por el índice del documento, nunca con la lista entera (361).
create policy lo_consumido_lo_ve_quien_ve_el_documento on facturacion.lo_consumido
  for select using (exists (select 1 from facturacion.documento d where d.id = documento_id));

create function facturacion.apuntar_lo_consumido(
  p_documento  uuid,
  p_lo         jsonb,
  p_en         timestamptz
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
  -- Solo el ticket de un cobro, y una vez.
  if el_origen <> 'cobro' or el_tipo <> 'F2' then
    raise exception 'faltan_datos' using errcode = 'P0001';
  end if;
  if exists (select 1 from facturacion.lo_consumido c where c.documento_id = p_documento) then
    raise exception 'ya_hecho' using errcode = 'P0001';
  end if;
  insert into facturacion.lo_consumido (documento_id, lo, en) values (p_documento, p_lo, p_en);
end;
$$;

comment on function facturacion.apuntar_lo_consumido(uuid, jsonb, timestamptz) is
  'Guarda, al cobrar, los platos de la mesa de un ticket que no los dice (0220). Una vez, solo para el ticket de un cobro.';

revoke all on function facturacion.apuntar_lo_consumido(uuid, jsonb, timestamptz) from public;
grant execute on function facturacion.apuntar_lo_consumido(uuid, jsonb, timestamptz) to estook_api;

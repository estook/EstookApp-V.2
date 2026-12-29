-- 0209 · El cliente que se va del todo y vuelve (0248, apartado 7; decisión 0250)
--
-- Su código ya caducaba: quien vuelve paga el precio normal. Aquí, lo de su vendedor: si sigue con Estook, el
-- cliente sigue siendo suyo; si está de baja, vuelve sin vendedor, aunque le quedaran meses por cobrar.
--
-- La Pausa no es irse: es la misma suscripción de Stripe, y no pasa por aquí.

alter table plataforma.quien_lo_trajo
  -- Nulo: al crear la cuenta, al elegir plan o un administrador. «vuelve»: se fue del todo, su vendedor ya no
  -- estaba y volvió por su cuenta.
  add column porque text,
  add constraint quien_lo_trajo_porque_conocido check (
    porque is null or (porque = 'vuelve' and vendedor_id is null)
  );

-- Lo llama el sistema cuando Stripe trae una suscripción nueva de quien ya había tenido otra. `p_desde` es
-- cuando empieza la nueva: su primer cobro ya no es del vendedor, y los de antes se quedan como están.
create function plataforma.vuelve_sin_vendedor(p_organizacion uuid, p_desde timestamptz)
returns boolean
language plpgsql
volatile
security definer
set search_path = plataforma, estook, pg_catalog, pg_temp
as $$
declare
  el_suyo uuid;
  de_baja boolean;
begin
  if not estook.es_el_sistema() then
    raise exception 'De quién es un cliente que vuelve lo mira el sistema.' using errcode = '42501';
  end if;

  -- Con la fila cogida: el aviso de Stripe y la vuelta del pago llegan a la vez.
  perform 1 from plataforma.llegada l where l.organizacion_id = p_organizacion for update;
  select v.id, v.baja_en is not null into el_suyo, de_baja
    from plataforma.llegada l
    join plataforma.codigo_de_vendedor c on c.id = l.codigo_id
    join plataforma.vendedor v on v.id = c.vendedor_id
   where l.organizacion_id = p_organizacion;
  if el_suyo is null or not de_baja then
    return false;
  end if;

  -- Primero la historia: así, al quitar el código, el disparador ve que ya está apuntado y no repite.
  insert into plataforma.quien_lo_trajo (organizacion_id, vendedor_id, desde, porque)
  values (p_organizacion, null, p_desde - interval '1 minute', 'vuelve');
  update plataforma.llegada
     set codigo_id = null, puesto_por = null, puesto_en = null
   where organizacion_id = p_organizacion;
  return true;
end;
$$;

comment on function plataforma.vuelve_sin_vendedor(uuid, timestamptz) is
  'Quien se fue del todo y vuelve, sin vendedor si el suyo está de baja (0250). Lo ya ganado no se toca.';

revoke all on function plataforma.vuelve_sin_vendedor(uuid, timestamptz) from public;
grant execute on function plataforma.vuelve_sin_vendedor(uuid, timestamptz) to estook_api;

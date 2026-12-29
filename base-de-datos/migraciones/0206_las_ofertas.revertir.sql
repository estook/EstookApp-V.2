-- Vuelta atrás de la 0206. Los códigos con una oferta que antes no existía se quedan sin descuento, y se
-- pierde qué oferta llevaba cada cliente: lo que ya esté puesto en Stripe sigue puesto allí.

drop function plataforma.poner_mi_codigo(uuid, text, boolean);
drop table plataforma.oferta_del_cliente;
drop function plataforma.el_descuento_general(date);
drop table plataforma.descuento_general;

create or replace function plataforma.apuntar_la_llegada(
  p_organizacion uuid,
  p_codigo text,
  p_origen text,
  p_fuente text,
  p_medio text,
  p_campana text,
  p_web text
)
returns text
language plpgsql
volatile
security definer
set search_path = plataforma, estook, pg_catalog, pg_temp
as $$
declare
  el_codigo plataforma.codigo_de_vendedor%rowtype;
  origen    text := p_origen;
begin
  if not exists (
    select 1 from estook.organizacion o where o.id = p_organizacion and o.creado_en = now()
  ) then
    raise exception 'La llegada solo se apunta al crear la cuenta.' using errcode = '42501';
  end if;

  if p_codigo is not null and btrim(p_codigo) <> '' then
    select c.* into el_codigo
      from plataforma.codigo_de_vendedor c
      join plataforma.vendedor v on v.id = c.vendedor_id
     where c.codigo = upper(btrim(p_codigo)) and c.cerrado_en is null and v.baja_en is null;
  end if;

  if el_codigo.id is not null then
    origen := 'vendedor';
  elsif origen is null or origen not in ('anuncios', 'buscadores', 'otra_web', 'directo') then
    origen := 'directo';
  end if;

  insert into plataforma.llegada (organizacion_id, codigo_id, origen, fuente, medio, campana, web)
  values (
    p_organizacion, el_codigo.id, origen,
    left(nullif(btrim(p_fuente), ''), 100), left(nullif(btrim(p_medio), ''), 100),
    left(nullif(btrim(p_campana), ''), 100), left(nullif(lower(btrim(p_web)), ''), 253)
  );

  return el_codigo.codigo;
end;
$$;

drop function plataforma.lo_que_da_el_codigo(text);
create function plataforma.lo_que_da_el_codigo(p_codigo text)
returns table (codigo text, descuento smallint)
language sql
stable
security definer
set search_path = plataforma, pg_catalog, pg_temp
as $$
  select c.codigo, c.descuento
    from plataforma.codigo_de_vendedor c
    join plataforma.vendedor v on v.id = c.vendedor_id
   where c.codigo = upper(btrim(p_codigo))
     and c.cerrado_en is null
     and v.baja_en is null
$$;

comment on function plataforma.lo_que_da_el_codigo(text) is
  'Si un código de vendedor vale y qué descuento da. Lo lee crear cuenta, sin sesión; no dice de quién es (0076).';

revoke all on function plataforma.lo_que_da_el_codigo(text) from public;
grant execute on function plataforma.lo_que_da_el_codigo(text) to estook_api;

drop function plataforma.el_codigo_que_vale(text, uuid);

create or replace function plataforma.codigo_solo_se_cierra()
returns trigger
language plpgsql
set search_path = plataforma, pg_catalog, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Un código no se borra: se cierra.';
  end if;
  if new.codigo is distinct from old.codigo or new.vendedor_id is distinct from old.vendedor_id
     or new.descuento is distinct from old.descuento or new.creado_en is distinct from old.creado_en then
    raise exception 'Un código no se cambia: se cierra y se hace otro.';
  end if;
  if old.cerrado_en is not null and new.cerrado_en is distinct from old.cerrado_en then
    raise exception 'Un código cerrado no se vuelve a abrir.';
  end if;
  return new;
end;
$$;

alter table plataforma.codigo_de_vendedor
  drop constraint codigo_descuento_del_primer_mes,
  drop constraint codigo_oferta_entera,
  drop constraint codigo_dias_razonables,
  drop constraint codigo_escalones_lista,
  drop constraint codigo_tipo_conocido,
  drop column vale_hasta,
  drop column una_vez,
  drop column dias,
  drop column escalones,
  drop column tipo;

comment on table plataforma.codigo_de_vendedor is
  'Los códigos de cada vendedor: únicos para siempre, con su campaña y su descuento del primer mes, que no cambia (0041, 0076).';
comment on column plataforma.codigo_de_vendedor.descuento is null;

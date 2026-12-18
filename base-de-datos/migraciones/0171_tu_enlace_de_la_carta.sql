-- 0171 · Tu enlace de la carta (la 0196; la carta online, 0194)
--
-- Hasta ahora, el enlace de la carta (`estook.com/carta/<dirección>`) lo ponía la base al nacer el
-- local y **no cambiaba nunca** (0047): un QR impreso no se corrige. Con dos «Casa Pepe», la segunda
-- recibía `casa-pepe-2`, que funciona pero no dice nada. Ahora **el local puede elegir el suyo**
-- (`casa-pepe-sevilla`), y **el de antes sigue llevando a su carta**: los QR ya impresos siguen valiendo.
--
--   · `direccion_antigua_de_la_carta`  los enlaces que tuvo cada local. Ninguno se le da a otro local,
--                                       nunca: el QR viejo de un local no puede acabar en la carta de otro.
--   · `direccion_libre_para_la_carta`  la de la 0046, **igual**, y además salta los enlaces de antes.
--
-- Cambiar el enlace lo hace la API (comando `cambiar_el_enlace_de_la_carta`, con `app.ajustes`): el
-- local lo cambia quien puede tocar su ficha (la política `local_edicion`), y los enlaces de antes los
-- escribe y los lee el sistema, porque hay que mirarlos en todo Estook.

-- ═══ Los enlaces de antes ═════════════════════════════════════════════════════════

create table estook.direccion_antigua_de_la_carta (
  direccion        text         primary key,
  local_id         uuid         not null references estook.local (id) on delete cascade,
  organizacion_id  uuid         not null references estook.organizacion (id) on delete cascade,
  creada_en        timestamptz  not null default now(),
  version          integer      not null default 1,
  constraint direccion_antigua_de_la_carta_con_forma
    check (direccion ~ '^[a-z0-9]([a-z0-9-]{0,78}[a-z0-9])?$')
);

comment on table estook.direccion_antigua_de_la_carta is
  'Los enlaces de la carta que tuvo cada local y ya no usa: siguen llevando a su carta (los QR impresos) y no se le dan a ningún otro local (0196).';

create index direccion_antigua_de_la_carta_por_local on estook.direccion_antigua_de_la_carta (local_id);
create index direccion_antigua_de_la_carta_por_organizacion
  on estook.direccion_antigua_de_la_carta (organizacion_id);

create trigger direccion_antigua_de_la_carta_sube_version
  before update on estook.direccion_antigua_de_la_carta
  for each row execute function estook.subir_version();

alter table estook.direccion_antigua_de_la_carta enable row level security;
create policy direccion_antigua_de_la_carta_lectura on estook.direccion_antigua_de_la_carta
  for select using (local_id in (select local_id from estook.locales_visibles()) or estook.es_el_sistema());
create policy direccion_antigua_de_la_carta_el_sistema on estook.direccion_antigua_de_la_carta
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());
revoke all on estook.direccion_antigua_de_la_carta from public;
grant select, insert, delete on estook.direccion_antigua_de_la_carta to estook_api;

-- ═══ Un local nuevo no recibe el enlace de antes de otro ══════════════════════════
--
-- La de la 0046, copiada tal cual, con una sola línea más: además de los enlaces de hoy, salta los de
-- antes. Sin ella, si «Casa Pepe» se pasa a `casa-pepe-madrid`, el próximo local llamado así recibiría
-- `casa-pepe`, y los QR impresos de la primera llevarían a la carta del segundo.

create or replace function estook.direccion_libre_para_la_carta(p_base text)
returns text
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  base text;
  candidata text;
  n integer := 1;
begin
  -- A la forma de la columna: minúsculas, números y guiones, sin guiones en los
  -- extremos ni repetidos, y con sitio para el `-n` del final.
  base := regexp_replace(lower(coalesce(p_base, '')), '[^a-z0-9-]+', '-', 'g');
  base := regexp_replace(base, '-{2,}', '-', 'g');
  base := trim(both '-' from left(base, 72));
  if base = '' then
    base := 'local';
  end if;

  candidata := base;
  while exists (select 1 from estook.local where direccion_de_la_carta = candidata)
     or exists (select 1 from estook.direccion_antigua_de_la_carta where direccion = candidata) loop
    n := n + 1;
    candidata := base || '-' || n;
  end loop;
  return candidata;
end;
$$;

comment on function estook.direccion_libre_para_la_carta(text) is
  'La primera dirección de carta libre a partir de una base: ikatz, ikatz-2… Mira las de todo Estook, también los enlaces de antes (0196), para no repetir, y no devuelve nada de nadie (0047).';

comment on column estook.local.direccion_de_la_carta is
  'La dirección de su carta: estook.com/carta/<esto>. La pone la base al nacer el local; el local puede elegir otra (0196), y la de antes sigue llevando a su carta (direccion_antigua_de_la_carta).';

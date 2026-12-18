-- Deshace la 0171: los enlaces de antes se olvidan (un QR viejo de un local que cambió de enlace deja de
-- llevar a su carta), y la búsqueda de un enlace libre vuelve a ser la de la 0046. Los locales que
-- cambiaron de enlace se quedan con el nuevo.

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
  while exists (select 1 from estook.local where direccion_de_la_carta = candidata) loop
    n := n + 1;
    candidata := base || '-' || n;
  end loop;
  return candidata;
end;
$$;

comment on function estook.direccion_libre_para_la_carta(text) is
  'La primera dirección de carta libre a partir de una base: ikatz, ikatz-2… Mira las de todo Estook para no repetir, y no devuelve nada de nadie (0047).';

comment on column estook.local.direccion_de_la_carta is
  'La dirección fija de su carta: estook.com/carta/<esto>. La lleva el QR impreso, así que no cambia nunca, ni al renombrar el local (0047).';

drop table if exists estook.direccion_antigua_de_la_carta;

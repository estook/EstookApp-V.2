-- 0191 · El mismo enlace de cada foto, mientras dure (decisión 0225)
--
-- Las fotos se ven con un enlace firmado que caduca. Cada petición firmaba uno distinto, y el navegador,
-- que guarda las fotos por su dirección, las volvía a descargar todas. Ahora se guarda el último enlace de
-- cada foto y se vuelve a dar mientras le quede vida de sobra.
--
--   · `estook.enlace_de_foto`: la clave de la foto, su enlace y hasta cuándo vale. **Solo fotos de platos,
--     productos y personas, el logo y las páginas de la carta**. Los papeles (nóminas, contratos, albaranes,
--     facturas, lo que va por el chat) no entran: se firman cada vez y duran minutos.
--   · No la lee nadie: la API pregunta por las claves que ya ha visto en su propia consulta.
--   · Lo caducado lo borra el reloj cada noche.

create table estook.enlace_de_foto (
  clave      text         primary key,
  enlace     text         not null,
  caduca_en  timestamptz  not null,
  constraint enlace_de_foto_solo_de_fotos check (clave ~ '^(fotos-de-producto|marca|cartas)/.'),
  constraint enlace_de_foto_con_forma check (enlace ~ '^https://' and char_length(enlace) <= 4000)
);

comment on table estook.enlace_de_foto is
  'El último enlace firmado de cada foto, para dar el mismo mientras dure (0225). Nunca papeles.';

create index enlace_de_foto_por_caducidad on estook.enlace_de_foto (caduca_en);

alter table estook.enlace_de_foto enable row level security;
revoke all on estook.enlace_de_foto from public;
-- El reloj borra lo caducado; los demás pasan por las dos funciones.
grant select, delete on estook.enlace_de_foto to estook_api;
create policy enlace_de_foto_el_sistema on estook.enlace_de_foto
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

create function estook.los_enlaces_de_las_fotos(p_claves text[], p_hasta timestamptz)
returns table (clave text, enlace text)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  return query
    select e.clave, e.enlace
      from estook.enlace_de_foto e
     where e.clave = any (p_claves) and e.caduca_en >= p_hasta;
end;
$$;

comment on function estook.los_enlaces_de_las_fotos(text[], timestamptz) is
  'Los enlaces guardados de esas fotos que todavía valen a esa hora (0225).';

create function estook.guardar_los_enlaces_de_las_fotos(
  p_claves   text[],
  p_enlaces  text[],
  p_caduca   timestamptz
)
returns void
language plpgsql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  -- En orden, para que dos listas a la vez no se esperen la una a la otra.
  insert into estook.enlace_de_foto (clave, enlace, caduca_en)
  select x.clave, x.enlace, p_caduca
    from unnest(p_claves, p_enlaces) as x (clave, enlace)
   order by x.clave
      on conflict on constraint enlace_de_foto_pkey do update
     set enlace = excluded.enlace, caduca_en = excluded.caduca_en
   where enlace_de_foto.caduca_en < excluded.caduca_en;
end;
$$;

comment on function estook.guardar_los_enlaces_de_las_fotos(text[], text[], timestamptz) is
  'Guarda los enlaces recién firmados de unas fotos, para darlos otra vez mientras duren (0225).';

revoke all on function estook.los_enlaces_de_las_fotos(text[], timestamptz) from public;
revoke all on function estook.guardar_los_enlaces_de_las_fotos(text[], text[], timestamptz) from public;
grant execute on function estook.los_enlaces_de_las_fotos(text[], timestamptz) to estook_api;
grant execute on function estook.guardar_los_enlaces_de_las_fotos(text[], text[], timestamptz) to estook_api;

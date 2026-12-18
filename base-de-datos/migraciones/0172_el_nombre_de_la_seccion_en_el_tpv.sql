-- 0172 · El nombre de una sección, el mismo en Estook y en el TPV (la 0197; lección 342)
--
-- Richi, 18-dic: «cambié el nombre de una categoría de la carta ("Specials" por "Hamburguesa") y en el
-- TPV sigue saliendo "Specials"». La página del TPV que nace de una sección guardaba **una copia** de su
-- nombre (0086) y nadie la cambiaba después: no era cuestión de esperar ni de recargar. Es lo mismo que
-- pasó con el color y el icono (0114).
--
--   · `el_tpv_sigue_a_la_seccion`  al cambiar el nombre de una sección, su página del TPV cambia con ella.
--                                  **La que el local llamó de otra forma en el TPV se queda con el suyo**
--                                  (Ajustes del TPV › Productos, 0111).
--   · lo que ya había             las páginas que se quedaron con un nombre que su sección tuvo antes se
--                                  ponen al día; se sabe por la auditoría, que guarda cada cambio.

create function estook.el_tpv_sigue_a_la_seccion()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  -- El nombre de una página cabe en 30 letras, como al crearla (0086).
  update estook.pagina_del_tpv
     set nombre = left(new.nombre, 30)
   where local_id = new.local_id
     and seccion_id = new.id
     and estook.sin_acentos(nombre) = estook.sin_acentos(left(old.nombre, 30));
  return new;
end;
$$;

comment on function estook.el_tpv_sigue_a_la_seccion() is
  'Al cambiar el nombre de una sección de la carta, su página del TPV cambia con ella, salvo si el local le puso otro (0197). Con privilegio: lo dispara quien toca la carta, que puede no tener los Ajustes del TPV.';

revoke all on function estook.el_tpv_sigue_a_la_seccion() from public;
-- Como todas las de privilegio (0043): solo la API. Una función de disparador no se llama a mano.
grant execute on function estook.el_tpv_sigue_a_la_seccion() to estook_api;

create trigger el_tpv_sigue_a_la_seccion
  after update of nombre on estook.seccion_de_carta
  for each row when (old.nombre is distinct from new.nombre)
  execute function estook.el_tpv_sigue_a_la_seccion();

-- Lo que ya se había quedado atrás: se llama como su sección **se llamó antes**. Un nombre que su
-- sección nunca tuvo lo eligió el local, y no se toca.
update estook.pagina_del_tpv p
   set nombre = left(s.nombre, 30)
  from estook.seccion_de_carta s
 where s.id = p.seccion_id
   and estook.sin_acentos(p.nombre) <> estook.sin_acentos(left(s.nombre, 30))
   and exists (
     select 1 from estook.auditoria a
      where a.local_id = p.local_id
        and a.entidad = 'seccion_de_carta'
        and a.entidad_id = s.id::text
        and a.accion = 'cambiar'
        and estook.sin_acentos(left(a.antes ->> 'nombre', 30)) = estook.sin_acentos(p.nombre)
   );

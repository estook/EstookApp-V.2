-- Deshace la 0176: se olvidan las hojas de las compras. Las compras, sus líneas y lo que movieron
-- en el almacén se quedan igual. El cubo se quita solo si ya está vacío: si aún tiene fotos, se
-- queda, porque borrar un fichero por SQL lo deja huérfano en el almacén.

drop policy albaran_alta on estook.albaran;
create policy albaran_alta on estook.albaran
  for insert with check (estook.puede_editar('app.almacen', local_id));

drop table estook.hoja_de_compra;

do $$
begin
  -- En dos pasos: en una sola condición, Postgres lee storage.objects aunque no exista.
  if to_regclass('storage.objects') is not null then
    if not exists (select 1 from storage.objects where bucket_id = 'compras') then
      delete from storage.buckets where id = 'compras';
    end if;
  end if;
end;
$$;

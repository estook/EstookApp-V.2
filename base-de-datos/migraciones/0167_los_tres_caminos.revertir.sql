-- Deshace la 0167: la dosis del café se va y las dosis vuelven a cambiarse solo desde el TPV. Lo ya
-- montado no pierde nada: cada café guarda sus gramos en su escandallo.

drop function if exists estook.cambiar_las_dosis_de_la_casa(uuid, smallint, smallint, numeric);

alter table estook.local
  drop constraint if exists local_dosis_de_cafe_razonable,
  drop column if exists dosis_de_cafe_g;

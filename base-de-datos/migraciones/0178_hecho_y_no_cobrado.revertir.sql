-- Deshace la 0178: se olvida cuántas estaban hechas y se quita el permiso.
--
-- **No se pierde nada sin avisar**: si ya se apuntó alguna merma «Hecho y no cobrado», esta reversión
-- **para**. Postgres no sabe quitar un valor de un tipo enumerado: `hecho_y_no_cobrado` se queda en
-- `estook.motivo_de_merma`, sin usar.

do $$
begin
  if exists (select 1 from estook.movimiento_de_stock where motivo_de_merma::text = 'hecho_y_no_cobrado') then
    raise exception 'Hay mermas apuntadas como «Hecho y no cobrado». Revertir la 0178 las dejaría sin motivo que se entienda. Míralas antes.'
      using errcode = '23514';
  end if;
end;
$$;

alter table estook.linea_de_cuenta
  drop constraint linea_hechas_de_las_que_hay,
  drop column hechas;

drop policy movimiento_merma_de_lo_hecho on estook.movimiento_de_stock;

-- Deshace la 0163: el plato deja de guardar qué es, y las tres bebidas del catálogo vuelven a como
-- las puso la 0021.
--
-- **Postgres no sabe quitar un valor de un tipo enumerado**: `alimento_basico` se queda en
-- `estook.categoria_fiscal`, sin usar. Si algún producto del almacén ya lo usa, esta reversión
-- **para**: quitárselo sería cambiarle el IVA de compra sin decirlo.

do $$
begin
  if exists (select 1 from estook.producto where categoria_fiscal::text = 'alimento_basico')
     or exists (select 1 from estook.producto_de_referencia where categoria_fiscal::text = 'alimento_basico') then
    raise exception 'Hay productos como «Pan y básicos». Revertir la 0163 los dejaría sin categoría fiscal. Míralos antes.'
      using errcode = '23514';
  end if;
end;
$$;

alter table estook.plato drop column categoria_fiscal;

update estook.producto_de_referencia
   set categoria_fiscal = 'bebida_refrescante'
 where codigo = 'refresco-cola-zero-lata';

update estook.producto_de_referencia
   set categoria_fiscal = 'bebida_refrescante'
 where codigo = 'cerveza-sin-alcohol';

update estook.producto_de_referencia
   set categoria_fiscal = 'bebida_refrescante_azucarada'
 where codigo = 'horchata-1l';

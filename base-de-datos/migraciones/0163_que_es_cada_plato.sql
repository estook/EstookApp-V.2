-- 0163 · El IVA de cada plato, 1 · 1: qué es cada plato (decisión 0185)
--
-- En el local todo es restauración, al 10 % en la península. Para llevar y a domicilio es una
-- entrega de bienes y cada cosa va a lo suyo: la comida al 10 %, el pan sin elaborar al 4 %, y el
-- alcohol y los refrescos con azúcar o edulcorante al 21 % (lo investigado, A11 y A28 a A30). Para
-- eso cada plato tiene que saber qué es. Esta migración solo lo guarda: ningún ticket cambia todavía.
--
--   1. `alimento_basico`, la sexta categoría fiscal: el pan, la leche, el queso, los huevos, la
--      fruta, la verdura y el aceite de oliva, sin elaborar (art. 91.Dos.1.1º; el pan, por la
--      resolución de la DGT de 24-feb-2025). Su regla del 4 % va en la 0164: Postgres no deja usar un
--      valor nuevo en la misma transacción que lo crea, y esta migración no lo usa.
--   2. `plato.categoria_fiscal`: lo que es el plato para Hacienda. **Nulo es «lo que propone
--      Estook»** por su nombre, su sección y lo que lleva del almacén (`loQueProponeEstook`): así no
--      hay que rellenar nada al llegar, y lo dudoso sale «Por revisar».
--   3. Tres bebidas del catálogo de referencia, mal puestas en la 0021 (el fallo 4 de la 0185):
--      la cola sin azúcar lleva edulcorante (21 %, V0090-21); la cerveza sin alcohol lleva algo de
--      alcohol (21 %, V3595-16); y la horchata de chufa no es refresco (10 %, V1511-21).

alter type estook.categoria_fiscal add value if not exists 'alimento_basico' after 'alimento';

alter table estook.plato add column categoria_fiscal estook.categoria_fiscal;

comment on column estook.plato.categoria_fiscal is
  'Lo que es el plato para Hacienda (0185). Nulo: lo que propone Estook por su nombre, su sección y lo que lleva del almacén. Decide el IVA de lo que se vende para llevar.';

update estook.producto_de_referencia
   set categoria_fiscal = 'bebida_refrescante_azucarada'
 where codigo = 'refresco-cola-zero-lata';

update estook.producto_de_referencia
   set categoria_fiscal = 'bebida_alcoholica'
 where codigo = 'cerveza-sin-alcohol';

update estook.producto_de_referencia
   set categoria_fiscal = 'bebida_refrescante'
 where codigo = 'horchata-1l';

-- 0165 · El IVA de cada plato, 1 · 3: el almacén en tres grupos (decisión 0185, apartados 3.8 y 4)
--
-- El almacén mezclaba comida, bebidas y limpieza en una sola lista; «Bebidas sin alcohol» juntaba
-- aguas, refrescos y zumos, que no pagan el mismo IVA, y lo dado de alta a mano contaba como comida
-- (los fallos 2 y 3 de la 0185). Esta migración:
--
--   1. `categoria_de_producto.grupo`: Comida, Bebida u Otro artículo. **Nulo es «lo que diga su
--      nombre»** (`elGrupoDeLaCategoria`, en el dominio): así no hay que tocar las de cada local, y
--      la API funciona igual antes de migrar (lección 225). Lo rellena «+ Otra» al crear una.
--   2. **Las bebidas, en siete**: Aguas, Refrescos, Zumos, Cervezas, Vinos y cava, Licores y
--      destilados, y Café e infusiones, que ya estaba. Las de serie cambian, y cada local recibe las
--      que le tocan por su tipo (las de alcohol, quien servía alcohol).
--   3. **Lo de «Bebidas sin alcohol» y «Bebidas con alcohol» se reparte**: por el producto del
--      catálogo del que salió o, si se dio de alta a mano, por su nombre (el agua, a Aguas; la
--      cerveza, a Cervezas). **Lo que no se reconoce se queda donde está**: no se adivina. La
--      categoría de antes se apaga solo si se queda vacía.
--   4. **El catálogo de referencia**: sus bebidas, en las categorías nuevas; y lo que se compra al 4 %
--      (A28: el pan, las harinas panificables, la leche, los quesos, los huevos, las frutas, las
--      verduras y hortalizas, las legumbres, los cereales como el arroz y el aceite de oliva), como
--      «Pan y básicos sin elaborar». Las setas, el guisante congelado, el maíz dulce, el panko y los
--      picos se quedan al 10 %: no está claro que sean productos naturales, y no se supone.
--   5. **Los productos de cada local copiados del catálogo** que siguen como los dejó la 0021 pasan a
--      lo que dice ahora: los básicos, al 4 % de compra; y las tres bebidas que arregló la 0163 (la
--      cola sin azúcar, la cerveza sin alcohol y la horchata). **Solo si nadie los cambió**: lo que
--      eligió el dueño no se toca. Nada de lo vendido cambia: el tipo de cada línea se guardó al
--      venderla (0185, 1 · 2).

-- ── 1 · El grupo de cada categoría ──────────────────────────────────────────────

alter table estook.categoria_de_producto
  add column grupo text
  constraint categoria_de_producto_grupo_valido
  check (grupo is null or grupo in ('comida', 'bebida', 'otro_articulo'));

comment on column estook.categoria_de_producto.grupo is
  'Comida, bebida u otro_articulo (0185). Nulo: lo que diga su nombre, con elGrupoDeLaCategoria del dominio.';

-- ── 2 · Las bebidas de serie, en siete ──────────────────────────────────────────

delete from estook.categoria_de_partida
 where nombre in ('Bebidas sin alcohol', 'Bebidas con alcohol');

-- Sin alcohol, todo el mundo; donde estaba «Bebidas sin alcohol» (50).
insert into estook.categoria_de_partida (tipo, nombre, orden)
select t.tipo, c.nombre, c.orden
  from unnest(enum_range(null::estook.tipo_de_local)) as t(tipo)
 cross join (values ('Aguas', 50), ('Refrescos', 51), ('Zumos', 52)) as c(nombre, orden);

-- Con alcohol, quien lo servía: los mismos tipos que tenían «Bebidas con alcohol» (55).
insert into estook.categoria_de_partida (tipo, nombre, orden)
select t.tipo, c.nombre, c.orden
  from unnest(array[
         'bar_de_tapas', 'restaurante_de_carta', 'cafeteria', 'otro'
       ]::estook.tipo_de_local[]) as t(tipo)
 cross join (values ('Cervezas', 55), ('Vinos y cava', 56), ('Licores y destilados', 57))
       as c(nombre, orden);

-- Y cada local, las suyas. No con `sembrar_categorias`, que también devolvería las de serie que
-- alguien renombró: solo estas seis, y si ya hay una que se llama igual, se queda la suya.
insert into estook.categoria_de_producto (local_id, nombre, orden, grupo)
select l.id, cp.nombre, cp.orden, 'bebida'
  from estook.local l
  join estook.categoria_de_partida cp on cp.tipo = l.tipo
 where cp.nombre in ('Aguas', 'Refrescos', 'Zumos', 'Cervezas', 'Vinos y cava', 'Licores y destilados')
   and not exists (
     select 1 from estook.categoria_de_producto c
      where c.local_id = l.id
        and estook.sin_acentos(c.nombre) = estook.sin_acentos(cp.nombre)
   );

-- ── 3 · Lo de las dos categorías de antes, a su sitio ───────────────────────────

-- El catálogo, primero: lo que se copió de él va donde va su referencia.
create temporary table bebida_del_catalogo (codigo text primary key, categoria text not null)
  on commit drop;

insert into bebida_del_catalogo (codigo, categoria) values
  ('agua-mineral-50cl', 'Aguas'),
  ('agua-mineral-1l', 'Aguas'),
  ('agua-gas-50cl', 'Aguas'),
  ('refresco-cola-lata', 'Refrescos'),
  ('refresco-cola-zero-lata', 'Refrescos'),
  ('refresco-naranja-lata', 'Refrescos'),
  ('refresco-limon-lata', 'Refrescos'),
  ('tonica-botellin', 'Refrescos'),
  ('bitter-sin-alcohol', 'Refrescos'),
  ('horchata-1l', 'Refrescos'),
  ('zumo-naranja-1l', 'Zumos'),
  ('zumo-pina-1l', 'Zumos'),
  ('cerveza-barril-30l', 'Cervezas'),
  ('cerveza-tercio', 'Cervezas'),
  ('cerveza-quinto', 'Cervezas'),
  ('cerveza-sin-alcohol', 'Cervezas'),
  ('vino-tinto-crianza', 'Vinos y cava'),
  ('vino-tinto-joven', 'Vinos y cava'),
  ('vino-blanco-verdejo', 'Vinos y cava'),
  ('vino-blanco-albarino', 'Vinos y cava'),
  ('vino-rosado', 'Vinos y cava'),
  ('cava-brut', 'Vinos y cava'),
  ('vino-cocinar-5l', 'Vinos y cava'),
  ('vermut-1l', 'Vinos y cava'),
  ('sidra-natural', 'Vinos y cava'),
  ('ginebra-1l', 'Licores y destilados'),
  ('ron-1l', 'Licores y destilados'),
  ('whisky-1l', 'Licores y destilados'),
  ('vodka-1l', 'Licores y destilados'),
  ('brandy-1l', 'Licores y destilados'),
  ('licor-hierbas-1l', 'Licores y destilados');

-- A dónde va cada producto de las dos de antes: por su referencia o, a mano, por su nombre.
create temporary table bebida_que_se_mueve on commit drop as
select p.id as producto_id, p.local_id,
       coalesce(
         bc.categoria,
         case
           when estook.sin_acentos(antes.nombre) = 'bebidas sin alcohol' then
             case
               when estook.sin_acentos(p.nombre) ~ '^agua\M' then 'Aguas'
               when estook.sin_acentos(p.nombre) ~ '\m(zumo|zumos|nectar|mosto)\M' then 'Zumos'
               when estook.sin_acentos(p.nombre)
                    ~ '\m(refresco|refrescos|cola|tonica|fanta|kas|sprite|bitter|gaseosa|schweppes|nestea|aquarius|limonada|horchata|ginger|7up|pepsi)\M'
                 then 'Refrescos'
             end
           else
             case
               when estook.sin_acentos(p.nombre)
                    ~ '\m(cerveza|cervezas|mahou|estrella|heineken|alhambra|amstel|coronita|guinness|tercio|quinto|botellin|lager|ipa)\M'
                 then 'Cervezas'
               when estook.sin_acentos(p.nombre)
                    ~ '\m(vino|vinos|cava|champan|champagne|rioja|ribera|verdejo|albarino|godello|rosado|tinto|txakoli|lambrusco|moscatel|sidra|vermut|vermu|jerez|oporto)\M'
                 then 'Vinos y cava'
               when estook.sin_acentos(p.nombre)
                    ~ '\m(ginebra|gin|ron|whisky|whiskey|vodka|brandy|cognac|conac|licor|orujo|pacharan|tequila|mezcal|anis|aguardiente|hierbas|ratafia|baileys|jagermeister)\M'
                 then 'Licores y destilados'
             end
         end
       ) as categoria
  from estook.producto p
  join estook.categoria_de_producto antes on antes.id = p.categoria_id
  left join estook.producto_de_referencia r on r.id = p.producto_de_referencia_id
  left join bebida_del_catalogo bc on bc.codigo = r.codigo
 where estook.sin_acentos(antes.nombre) in ('bebidas sin alcohol', 'bebidas con alcohol');

update estook.producto p
   set categoria_id = c.id
  from bebida_que_se_mueve m
  join estook.categoria_de_producto c
    on c.local_id = m.local_id
   and estook.sin_acentos(c.nombre) = estook.sin_acentos(m.categoria)
 where p.id = m.producto_id
   and m.categoria is not null;

-- La de antes se apaga si ya no le queda nada activo. Con algo dentro, se queda: es del local.
update estook.categoria_de_producto c
   set activa = false
 where estook.sin_acentos(c.nombre) in ('bebidas sin alcohol', 'bebidas con alcohol')
   and c.activa
   and not exists (
     select 1 from estook.producto p where p.categoria_id = c.id and p.activo
   );

-- ── 4 · El catálogo de referencia ───────────────────────────────────────────────

update estook.producto_de_referencia r
   set categoria = bc.categoria
  from bebida_del_catalogo bc
 where r.codigo = bc.codigo;

create temporary table basico_del_catalogo (codigo text primary key) on commit drop;

insert into basico_del_catalogo (codigo) values
  -- Aceites de oliva.
  ('aceite-oliva-virgen-extra-5l'), ('aceite-oliva-suave-5l'),
  -- El pan (resolución de la DGT de 24-feb-2025) y las harinas panificables.
  ('pan-barra-rustica'), ('pan-mollete'), ('pan-chapata'), ('pan-hamburguesa'),
  ('pan-molde-blanco'), ('pan-rallado-5kg'), ('pan-precocido-ud'),
  ('harina-trigo-25kg'), ('harina-fuerza-25kg'),
  -- La leche, los quesos y los huevos frescos.
  ('leche-entera-6l'), ('leche-desnatada-6l'),
  ('queso-rallado-1kg'), ('queso-mozzarella-2kg'), ('queso-manchego-pieza'),
  ('queso-parmesano-1kg'), ('queso-cabra-rulo-1kg'), ('queso-crema-1kg'), ('queso-azul-1kg'),
  ('queso-lonchas-1kg'),
  ('huevo-fresco-docena'),
  -- Las legumbres secas y los cereales.
  ('garbanzo-seco-5kg'), ('lenteja-seca-5kg'), ('alubia-blanca-5kg'),
  ('arroz-redondo-5kg'), ('arroz-bomba-1kg'), ('arroz-largo-5kg'),
  -- Las verduras y hortalizas frescas.
  ('cebolla-blanca-10kg'), ('cebolla-morada-5kg'), ('cebolleta-manojo'), ('ajo-cabeza-1kg'),
  ('patata-agria-20kg'), ('patata-monalisa-20kg'), ('tomate-pera-10kg'), ('tomate-rama-5kg'),
  ('tomate-cherry-500g'), ('pimiento-rojo-5kg'), ('pimiento-verde-5kg'), ('pimiento-padron-1kg'),
  ('calabacin-5kg'), ('berenjena-5kg'), ('zanahoria-5kg'), ('puerro-manojo'), ('apio-manojo'),
  ('lechuga-romana-12ud'), ('lechuga-iceberg-8ud'), ('mezclum-1kg'), ('rucula-500g'),
  ('espinaca-fresca-1kg'), ('acelga-manojo'), ('brocoli-5kg'), ('coliflor-ud'),
  ('judia-verde-5kg'), ('pepino-5kg'), ('calabaza-ud'), ('alcachofa-10kg'),
  ('esparrago-verde-manojo'), ('jengibre-1kg'), ('perejil-manojo'), ('cilantro-manojo'),
  ('albahaca-maceta'), ('menta-manojo'), ('romero-manojo'), ('tomillo-manojo'),
  -- Las frutas frescas.
  ('limon-10kg'), ('lima-2kg'), ('naranja-zumo-15kg'), ('naranja-mesa-10kg'),
  ('manzana-golden-10kg'), ('platano-10kg'), ('pera-conferencia-10kg'), ('fresa-2kg'),
  ('melon-ud'), ('sandia-ud'), ('pina-ud'), ('aguacate-4kg'), ('mango-4kg'), ('uva-5kg'),
  ('melocoton-10kg');

-- 5 · Primero los productos de cada local, mientras la referencia aún dice lo de antes.
update estook.producto p
   set categoria_fiscal = 'alimento_basico'
  from estook.producto_de_referencia r
  join basico_del_catalogo b on b.codigo = r.codigo
 where p.producto_de_referencia_id = r.id
   and p.categoria_fiscal = 'alimento'
   and r.categoria_fiscal = 'alimento';

-- Las tres bebidas de la 0163: el producto copiado antes se quedó con lo de la 0021.
update estook.producto p
   set categoria_fiscal = r.categoria_fiscal
  from estook.producto_de_referencia r
 where p.producto_de_referencia_id = r.id
   and (r.codigo, p.categoria_fiscal::text) in (
     ('refresco-cola-zero-lata', 'bebida_refrescante'),
     ('cerveza-sin-alcohol', 'bebida_refrescante'),
     ('horchata-1l', 'bebida_refrescante_azucarada')
   );

update estook.producto_de_referencia r
   set categoria_fiscal = 'alimento_basico'
  from basico_del_catalogo b
 where r.codigo = b.codigo
   and r.categoria_fiscal = 'alimento';

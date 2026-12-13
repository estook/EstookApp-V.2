-- Deshace la 0165: las bebidas vuelven a «Bebidas sin alcohol» y «Bebidas con alcohol», el catálogo
-- a como lo dejaron la 0021 y la 0163, y las categorías dejan de saber su grupo.
--
-- **Lo que no se sabe deshacer del todo**, y por qué no importa: si un local ya tenía una categoría
-- que se llamaba igual que una de las nuevas (su «Cervezas»), la 0165 usó la suya y no se borra; lo
-- que la 0165 movió ahí se queda. Los productos no se pierden nunca: solo cambian de categoría.

-- ── 5 y 4 · El catálogo y lo copiado de él ──────────────────────────────────────

create temporary table basico_del_catalogo (codigo text primary key) on commit drop;

insert into basico_del_catalogo (codigo) values
  ('aceite-oliva-virgen-extra-5l'), ('aceite-oliva-suave-5l'),
  ('pan-barra-rustica'), ('pan-mollete'), ('pan-chapata'), ('pan-hamburguesa'),
  ('pan-molde-blanco'), ('pan-rallado-5kg'), ('pan-precocido-ud'),
  ('harina-trigo-25kg'), ('harina-fuerza-25kg'),
  ('leche-entera-6l'), ('leche-desnatada-6l'),
  ('queso-rallado-1kg'), ('queso-mozzarella-2kg'), ('queso-manchego-pieza'),
  ('queso-parmesano-1kg'), ('queso-cabra-rulo-1kg'), ('queso-crema-1kg'), ('queso-azul-1kg'),
  ('queso-lonchas-1kg'),
  ('huevo-fresco-docena'),
  ('garbanzo-seco-5kg'), ('lenteja-seca-5kg'), ('alubia-blanca-5kg'),
  ('arroz-redondo-5kg'), ('arroz-bomba-1kg'), ('arroz-largo-5kg'),
  ('cebolla-blanca-10kg'), ('cebolla-morada-5kg'), ('cebolleta-manojo'), ('ajo-cabeza-1kg'),
  ('patata-agria-20kg'), ('patata-monalisa-20kg'), ('tomate-pera-10kg'), ('tomate-rama-5kg'),
  ('tomate-cherry-500g'), ('pimiento-rojo-5kg'), ('pimiento-verde-5kg'), ('pimiento-padron-1kg'),
  ('calabacin-5kg'), ('berenjena-5kg'), ('zanahoria-5kg'), ('puerro-manojo'), ('apio-manojo'),
  ('lechuga-romana-12ud'), ('lechuga-iceberg-8ud'), ('mezclum-1kg'), ('rucula-500g'),
  ('espinaca-fresca-1kg'), ('acelga-manojo'), ('brocoli-5kg'), ('coliflor-ud'),
  ('judia-verde-5kg'), ('pepino-5kg'), ('calabaza-ud'), ('alcachofa-10kg'),
  ('esparrago-verde-manojo'), ('jengibre-1kg'), ('perejil-manojo'), ('cilantro-manojo'),
  ('albahaca-maceta'), ('menta-manojo'), ('romero-manojo'), ('tomillo-manojo'),
  ('limon-10kg'), ('lima-2kg'), ('naranja-zumo-15kg'), ('naranja-mesa-10kg'),
  ('manzana-golden-10kg'), ('platano-10kg'), ('pera-conferencia-10kg'), ('fresa-2kg'),
  ('melon-ud'), ('sandia-ud'), ('pina-ud'), ('aguacate-4kg'), ('mango-4kg'), ('uva-5kg'),
  ('melocoton-10kg');

-- Los productos copiados que siguen como los dejó la 0165, a lo de antes.
update estook.producto p
   set categoria_fiscal = 'alimento'
  from estook.producto_de_referencia r
  join basico_del_catalogo b on b.codigo = r.codigo
 where p.producto_de_referencia_id = r.id
   and p.categoria_fiscal = 'alimento_basico';

update estook.producto p
   set categoria_fiscal = case r.codigo
         when 'horchata-1l' then 'bebida_refrescante_azucarada'::estook.categoria_fiscal
         else 'bebida_refrescante'::estook.categoria_fiscal
       end
  from estook.producto_de_referencia r
 where p.producto_de_referencia_id = r.id
   and (r.codigo, p.categoria_fiscal::text) in (
     ('refresco-cola-zero-lata', 'bebida_refrescante_azucarada'),
     ('cerveza-sin-alcohol', 'bebida_alcoholica'),
     ('horchata-1l', 'bebida_refrescante')
   );

update estook.producto_de_referencia r
   set categoria_fiscal = 'alimento'
  from basico_del_catalogo b
 where r.codigo = b.codigo
   and r.categoria_fiscal = 'alimento_basico';

update estook.producto_de_referencia
   set categoria = 'Bebidas sin alcohol'
 where categoria in ('Aguas', 'Refrescos', 'Zumos');

update estook.producto_de_referencia
   set categoria = 'Bebidas con alcohol'
 where categoria in ('Cervezas', 'Vinos y cava', 'Licores y destilados');

-- ── 3 · Las bebidas, a las dos de antes ─────────────────────────────────────────

-- Solo las categorías que creó la 0165 (las que dicen «bebida»): la «Cervezas» que un local ya
-- tenía es suya.
create temporary table categoria_nueva on commit drop as
select c.id, c.local_id,
       case when c.nombre in ('Aguas', 'Refrescos', 'Zumos')
            then 'Bebidas sin alcohol' else 'Bebidas con alcohol' end as vuelve_a
  from estook.categoria_de_producto c
 where c.grupo = 'bebida'
   and c.nombre in ('Aguas', 'Refrescos', 'Zumos', 'Cervezas', 'Vinos y cava', 'Licores y destilados');

-- La de antes vuelve a estar, si hace falta, y encendida.
insert into estook.categoria_de_producto (local_id, nombre, orden)
select distinct n.local_id, n.vuelve_a,
       case n.vuelve_a when 'Bebidas sin alcohol' then 50 else 55 end
  from categoria_nueva n
 where exists (select 1 from estook.producto p where p.categoria_id = n.id)
   and not exists (
     select 1 from estook.categoria_de_producto c
      where c.local_id = n.local_id
        and estook.sin_acentos(c.nombre) = estook.sin_acentos(n.vuelve_a)
   );

update estook.categoria_de_producto c
   set activa = true
  from categoria_nueva n
 where c.local_id = n.local_id
   and estook.sin_acentos(c.nombre) = estook.sin_acentos(n.vuelve_a)
   and not c.activa
   and exists (select 1 from estook.producto p where p.categoria_id = n.id);

update estook.producto p
   set categoria_id = antes.id
  from categoria_nueva n
  join estook.categoria_de_producto antes
    on antes.local_id = n.local_id
   and estook.sin_acentos(antes.nombre) = estook.sin_acentos(n.vuelve_a)
 where p.categoria_id = n.id;

delete from estook.categoria_de_producto c
 using categoria_nueva n
 where c.id = n.id;

-- ── 2 · Las de serie ────────────────────────────────────────────────────────────

delete from estook.categoria_de_partida
 where nombre in ('Aguas', 'Refrescos', 'Zumos', 'Cervezas', 'Vinos y cava', 'Licores y destilados');

insert into estook.categoria_de_partida (tipo, nombre, orden)
select t.tipo, 'Bebidas sin alcohol', 50
  from unnest(enum_range(null::estook.tipo_de_local)) as t(tipo);

insert into estook.categoria_de_partida (tipo, nombre, orden)
select t.tipo, 'Bebidas con alcohol', 55
  from unnest(array[
         'bar_de_tapas', 'restaurante_de_carta', 'cafeteria', 'otro'
       ]::estook.tipo_de_local[]) as t(tipo);

-- ── 1 · El grupo ────────────────────────────────────────────────────────────────

alter table estook.categoria_de_producto drop column grupo;

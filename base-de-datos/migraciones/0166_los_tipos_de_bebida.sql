-- 0166 · La Carta en su sitio · 2 · Los tipos de bebida (decisión 0190, apartado 8; 0185, 5.2)
--
-- Carta › Bebidas va **por tipos**: Cervezas, Refrescos, Cafés e infusiones, Copas y cócteles… Un tipo
-- de bebida **es una sección de la carta que está en Bebidas**: así el TPV, el ticket y los informes
-- no cambian de sitio. Cada tipo dice dos cosas más, y **sus bebidas lo heredan**:
--
--   · `seccion_de_carta.categoria_fiscal`  **qué es para Hacienda** (sin alcohol, con azúcar o con
--                                         alcohol). Nulo: nadie lo ha dicho, y cada bebida va por lo
--                                         que propone su nombre, como hasta hoy. **Lo que eligió el
--                                         dueño en una bebida manda sobre su tipo** (el carajillo).
--   · `seccion_de_carta.sale_al_final`     **cuándo sale**: con la comida o al final (los cafés, las
--                                         copas y los licores). Se guarda ya; el TPV lo usa en la 1 · 4.
--
-- **Ningún IVA cambia al migrar**: la columna nueva nace vacía. Solo «cuándo sale» se rellena, por el
-- nombre de la sección, con las mismas palabras que usa Estook para proponerlo.

alter table estook.seccion_de_carta
  add column categoria_fiscal estook.categoria_fiscal,
  add column sale_al_final boolean not null default false,
  add constraint seccion_tipo_de_bebida check (
    categoria_fiscal is null
    or categoria_fiscal in ('bebida_refrescante', 'bebida_refrescante_azucarada', 'bebida_alcoholica')
  );

comment on column estook.seccion_de_carta.categoria_fiscal is
  'Qué es para Hacienda un tipo de bebida (0190): sus bebidas lo heredan, salvo la que lo tenga elegido. Nulo: lo que propone el nombre de cada una.';

comment on column estook.seccion_de_carta.sale_al_final is
  'Si lo de este tipo de bebida sale al final de la comida (los cafés, las copas y los licores; 0185, 5.4).';

update estook.seccion_de_carta
   set sale_al_final = true
 where estook.sin_acentos(nombre) ~ '(cafe|infusion|copa|coctel|combinado|licor|chupito|digestivo)';

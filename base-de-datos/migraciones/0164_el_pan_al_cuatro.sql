-- 0164 · El IVA de cada plato, 1 · 1: el pan y los básicos, al 4 % (decisión 0185)
--
-- La regla del motor fiscal para la sexta categoría de la 0163, que aquí ya se puede usar. Solo en
-- la península y Baleares, como las demás entregas de bienes (0014): en Canarias, Ceuta y Melilla
-- las entregas siguen sin regla, a propósito.
--
-- Vender el pan, la leche natural, el queso, los huevos, la fruta, la verdura, las legumbres y el
-- aceite de oliva es una entrega al superreducido. Servidos en el local siguen siendo restauración
-- (`iva-restauracion`, al 10 %), como todo lo demás.

insert into estook.regla_fiscal
  (codigo, territorio, regimen, naturaleza, categoria_fiscal, actividad, epigrafe_iae,
   tipo, vigente_desde, referencia_legal, fuente_url)
values
('iva-alimento-basico-entregado', 'peninsula_y_baleares', 'iva', 'entrega_de_bienes', 'alimento_basico', null, null,
 0.0400, '1992-12-29',
 'Ley 37/1992 del IVA, art. 91.Dos.1.1 · el pan, la leche natural, los quesos, los huevos, las frutas, verduras, hortalizas, legumbres, tuberculos y cereales naturales, y los aceites de oliva; todo el pan del Real Decreto 308/2019 por la resolucion de la DGT de 24-feb-2025',
 'https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740');

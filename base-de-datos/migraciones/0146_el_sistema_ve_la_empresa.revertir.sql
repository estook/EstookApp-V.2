-- Deshace la 0146: la empresa la ve solo quien lleva la facturación, como en la 0099.
alter policy empresa_la_ve_quien_la_lleva on estook.empresa
  using (estook.lleva_la_facturacion(organizacion_id));

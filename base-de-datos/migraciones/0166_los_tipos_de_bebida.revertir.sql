-- Deshace la 0166: los tipos de bebida dejan de saber qué son para Hacienda y cuándo salen. Ninguna
-- bebida pierde nada: lo que eligió el dueño en cada una está en la bebida, no en su tipo.

alter table estook.seccion_de_carta
  drop constraint if exists seccion_tipo_de_bebida,
  drop column if exists sale_al_final,
  drop column if exists categoria_fiscal;

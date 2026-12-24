-- Vuelta atrás de la 0186: 200 letras otra vez. Las notas más largas que ya hubiera se quedan como están
-- (`not valid`): recortarlas borraría una alergia.

alter table estook.linea_de_cuenta
  drop constraint linea_nota_de_mil,
  add constraint linea_nota_corta check (nota is null or char_length(nota) <= 200) not valid;

alter table estook.cuenta
  drop constraint cuenta_nota_de_mil,
  add constraint cuenta_nota_corta check (nota_para_cocina is null or char_length(nota_para_cocina) <= 200) not valid;

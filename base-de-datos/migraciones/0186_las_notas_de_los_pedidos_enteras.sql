-- 0186 · Las notas de los pedidos de Uber Eats y Glovo, enteras (decisión 0216)
--
-- La nota de un plato y la nota para la cocina cabían en 200 letras. Un plato de una plataforma lleva ahí sus
-- extras, lo que escribió el cliente y **su alergia, al final**: con muchos extras, se cortaba. Ahora caben
-- mil. Lo que escribe la sala sigue con su tope de 200, que lo pone la API.

alter table estook.linea_de_cuenta
  drop constraint linea_nota_corta,
  add constraint linea_nota_de_mil check (nota is null or char_length(nota) <= 1000);

alter table estook.cuenta
  drop constraint cuenta_nota_corta,
  add constraint cuenta_nota_de_mil check (nota_para_cocina is null or char_length(nota_para_cocina) <= 1000);

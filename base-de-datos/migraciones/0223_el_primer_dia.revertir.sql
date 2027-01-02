-- Deshace la 0223. Se pierde qué había mirado cada uno: la tarjeta volvería a salir a quien esté en sus dos primeras
-- semanas.
alter table estook.preferencias_de_persona drop constraint preferencias_primer_dia_conocido;
alter table estook.preferencias_de_persona drop column primer_dia;

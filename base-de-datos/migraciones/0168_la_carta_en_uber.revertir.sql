-- Deshace la 0168: la carta en las plataformas y el horario de Google por tramos se van. Lo que hay
-- en Uber se queda en Uber: la carta subida no se borra allí.

drop table if exists estook.plato_en_plataforma;
drop table if exists estook.carta_en_plataforma;

alter table estook.local
  drop constraint if exists local_google_tramos_es_lista,
  drop column if exists google_tramos;

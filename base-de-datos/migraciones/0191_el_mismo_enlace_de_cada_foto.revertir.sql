-- Vuelta atrás de la 0191: cada petición vuelve a firmar un enlace nuevo de cada foto.

drop function estook.guardar_los_enlaces_de_las_fotos(text[], text[], timestamptz);
drop function estook.los_enlaces_de_las_fotos(text[], timestamptz);
drop table estook.enlace_de_foto;

-- Deshace la 0172: las páginas del TPV dejan de seguir el nombre de su sección. Las que ya se pusieron
-- al día se quedan como están: su nombre es el de su sección.

drop trigger el_tpv_sigue_a_la_seccion on estook.seccion_de_carta;
drop function estook.el_tpv_sigue_a_la_seccion();

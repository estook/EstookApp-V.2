-- Deshace la 0173: en Estook se vuelve a entrar solo con la contraseña o con Google. Las
-- sesiones que se abrieron con el PIN siguen hasta caducar.

create or replace function estook.cerrar_sesiones_de(p_persona uuid, p_quien uuid)
returns integer
language sql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  with cerradas as (
    update estook.sesion
       set cerrada_en = now(), cerrada_por = p_quien
     where persona_id = p_persona and cerrada_en is null
    returning 1
  )
  select count(*)::integer from cerradas
$$;

drop trigger pin_nuevo_desbloquea on estook.pin;
drop function estook.pin_nuevo_desbloquea();

drop table plataforma.correo_que_no_sale;
drop table estook.intento_sin_cuenta;
drop table estook.aparato_de_confianza;
drop table estook.codigo_para_entrar;
drop table estook.entrada_con_pin;

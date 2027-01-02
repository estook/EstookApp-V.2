-- Deshace la 0219. Se pierde quién aceptó las condiciones al unirse y al cambiar: lo de crear la cuenta sigue en
-- el registro. **El punto exacto de los fichajes no vuelve**: se borró, y no está en ningún sitio.

alter table estook.local drop column cartel_de_envases_visto_en;

drop trigger fichaje_sin_el_punto on estook.fichaje;
drop function estook.fichaje_sin_el_punto();

comment on column estook.fichaje.entro_latitud is null;
comment on column estook.fichaje.entro_sin_donde is
  'Por que no hay posicion: el aparato la nego, no habia senal, o el navegador no la da. Nunca bloquea el fichaje.';

alter table estook.fichaje
  drop constraint fichaje_entrada_metros_o_motivo,
  drop constraint fichaje_salida_metros_o_motivo;

-- Como estaban, si todos las cumplen. Con fichajes que ya no dicen el punto no pueden: entonces quedan pidiendo lo
-- que sí se sabe, que no vayan las dos cosas. Sin esto, quien tuviera el turno abierto no podría fichar la salida.
do $$
begin
  alter table estook.fichaje
    add constraint fichaje_entrada_dice_donde check (
      (entro_latitud is not null) <> (entro_sin_donde is not null)
    ),
    add constraint fichaje_salida_dice_donde check (
      salio_en is null
      or corregido_por is not null
      or ((salio_latitud is not null) <> (salio_sin_donde is not null))
    );
exception when check_violation then
  alter table estook.fichaje
    add constraint fichaje_entrada_dice_donde check (entro_latitud is null or entro_sin_donde is null),
    add constraint fichaje_salida_dice_donde check (salio_latitud is null or salio_sin_donde is null);
end;
$$;

drop table estook.condiciones_aceptadas;

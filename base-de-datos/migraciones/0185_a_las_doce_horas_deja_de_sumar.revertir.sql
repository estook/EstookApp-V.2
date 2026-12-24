-- La vuelta atrás de la 0185: la función de la 0052, tal cual.

create or replace function estook.segundos_trabajados(p_fichaje estook.fichaje, p_ahora timestamptz)
returns numeric
language sql
stable
as $$
  select greatest(
    0,
    extract(epoch from (coalesce(p_fichaje.salio_en, p_ahora) - p_fichaje.entro_en))
    - case
        when l.pausa_cuenta_como_trabajo then 0
        else coalesce((
          select sum(extract(epoch from (
                   least(coalesce(pa.acabo_en, p_ahora), coalesce(p_fichaje.salio_en, p_ahora))
                   - pa.empezo_en
                 )))
            from estook.pausa pa
           where pa.fichaje_id = p_fichaje.id
             and pa.empezo_en < coalesce(p_fichaje.salio_en, p_ahora)
        ), 0)
      end
  )
    from estook.local l
   where l.id = p_fichaje.local_id
$$;

comment on function estook.segundos_trabajados(estook.fichaje, timestamptz) is
  'Lo trabajado en un fichaje: de la entrada a la salida (o a ahora), menos las pausas si en su local no cuentan (0068). El único dueño de esa cuenta.';

-- 0185 · A las doce horas sin fichar la salida, deja de sumar (decisión 0213)
--
-- Quien se iba el lunes sin fichar llevaba el jueves 72 horas y 864 €, en Fichajes, en su ficha, en el coste
-- de personal y en los objetivos. Un turno **abierto** cuenta hasta ahora, y como mucho doce horas: las
-- mismas a las que sale en Incidencias «Sin fichar la salida». Uno cerrado cuenta entero, dure lo que dure.
--
-- Es la función de la 0052, copiada, con `hasta` donde ponía `p_ahora`. No cambia ningún fichaje.

create or replace function estook.segundos_trabajados(p_fichaje estook.fichaje, p_ahora timestamptz)
returns numeric
language sql
stable
as $$
  select greatest(
    0,
    extract(epoch from (coalesce(p_fichaje.salio_en, c.hasta) - p_fichaje.entro_en))
    - case
        when l.pausa_cuenta_como_trabajo then 0
        else coalesce((
          select sum(extract(epoch from (
                   least(coalesce(pa.acabo_en, c.hasta), coalesce(p_fichaje.salio_en, c.hasta))
                   - pa.empezo_en
                 )))
            from estook.pausa pa
           where pa.fichaje_id = p_fichaje.id
             and pa.empezo_en < coalesce(p_fichaje.salio_en, c.hasta)
        ), 0)
      end
  )
    from estook.local l
   cross join lateral (
     -- Quien se va sin fichar no sigue trabajando: a las doce horas de entrar se para.
     select case when p_ahora > p_fichaje.entro_en + interval '12 hours'
                 then p_fichaje.entro_en + interval '12 hours'
                 else p_ahora end as hasta
   ) c
   where l.id = p_fichaje.local_id
$$;

comment on function estook.segundos_trabajados(estook.fichaje, timestamptz) is
  'Lo trabajado en un fichaje: de la entrada a la salida (o a ahora, y como mucho doce horas), menos las pausas si en su local no cuentan (0068, 0213). El único dueño de esa cuenta.';

-- 0143 · Una sola regla de quién manda más que quién (la Auditoría 3, mejora 1; Richi, 27-nov: «sí»)
--
-- Había cuatro sitios que lo decidían cada uno a su manera: la ficha (en la base, `manda_mas_que`, desde
-- la 0137), quitar el acceso e invitar (`jerarquia.ts`) y el sueldo (`comandos/equipo.ts`), y no decían lo
-- mismo: el del sueldo contaba también los puestos caducados. G1 y G3 salieron de ahí.
--
-- Ahora **el rango de cada persona lo dice una sola función de la base**, `su_amplitud`: el rol más alto
-- de sus puestos vivos en la organización (que hayan empezado, no hayan acabado ni estén retirados). La
-- usan `manda_mas_que` y el servidor. Las dos excepciones siguen donde se deciden, con su nombre:
--
--   · **la dirección puede con la dirección** para quitar el acceso (si dos socios llevan el negocio y uno
--     se va, alguien tiene que poder retirárselo; `jerarquia.ts`)
--   · **RRHH lleva la ficha de todos menos la del propietario** (0139)
--
-- `a_quien_lleva` (0027) no es esto: dice de qué locales y zonas es cada uno, no quién manda más.

create function estook.su_amplitud(p_persona uuid, p_organizacion uuid)
returns integer
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select max(r.amplitud)::integer
    from estook.membresia m
    join estook.rol r on r.codigo = m.rol
   where m.persona_id = p_persona
     and m.organizacion_id = p_organizacion
     and m.desde <= current_date
     and (m.hasta is null or m.hasta >= current_date)
     and (m.revocada_en is null or m.revocada_en > now())
$$;

comment on function estook.su_amplitud(uuid, uuid) is
  'El rango de alguien en una organización (0143): la amplitud del rol más alto de sus puestos vivos. Nulo si no tiene ninguno. La única regla de quién manda más que quién.';

revoke all on function estook.su_amplitud(uuid, uuid) from public;
grant execute on function estook.su_amplitud(uuid, uuid) to estook_api;

-- La de la 0139 entera, contando el rango con `su_amplitud`. Dice lo mismo que decía.
create or replace function estook.manda_mas_que(p_persona uuid, p_organizacion uuid)
returns boolean
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  with vivas as (
    select m.persona_id, m.rol
      from estook.membresia m
     where m.organizacion_id = p_organizacion
       and m.persona_id in (estook.persona_actual(), p_persona)
       and m.desde <= current_date
       and (m.hasta is null or m.hasta >= current_date)
       and (m.revocada_en is null or m.revocada_en > now())
  )
  select estook.persona_actual() is not null
     and estook.persona_actual() <> p_persona
     and (
       coalesce(estook.su_amplitud(estook.persona_actual(), p_organizacion), -1)
         > coalesce(estook.su_amplitud(p_persona, p_organizacion), -1)
       -- RRHH, a todos menos al propietario (0139).
       or (
         exists (select 1 from vivas where persona_id = estook.persona_actual() and rol = 'rrhh')
         and not exists (select 1 from vivas where persona_id = p_persona and rol = 'direccion')
       )
     )
$$;

-- Deshace la 0222. Las invitaciones que esperaban dejan de valer, y quien llevaba locales sueltos como área
-- manager pierde ese puesto: la regla de antes no lo admite.
drop function estook.aceptar_la_invitacion(text, text);
drop function estook.la_invitacion(text);
drop function estook.la_invitacion_vale(estook.invitacion);
drop function estook.entra_con_lo_suyo(text);
drop function estook.ya_ha_visto_lo_de_su_pin(uuid);

drop table estook.invitacion;
alter table estook.membresia drop column falta_su_pin;

delete from estook.membresia where rol = 'area_manager' and alcance = 'local';

create or replace function estook.membresia_es_coherente()
returns trigger
language plpgsql
as $$
declare
  alcance_del_rol estook.alcance;
  organizacion_del_contenedor uuid;
begin
  select r.alcance into alcance_del_rol from estook.rol r where r.codigo = new.rol;

  if alcance_del_rol is distinct from new.alcance then
    raise exception 'El rol % se concede con alcance %, no con alcance %',
      new.rol, alcance_del_rol, new.alcance
      using errcode = '23514';
  end if;

  if new.alcance = 'area' then
    select a.organizacion_id into organizacion_del_contenedor
    from estook.area a where a.id = new.area_id;
  elsif new.alcance = 'local' then
    select l.organizacion_id into organizacion_del_contenedor
    from estook.local l where l.id = new.local_id;
  else
    return new;
  end if;

  if organizacion_del_contenedor is distinct from new.organizacion_id then
    raise exception 'El % indicado no pertenece a la organizacion %',
      new.alcance, new.organizacion_id
      using errcode = '23514';
  end if;

  return new;
end;
$$;

create or replace function estook.tiene_como_volver_a_entrar(
  p_organizacion uuid,
  p_sin_contar uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select
    -- O queda otra persona que puede administrar la cuenta...
    exists (
      select 1
        from estook.membresia m
        join estook.persona p on p.id = m.persona_id and p.activa
       where m.organizacion_id = p_organizacion
         and m.alcance = 'organizacion'
         and m.rol in ('direccion', 'administrador_de_cuenta')
         and m.persona_id is distinct from p_sin_contar
         and m.desde <= current_date
         and (m.hasta is null or m.hasta >= current_date)
    )
    -- ...o hay un correo de recuperacion declarado.
    or exists (
      select 1 from estook.organizacion o
       where o.id = p_organizacion and o.correo_de_recuperacion is not null
    )
$$;

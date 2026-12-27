-- 0198 · El servicio de ese día se acaba (decisión 0232)
--
-- Lo pagado acaba a la hora a la que se contrató, que puede ser un sábado a las 21:14 con el comedor lleno.
-- Sin esto, el plan cambiaba en ese momento y Estook TPV se cerraba con las mesas abiertas. Y un cobro hecho
-- sin internet antes del cambio, al subir después, se negaba: un ticket ya entregado que no llegaba nunca.
--
-- Quien deja Pro o Pay —por otro plan, por la Pausa o por darse de baja— sigue con Estook TPV **hasta la hora
-- de corte de ese día**. Lo hecho antes de esa hora entra aunque suba después; cuándo se hizo lo mira la API.

alter table estook.suscripcion add column tpv_hasta timestamptz;

comment on column estook.suscripcion.tpv_hasta is
  'Hasta cuándo sigue Estook TPV al dejar Pro o Pay: el final de ese día de servicio (0232). Vacío si lo lleva, o si no lo tuvo.';

create function estook.al_dejar_estook_tpv()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  lo_tenia boolean := old.plan in ('pro', 'pay')
    and (old.estado in ('activa', 'prueba')
         -- A los siete días sin pagar ya estaba cerrado: no se le abre otra vez.
         or (old.estado = 'impago' and coalesce(old.impago_desde, now()) > now() - interval '7 days'));
  lo_tiene boolean := new.plan in ('pro', 'pay') and new.estado in ('activa', 'prueba', 'impago');
begin
  if lo_tiene then
    new.tpv_hasta := null;
  elsif lo_tenia then
    -- El siguiente corte de cada local, y de todos el último.
    select max((c.dia + l.hora_de_corte) at time zone l.zona_horaria)
      into new.tpv_hasta
      from estook.local l
      cross join lateral (
        select date_trunc('day', now() at time zone l.zona_horaria)
               + case when (now() at time zone l.zona_horaria)::time >= l.hora_de_corte
                      then interval '1 day' else interval '0' end as dia
      ) c
     where l.organizacion_id = new.organizacion_id and l.activo;
  end if;
  return new;
end;
$$;

comment on function estook.al_dejar_estook_tpv() is
  'Al dejar Pro o Pay, Estook TPV sigue hasta que acabe ese día de servicio (0232).';

revoke all on function estook.al_dejar_estook_tpv() from public;
grant execute on function estook.al_dejar_estook_tpv() to estook_api;

create trigger suscripcion_al_dejar_estook_tpv before update of plan, estado on estook.suscripcion
  for each row execute function estook.al_dejar_estook_tpv();

-- La de la 0094, con esa hora. La API de antes elige sus columnas por su nombre: no lo nota.
drop function estook.el_plan_de(uuid);
create function estook.el_plan_de(p_organizacion uuid)
returns table (
  plan        text,
  de_la_casa  boolean,
  es_ejemplo  boolean,
  tpv_hasta   timestamptz
)
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select s.plan, s.de_la_casa, o.es_ejemplo, s.tpv_hasta
    from estook.organizacion o
    join estook.suscripcion s on s.organizacion_id = o.id
   where o.id = p_organizacion
$$;

comment on function estook.el_plan_de(uuid) is
  'El plan de una organización, si es de la casa o de ejemplo, y hasta cuándo sigue Estook TPV: lo que mira la API para Estook TPV (0120, 0232). Solo la ejecuta estook_api.';

revoke all on function estook.el_plan_de(uuid) from public;
grant execute on function estook.el_plan_de(uuid) to estook_api;

-- La de la 0197, con lo mismo. Una cuenta y una caja pueden subir hasta una semana después (0070): si se
-- hicieron a tiempo lo mira la API, que es quien sabe la hora del aparato.
create or replace function estook.gestion_no_lo_lleva()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  sube_tarde interval := case when tg_table_name in ('cuenta', 'turno_de_caja')
                              then interval '7 days' else interval '0' end;
begin
  if exists (
    select 1
      from estook.local l
      join estook.organizacion o on o.id = l.organizacion_id
      join estook.suscripcion s on s.organizacion_id = o.id
     where l.id = new.local_id and s.plan = 'gestion' and not s.de_la_casa and not o.es_ejemplo
       and (s.tpv_hasta is null or now() > s.tpv_hasta + sube_tarde)
  ) then
    raise exception 'gestion_no_lo_lleva: el plan de gestión no lleva %', tg_table_name
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

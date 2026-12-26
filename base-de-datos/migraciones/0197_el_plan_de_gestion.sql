-- 0197 · El plan de gestión, por dentro (decisión 0231)
--
-- Gestión lleva el restaurante con fotos, sin Estook TPV. Aquí va lo que necesita la base:
--
--   A · **El plan existe**, y se puede pedir para cuando acabe lo pagado.
--   B · **Un día puede no haberse abierto.** El total del día es el cierre de caja de siempre (0029), con su
--       clave única por local y día; «no se abrió» es un cierre a cero que lo dice.
--   C · **Fogón cuenta fotos y preguntas** en ese plan, y no créditos.
--   D · **Lo que Gestión no lleva, tampoco lo guarda la base**: ni una cuenta, ni una caja abierta, ni una
--       reserva, ni un aparato de Estook TPV, ni un análisis de la zona. Lo ya hecho se queda y se lee: quien
--       deja Pro no pierde nada suyo.

-- ── A · El plan ─────────────────────────────────────────────────────────────
-- Gestión no tiene Pausa, así que `vuelve_a_plan` se queda como estaba.
alter table estook.suscripcion
  drop constraint suscripcion_plan_conocido,
  add constraint suscripcion_plan_conocido
    check (plan is null or plan in ('gestion', 'esencial', 'pro', 'pay', 'pausa')),
  drop constraint suscripcion_pide_plan_conocido,
  add constraint suscripcion_pide_plan_conocido
    check (pide_plan is null or pide_plan in ('gestion', 'esencial', 'pro', 'pay', 'pausa'));

-- ── B · No se abrió ─────────────────────────────────────────────────────────
alter table estook.cierre_de_caja
  add column no_se_abrio boolean not null default false,
  add constraint cierre_sin_abrir_a_cero check (not no_se_abrio or total_centimos = 0);

comment on column estook.cierre_de_caja.no_se_abrio is
  'Ese día no se abrió (0231): no es un día sin poner, ni un día que vendió cero.';

-- Si luego se pone lo que se vendió, es que se abrió: lo pone quien sea, también «Cerrar el día» en Pro.
create function estook.con_ventas_se_abrio()
returns trigger
language plpgsql
as $$
begin
  if new.total_centimos > 0 then
    new.no_se_abrio := false;
  end if;
  return new;
end;
$$;
create trigger cierre_con_ventas_se_abrio before update on estook.cierre_de_caja
  for each row when (old.no_se_abrio) execute function estook.con_ventas_se_abrio();

-- ── C · Fotos y preguntas ───────────────────────────────────────────────────
-- Vacías en los demás planes, que gastan créditos. Una foto que no se ha podido leer cuesta, pero no se le
-- cuenta a nadie: va con cero.
alter table estook.llamada_a_fogon
  add column fotos     smallint,
  add column preguntas smallint,
  add constraint llamada_a_fogon_fotos_o_nada
    check ((fotos is null) = (preguntas is null) and coalesce(fotos, 0) >= 0 and coalesce(preguntas, 0) >= 0);

comment on column estook.llamada_a_fogon.fotos is
  'Las fotos que gasta del mes en el plan de gestión (0231). Vacío en los demás, que gastan créditos.';

-- Lo gastado este mes con el plan de gestión, de todo el local. Como `lo_gastado_en_fogon` (0074): los topes
-- son del local y cada uno solo lee sus llamadas. Lo que gastó con otro plan no cuenta.
create function estook.lo_gastado_en_gestion(p_local uuid)
returns table (fotos integer, preguntas integer, micro_euros bigint)
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select coalesce(sum(f.fotos), 0)::integer,
         coalesce(sum(f.preguntas), 0)::integer,
         coalesce(sum(f.coste_micro_euros), 0)::bigint
    from estook.llamada_a_fogon f
    join estook.local l on l.id = f.local_id
   where f.local_id = p_local
     and f.fotos is not null
     and f.hecha_en >= (date_trunc('month', now() at time zone l.zona_horaria) at time zone l.zona_horaria)
     and estook.puede_ver('app.fogon', p_local)
$$;

comment on function estook.lo_gastado_en_gestion(uuid) is
  'Fotos, preguntas y euros de Fogón gastados este mes en un local con el plan de gestión. Solo a quien tiene Fogón allí (0231).';

revoke all on function estook.lo_gastado_en_gestion(uuid) from public;
grant execute on function estook.lo_gastado_en_gestion(uuid) to estook_api;

-- Y al revés: lo gastado con Gestión no le quita créditos a quien sube a Pro. Es la función de la 0074, con
-- una condición más.
create or replace function estook.lo_gastado_en_fogon(p_local uuid)
returns table (creditos_hoy integer, creditos_mes integer, micro_euros_hoy bigint, micro_euros_mes bigint)
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  with zona as (
    select l.zona_horaria as z from estook.local l where l.id = p_local
  ),
  desde as (
    select (date_trunc('day', now() at time zone z.z) at time zone z.z) as dia,
           (date_trunc('month', now() at time zone z.z) at time zone z.z) as mes
      from zona z
  )
  select
    coalesce(sum(f.creditos) filter (where f.hecha_en >= d.dia), 0)::integer,
    coalesce(sum(f.creditos), 0)::integer,
    coalesce(sum(f.coste_micro_euros) filter (where f.hecha_en >= d.dia), 0)::bigint,
    coalesce(sum(f.coste_micro_euros), 0)::bigint
  from desde d
  left join estook.llamada_a_fogon f on f.local_id = p_local and f.hecha_en >= d.mes and f.fotos is null
  where estook.puede_ver('app.fogon', p_local)
  group by d.dia
$$;

-- ── D · Lo que Gestión no lleva ─────────────────────────────────────────────
-- La casa y los locales de ejemplo lo tienen todo, como en `llevaEstookTpv` (0120).
create function estook.gestion_no_lo_lleva()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if exists (
    select 1
      from estook.local l
      join estook.organizacion o on o.id = l.organizacion_id
      join estook.suscripcion s on s.organizacion_id = o.id
     where l.id = new.local_id and s.plan = 'gestion' and not s.de_la_casa and not o.es_ejemplo
  ) then
    raise exception 'gestion_no_lo_lleva: el plan de gestión no lleva %', tg_table_name
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

comment on function estook.gestion_no_lo_lleva() is
  'Niega guardar lo que el plan de gestión no lleva, lo pida quien lo pida (0231). La API lo niega antes, con su frase.';

revoke all on function estook.gestion_no_lo_lleva() from public;
grant execute on function estook.gestion_no_lo_lleva() to estook_api;

create trigger cuenta_no_en_gestion before insert on estook.cuenta
  for each row execute function estook.gestion_no_lo_lleva();
create trigger turno_de_caja_no_en_gestion before insert on estook.turno_de_caja
  for each row execute function estook.gestion_no_lo_lleva();
create trigger reserva_no_en_gestion before insert on estook.reserva
  for each row execute function estook.gestion_no_lo_lleva();
create trigger analisis_de_zona_no_en_gestion before insert on estook.analisis_de_zona
  for each row execute function estook.gestion_no_lo_lleva();
-- Fichar es de Horarios, que Gestión sí lleva.
create trigger terminal_no_en_gestion before insert on estook.terminal
  for each row when (new.funcion <> 'fichar') execute function estook.gestion_no_lo_lleva();
create trigger codigo_para_vincular_no_en_gestion before insert on estook.codigo_para_vincular
  for each row when (new.funcion <> 'fichar') execute function estook.gestion_no_lo_lleva();

-- Vuelta atrás de la 0197. Con alguien en Gestión no se puede volver: se pasa antes a otro plan.

drop trigger codigo_para_vincular_no_en_gestion on estook.codigo_para_vincular;
drop trigger terminal_no_en_gestion on estook.terminal;
drop trigger analisis_de_zona_no_en_gestion on estook.analisis_de_zona;
drop trigger reserva_no_en_gestion on estook.reserva;
drop trigger turno_de_caja_no_en_gestion on estook.turno_de_caja;
drop trigger cuenta_no_en_gestion on estook.cuenta;
drop function estook.gestion_no_lo_lleva();

drop function estook.lo_gastado_en_gestion(uuid);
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
  left join estook.llamada_a_fogon f on f.local_id = p_local and f.hecha_en >= d.mes
  where estook.puede_ver('app.fogon', p_local)
  group by d.dia
$$;

alter table estook.llamada_a_fogon
  drop constraint llamada_a_fogon_fotos_o_nada,
  drop column fotos,
  drop column preguntas;

drop trigger cierre_con_ventas_se_abrio on estook.cierre_de_caja;
drop function estook.con_ventas_se_abrio();
alter table estook.cierre_de_caja
  drop constraint cierre_sin_abrir_a_cero,
  drop column no_se_abrio;

alter table estook.suscripcion
  drop constraint suscripcion_plan_conocido,
  add constraint suscripcion_plan_conocido
    check (plan is null or plan in ('esencial', 'pro', 'pay', 'pausa')),
  drop constraint suscripcion_pide_plan_conocido,
  add constraint suscripcion_pide_plan_conocido
    check (pide_plan is null or pide_plan in ('esencial', 'pro', 'pay', 'pausa'));

-- Deshace la 0141: vuelven, sin usar como los dejó la 0140, los dos ajustes de la 0124, la tabla del
-- reparto (vacía) y la función de quién ha fichado. Copiados de la 0124, con los comentarios de la 0140.

-- ═══ Los dos ajustes de la 0124 ════════════════════════════════════════════════

alter table estook.ajustes_del_tpv
  add column propina_al_cobrar   boolean  not null default true,
  add column repartir_propinas   boolean  not null default false;

comment on column estook.ajustes_del_tpv.propina_al_cobrar is
  'Sin usar desde la 0140 («Han dejado propina» sale siempre). Se borra en una migración de después.';
comment on column estook.ajustes_del_tpv.repartir_propinas is
  'Sin usar desde la 0140 (fuera el reparto). Se borra en una migración de después.';

-- ═══ El reparto entre los que han fichado ══════════════════════════════════════

create table estook.reparto_de_propinas (
  id             uuid         primary key default gen_random_uuid(),
  -- La caja que se cerró: las propinas son las suyas y las de las cajas que se le entregaron.
  turno_id       uuid         not null references estook.turno_de_caja (id) on delete restrict,
  local_id       uuid         not null references estook.local (id) on delete cascade,
  persona_id     uuid         not null references estook.persona (id) on delete restrict,
  importe        integer      not null,
  repartido_por  uuid         not null references estook.persona (id) on delete restrict,
  en             timestamptz  not null,

  constraint reparto_importe_en_rango check (importe between 0 and 10000000),
  -- Cada uno sale una vez en el reparto de una caja.
  constraint reparto_una_vez_cada_uno unique (turno_id, persona_id)
);

comment on table estook.reparto_de_propinas is
  'E5 (0152). Sin usar desde la 0140 (fuera el reparto): no se escribe ni se lee. Se borra en una migración de después.';

create index reparto_por_local on estook.reparto_de_propinas (local_id, en desc);

create trigger reparto_de_propinas_solo_se_anade before update or delete on estook.reparto_de_propinas
  for each row execute function estook.la_caja_solo_se_anade();
create trigger reparto_de_propinas_no_se_vacia before truncate on estook.reparto_de_propinas
  for each statement execute function estook.la_caja_solo_se_anade();

alter table estook.reparto_de_propinas enable row level security;
revoke all on estook.reparto_de_propinas from public;
grant select, insert on estook.reparto_de_propinas to estook_api;

create policy reparto_lectura on estook.reparto_de_propinas
  for select using (estook.ve_la_caja(local_id));
create policy reparto_alta on estook.reparto_de_propinas
  for insert with check (estook.puede_llevar_la_caja(local_id) or estook.es_el_sistema());

create function estook.fichados_del_dia(p_local uuid, p_fecha date)
returns table (persona_id uuid, nombre text, rol text)
language sql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  select f.persona_id, p.nombre,
         (select m.rol from estook.membresia m
           where m.persona_id = f.persona_id and m.local_id = p_local
             and (m.hasta is null or m.hasta >= p_fecha)
           order by m.desde desc limit 1)
    from estook.fichaje f join estook.persona p on p.id = f.persona_id
   where f.local_id = p_local and f.fecha_operativa = p_fecha
     and estook.ve_la_caja(p_local)
   group by f.persona_id, p.nombre
   order by min(f.entro_en)
$$;

comment on function estook.fichados_del_dia(uuid, date) is
  'E5 (0152): quién ha fichado ese día en el local, con su nombre y su rol, para repartir las propinas. Solo a quien ve la caja.';

revoke all on function estook.fichados_del_dia(uuid, date) from public;
grant execute on function estook.fichados_del_dia(uuid, date) to estook_api;

-- 0196 · Lo que lee el Centro de control (decisión 0230)
--
-- Quien lleva veinte restaurantes los ve todos en una pantalla. Dos cosas no estaban hechas de antes:
--
--   · **Lo que se vendía a esta hora**: cada día guarda también lo de cada cuarto de hora
--     (`cifra_del_dia.por_cuartos`), para decir «un viernes normal a esta hora» sin leer ocho viernes plato a
--     plato.
--   · **El género de cada día** (`estook.genero_del_dia`): lo gastado, lo tirado y lo comprado, con las mismas
--     cuentas que el semáforo de los objetivos. Un año de veinte locales son millones de movimientos.
--
--   · **Lo fichado por el equipo** se preguntaba fichaje a fichaje si lo puedes ver, y otra vez por sus
--     pausas: con ocho personas en veinte locales, tres segundos. `lo_fichado_del_equipo` pregunta lo mismo
--     una vez por local.
--
-- Igual que en la 0192: lo que cambia un día queda apuntado (`estook.genero_cambiado`) y ese día se vuelve a
-- hacer antes de darlo.

-- ── Lo de cada cuarto de hora ───────────────────────────────────────────────

alter table estook.cifra_del_dia add column por_cuartos jsonb;
comment on column estook.cifra_del_dia.por_cuartos is
  'Lo cobrado menos lo devuelto en cada cuarto de hora, 96 desde la hora de corte, con IVA y en céntimos (0230). Nulo: hecha antes de guardarlo.';

-- Lo normal sale de los ocho últimos días iguales: esos se vuelven a hacer, ya con sus horas.
insert into estook.dia_cambiado (local_id, dia)
select c.local_id, c.dia from estook.cifra_del_dia c where c.dia >= current_date - 70 and c.lineas > 0;

-- ── El género de cada día ───────────────────────────────────────────────────

create table estook.genero_del_dia (
  local_id  uuid    not null references estook.local (id) on delete cascade,
  dia       date    not null,
  -- En céntimos y a coste medio, sin los ejemplos.
  gastado   bigint  not null,
  merma     bigint  not null check (merma >= 0),
  comprado  bigint  not null,
  hecho_en  timestamptz not null,
  primary key (local_id, dia)
);
comment on table estook.genero_del_dia is
  'Lo gastado, lo tirado y lo comprado cada día en cada local, ya sumado con las mismas cuentas que sus objetivos (0230).';

create table estook.genero_cambiado (
  id        bigint generated always as identity primary key,
  local_id  uuid   not null references estook.local (id) on delete cascade,
  dia       date   not null
);
comment on table estook.genero_cambiado is
  'Los días cuyo género hay que volver a sumar, porque algo los ha cambiado (0230). Se quitan al hacerlo.';
create index genero_cambiado_por_local on estook.genero_cambiado (local_id, dia);

alter table estook.genero_del_dia enable row level security;
alter table estook.genero_cambiado enable row level security;
revoke all on estook.genero_del_dia, estook.genero_cambiado from public;
grant select, insert, update on estook.genero_del_dia to estook_api;
grant select, delete on estook.genero_cambiado to estook_api;

-- Lo que cuesta el género lo ve quien ve los precios de compra. El permiso, una vez por lectura (0181).
create policy genero_del_dia_de_quien_ve_los_precios on estook.genero_del_dia
  for all
  using (estook.es_el_sistema() or local_id = any (array(
    select v.local_id from estook.locales_visibles() v
     where estook.puede_ver('dato.precio_de_compra', v.local_id))))
  with check (estook.es_el_sistema() or local_id = any (array(
    select v.local_id from estook.locales_visibles() v
     where estook.puede_ver('dato.precio_de_compra', v.local_id))));
create policy genero_cambiado_de_quien_ve_los_precios on estook.genero_cambiado
  for all
  using (estook.es_el_sistema() or local_id = any (array(
    select v.local_id from estook.locales_visibles() v
     where estook.puede_ver('dato.precio_de_compra', v.local_id))));

-- ── Qué cambia el género de un día ──────────────────────────────────────────

-- Un movimiento cambia su día; uno que anula a otro, también el día del otro.
create function estook.el_movimiento_cambia_su_genero()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  insert into estook.genero_cambiado (local_id, dia)
  select distinct x.local_id, x.dia
    from (
      select c.local_id, c.fecha_operativa as dia from cambiados c
      union all
      select o.local_id, o.fecha_operativa
        from cambiados c
        join estook.movimiento_de_stock o
          on o.producto_id = c.producto_id and o.id::text = c.referencia ->> 'anula'
       where c.referencia ? 'anula'
    ) x
    -- Si se está borrando el local entero, ya no hay día que apuntar.
    join estook.local l on l.id = x.local_id;
  return null;
end;
$$;
create trigger movimiento_nuevo_cambia_su_genero after insert on estook.movimiento_de_stock
  referencing new table as cambiados
  for each statement execute function estook.el_movimiento_cambia_su_genero();
create trigger movimiento_quitado_cambia_su_genero after delete on estook.movimiento_de_stock
  referencing old table as cambiados
  for each statement execute function estook.el_movimiento_cambia_su_genero();

-- Un producto de ejemplo no cuenta: si deja de serlo (o lo es), sus días son otros.
create function estook.el_ejemplo_cambia_su_genero()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  insert into estook.genero_cambiado (local_id, dia)
  select distinct m.local_id, m.fecha_operativa
    from estook.movimiento_de_stock m where m.producto_id = new.id;
  return null;
end;
$$;
create trigger producto_cambia_su_genero after update on estook.producto
  for each row when (old.es_ejemplo is distinct from new.es_ejemplo)
  execute function estook.el_ejemplo_cambia_su_genero();

revoke all on function
  estook.el_movimiento_cambia_su_genero(), estook.el_ejemplo_cambia_su_genero() from public;
grant execute on function
  estook.el_movimiento_cambia_su_genero(), estook.el_ejemplo_cambia_su_genero() to estook_api;

-- ── Lo fichado por el equipo ────────────────────────────────────────────────

-- Lo mismo que daría leer `fichaje` con sus reglas: los de la gente que llevas donde ves el equipo, y los
-- tuyos siempre. La cuenta de cada fichaje la sigue haciendo `segundos_trabajados`.
create function estook.lo_fichado_del_equipo(
  p_locales uuid[], p_desde date, p_hasta date, p_ahora timestamptz)
returns table (local_id uuid, persona_id uuid, fecha date, segundos numeric)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
#variable_conflict use_column
begin
  return query
    with equipo as materialized (
      select distinct l.id as local_id, p.id as persona_id
        from estook.locales_visibles() v
        join estook.local l on l.id = v.local_id
       cross join lateral estook.a_quien_lleva(l.id) q
        join estook.persona p on p.id = q.persona_id
        join estook.membresia m on m.persona_id = p.id and m.organizacion_id = l.organizacion_id
       where l.id = any (p_locales)
         and (m.alcance = 'organizacion'
              or (m.alcance = 'area' and l.area_id = m.area_id)
              or (m.alcance = 'local' and l.id = m.local_id))
         and p.activa
         and (m.revocada_en is null or m.revocada_en > now())
         and (p.id = estook.persona_actual() or estook.puede_ver('app.equipo', l.id))
    )
    select f.local_id, f.persona_id, f.fecha_operativa,
           -- Con su salida y sin pausas es una resta, que es lo que hace `segundos_trabajados`: en un año de
           -- veinte locales son cincuenta mil. Lo demás, con ella.
           sum(case when f.salio_en is not null
                         and not exists (select 1 from estook.pausa pa where pa.fichaje_id = f.id)
                    then greatest(0, extract(epoch from (f.salio_en - f.entro_en)))
                    else estook.segundos_trabajados(f, p_ahora) end)
      from equipo e
      join estook.fichaje f on f.local_id = e.local_id and f.persona_id = e.persona_id
     where f.fecha_operativa between p_desde and p_hasta
     group by f.local_id, f.persona_id, f.fecha_operativa;
end;
$$;
comment on function estook.lo_fichado_del_equipo(uuid[], date, date, timestamptz) is
  'Lo fichado cada dia por la gente que llevas, en varios locales de una vez (0230). Con las mismas reglas que leer los fichajes.';
revoke all on function estook.lo_fichado_del_equipo(uuid[], date, date, timestamptz) from public;
grant execute on function estook.lo_fichado_del_equipo(uuid[], date, date, timestamptz) to estook_api;

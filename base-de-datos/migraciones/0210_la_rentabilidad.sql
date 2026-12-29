-- 0210 · Lo que nos queda (0245, entrega 4; decisión 0251)
--
--   A · **Los gastos fijos de cada mes**, que escribe y confirma un administrador.
--   B · **El total de cada mes cerrado, aparte**: no cambia aunque se borre una empresa.
--   C · **Lo que dejó cada cliente ese mes**, sin su nombre. Si se borra la empresa, la línea se queda sin decir
--       de quién era.
--   D · **Lo que se cuenta solo**: la IA de cada empresa y lo que tiene dado de alta en Verifacti.
--
-- La cuenta empieza en el mes en que se aplica esto: de antes no se sabe lo que costó cada cosa.

-- ═══════════════════════════════════════════════════════════════════════════
-- A · Los gastos fijos
-- ═══════════════════════════════════════════════════════════════════════════

create table plataforma.gastos_del_mes (
  mes                date         primary key,
  guardado_en        timestamptz  not null default now(),
  guardado_por       uuid         references estook.persona (id) on delete set null,
  -- Cuando se confirman, el mes queda cerrado y no cambia más.
  confirmado_en      timestamptz,
  -- Lo que dice la factura de la IA, en céntimos. No entra en la cuenta: es para comprobar que cuadra.
  factura_de_la_ia   integer,
  constraint gastos_del_mes_el_dia_uno check (extract(day from mes) = 1),
  constraint gastos_del_mes_factura check (factura_de_la_ia is null or factura_de_la_ia >= 0)
);

comment on table plataforma.gastos_del_mes is
  'Los gastos de cada mes que ha escrito un administrador, y cuándo los confirmó (0251). El primero es el mes en que empieza la cuenta.';

create table plataforma.gasto_fijo (
  id        bigint    generated always as identity primary key,
  mes       date      not null references plataforma.gastos_del_mes (mes) on delete restrict,
  nombre    text      not null,
  -- En céntimos, sin IVA.
  importe   integer   not null,
  -- Si viene ya escrito el mes que viene, o es de una sola vez.
  cada_mes  boolean   not null default true,
  -- Una pista de lo que cuesta: «De pago, 22,50 €».
  nota      text,
  constraint gasto_fijo_con_nombre check (char_length(btrim(nombre)) between 1 and 80),
  constraint gasto_fijo_importe check (importe between 0 and 10000000),
  constraint gasto_fijo_nota_cabe check (nota is null or char_length(nota) <= 120)
);

create index gasto_fijo_por_mes on plataforma.gasto_fijo (mes, id);

comment on table plataforma.gasto_fijo is
  'Cada gasto que no depende de cuántos clientes hay: la base, los correos, el dominio (0251). Sin IVA.';

-- Los de `docs/coste-por-local.md`. Hoy se usan en su plan gratis: a cero, con lo que costarán de pago.
insert into plataforma.gastos_del_mes (mes)
values (date_trunc('month', now() at time zone 'Europe/Madrid')::date);
insert into plataforma.gasto_fijo (mes, nombre, importe, nota)
select g.mes, x.nombre, x.importe, x.nota
  from plataforma.gastos_del_mes g
 cross join (values
   (1, 'Supabase Pro (la base y la API)',      0,   'En el plan gratis, 0 €. De pago, 22,50 €.'),
   (2, 'Copia a cualquier minuto (Supabase)',  0,   'Sin contratar, 0 €. Contratada, 90 €.'),
   (3, 'Sentry (avisa de los fallos)',         0,   'En el plan gratis, 0 €. De pago, 23,40 €.'),
   (4, 'Resend (los correos)',                 0,   'En el plan gratis, 0 €. De pago, 18 €.'),
   (5, 'Dominio estook.com',                   150, 'Unos 18 € al año.')
 ) as x (orden, nombre, importe, nota)
 order by x.orden;

-- Un mes confirmado no cambia, ni sus gastos.
create function plataforma.los_gastos_confirmados_no_se_tocan()
returns trigger
language plpgsql
set search_path = plataforma, pg_catalog, pg_temp
as $$
begin
  if tg_table_name = 'gastos_del_mes' then
    if tg_op = 'DELETE' then
      raise exception 'Los gastos de un mes no se borran.';
    end if;
    if old.confirmado_en is not null
       and to_jsonb(new) - 'guardado_por' is distinct from to_jsonb(old) - 'guardado_por' then
      raise exception 'Ese mes ya está confirmado: no cambia más.';
    end if;
    return new;
  end if;
  if exists (
    select 1 from plataforma.gastos_del_mes g
     where g.confirmado_en is not null
       and g.mes = case when tg_op = 'INSERT' then new.mes else old.mes end
  ) then
    raise exception 'Ese mes ya está confirmado: no cambia más.';
  end if;
  if tg_op = 'UPDATE' then
    raise exception 'Un gasto no se cambia: se quita y se escribe otra vez.';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger gastos_del_mes_confirmados_no_cambian
  before update or delete on plataforma.gastos_del_mes
  for each row execute function plataforma.los_gastos_confirmados_no_se_tocan();
create trigger gasto_fijo_de_un_mes_confirmado_no_cambia
  before insert or update or delete on plataforma.gasto_fijo
  for each row execute function plataforma.los_gastos_confirmados_no_se_tocan();

-- ═══════════════════════════════════════════════════════════════════════════
-- B · El total de cada mes cerrado
-- ═══════════════════════════════════════════════════════════════════════════

create table plataforma.mes_de_la_rentabilidad (
  -- Lo de prueba y lo de verdad no se mezclan nunca.
  modo                   text         not null,
  mes                    date         not null,
  cerrado_en             timestamptz  not null default now(),
  -- Todo en céntimos y sin IVA. Lo pagado ya lleva quitado lo devuelto.
  pagan                  integer      not null,
  a_precio_normal        integer      not null,
  descuentos             integer      not null,
  sin_cobrar             integer      not null,
  devuelto               integer      not null,
  pagado                 integer      not null,
  comisiones             integer      not null,
  ia                     integer      not null,
  stripe                 integer      not null,
  verifacti              integer      not null,
  servidor               integer      not null,
  locales                integer      not null,
  primary key (modo, mes),
  constraint mes_de_la_rentabilidad_modo_conocido check (modo in ('prueba', 'real')),
  constraint mes_de_la_rentabilidad_el_dia_uno check (extract(day from mes) = 1),
  constraint mes_de_la_rentabilidad_cuadra check (
    pagado = a_precio_normal - descuentos - sin_cobrar - devuelto
  )
);

comment on table plataforma.mes_de_la_rentabilidad is
  'El total de cada mes, guardado el día 1 y aparte de los clientes: no cambia si se borra una empresa (0245, 0251).';

-- ═══════════════════════════════════════════════════════════════════════════
-- C · Lo que dejó cada cliente
-- ═══════════════════════════════════════════════════════════════════════════

create table plataforma.cliente_en_el_mes (
  id               bigint   generated always as identity primary key,
  modo             text     not null,
  mes              date     not null,
  -- Nulo: la empresa se borró. Lo suyo sigue contando para su vendedor, sin decir de quién era.
  organizacion_id  uuid     references estook.organizacion (id) on delete set null,
  vendedor_id      uuid     references plataforma.vendedor (id) on delete restrict,
  pagado           integer  not null,
  comision         integer  not null,
  ia               integer  not null,
  stripe           integer  not null,
  verifacti        integer  not null,
  servidor         integer  not null,
  locales          integer  not null,
  -- Lo contado aquí: así no se cuenta otra vez en el mes siguiente.
  claves           text[]   not null default '{}',
  foreign key (modo, mes) references plataforma.mes_de_la_rentabilidad (modo, mes)
);

create index cliente_en_el_mes_por_mes on plataforma.cliente_en_el_mes (modo, mes);
create index cliente_en_el_mes_por_vendedor on plataforma.cliente_en_el_mes (vendedor_id, mes)
  where vendedor_id is not null;
create index cliente_en_el_mes_por_organizacion on plataforma.cliente_en_el_mes (organizacion_id)
  where organizacion_id is not null;

comment on table plataforma.cliente_en_el_mes is
  'Lo que pagó, lo que costó y la comisión de cada cliente en un mes cerrado, sin su nombre (0251).';

create function plataforma.la_rentabilidad_cerrada_no_se_toca()
returns trigger
language plpgsql
set search_path = plataforma, pg_catalog, pg_temp
as $$
begin
  -- Borrar una empresa deja su línea sin decir de quién era, y nada más.
  if tg_op = 'UPDATE' and tg_table_name = 'cliente_en_el_mes'
     and to_jsonb(new) ->> 'organizacion_id' is null
     and to_jsonb(new) - 'organizacion_id' = to_jsonb(old) - 'organizacion_id' then
    return new;
  end if;
  raise exception 'Un mes cerrado de la rentabilidad no cambia.';
end;
$$;

create trigger mes_de_la_rentabilidad_no_cambia
  before update or delete on plataforma.mes_de_la_rentabilidad
  for each row execute function plataforma.la_rentabilidad_cerrada_no_se_toca();
create trigger cliente_en_el_mes_no_cambia
  before update or delete on plataforma.cliente_en_el_mes
  for each row execute function plataforma.la_rentabilidad_cerrada_no_se_toca();

-- ═══════════════════════════════════════════════════════════════════════════
-- D · Lo que se cuenta solo
-- ═══════════════════════════════════════════════════════════════════════════

-- Para sumar un mes sin recorrerlos todos: se apuntan por orden y no se cambian.
create index registro_por_dia on facturacion.registro using brin (en);
create index llamada_a_fogon_por_dia on estook.llamada_a_fogon using brin (hecha_en);

-- Con privilegio: la empresa fiscal y sus documentos solo los ve quien lleva la facturación de ese local. De
-- aquí solo salen cuatro números por empresa: ni un NIF, ni un ticket, ni una pregunta.
create function plataforma.lo_medido_del_mes(p_mes date)
returns table (
  organizacion_id    uuid,
  micro_euros        bigint,
  nifs               integer,
  registros_de_mas   integer,
  locales_con_tpv    integer
)
language plpgsql
stable
security definer
set search_path = plataforma, estook, facturacion, pg_catalog, pg_temp
as $$
declare
  desde_el timestamptz := date_trunc('month', p_mes::timestamp) at time zone 'Europe/Madrid';
  hasta_el timestamptz := (date_trunc('month', p_mes::timestamp) + interval '1 month') at time zone 'Europe/Madrid';
begin
  if not estook.es_admin_o_el_sistema() then
    raise exception 'Lo que cuesta cada cliente lo ve un administrador.' using errcode = '42501';
  end if;
  return query
  with ia as (
    select f.organizacion_id as org, sum(f.coste_micro_euros)::bigint as gastado
      from estook.llamada_a_fogon f
     where f.hecha_en >= desde_el and f.hecha_en < hasta_el
     group by f.organizacion_id
  ),
  -- Verifacti cobra cada NIF en producción y lo que pasa de 3.000 registros al mes, también por NIF.
  nif as (
    select e.organizacion_id as org, e.id as empresa
      from estook.empresa e
     where e.entorno = 'real' and e.real_desde < hasta_el and e.modalidad = 'verifactu'
  ),
  enviado as (
    select d.empresa_id as empresa, count(distinct r.uuid) as cuantos
      from facturacion.registro r
      join facturacion.documento d on d.id = r.documento_id
     where r.en >= desde_el and r.en < hasta_el and d.entorno = 'real'
     group by d.empresa_id
  ),
  fiscal as (
    select n.org, count(*)::integer as cuantos,
           sum(greatest(coalesce(v.cuantos, 0) - 3000, 0))::integer as de_mas
      from nif n left join enviado v on v.empresa = n.empresa
     group by n.org
  ),
  sitios as (
    select n.org, count(l.id)::integer as cuantos
      from nif n join estook.local l on l.empresa_id = n.empresa and l.activo
     group by n.org
  )
  select o.org, coalesce(ia.gastado, 0), coalesce(fiscal.cuantos, 0), coalesce(fiscal.de_mas, 0),
         coalesce(sitios.cuantos, 0)
    from (select ia.org from ia union select nif.org from nif) o
    left join ia on ia.org = o.org
    left join fiscal on fiscal.org = o.org
    left join sitios on sitios.org = o.org;
end;
$$;

comment on function plataforma.lo_medido_del_mes(date) is
  'Lo que ha gastado en IA cada empresa en un mes, y lo que cuenta Verifacti de ella (0251). Solo el admin y el sistema.';

revoke all on function plataforma.lo_medido_del_mes(date) from public;
grant execute on function plataforma.lo_medido_del_mes(date) to estook_api;

-- ═══════════════════════════════════════════════════════════════════════════
-- Seguridad por filas: lo lee el admin; los gastos los escribe él y los meses los cierra el sistema
-- ═══════════════════════════════════════════════════════════════════════════

alter table plataforma.gastos_del_mes         enable row level security;
alter table plataforma.gasto_fijo             enable row level security;
alter table plataforma.mes_de_la_rentabilidad enable row level security;
alter table plataforma.cliente_en_el_mes      enable row level security;

create policy gastos_del_mes_lectura on plataforma.gastos_del_mes
  for select using (estook.es_admin_o_el_sistema());
create policy gastos_del_mes_los_escribe_el_admin on plataforma.gastos_del_mes
  for insert with check (plataforma.nivel_de(estook.persona_actual()) is not null);
create policy gastos_del_mes_los_cambia_el_admin on plataforma.gastos_del_mes
  for update using (plataforma.nivel_de(estook.persona_actual()) is not null)
  with check (plataforma.nivel_de(estook.persona_actual()) is not null);

create policy gasto_fijo_lectura on plataforma.gasto_fijo
  for select using (estook.es_admin_o_el_sistema());
create policy gasto_fijo_lo_escribe_el_admin on plataforma.gasto_fijo
  for insert with check (plataforma.nivel_de(estook.persona_actual()) is not null);
create policy gasto_fijo_lo_quita_el_admin on plataforma.gasto_fijo
  for delete using (plataforma.nivel_de(estook.persona_actual()) is not null);

create policy mes_de_la_rentabilidad_lectura on plataforma.mes_de_la_rentabilidad
  for select using (estook.es_admin_o_el_sistema());
create policy mes_de_la_rentabilidad_lo_cierra_el_sistema on plataforma.mes_de_la_rentabilidad
  for insert with check (estook.es_el_sistema());

create policy cliente_en_el_mes_lectura on plataforma.cliente_en_el_mes
  for select using (estook.es_admin_o_el_sistema());
create policy cliente_en_el_mes_lo_apunta_el_sistema on plataforma.cliente_en_el_mes
  for insert with check (estook.es_el_sistema());

revoke all on plataforma.gastos_del_mes, plataforma.gasto_fijo, plataforma.mes_de_la_rentabilidad,
  plataforma.cliente_en_el_mes from public;
grant select, insert, update on plataforma.gastos_del_mes to estook_api;
grant select, insert, delete on plataforma.gasto_fijo to estook_api;
grant select, insert on plataforma.mes_de_la_rentabilidad to estook_api;
grant select, insert on plataforma.cliente_en_el_mes to estook_api;

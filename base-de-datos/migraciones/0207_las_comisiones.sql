-- 0207 · La comisión de cada vendedor y los pagos (0245, entrega 3; decisión 0248)
--
--   A · **De qué es cada cobro**: el plan, los locales y los meses que cubre. Sin eso no se sabe qué tanto por
--       ciento le toca ni cómo se reparte un año pagado de una vez.
--   B · **La comisión de cada vendedor**. No se cambia: se le pone otra, que vale para los que traiga desde
--       ese día.
--   C · **Quién trajo a cada cliente, con su historia**: el que lo es hoy está en `llegada`; aquí, desde cuándo.
--   D · **La baja, con su porqué** y hasta cuándo sigue ganando.
--   E · **Los meses cerrados, su cuenta y los pagos**: solo se añaden.
--
-- Estook no mueve dinero ni guarda cuentas del banco: aquí se apunta qué día se pagó y con qué factura.

-- ═══════════════════════════════════════════════════════════════════════════
-- A · De qué es cada cobro, y de cuál es cada devolución
-- ═══════════════════════════════════════════════════════════════════════════

-- Los de antes se quedan sin esto (nulo). La factura entera sigue en Stripe.
alter table plataforma.cobro
  add column plan    text,
  add column locales integer,
  -- El periodo que cubre lo cobrado, dicho por la factura.
  add column desde   timestamptz,
  add column hasta   timestamptz,
  add constraint cobro_locales_positivos check (locales is null or locales > 0),
  add constraint cobro_periodo_seguido check (hasta is null or (desde is not null and hasta >= desde));

alter table plataforma.devolucion
  add column cobro_id text references plataforma.cobro (id);

create index devolucion_por_cobro on plataforma.devolucion (cobro_id) where cobro_id is not null;

comment on column plataforma.devolucion.cobro_id is
  'De qué cobro es (0248). Nulo en las de antes, y cuando no se ha podido saber.';

-- ═══════════════════════════════════════════════════════════════════════════
-- B · La comisión de cada vendedor
-- ═══════════════════════════════════════════════════════════════════════════

create table plataforma.comision_de_vendedor (
  id           uuid         primary key default gen_random_uuid(),
  vendedor_id  uuid         not null references plataforma.vendedor (id) on delete restrict,
  tipo         text         not null,
  -- Su parte, con la misma forma que la oferta de un código: por meses del cliente y por plan.
  escalones    jsonb        not null default '[]'::jsonb,
  -- El pago inicial: {"mes": 2, "importes": {"gestion": 1000, "esencial": 2500, "pro": 4500, "pay": 5500}},
  -- en céntimos y por cada local. Nulo: no lleva.
  inicial      jsonb,
  desde        timestamptz  not null default now(),
  puesta_por   uuid         references estook.persona (id) on delete set null,
  constraint comision_tipo_conocido check (tipo in ('lineal', 'escalonado', 'inicial')),
  constraint comision_escalones_lista check (
    jsonb_typeof(escalones) = 'array' and jsonb_array_length(escalones) <= 10
  ),
  constraint comision_inicial_entero check (
    inicial is null
    or (jsonb_typeof(inicial -> 'mes') = 'number' and jsonb_typeof(inicial -> 'importes') = 'object')
  ),
  constraint comision_entera check (
    case tipo
      when 'inicial' then escalones = '[]'::jsonb and inicial is not null
      when 'lineal'  then escalones <> '[]'::jsonb and jsonb_array_length(escalones) = 1
      else escalones <> '[]'::jsonb
    end
  )
);

create index comision_de_vendedor_por_vendedor on plataforma.comision_de_vendedor (vendedor_id, desde);

comment on table plataforma.comision_de_vendedor is
  'Lo que se pacta con cada vendedor. Cada fila vale para los clientes que traiga desde ese día (0245, 0248).';

-- ═══════════════════════════════════════════════════════════════════════════
-- C · Quién trajo a cada cliente, con su historia
-- ═══════════════════════════════════════════════════════════════════════════

create table plataforma.quien_lo_trajo (
  id               bigint       generated always as identity primary key,
  organizacion_id  uuid         not null references estook.organizacion (id) on delete cascade,
  -- Nulo: desde ese día no es de ningún vendedor.
  vendedor_id      uuid         references plataforma.vendedor (id) on delete restrict,
  desde            timestamptz  not null default now()
);

create index quien_lo_trajo_por_organizacion on plataforma.quien_lo_trajo (organizacion_id, id);

comment on table plataforma.quien_lo_trajo is
  'De qué vendedor es cada cliente y desde cuándo (0248). Un cobro es de quien lo era cuando se cobró.';

-- Los que ya había.
insert into plataforma.quien_lo_trajo (organizacion_id, vendedor_id, desde)
select l.organizacion_id, c.vendedor_id, coalesce(l.puesto_en, l.llego_en)
  from plataforma.llegada l
  join plataforma.codigo_de_vendedor c on c.id = l.codigo_id;

-- Se apunta solo, lo ponga quien lo ponga: al crear la cuenta, al elegir plan o un administrador. Otro código
-- del mismo vendedor no es otro vendedor: conserva su comisión.
create function plataforma.apuntar_quien_lo_trajo()
returns trigger
language plpgsql
set search_path = plataforma, pg_catalog, pg_temp
as $$
declare
  el_nuevo uuid;
  el_de_antes uuid;
begin
  select c.vendedor_id into el_nuevo from plataforma.codigo_de_vendedor c where c.id = new.codigo_id;
  select q.vendedor_id into el_de_antes
    from plataforma.quien_lo_trajo q
   where q.organizacion_id = new.organizacion_id
   order by q.id desc limit 1;
  if el_nuevo is distinct from el_de_antes then
    insert into plataforma.quien_lo_trajo (organizacion_id, vendedor_id)
    values (new.organizacion_id, el_nuevo);
  end if;
  return null;
end;
$$;

create trigger llegada_apunta_quien_lo_trajo
  after insert or update of codigo_id on plataforma.llegada
  for each row execute function plataforma.apuntar_quien_lo_trajo();

-- ═══════════════════════════════════════════════════════════════════════════
-- D · La baja, con su porqué
-- ═══════════════════════════════════════════════════════════════════════════

alter table plataforma.vendedor
  -- «fallo»: ha fallado a su contrato y deja de ganar ese día. «se_va»: sigue ganando esos meses.
  add column baja_porque text,
  add column baja_meses  smallint,
  add column gana_hasta  timestamptz;

-- Los que ya estaban de baja no tenían comisión: no ganan nada desde ese día.
update plataforma.vendedor set gana_hasta = baja_en where baja_en is not null;

alter table plataforma.vendedor
  add constraint vendedor_baja_con_su_porque check (
    (baja_porque is null and baja_meses is null)
    or (baja_porque = 'fallo' and baja_meses = 0)
    or (baja_porque = 'se_va' and baja_meses between 0 and 120)
  ),
  add constraint vendedor_gana_hasta_su_baja check (
    (baja_en is null) = (gana_hasta is null) and (gana_hasta is null or gana_hasta >= baja_en)
  );

-- Como en la 0058, y ahora tampoco se cambia por qué se fue ni hasta cuándo gana. Quien da de baja con la API
-- de antes no dice nada de eso: deja de ganar ese día, que es lo que había.
create or replace function plataforma.vendedor_no_se_borra()
returns trigger
language plpgsql
set search_path = plataforma, pg_catalog, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Un vendedor no se borra: se da de baja.';
  end if;
  if old.baja_en is not null
     and (new.baja_en is distinct from old.baja_en or new.baja_porque is distinct from old.baja_porque
          or new.baja_meses is distinct from old.baja_meses
          or new.gana_hasta is distinct from old.gana_hasta) then
    raise exception 'La baja de un vendedor no se deshace.';
  end if;
  if new.alta_en is distinct from old.alta_en then
    raise exception 'El alta de un vendedor no se cambia.';
  end if;
  if new.baja_en is not null and new.gana_hasta is null then
    new.gana_hasta := new.baja_en;
  end if;
  return new;
end;
$$;

-- ═══════════════════════════════════════════════════════════════════════════
-- E · Los meses cerrados, su cuenta y los pagos
-- ═══════════════════════════════════════════════════════════════════════════

create table plataforma.mes_de_comisiones (
  -- Lo de prueba y lo de verdad no se mezclan nunca.
  modo        text         not null,
  mes         date         not null,
  cerrado_en  timestamptz  not null default now(),
  primary key (modo, mes),
  constraint mes_de_comisiones_modo_conocido check (modo in ('prueba', 'real')),
  constraint mes_de_comisiones_el_dia_uno check (extract(day from mes) = 1)
);

comment on table plataforma.mes_de_comisiones is
  'Los meses de comisiones ya cerrados: el día 1 se cierra el anterior y no cambia más (0245, 0248).';

create table plataforma.comision_ganada (
  id               bigint        generated always as identity primary key,
  modo             text          not null,
  mes              date          not null,
  vendedor_id      uuid          not null references plataforma.vendedor (id) on delete restrict,
  -- El cliente, con el nombre que tenía. Nulo en lo que arrastra del mes anterior.
  organizacion_id  uuid          references estook.organizacion (id) on delete restrict,
  cliente          text,
  tipo             text          not null,
  -- Siempre la misma para lo mismo: un cobro no se cuenta en dos meses.
  clave            text          not null,
  cuando           timestamptz   not null,
  plan             text,
  mes_del_cliente  integer,
  -- Lo que pagó, sin IVA. En negativo, lo devuelto.
  pagado           integer       not null default 0,
  parte            numeric(4,1)  not null default 0,
  importe          integer       not null default 0,
  -- Por qué un local no cuenta ese mes.
  motivo           text,
  foreign key (modo, mes) references plataforma.mes_de_comisiones (modo, mes),
  constraint comision_ganada_una_vez unique (modo, clave),
  constraint comision_ganada_tipo_conocido check (
    tipo in ('cuota', 'inicial', 'devolucion', 'no_cuenta', 'arrastre')
  ),
  constraint comision_ganada_de_un_cliente check ((tipo = 'arrastre') = (organizacion_id is null)),
  constraint comision_ganada_motivo check (
    (tipo = 'no_cuenta') = (motivo is not null)
    and (motivo is null or motivo in ('impago', 'baja', 'sin_cobro'))
  ),
  constraint comision_ganada_lo_que_no_cuenta check (tipo <> 'no_cuenta' or (pagado = 0 and importe = 0))
);

create index comision_ganada_por_vendedor on plataforma.comision_ganada (vendedor_id, mes);
create index comision_ganada_por_mes on plataforma.comision_ganada (modo, mes);
create index comision_ganada_por_organizacion on plataforma.comision_ganada (organizacion_id);

comment on table plataforma.comision_ganada is
  'La cuenta de cada mes cerrado: lo que ganó cada vendedor con cada cliente, y los locales que no contaron (0248).';

create table plataforma.pago_a_vendedor (
  vendedor_id    uuid         not null references plataforma.vendedor (id) on delete restrict,
  modo           text         not null,
  mes            date         not null,
  comision       integer      not null,
  iva            integer      not null,
  -- El tanto por ciento que se le retiene, y cuánto es.
  retencion_pct  smallint     not null,
  retencion      integer      not null,
  total          integer      not null,
  -- El número de la factura que hace el vendedor. Estook no la emite.
  factura        text         not null,
  pagado_el      date         not null,
  apuntado_en    timestamptz  not null default now(),
  apuntado_por   uuid         references estook.persona (id) on delete set null,
  primary key (vendedor_id, modo, mes),
  foreign key (modo, mes) references plataforma.mes_de_comisiones (modo, mes),
  constraint pago_con_algo_que_pagar check (comision > 0),
  constraint pago_que_cuadra check (total = comision + iva - retencion),
  constraint pago_retencion_conocida check (retencion_pct in (15, 7, 0)),
  constraint pago_con_factura check (char_length(btrim(factura)) between 1 and 60)
);

create index pago_a_vendedor_por_mes on plataforma.pago_a_vendedor (modo, mes);

comment on table plataforma.pago_a_vendedor is
  'Qué día se pagó a cada vendedor y con qué factura (0245, 0248). Estook no mueve el dinero ni guarda su cuenta del banco.';

-- Nada de esto se cambia ni se borra. Un vendedor que se renegocia lleva otra comisión, y un error en un mes
-- cerrado se corrige en el siguiente. (Quien puso algo puede dejar de estar: ese hueco sí se admite.)
create function plataforma.lo_de_las_comisiones_no_se_toca()
returns trigger
language plpgsql
set search_path = plataforma, pg_catalog, pg_temp
as $$
begin
  if tg_op = 'UPDATE'
     and to_jsonb(new) - 'puesta_por' - 'apuntado_por' = to_jsonb(old) - 'puesta_por' - 'apuntado_por' then
    return new;
  end if;
  raise exception 'Las comisiones, los meses cerrados y sus pagos solo se añaden.';
end;
$$;

create trigger comision_de_vendedor_solo_se_anade
  before update or delete on plataforma.comision_de_vendedor
  for each row execute function plataforma.lo_de_las_comisiones_no_se_toca();
create trigger mes_de_comisiones_solo_se_anade
  before update or delete on plataforma.mes_de_comisiones
  for each row execute function plataforma.lo_de_las_comisiones_no_se_toca();
create trigger comision_ganada_solo_se_anade
  before update or delete on plataforma.comision_ganada
  for each row execute function plataforma.lo_de_las_comisiones_no_se_toca();
create trigger pago_a_vendedor_solo_se_anade
  before update or delete on plataforma.pago_a_vendedor
  for each row execute function plataforma.lo_de_las_comisiones_no_se_toca();

-- ═══════════════════════════════════════════════════════════════════════════
-- Seguridad por filas: lo lee el admin; los meses los cierra el sistema
-- ═══════════════════════════════════════════════════════════════════════════

alter table plataforma.comision_de_vendedor enable row level security;
alter table plataforma.quien_lo_trajo       enable row level security;
alter table plataforma.mes_de_comisiones    enable row level security;
alter table plataforma.comision_ganada      enable row level security;
alter table plataforma.pago_a_vendedor      enable row level security;

-- Para cerrar el mes, el sistema mira quién está de baja y hasta cuándo gana.
create policy vendedor_lectura_del_sistema on plataforma.vendedor
  for select using (estook.es_el_sistema());

create policy comision_de_vendedor_lectura on plataforma.comision_de_vendedor
  for select using (estook.es_admin_o_el_sistema());
create policy comision_de_vendedor_la_pone_el_admin on plataforma.comision_de_vendedor
  for insert with check (plataforma.nivel_de(estook.persona_actual()) is not null);

create policy quien_lo_trajo_lectura on plataforma.quien_lo_trajo
  for select using (estook.es_admin_o_el_sistema());
create policy quien_lo_trajo_lo_pone_el_admin on plataforma.quien_lo_trajo
  for insert with check (plataforma.nivel_de(estook.persona_actual()) is not null);

create policy mes_de_comisiones_lectura on plataforma.mes_de_comisiones
  for select using (estook.es_admin_o_el_sistema());
create policy mes_de_comisiones_lo_cierra_el_sistema on plataforma.mes_de_comisiones
  for insert with check (estook.es_el_sistema());

create policy comision_ganada_lectura on plataforma.comision_ganada
  for select using (estook.es_admin_o_el_sistema());
create policy comision_ganada_la_apunta_el_sistema on plataforma.comision_ganada
  for insert with check (estook.es_el_sistema());

create policy pago_a_vendedor_lectura on plataforma.pago_a_vendedor
  for select using (estook.es_admin_o_el_sistema());
create policy pago_a_vendedor_lo_apunta_el_admin on plataforma.pago_a_vendedor
  for insert with check (plataforma.nivel_de(estook.persona_actual()) is not null);

revoke all on plataforma.comision_de_vendedor, plataforma.quien_lo_trajo, plataforma.mes_de_comisiones,
  plataforma.comision_ganada, plataforma.pago_a_vendedor from public;
grant select, insert on plataforma.comision_de_vendedor to estook_api;
grant select, insert on plataforma.quien_lo_trajo to estook_api;
grant select, insert on plataforma.mes_de_comisiones to estook_api;
grant select, insert on plataforma.comision_ganada to estook_api;
grant select, insert on plataforma.pago_a_vendedor to estook_api;

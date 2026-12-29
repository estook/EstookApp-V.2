-- 0206 · Los códigos de cada vendedor y el descuento para todos (0245, entrega 2; decisión 0247)
--
--   A · **Cada código lleva su oferta**: sin descuento, un descuento fijo, uno escalonado o días gratis. Los
--       que ya existen siguen valiendo igual: el del primer mes es un descuento fijo de un mes.
--   B · **El descuento general**, que se enciende en el admin y sale en los precios de la web y de la app.
--   C · **La oferta de cada cliente**, la que eligió al pagar. Se guarda entera: cerrar un código o apagar
--       la general no le quita a nadie lo prometido.
--   D · **Poner el código después de crear la cuenta**, hasta el primer pago. Solo quien lleva la facturación.

-- ═══════════════════════════════════════════════════════════════════════════
-- A · La oferta de cada código
-- ═══════════════════════════════════════════════════════════════════════════

alter table plataforma.codigo_de_vendedor
  add column tipo        text     not null default 'sin',
  -- Lo que descuenta, por escalones: [{"meses": 12, "menos": {"gestion": 20, "esencial": 20, "pro": 20, "pay": 20}}].
  -- Los meses son del cliente, desde su primer cobro. Sin fin, "meses" nulo, y solo en el último.
  add column escalones   jsonb    not null default '[]'::jsonb,
  -- Los días gratis de antes del primer cobro. Nulo: los que haya para todos.
  add column dias        smallint,
  add column una_vez     boolean  not null default false,
  -- El último día que se puede usar. Nulo: sin límite.
  add column vale_hasta  date;

-- Los de antes daban su descuento el primer mes, igual en todos los planes.
update plataforma.codigo_de_vendedor
   set tipo = 'fijo',
       escalones = jsonb_build_array(jsonb_build_object(
         'meses', 1,
         'menos', jsonb_build_object(
           'gestion', descuento, 'esencial', descuento, 'pro', descuento, 'pay', descuento)))
 where descuento > 0;

alter table plataforma.codigo_de_vendedor
  add constraint codigo_tipo_conocido check (tipo in ('sin', 'fijo', 'escalonado', 'dias')),
  add constraint codigo_escalones_lista check (
    jsonb_typeof(escalones) = 'array' and jsonb_array_length(escalones) <= 10
  ),
  add constraint codigo_dias_razonables check (dias is null or dias between 1 and 90),
  add constraint codigo_oferta_entera check (
    case tipo
      when 'sin'  then escalones = '[]'::jsonb and dias is null
      when 'dias' then escalones = '[]'::jsonb and dias is not null
      when 'fijo' then escalones <> '[]'::jsonb and jsonb_array_length(escalones) = 1
      else escalones <> '[]'::jsonb
    end
  ),
  -- `descuento` es el de antes, el del primer mes: solo lo lleva quien da eso y nada más.
  add constraint codigo_descuento_del_primer_mes check (descuento = 0 or tipo = 'fijo');

comment on table plataforma.codigo_de_vendedor is
  'Los códigos de cada vendedor: únicos para siempre, con su campaña y su oferta, que no cambia (0041, 0076, 0247).';
comment on column plataforma.codigo_de_vendedor.descuento is
  'El tanto por ciento del primer mes de los códigos de antes de la 0206. La oferta entera, en «escalones».';

-- Lo prometido no cambia por debajo: tampoco su oferta.
create or replace function plataforma.codigo_solo_se_cierra()
returns trigger
language plpgsql
set search_path = plataforma, pg_catalog, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Un código no se borra: se cierra.';
  end if;
  if new.codigo is distinct from old.codigo or new.vendedor_id is distinct from old.vendedor_id
     or new.descuento is distinct from old.descuento or new.creado_en is distinct from old.creado_en
     or new.tipo is distinct from old.tipo or new.escalones is distinct from old.escalones
     or new.dias is distinct from old.dias or new.una_vez is distinct from old.una_vez
     or new.vale_hasta is distinct from old.vale_hasta then
    raise exception 'Un código no se cambia: se cierra y se hace otro.';
  end if;
  if old.cerrado_en is not null and new.cerrado_en is distinct from old.cerrado_en then
    raise exception 'Un código cerrado no se vuelve a abrir.';
  end if;
  return new;
end;
$$;

-- El código, si todavía se puede usar: existe, está abierto, su vendedor sigue, no se ha pasado su día y, si
-- vale una sola vez, no lo ha usado nadie más. **No se llama desde fuera**: la usan las de abajo.
create function plataforma.el_codigo_que_vale(p_codigo text, p_organizacion uuid)
returns setof plataforma.codigo_de_vendedor
language sql
stable
set search_path = plataforma, pg_catalog, pg_temp
as $$
  select c.*
    from plataforma.codigo_de_vendedor c
    join plataforma.vendedor v on v.id = c.vendedor_id
   where c.codigo = upper(btrim(p_codigo))
     and c.cerrado_en is null
     and v.baja_en is null
     and (c.vale_hasta is null or c.vale_hasta >= (now() at time zone 'Europe/Madrid')::date)
     and (not c.una_vez or not exists (
       select 1 from plataforma.llegada l
        where l.codigo_id = c.id and l.organizacion_id is distinct from p_organizacion))
$$;

revoke all on function plataforma.el_codigo_que_vale(text, uuid) from public;

-- Lo que da un código, para quien todavía no es nadie: su oferta, y ni de qué vendedor es ni su campaña.
drop function plataforma.lo_que_da_el_codigo(text);
create function plataforma.lo_que_da_el_codigo(p_codigo text)
returns table (codigo text, descuento smallint, tipo text, escalones jsonb, dias smallint)
language sql
stable
security definer
set search_path = plataforma, pg_catalog, pg_temp
as $$
  select c.codigo, c.descuento, c.tipo, c.escalones, c.dias
    from plataforma.el_codigo_que_vale(p_codigo, null) c
$$;

comment on function plataforma.lo_que_da_el_codigo(text) is
  'Si un código de vendedor vale y qué oferta da. Lo lee crear cuenta, sin sesión; no dice de quién es (0076, 0247).';

revoke all on function plataforma.lo_que_da_el_codigo(text) from public;
grant execute on function plataforma.lo_que_da_el_codigo(text) to estook_api;

-- Igual que en la 0058, con las reglas nuevas de cuándo vale un código.
create or replace function plataforma.apuntar_la_llegada(
  p_organizacion uuid,
  p_codigo text,
  p_origen text,
  p_fuente text,
  p_medio text,
  p_campana text,
  p_web text
)
returns text
language plpgsql
volatile
security definer
set search_path = plataforma, estook, pg_catalog, pg_temp
as $$
declare
  el_codigo plataforma.codigo_de_vendedor%rowtype;
  origen    text := p_origen;
begin
  if not exists (
    select 1 from estook.organizacion o where o.id = p_organizacion and o.creado_en = now()
  ) then
    raise exception 'La llegada solo se apunta al crear la cuenta.' using errcode = '42501';
  end if;

  if p_codigo is not null and btrim(p_codigo) <> '' then
    -- Uno que vale una sola vez, con dos a la vez: el segundo espera y ya no lo tiene.
    perform 1 from plataforma.codigo_de_vendedor c where c.codigo = upper(btrim(p_codigo)) for update;
    select c.* into el_codigo from plataforma.el_codigo_que_vale(p_codigo, p_organizacion) c;
  end if;

  if el_codigo.id is not null then
    origen := 'vendedor';
  elsif origen is null or origen not in ('anuncios', 'buscadores', 'otra_web', 'directo') then
    origen := 'directo';
  end if;

  insert into plataforma.llegada (organizacion_id, codigo_id, origen, fuente, medio, campana, web)
  values (
    p_organizacion, el_codigo.id, origen,
    left(nullif(btrim(p_fuente), ''), 100), left(nullif(btrim(p_medio), ''), 100),
    left(nullif(btrim(p_campana), ''), 100), left(nullif(lower(btrim(p_web)), ''), 253)
  );

  return el_codigo.codigo;
end;
$$;

-- ═══════════════════════════════════════════════════════════════════════════
-- B · El descuento para todos
-- ═══════════════════════════════════════════════════════════════════════════

create table plataforma.descuento_general (
  unica        boolean       primary key default true,
  activo       boolean       not null default false,
  porcentaje   numeric(4,1)  not null default 20,
  -- Nulo: para siempre.
  meses        smallint      default 3,
  planes       text[]        not null default array['gestion', 'esencial', 'pro', 'pay'],
  -- El último día que se ofrece. Nulo: hasta que se apague.
  hasta        date,
  -- La última vez que se apagó: al encenderlo otra vez antes de treinta días, el admin avisa.
  apagado_en   timestamptz,
  cambiado_en  timestamptz   not null default now(),
  cambiado_por uuid          references estook.persona (id) on delete set null,
  constraint descuento_general_uno_solo check (unica),
  constraint descuento_general_porcentaje check (
    porcentaje > 0 and porcentaje <= 100 and porcentaje * 2 = trunc(porcentaje * 2)
  ),
  constraint descuento_general_meses check (meses is null or meses between 1 and 120),
  constraint descuento_general_planes check (
    cardinality(planes) between 1 and 4 and planes <@ array['gestion', 'esencial', 'pro', 'pay']
  )
);

comment on table plataforma.descuento_general is
  'El descuento para todos y sin código: sale en los precios de la web y de la app mientras está encendido (0245, 0247).';

insert into plataforma.descuento_general (unica) values (true);

alter table plataforma.descuento_general enable row level security;
create policy descuento_general_lectura on plataforma.descuento_general
  for select using (plataforma.nivel_de(estook.persona_actual()) is not null);
create policy descuento_general_escritura on plataforma.descuento_general
  for update using (plataforma.nivel_de(estook.persona_actual()) = 'total')
  with check (plataforma.nivel_de(estook.persona_actual()) = 'total');
revoke all on plataforma.descuento_general from public;
grant select, update on plataforma.descuento_general to estook_api;

-- El que está encendido ese día, para la web y para quien no ha entrado todavía. Sin fila, no hay.
create function plataforma.el_descuento_general(p_hoy date)
returns table (porcentaje numeric, meses smallint, planes text[], hasta date)
language sql
stable
security definer
set search_path = plataforma, pg_catalog, pg_temp
as $$
  select g.porcentaje, g.meses, g.planes, g.hasta
    from plataforma.descuento_general g
   where g.unica and g.activo and (g.hasta is null or g.hasta >= p_hoy)
$$;

comment on function plataforma.el_descuento_general(date) is
  'El descuento para todos que hay encendido ese día (0247). Lo leen la web y la app sin sesión: es público.';

revoke all on function plataforma.el_descuento_general(date) from public;
grant execute on function plataforma.el_descuento_general(date) to estook_api;

-- ═══════════════════════════════════════════════════════════════════════════
-- C · La oferta de cada cliente
-- ═══════════════════════════════════════════════════════════════════════════

create table plataforma.oferta_del_cliente (
  organizacion_id  uuid         primary key references estook.organizacion (id) on delete cascade,
  -- La del código de su vendedor, o la general. Elija la que elija, sigue siendo de su vendedor.
  de               text         not null,
  codigo_id        uuid         references plataforma.codigo_de_vendedor (id) on delete restrict,
  -- La foto de lo prometido, con la misma forma que en el código.
  escalones        jsonb        not null,
  elegida_en       timestamptz  not null default now(),
  -- La suscripción de Stripe que la lleva. Nula hasta que paga. Quien se va y vuelve empieza otra, sin oferta.
  suscripcion      text,
  -- Cuándo es, o fue, su primer cobro, dicho por Stripe: de él se cuentan los meses.
  primer_cobro     timestamptz,
  constraint oferta_de_quien check (de in ('codigo', 'general') and (de = 'codigo') = (codigo_id is not null)),
  constraint oferta_con_escalones check (
    jsonb_typeof(escalones) = 'array' and jsonb_array_length(escalones) between 1 and 10
  )
);

create index oferta_del_cliente_por_codigo on plataforma.oferta_del_cliente (codigo_id)
  where codigo_id is not null;

comment on table plataforma.oferta_del_cliente is
  'El descuento que lleva cada cliente, guardado al ir a pagar: cerrar el código o apagar el general no se lo quita (0247).';

alter table plataforma.oferta_del_cliente enable row level security;
create policy oferta_del_cliente_la_ve_el_admin on plataforma.oferta_del_cliente
  for select using (plataforma.nivel_de(estook.persona_actual()) is not null);
create policy oferta_del_cliente_del_sistema on plataforma.oferta_del_cliente
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());
revoke all on plataforma.oferta_del_cliente from public;
grant select, insert, update, delete on plataforma.oferta_del_cliente to estook_api;

-- Quien está en sus días gratis y llegó con un código de antes: su descuento del primer mes todavía no estaba
-- puesto en Stripe (se ponía al acabar la prueba). A quien ya se le puso, no se le toca.
insert into plataforma.oferta_del_cliente (organizacion_id, de, codigo_id, escalones, suscripcion, primer_cobro)
select l.organizacion_id, 'codigo', c.id, c.escalones, s.stripe_suscripcion, s.periodo_hasta
  from plataforma.llegada l
  join plataforma.codigo_de_vendedor c on c.id = l.codigo_id
  join estook.suscripcion s on s.organizacion_id = l.organizacion_id
 where c.tipo = 'fijo' and l.descuento_puesto_en is null
   and s.estado = 'prueba' and s.stripe_suscripcion is not null;

-- ═══════════════════════════════════════════════════════════════════════════
-- D · El código, hasta el primer pago
-- ═══════════════════════════════════════════════════════════════════════════

-- Pone o cambia el código de vendedor de una cuenta **que todavía no ha pagado nunca**. Solo quien lleva su
-- facturación. Devuelve el código, o nulo si no vale. `p_era_de_prueba`: lo que pagó con la tarjeta de prueba
-- de Stripe no cuenta como haber pagado (0222).
create function plataforma.poner_mi_codigo(
  p_organizacion uuid,
  p_codigo text,
  p_era_de_prueba boolean default false
)
returns text
language plpgsql
volatile
security definer
set search_path = plataforma, estook, pg_catalog, pg_temp
as $$
declare
  el_codigo plataforma.codigo_de_vendedor%rowtype;
  la_suya   estook.suscripcion%rowtype;
begin
  if estook.nivel_de_permiso_en_organizacion(
       estook.persona_actual(), p_organizacion, 'dato.facturacion') is distinct from 'ver_y_editar' then
    raise exception 'El código lo pone quien lleva la facturación.' using errcode = '42501';
  end if;

  select s.* into la_suya from estook.suscripcion s where s.organizacion_id = p_organizacion for update;
  if la_suya.organizacion_id is null or la_suya.de_la_casa
     or (la_suya.stripe_suscripcion is not null
         and not (p_era_de_prueba and la_suya.stripe_modo = 'prueba')) then
    raise exception 'El código se pone antes del primer pago.' using errcode = '42501';
  end if;

  perform 1 from plataforma.codigo_de_vendedor c where c.codigo = upper(btrim(p_codigo)) for update;
  select c.* into el_codigo from plataforma.el_codigo_que_vale(p_codigo, p_organizacion) c;
  if el_codigo.id is null then
    return null;
  end if;

  insert into plataforma.llegada (organizacion_id, codigo_id, origen, puesto_por, puesto_en)
  values (p_organizacion, el_codigo.id, 'vendedor', estook.persona_actual(), now())
  on conflict (organizacion_id) do update
    set codigo_id = excluded.codigo_id, origen = excluded.origen,
        puesto_por = excluded.puesto_por, puesto_en = excluded.puesto_en;
  return el_codigo.codigo;
end;
$$;

comment on function plataforma.poner_mi_codigo(uuid, text, boolean) is
  'El código de vendedor de una cuenta, hasta su primer pago y solo quien lleva la facturación (0245, 0247).';

revoke all on function plataforma.poner_mi_codigo(uuid, text, boolean) from public;
grant execute on function plataforma.poner_mi_codigo(uuid, text, boolean) to estook_api;

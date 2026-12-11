-- 0160 · Para llevar del local (M29 · 1 · 1; decisiones 0180 y 0181)
--
-- Richi, 11-dic: «desde la pestaña nueva Para llevar, el botón "Para llevar del local" abre un
-- cuadrado con nombre, teléfono, calle, programar el pedido y si paga en efectivo o tarjeta; si es
-- efectivo, si necesita cambio». Y sí a recordar a los clientes por su teléfono (0180, 7.2).
--
--   1. **La entrega de cada pedido para llevar** (`entrega_de_la_cuenta`): si lo recoge o va a
--      domicilio, su teléfono y su dirección, cómo pagará y con cuánto, y cuándo se dio por listo.
--      Aparte de la cuenta: son datos de una persona, con su propio reloj (punto 4).
--   2. **El cliente, recordado por su teléfono** (`cliente_del_local`, el de las reservas, 0135): la
--      base lo crea o lo encuentra al guardar la entrega, como al guardar una reserva, y se queda con
--      su última dirección. Solo en su local: otro no lo ve nunca.
--   3. **Dos minutos en los ajustes del TPV**: el tiempo de preparación (de él sale la hora de cada
--      pedido, y con él empieza la cocina lo programado, en vez de los veinte minutos fijos de la
--      0121) y los minutos del ámbar en «Para llevar».
--   4. **Nada se guarda para siempre** (RGPD, art. 5): a los ocho meses, la entrega se queda sin
--      teléfono, dirección ni nota, como las reservas (0142); lo hace el reloj, como el sistema.
--
-- Lo de antes sigue igual: un pedido para llevar sin entrega es uno que se recoge.

-- ── 1 · La entrega ────────────────────────────────────────────────────────────────

create table estook.entrega_de_la_cuenta (
  cuenta_id          uuid         primary key references estook.cuenta (id) on delete cascade,
  local_id           uuid         not null references estook.local (id) on delete cascade,
  -- «Lo recoge» en el local o «A domicilio» con el repartidor del local.
  como               text         not null default 'recoge',
  cliente_id         uuid         references estook.cliente_del_local (id) on delete set null,
  telefono           text,
  -- Calle y número; el piso y la puerta aparte, y la nota para el repartidor.
  direccion          text,
  piso               text,
  nota               text,
  -- Cómo dijo que pagaría, para empezar el cobro ahí; en efectivo, con cuánto (para el cambio).
  forma_prevista     text,
  paga_con           integer,
  creada_en          timestamptz  not null default now(),
  -- «Listo» en Para llevar: pasa a Acabados aunque la cocina no lo haya tachado.
  lista_en           timestamptz,
  lista_por          uuid         references estook.persona (id) on delete set null,
  datos_borrados_en  timestamptz,
  version            integer      not null default 1,

  constraint entrega_como_conocido check (como in ('recoge', 'domicilio')),
  constraint entrega_telefono_corto check (telefono is null or char_length(btrim(telefono)) between 6 and 20),
  constraint entrega_direccion_corta check (direccion is null or char_length(btrim(direccion)) between 3 and 120),
  constraint entrega_piso_corto check (piso is null or char_length(btrim(piso)) between 1 and 40),
  constraint entrega_nota_corta check (nota is null or char_length(btrim(nota)) between 1 and 120),
  constraint entrega_forma_conocida check (forma_prevista is null or forma_prevista in ('efectivo', 'tarjeta', 'bizum')),
  constraint entrega_paga_con_en_rango check (paga_con is null or paga_con between 1 and 100000),
  constraint entrega_paga_con_en_efectivo check (paga_con is null or forma_prevista = 'efectivo'),
  -- A domicilio, con su dirección (salvo que el reloj ya la haya borrado).
  constraint entrega_a_domicilio_con_direccion check (
    como <> 'domicilio' or direccion is not null or datos_borrados_en is not null
  )
);

comment on table estook.entrega_de_la_cuenta is
  'Para llevar del local (0181): si lo recoge o va a domicilio, su teléfono y dirección, cómo paga y cuándo se dio por listo. Una por cuenta para llevar; sin ella, se recoge.';
comment on column estook.entrega_de_la_cuenta.paga_con is
  'En céntimos: con cuánto paga en efectivo, para que el repartidor salga con el cambio. Nulo: justo, o no paga en efectivo.';
comment on column estook.entrega_de_la_cuenta.lista_en is
  'Cuándo se dio por listo en Para llevar. Si la cocina tacha todo lo suyo, también está listo aunque esto sea nulo.';
comment on column estook.entrega_de_la_cuenta.datos_borrados_en is
  'Cuándo el reloj borró el teléfono, la dirección y la nota (a los ocho meses, RGPD art. 5).';

create index entrega_por_cliente on estook.entrega_de_la_cuenta (cliente_id) where cliente_id is not null;
create index entrega_por_local on estook.entrega_de_la_cuenta (local_id, creada_en desc);

create trigger entrega_de_la_cuenta_sube_version before update on estook.entrega_de_la_cuenta
  for each row execute function estook.subir_version();

alter table estook.entrega_de_la_cuenta enable row level security;

-- La ven quienes llevan el servicio de su local, como la cuenta.
create policy entrega_lectura on estook.entrega_de_la_cuenta
  for select using (estook.lleva_el_servicio(local_id));
-- La pone y la cambia la sala, y solo en una cuenta para llevar de su mismo local.
create policy entrega_alta on estook.entrega_de_la_cuenta
  for insert with check (
    estook.puede_editar('accion.tomar_nota', local_id)
    and exists (
      select 1 from estook.cuenta c
       where c.id = cuenta_id and c.local_id = entrega_de_la_cuenta.local_id and c.tipo = 'para_llevar'
    )
  );
create policy entrega_cambio on estook.entrega_de_la_cuenta
  for update using (estook.puede_editar('accion.tomar_nota', local_id))
  with check (estook.puede_editar('accion.tomar_nota', local_id));
-- El reloj borra los datos de la persona a los ocho meses.
create policy entrega_la_lee_el_sistema on estook.entrega_de_la_cuenta
  for select using (estook.es_el_sistema());
create policy entrega_la_limpia_el_sistema on estook.entrega_de_la_cuenta
  for update using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on estook.entrega_de_la_cuenta from public;
grant select, insert, update on estook.entrega_de_la_cuenta to estook_api;

-- ── 2 · El cliente, por su teléfono ───────────────────────────────────────────────

alter table estook.cliente_del_local
  add column direccion        text,
  add column piso             text,
  add column nota_de_entrega  text,
  add constraint cliente_direccion_corta check (direccion is null or char_length(btrim(direccion)) between 3 and 120),
  add constraint cliente_piso_corto check (piso is null or char_length(btrim(piso)) between 1 and 40),
  add constraint cliente_nota_de_entrega_corta check (
    nota_de_entrega is null or char_length(btrim(nota_de_entrega)) between 1 and 120
  );

comment on column estook.cliente_del_local.direccion is
  'La dirección de su último pedido a domicilio (0181): la sala la propone con «Usar» la próxima vez.';
comment on column estook.cliente_del_local.nota_de_entrega is
  'La nota para el repartidor de su último pedido a domicilio (0181).';

-- **Crea o encuentra al cliente** al guardar la entrega, como al guardar una reserva (0135). Con
-- privilegio, porque la sala no crea clientes a mano: solo toca el cliente de ese local y ese teléfono.
create function estook.el_cliente_de_la_entrega()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  v_cifras  text;
  v_nombre  text;
  v_org     uuid;
  v_id      uuid;
begin
  if new.telefono is null then
    new.cliente_id := null;
    return new;
  end if;
  v_cifras := right(regexp_replace(new.telefono, '\D', '', 'g'), 9);
  if v_cifras !~ '^[0-9]{6,9}$' then
    new.cliente_id := null;
    return new;
  end if;
  select c.nombre, l.organizacion_id into v_nombre, v_org
    from estook.cuenta c join estook.local l on l.id = c.local_id
   where c.id = new.cuenta_id and c.local_id = new.local_id;
  if v_org is null then
    return new;
  end if;
  insert into estook.cliente_del_local
    (organizacion_id, local_id, cifras, telefono, nombre, direccion, piso, nota_de_entrega)
  values (v_org, new.local_id, v_cifras, btrim(new.telefono), coalesce(v_nombre, 'Cliente'),
          case when new.como = 'domicilio' then new.direccion end,
          case when new.como = 'domicilio' then new.piso end,
          case when new.como = 'domicilio' then new.nota end)
  on conflict (local_id, cifras) do update
     set telefono = excluded.telefono,
         nombre = coalesce(v_nombre, estook.cliente_del_local.nombre),
         -- Lo que recoge no borra la dirección de la última vez: solo un domicilio la cambia.
         direccion = case when new.como = 'domicilio' then excluded.direccion
                          else estook.cliente_del_local.direccion end,
         piso = case when new.como = 'domicilio' then excluded.piso
                     else estook.cliente_del_local.piso end,
         nota_de_entrega = case when new.como = 'domicilio' then excluded.nota_de_entrega
                                else estook.cliente_del_local.nota_de_entrega end
  returning id into v_id;
  new.cliente_id := v_id;
  return new;
end;
$$;

comment on function estook.el_cliente_de_la_entrega() is
  'Al guardar la entrega de un pedido para llevar, crea o encuentra a su cliente en ese local por las nueve últimas cifras del teléfono, y guarda su dirección si va a domicilio (0181).';

revoke all on function estook.el_cliente_de_la_entrega() from public;
grant execute on function estook.el_cliente_de_la_entrega() to estook_api;

create trigger entrega_de_la_cuenta_con_su_cliente
  before insert or update of telefono, direccion, piso, nota, como on estook.entrega_de_la_cuenta
  for each row execute function estook.el_cliente_de_la_entrega();

-- ── 3 · Los minutos de Para llevar ────────────────────────────────────────────────

alter table estook.ajustes_del_tpv
  add column minutos_de_preparacion         smallint  not null default 15,
  add column minutos_del_ambar_para_llevar  smallint  not null default 5,
  add constraint ajustes_minutos_de_preparacion_razonables check (minutos_de_preparacion between 5 and 120),
  add constraint ajustes_minutos_del_ambar_razonables check (minutos_del_ambar_para_llevar between 1 and 30);

comment on column estook.ajustes_del_tpv.minutos_de_preparacion is
  'El tiempo de preparación (0181): la hora de cada pedido para llevar es la de mandarlo más esto, y la cocina empieza lo programado esto antes de su hora (antes, veinte minutos fijos, 0121).';
comment on column estook.ajustes_del_tpv.minutos_del_ambar_para_llevar is
  'En Para llevar, un pedido se pone en ámbar cuando le quedan estos minutos, y en rojo si se pasa (0181).';

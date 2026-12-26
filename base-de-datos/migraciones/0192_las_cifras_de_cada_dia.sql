-- 0192 · Las cifras de cada día, ya hechas (decisión 0225)
--
-- Las ventas de un mes de veinte locales se sumaban plato a plato cada vez que alguien las miraba. Ahora cada
-- día de cada local guarda su suma, hecha **con las mismas cuentas** que Negocio (`cifras-del-dia.ts`).
--
--   · `estook.cifra_del_dia`: lo vendido en las mesas, lo devuelto ese día, lo del cierre de caja y las dos
--     sumas del IVA, sin redondear: con ellas, un mes da lo mismo al céntimo que leído entero.
--   · `estook.dia_cambiado`: **cada vez que algo cambia un día, queda apuntado aquí** y su cifra se vuelve a
--     hacer antes de darla: un cobro, uno que sube tarde sin internet, una devolución, un ticket anulado o
--     rechazado, un cierre. Solo se añade, así que dos cobros a la vez no se esperan el uno al otro.
--   · Una devolución cambia dos días: aquel en que se devuelve (resta) y aquel en que se vendió (los platos).
--
-- No lleva datos de nadie. La ve quien ve las ventas de ese local.

create table estook.cifra_del_dia (
  local_id           uuid     not null references estook.local (id) on delete cascade,
  dia                date     not null,
  -- De las mesas de Estook TPV, con IVA y en céntimos.
  lineas             integer  not null check (lineas >= 0),
  cobrado            bigint   not null,
  devuelto           bigint   not null,
  mesas              integer  not null check (mesas >= 0),
  personas           integer  not null check (personas >= 0),
  platos             numeric  not null check (platos >= 0),
  -- Del cierre de caja (de quien no usa las mesas). Nulo si ese día no hay.
  cierre_total       bigint,
  cierre_comensales  integer,
  cierre_tickets     integer,
  cierre_platos      numeric,
  -- Lo que suman los documentos del día, con IVA y sin él: de ahí sale el tipo de cualquier periodo.
  iva_total          numeric  not null,
  iva_sin            numeric  not null,
  hecha_en           timestamptz not null,
  primary key (local_id, dia)
);

comment on table estook.cifra_del_dia is
  'Lo vendido cada día en cada local, ya sumado con las mismas cuentas que Negocio (0225).';

create table estook.dia_cambiado (
  id        bigint generated always as identity primary key,
  local_id  uuid   not null references estook.local (id) on delete cascade,
  dia       date   not null
);

comment on table estook.dia_cambiado is
  'Los días cuya cifra hay que volver a hacer, porque algo los ha cambiado (0225). Se quitan al hacerla.';

create index dia_cambiado_por_local on estook.dia_cambiado (local_id, dia);

alter table estook.cifra_del_dia enable row level security;
alter table estook.dia_cambiado enable row level security;
revoke all on estook.cifra_del_dia, estook.dia_cambiado from public;
grant select, insert, update on estook.cifra_del_dia to estook_api;
-- Apuntarlo, solo los avisos de abajo; quitarlo, quien vuelve a hacer la cifra.
grant select, delete on estook.dia_cambiado to estook_api;

-- El permiso, una vez por lectura y no por fila (0181).
create policy cifra_del_dia_de_quien_ve_las_ventas on estook.cifra_del_dia
  for all
  using (estook.es_el_sistema() or local_id = any (array(
    select v.local_id from estook.locales_visibles() v where estook.puede_ver('dato.ventas', v.local_id))))
  with check (estook.es_el_sistema() or local_id = any (array(
    select v.local_id from estook.locales_visibles() v where estook.puede_ver('dato.ventas', v.local_id))));
create policy dia_cambiado_de_quien_ve_las_ventas on estook.dia_cambiado
  for all
  using (estook.es_el_sistema() or local_id = any (array(
    select v.local_id from estook.locales_visibles() v where estook.puede_ver('dato.ventas', v.local_id))));

-- ── Qué cambia un día ──────────────────────────────────────────────────────

-- La jornada de un momento en un local, y apuntada.
create function estook.apuntar_que_cambia(p_local uuid, p_cuando timestamptz)
returns void
language plpgsql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  insert into estook.dia_cambiado (local_id, dia)
  select l.id, ((p_cuando at time zone l.zona_horaria) - l.hora_de_corte::interval)::date
    from estook.local l
   where l.id = p_local and p_cuando is not null;
end;
$$;

-- Una mesa: al liberarla, al anularla, al juntarla o al corregir cuántos son. Y un pedido de una plataforma,
-- que ya llega pagado.
create function estook.la_cuenta_cambia_su_dia()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
declare
  de_ahora  timestamptz := coalesce(new.liberada_en, new.anulada_en, new.abierta_en);
  de_antes  timestamptz;
begin
  perform estook.apuntar_que_cambia(new.local_id, de_ahora);
  if tg_op = 'UPDATE' then
    de_antes := coalesce(old.liberada_en, old.anulada_en, old.abierta_en);
    if de_antes is distinct from de_ahora then
      perform estook.apuntar_que_cambia(new.local_id, de_antes);
    end if;
  end if;
  return null;
end;
$$;

create trigger cuenta_cambia_su_dia after update on estook.cuenta
  for each row
  when ((old.liberada_en, old.anulada_en, old.unida_a, old.personas, old.tipo)
        is distinct from (new.liberada_en, new.anulada_en, new.unida_a, new.personas, new.tipo))
  execute function estook.la_cuenta_cambia_su_dia();
create trigger cuenta_de_reparto_cambia_su_dia after insert on estook.cuenta
  for each row when (new.tipo = 'reparto')
  execute function estook.la_cuenta_cambia_su_dia();

-- Un cobro: el día de su mesa, suba cuando suba. Y un plato quitado o cambiado después de cobrarlo.
create function estook.lo_de_una_cuenta_cambia_su_dia()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  perform estook.apuntar_que_cambia(
            c.local_id, coalesce(c.liberada_en, c.anulada_en, c.abierta_en))
     from estook.cuenta c
    where c.id = new.cuenta_id
      and (tg_table_name = 'cobro' or c.tipo = 'reparto'
           or exists (select 1 from estook.cobro co where co.cuenta_id = c.id));
  return null;
end;
$$;

create trigger cobro_cambia_su_dia after insert on estook.cobro
  for each row execute function estook.lo_de_una_cuenta_cambia_su_dia();
create trigger linea_de_cuenta_cambia_su_dia after update on estook.linea_de_cuenta
  for each row
  when ((old.quitada_en, old.cantidad, old.precio_centimos, old.destino)
        is distinct from (new.quitada_en, new.cantidad, new.precio_centimos, new.destino))
  execute function estook.lo_de_una_cuenta_cambia_su_dia();

-- El cierre de caja, con sus platos.
create function estook.el_cierre_cambia_su_dia()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if tg_op <> 'INSERT' then
    -- Si se está borrando el local entero, ya no hay día que apuntar.
    insert into estook.dia_cambiado (local_id, dia)
    select l.id, old.fecha_operativa from estook.local l where l.id = old.local_id;
  end if;
  if tg_op <> 'DELETE' then
    insert into estook.dia_cambiado (local_id, dia) values (new.local_id, new.fecha_operativa);
  end if;
  return null;
end;
$$;
create trigger cierre_cambia_su_dia after insert or update or delete on estook.cierre_de_caja
  for each row execute function estook.el_cierre_cambia_su_dia();

create function estook.los_platos_del_cierre_cambian_su_dia()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  insert into estook.dia_cambiado (local_id, dia)
  select distinct c.local_id, c.fecha_operativa
    from cambiadas x join estook.cierre_de_caja c on c.id = x.cierre_id;
  return null;
end;
$$;
create trigger linea_de_cierre_nueva_cambia_su_dia after insert on estook.linea_de_cierre
  referencing new table as cambiadas
  for each statement execute function estook.los_platos_del_cierre_cambian_su_dia();
create trigger linea_de_cierre_quitada_cambia_su_dia after delete on estook.linea_de_cierre
  referencing old table as cambiadas
  for each statement execute function estook.los_platos_del_cierre_cambian_su_dia();
create trigger linea_de_cierre_cambia_su_dia after update on estook.linea_de_cierre
  referencing new table as cambiadas
  for each statement execute function estook.los_platos_del_cierre_cambian_su_dia();

-- Un documento: su día, el de los tickets a los que corrige o devuelve y el de las mesas de todos ellos.
create function facturacion.apuntar_los_dias_de(p_documento uuid)
returns void
language plpgsql
volatile
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
begin
  insert into estook.dia_cambiado (local_id, dia)
  with recursive de (id) as (
    select p_documento
    union
    select x.id
      from de
     cross join lateral (
       select k.ticket_id as id from facturacion.canje k where k.factura_id = de.id
       union all
       select h.original_id from facturacion.rehecho h where h.nuevo_id = de.id
       union all
       select c.documento_id from facturacion.rectificacion c where c.rectificativa_id = de.id
     ) x
  )
  select distinct l.id, x.dia
    from de
    join facturacion.documento d on d.id = de.id
    join estook.local l on l.id = d.local_id
   cross join lateral (
     select ((d.preparado_en at time zone l.zona_horaria) - l.hora_de_corte::interval)::date as dia
     union
     select d.fecha_operacion
     union
     select ((coalesce(cu.liberada_en, cu.anulada_en, cu.abierta_en) at time zone l.zona_horaria)
              - l.hora_de_corte::interval)::date
       from estook.cobro co join estook.cuenta cu on cu.id = co.cuenta_id
      where co.documento_id = d.id
   ) x
   where x.dia is not null;
end;
$$;

create function facturacion.un_documento_cambia_su_dia()
returns trigger
language plpgsql
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
begin
  if tg_table_name = 'documento' then
    perform facturacion.apuntar_los_dias_de(new.id);
  elsif tg_table_name = 'rehecho' then
    perform facturacion.apuntar_los_dias_de(new.nuevo_id);
  elsif tg_table_name = 'rectificacion' then
    perform facturacion.apuntar_los_dias_de(new.rectificativa_id);
  elsif tg_table_name = 'registro' then
    -- Lo normal es que Hacienda lo admita, y eso no cambia nada: solo si lo rechaza o lo anula, o si antes
    -- estaba así.
    if exists (
         select 1 from facturacion.registro r
          where r.documento_id = new.documento_id
            and lower(btrim(r.estado))
                in ('incorrecto', 'no registrado', 'factura inexistente', 'anulado')) then
      perform facturacion.apuntar_los_dias_de(new.documento_id);
    end if;
  else
    perform facturacion.apuntar_los_dias_de(new.documento_id);
  end if;
  return null;
end;
$$;

create trigger documento_cambia_su_dia after insert on facturacion.documento
  for each row when (new.origen in ('cobro', 'devolucion'))
  execute function facturacion.un_documento_cambia_su_dia();
create trigger rectificacion_cambia_su_dia after insert on facturacion.rectificacion
  for each row execute function facturacion.un_documento_cambia_su_dia();
create trigger rehecho_cambia_su_dia after insert on facturacion.rehecho
  for each row execute function facturacion.un_documento_cambia_su_dia();
create trigger anulacion_cambia_su_dia after insert on facturacion.anulacion
  for each row execute function facturacion.un_documento_cambia_su_dia();
create trigger registro_cambia_su_dia after insert on facturacion.registro
  for each row execute function facturacion.un_documento_cambia_su_dia();
create trigger envio_cambia_su_dia after insert on facturacion.envio
  for each row when (new.resultado = 'rechazado_por_datos')
  execute function facturacion.un_documento_cambia_su_dia();

-- El reloj del local: si cambia a qué hora empieza el día, sus días son otros y se hacen de nuevo.
create function estook.el_reloj_del_local_cambia_sus_dias()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  delete from estook.cifra_del_dia where local_id = new.id;
  return null;
end;
$$;
create trigger local_cambia_sus_dias after update on estook.local
  for each row
  when ((old.zona_horaria, old.hora_de_corte) is distinct from (new.zona_horaria, new.hora_de_corte))
  execute function estook.el_reloj_del_local_cambia_sus_dias();

-- Nadie de fuera las llama: solo la API, y las que son de un aviso, ni eso (las llama su tabla).
revoke all on function
  estook.apuntar_que_cambia(uuid, timestamptz),
  estook.la_cuenta_cambia_su_dia(),
  estook.lo_de_una_cuenta_cambia_su_dia(),
  estook.el_cierre_cambia_su_dia(),
  estook.los_platos_del_cierre_cambian_su_dia(),
  estook.el_reloj_del_local_cambia_sus_dias(),
  facturacion.apuntar_los_dias_de(uuid),
  facturacion.un_documento_cambia_su_dia()
  from public;
grant execute on function
  estook.apuntar_que_cambia(uuid, timestamptz),
  estook.la_cuenta_cambia_su_dia(),
  estook.lo_de_una_cuenta_cambia_su_dia(),
  estook.el_cierre_cambia_su_dia(),
  estook.los_platos_del_cierre_cambian_su_dia(),
  estook.el_reloj_del_local_cambia_sus_dias(),
  facturacion.apuntar_los_dias_de(uuid),
  facturacion.un_documento_cambia_su_dia()
  to estook_api;

-- 0169 · M29 · 2 · 3 · Lo vendido por las plataformas (decisión 0193)
--
-- Richi, 17-dic: «IMPORTANTÍSIMO», lo vendido por Uber Eats y Glovo cuenta entero, cada canal por su
-- lado, y lo que se lleva la plataforma va aparte, como gasto. Lo nuevo de la base:
--
--   1 · cada pedido aceptado guarda **su comisión y su envase**, los de Ajustes ese día, y Uber su
--       total sin IVA: cambiar la comisión no reescribe los pedidos de antes
--   2 · `lo_de_las_plataformas`: lo vendido de cada jornada y cada plataforma, con lo que se llevan.
--       Sale de los pedidos, no del cierre de caja: el arqueo no cambia (ese dinero lo cobran ellas)
--   3 · **lo vendido baja del almacén sin cobro**: la cola y lo que bajó cada plato admiten una
--       cuenta de reparto en lugar de un cobro
--   4 · el motivo de merma «Pedido cancelado» y el permiso del sistema para apuntarlo
--   5 · `cancelacion_de_reparto`: el pedido cancelado que la cocina sigue viendo hasta su «OK», y lo
--       que la caja dice que se llegó a hacer
--
-- Las tablas de las plataformas las escribe la API como el sistema, con el permiso ya mirado en cada
-- comando (como las de la 0161). **Nada se rompe sin esta migración** (lección 225): la API mira si
-- existe `lo_de_las_plataformas` antes de usar nada de esto.

-- ═══ 1 · Lo que se lleva la plataforma, en cada pedido ════════════════════════════

alter table estook.pedido_de_uber
  -- La comisión de Integraciones al aceptarlo (% sobre el total con IVA). Nula: sin comisión puesta.
  add column comision_porcentaje numeric(5, 2),
  add column comision_centimos   integer,
  -- El envase, uno por pedido (0086).
  add column envase_centimos     integer,
  -- Lo que pagó el cliente sin impuestos (`order_total.net`), si Uber lo da.
  add column sin_iva_centimos    integer,
  add constraint pedido_de_uber_comision_en_rango
    check (comision_porcentaje is null or comision_porcentaje between 0 and 100),
  add constraint pedido_de_uber_lo_que_se_lleva_no_negativo
    check (coalesce(comision_centimos, 0) >= 0 and coalesce(envase_centimos, 0) >= 0),
  add constraint pedido_de_uber_sin_iva_no_negativo
    check (sin_iva_centimos is null or sin_iva_centimos >= 0);

alter table estook.pedido_de_glovo
  add column comision_porcentaje numeric(5, 2),
  add column comision_centimos   integer,
  add column envase_centimos     integer,
  add constraint pedido_de_glovo_comision_en_rango
    check (comision_porcentaje is null or comision_porcentaje between 0 and 100),
  add constraint pedido_de_glovo_lo_que_se_lleva_no_negativo
    check (coalesce(comision_centimos, 0) >= 0 and coalesce(envase_centimos, 0) >= 0);

comment on column estook.pedido_de_uber.comision_porcentaje is
  'La comisión de Integraciones el día que se aceptó (0193): cambiarla después no reescribe este pedido.';
comment on column estook.pedido_de_glovo.comision_porcentaje is
  'La comisión de Integraciones el día que se aceptó (0193): cambiarla después no reescribe este pedido.';

-- **Los pedidos aceptados antes de hoy**, con lo de Ajustes de hoy: antes no se guardaba nada. Sin fila
-- en Ajustes, la habitual (30 %, `CANALES_DE_VENTA` del dominio), que es la que enseñaba
-- Integraciones (0185, 5.5); con la fila y sin comisión, sin comisión.
update estook.pedido_de_uber p
   set comision_porcentaje = case when c.local_id is null then 30 else c.comision_porcentaje end,
       envase_centimos     = coalesce(c.envase_centimos, 0)
  from estook.pedido_de_uber q
  left join estook.canal_de_venta_del_local c
         on c.local_id = q.local_id and c.canal = 'uber_eats'
 where p.id = q.id and p.cuenta_id is not null;

update estook.pedido_de_glovo p
   set comision_porcentaje = case when c.local_id is null then 30 else c.comision_porcentaje end,
       envase_centimos     = coalesce(c.envase_centimos, 0)
  from estook.pedido_de_glovo q
  left join estook.canal_de_venta_del_local c
         on c.local_id = q.local_id and c.canal = 'glovo'
 where p.id = q.id and p.cuenta_id is not null;

update estook.pedido_de_uber
   set comision_centimos = round(coalesce(total_centimos, 0) * coalesce(comision_porcentaje, 0) / 100)::integer
 where cuenta_id is not null;

update estook.pedido_de_glovo
   set comision_centimos = round(total_centimos * coalesce(comision_porcentaje, 0) / 100)::integer
 where cuenta_id is not null;

-- ═══ 2 · Lo vendido por las plataformas, cada jornada ═════════════════════════════
--
-- Un pedido cuenta en la jornada de su cuenta, como en `las_lineas_vendidas` (la hora en que se
-- recogió, o la de aceptarlo si sigue en marcha), y solo si su cuenta no se anuló: un pedido cancelado
-- no es una venta. La lee quien ve las ventas del local, como el cierre de caja; a los demás, nada.

create function estook.lo_de_las_plataformas(p_local uuid, p_desde date, p_hasta date)
returns table (
  jornada     date,
  plataforma  text,
  pedidos     integer,
  -- Con IVA, lo que pagó el cliente por lo que vende el local.
  vendido     integer,
  -- Sin IVA, si se sabe de todos sus pedidos (Uber lo da; Glovo no): si no, nulo.
  sin_iva     integer,
  comision    integer,
  envase      integer,
  -- Los que canceló la plataforma ese día: no cuentan en nada de lo de arriba, solo se dicen.
  cancelados  integer
)
language plpgsql
stable
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not (estook.es_el_sistema() or estook.puede_ver('dato.ventas', p_local)) then
    return;
  end if;
  return query
    -- Por la hora de llegada, con el índice (local_id, llego_en), y con margen: un pedido llega antes
    -- de abrirse su cuenta y de liberarse, y uno programado puede llegar días antes. Sin este
    -- recorte se leerían todos los pedidos del local desde siempre (un local con 200 al día, más de
    -- 70.000 al año). El día exacto lo decide después la jornada, como siempre.
    with el_local as (
      select l.zona_horaria, l.hora_de_corte,
             (p_desde::timestamp at time zone l.zona_horaria) - interval '31 days' as desde,
             (p_hasta::timestamp at time zone l.zona_horaria) + interval '3 days' as hasta
        from estook.local l where l.id = p_local
    ), pedidos as (
      select 'uber_eats'::text as plataforma, c.liberada_en, c.anulada_en, c.abierta_en,
             coalesce(u.total_centimos, 0) as total, u.sin_iva_centimos as sin_iva,
             coalesce(u.comision_centimos, 0) as comision, coalesce(u.envase_centimos, 0) as envase
        from estook.pedido_de_uber u
        join estook.cuenta c on c.id = u.cuenta_id
        join el_local el on u.llego_en >= el.desde and u.llego_en < el.hasta
       where u.local_id = p_local and c.unida_a is null
      union all
      select 'glovo', c.liberada_en, c.anulada_en, c.abierta_en,
             g.total_centimos, null::integer,
             coalesce(g.comision_centimos, 0), coalesce(g.envase_centimos, 0)
        from estook.pedido_de_glovo g
        join estook.cuenta c on c.id = g.cuenta_id
        join el_local el on g.llego_en >= el.desde and g.llego_en < el.hasta
       where g.local_id = p_local and c.unida_a is null
    ), con_jornada as (
      -- El cancelado va al día en que se canceló, como en la lista de pedidos del día.
      select p.*,
             ((coalesce(p.liberada_en, p.anulada_en, p.abierta_en) at time zone el.zona_horaria)
               - el.hora_de_corte::interval)::date as jornada
        from pedidos p, el_local el
    )
    -- Lo cancelado no cuenta: ni en los pedidos, ni en lo vendido, ni en lo que se lleva la
    -- plataforma. Solo se dice cuántos.
    select cj.jornada, cj.plataforma,
           (count(*) filter (where cj.anulada_en is null))::integer,
           coalesce(sum(cj.total) filter (where cj.anulada_en is null), 0)::integer,
           case
             when count(cj.sin_iva) filter (where cj.anulada_en is null)
                  = count(*) filter (where cj.anulada_en is null)
             then coalesce(sum(cj.sin_iva) filter (where cj.anulada_en is null), 0)::integer
           end,
           coalesce(sum(cj.comision) filter (where cj.anulada_en is null), 0)::integer,
           coalesce(sum(cj.envase) filter (where cj.anulada_en is null), 0)::integer,
           (count(*) filter (where cj.anulada_en is not null))::integer
      from con_jornada cj
     where cj.jornada between p_desde and p_hasta
     group by cj.jornada, cj.plataforma
     order by cj.jornada, cj.plataforma;
end;
$$;

comment on function estook.lo_de_las_plataformas(uuid, date, date) is
  'Lo vendido por Uber Eats y Glovo cada jornada (0193), con la comisión y el envase congelados en cada pedido. Aparte del cierre de caja: el arqueo no cambia.';

revoke all on function estook.lo_de_las_plataformas(uuid, date, date) from public;
grant execute on function estook.lo_de_las_plataformas(uuid, date, date) to estook_api;

-- ═══ 3 · Lo vendido baja sin cobro: el reparto ═══════════════════════════════════
--
-- `reparto`: al aceptar un pedido, sus platos bajan. Lleva en `partes` lo de cada línea, congelado al
-- aceptarlo: su plato de la carta, lo elegido y su parte del total (la línea de la cuenta no se toca:
-- sigue a 0 € con el total aparte, y «Lo que se vende» no cambia).
-- `reparto_cancelado`: la plataforma lo canceló. Todo lo que bajó vuelve, y lo que la caja dice que se
-- llegó a hacer sale a merma, «Pedido cancelado».

alter table estook.lo_vendido_por_bajar
  alter column cobro_id drop not null,
  add column cuenta_id uuid references estook.cuenta (id) on delete restrict;

alter table estook.lo_vendido_por_bajar
  drop constraint lo_vendido_que_conocido,
  drop constraint lo_vendido_devolucion_con_sus_partes,
  add constraint lo_vendido_que_conocido
    check (que in ('cobro', 'anulacion', 'devolucion', 'reparto', 'reparto_cancelado')),
  add constraint lo_vendido_cobro_o_reparto check (
    (que in ('reparto', 'reparto_cancelado')) = (cuenta_id is not null)
    and (que in ('reparto', 'reparto_cancelado')) = (cobro_id is null)
  ),
  add constraint lo_vendido_con_sus_partes check (
    (que in ('devolucion', 'reparto')) = (partes is not null)
    and (partes is null or jsonb_typeof(partes) = 'array')
  );

create unique index lo_vendido_un_reparto_una_vez
  on estook.lo_vendido_por_bajar (que, cuenta_id) where cuenta_id is not null;

alter table estook.linea_bajada
  alter column cobro_id drop not null,
  add column cuenta_id uuid references estook.cuenta (id) on delete restrict,
  add constraint linea_bajada_de_un_cobro_o_de_un_reparto
    check ((cobro_id is null) <> (cuenta_id is null));

create index linea_bajada_por_reparto on estook.linea_bajada (cuenta_id) where cuenta_id is not null;

-- El sistema la lee: el aviso de una plataforma llega sin nadie detrás, y al cancelar un pedido mira
-- si bajó algo (como ya lee la cola, 0125).
create policy linea_bajada_la_lee_el_sistema on estook.linea_bajada
  for select using (estook.es_el_sistema());

comment on column estook.linea_bajada.cuenta_id is
  'El pedido de una plataforma (0193), que no tiene cobro en Estook: su cuenta de reparto. Si se anula (lo canceló la plataforma), ya no es una venta.';

-- **Lo que bajó un cobro o un pedido, por índice**, como lo que anula (0055): al anular un cobro, al
-- devolver o al cancelarse un pedido se buscan sus movimientos. Sin índice se recorrían los de todos
-- los locales, que crecen con cada venta.
create index movimiento_de_un_cobro
  on estook.movimiento_de_stock ((referencia ->> 'cobro'))
  where referencia ? 'cobro';
create index movimiento_de_un_reparto
  on estook.movimiento_de_stock ((referencia ->> 'reparto'))
  where referencia ? 'reparto';

-- ═══ 4 · «Pedido cancelado», un motivo de merma ═══════════════════════════════════
--
-- En la partida de pérdida (`partida_de_la_merma` cae en el `else`): se hizo y no se vendió. Postgres
-- no deja usar un valor nuevo en la misma transacción que lo crea: por eso el permiso lo compara como
-- texto.
alter type estook.motivo_de_merma add value if not exists 'pedido_cancelado' after 'cambio_del_cliente';

-- Lo que la caja dice que se hizo lo apunta el sistema: nada para el servicio porque quien lo guarda
-- no lleve las mermas (como el cobro, que resta sin llevar Almacén).
create policy movimiento_merma_de_un_pedido_cancelado on estook.movimiento_de_stock
  for insert with check (
    tipo = 'merma' and motivo_de_merma::text = 'pedido_cancelado' and estook.es_el_sistema()
  );

-- ═══ 5 · El pedido cancelado ══════════════════════════════════════════════════════

create table estook.cancelacion_de_reparto (
  cuenta_id     uuid         primary key references estook.cuenta (id) on delete cascade,
  local_id      uuid         not null references estook.local (id) on delete cascade,
  plataforma    text         not null,
  codigo        text         not null,
  cancelada_en  timestamptz  not null default now(),
  -- La cocina pulsó «OK, visto»: hasta entonces la comanda sigue en su sitio, en rojo.
  vista_en      timestamptz,
  -- Si hay algo que decidir: algún plato del pedido bajó del almacén. Si no, no hay hoja.
  pregunta      boolean      not null default false,
  -- Lo que se llegó a hacer: las líneas «Hecho», que van a merma. Lo demás vuelve.
  hechas        jsonb,
  guardada_en   timestamptz,
  guardada_por  uuid         references estook.persona (id) on delete set null,
  -- La guardó sola el cierre del día, tal como estaba marcada: nadie la había guardado.
  sola          boolean      not null default false,
  -- Lo que costó lo que se llegó a hacer, al coste medio del almacén: lo apunta la merma al bajar.
  -- Nulo mientras no se ha bajado; 0 si no se hizo nada. Para la lista de pedidos del día.
  merma_centimos integer,

  constraint cancelacion_plataforma_conocida check (plataforma in ('uber_eats', 'glovo')),
  constraint cancelacion_codigo_corto check (char_length(codigo) between 1 and 40),
  constraint cancelacion_hechas_es_lista check (hechas is null or jsonb_typeof(hechas) = 'array'),
  constraint cancelacion_guardada_con_lo_hecho check ((guardada_en is null) = (hechas is null)),
  constraint cancelacion_merma_positiva check (merma_centimos is null or merma_centimos >= 0)
);

comment on table estook.cancelacion_de_reparto is
  'El pedido de una plataforma cancelado después de aceptarlo (0193): la cocina lo ve en rojo hasta su «OK», y la caja dice qué se llegó a hacer (a merma) y qué no (vuelve al almacén). Si nadie lo dice, se guarda solo al cerrar el día, como estaba marcado.';

create index cancelacion_por_guardar on estook.cancelacion_de_reparto (local_id)
  where guardada_en is null;

alter table estook.cancelacion_de_reparto enable row level security;

-- La ven quien lleva el servicio y la pantalla de la cocina del local; la escribe el sistema.
create policy cancelacion_de_reparto_lectura on estook.cancelacion_de_reparto
  for select using (estook.lleva_el_servicio(local_id) or estook.es_el_sistema());
create policy cancelacion_de_reparto_del_sistema on estook.cancelacion_de_reparto
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on estook.cancelacion_de_reparto from public;
grant select, insert, update on estook.cancelacion_de_reparto to estook_api;

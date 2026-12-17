-- Deshace la 0169: los pedidos dejan de guardar su comisión, se quita lo de las plataformas, la cola y
-- lo que bajó vuelven a ser solo de cobros, y se quita la tabla del pedido cancelado.
--
-- **No se pierde nada sin avisar**: si ya bajó algún pedido de una plataforma, o se apuntó alguna merma
-- «Pedido cancelado», esta reversión **para**. Postgres no sabe quitar un valor de un tipo enumerado:
-- `pedido_cancelado` se queda en `estook.motivo_de_merma`, sin usar.

do $$
begin
  if exists (select 1 from estook.linea_bajada where cuenta_id is not null)
     or exists (select 1 from estook.lo_vendido_por_bajar where cuenta_id is not null) then
    raise exception 'Ya ha bajado del almacén algún pedido de Uber Eats o de Glovo. Revertir la 0169 lo dejaría sin su venta. Míralo antes.'
      using errcode = '23514';
  end if;
  if exists (select 1 from estook.movimiento_de_stock where motivo_de_merma::text = 'pedido_cancelado') then
    raise exception 'Hay mermas apuntadas como «Pedido cancelado». Revertir la 0169 las dejaría sin motivo que se entienda. Míralas antes.'
      using errcode = '23514';
  end if;
end;
$$;

-- ═══ 5 · El pedido cancelado ══════════════════════════════════════════════════════
drop table estook.cancelacion_de_reparto;

-- ═══ 4 · El permiso de la merma del pedido cancelado ══════════════════════════════
drop policy movimiento_merma_de_un_pedido_cancelado on estook.movimiento_de_stock;

-- ═══ 3 · Lo vendido baja sin cobro ═══════════════════════════════════════════════
drop index estook.movimiento_de_un_reparto;
drop index estook.movimiento_de_un_cobro;
drop policy linea_bajada_la_lee_el_sistema on estook.linea_bajada;
drop index estook.linea_bajada_por_reparto;
alter table estook.linea_bajada
  drop constraint linea_bajada_de_un_cobro_o_de_un_reparto,
  drop column cuenta_id,
  alter column cobro_id set not null;

drop index estook.lo_vendido_un_reparto_una_vez;
alter table estook.lo_vendido_por_bajar
  drop constraint lo_vendido_con_sus_partes,
  drop constraint lo_vendido_cobro_o_reparto,
  drop constraint lo_vendido_que_conocido,
  drop column cuenta_id,
  alter column cobro_id set not null,
  add constraint lo_vendido_que_conocido check (que in ('cobro', 'anulacion', 'devolucion')),
  add constraint lo_vendido_devolucion_con_sus_partes check (
    (que = 'devolucion') = (partes is not null) and (partes is null or jsonb_typeof(partes) = 'array')
  );

-- ═══ 2 · Lo de las plataformas ═══════════════════════════════════════════════════
drop function estook.lo_de_las_plataformas(uuid, date, date);

-- ═══ 1 · Lo que se lleva la plataforma ═══════════════════════════════════════════
alter table estook.pedido_de_glovo
  drop constraint pedido_de_glovo_lo_que_se_lleva_no_negativo,
  drop constraint pedido_de_glovo_comision_en_rango,
  drop column envase_centimos,
  drop column comision_centimos,
  drop column comision_porcentaje;

alter table estook.pedido_de_uber
  drop constraint pedido_de_uber_sin_iva_no_negativo,
  drop constraint pedido_de_uber_lo_que_se_lleva_no_negativo,
  drop constraint pedido_de_uber_comision_en_rango,
  drop column sin_iva_centimos,
  drop column envase_centimos,
  drop column comision_centimos,
  drop column comision_porcentaje;

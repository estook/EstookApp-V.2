-- 0178 · «¿Ya estaba hecho?», al quitar un plato y al anular una mesa (decisión 0199, apartado 27, A)
--
-- El almacén baja al cobrar (0149). Lo que se cocinó y no se cobró seguía constando: al quitar un plato
-- ya mandado o anular una mesa no se apuntaba nada. Ahora el TPV dice cuánto estaba hecho, y lo hecho
-- va a merma con su motivo propio.

-- ═══ El motivo de merma nuevo ═════════════════════════════════════════════════
--
-- En la partida de **pérdida** (`partida_de_la_merma` cae en el `else`): se hizo y no se cobró. Postgres
-- no deja usar un valor nuevo en la misma transacción que lo crea: por eso el permiso lo compara como
-- texto (como la 0169).
alter type estook.motivo_de_merma add value if not exists 'hecho_y_no_cobrado' after 'cambio_del_cliente';

-- ═══ Quién lo apunta ══════════════════════════════════════════════════════════
--
-- El sistema, como lo vendido (0121) y el pedido cancelado (0169): quien quita un plato no tiene por qué
-- llevar las mermas, y lo que se gastó se gastó igual. Con la persona que lo quitó puesta en su línea.
-- También el cambio de un plato ya hecho (0132), que hasta hoy no se apuntaba si no podía.
create policy movimiento_merma_de_lo_hecho on estook.movimiento_de_stock
  for insert with check (
    tipo = 'merma'
    and motivo_de_merma::text in ('hecho_y_no_cobrado', 'cambio_del_cliente')
    and estook.es_el_sistema()
  );

comment on policy movimiento_merma_de_lo_hecho on estook.movimiento_de_stock is
  'Lo cocinado y no cobrado (al quitar, cambiar o anular) lo apunta el sistema: quien lo quita no tiene por qué llevar las mermas (0199).';

-- ═══ Cuántas estaban hechas ═══════════════════════════════════════════════════

alter table estook.linea_de_cuenta
  add column hechas integer,
  add constraint linea_hechas_de_las_que_hay check (hechas is null or hechas between 0 and cantidad);

comment on column estook.linea_de_cuenta.hechas is
  'De un plato quitado, cambiado o de una mesa anulada: cuántas unidades estaban hechas y han ido a merma. Nulo: no se preguntó (0199).';

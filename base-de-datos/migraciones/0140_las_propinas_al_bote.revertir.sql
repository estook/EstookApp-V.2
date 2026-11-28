-- Deshace la 0140: las propinas vuelven a contar todas en el cajón.
--
-- **Para si ya se ha usado**: con propinas que fueron al bote, deshacerla las metería en el cajón y
-- cambiaría lo que debería haber de esos días. Se mira antes y no se toca nada.

do $$
begin
  if exists (select 1 from estook.movimiento_de_caja where al_bote)
     or exists (select 1 from estook.turno_de_caja where coalesce(propinas_al_bote, 0) > 0) then
    raise exception 'Ya hay propinas al bote: revertir la 0140 cambiaría el Z de esos días. Míralo antes.'
      using errcode = '23514';
  end if;
end;
$$;

-- ═══ 3 · Lo que se congela en el Z ═════════════════════════════════════════════

alter table estook.turno_de_caja
  drop constraint turno_propinas_al_bote_en_rango,
  drop column propinas_al_bote;

comment on column estook.turno_de_caja.propinas is null;

-- ═══ 2 · A dónde fue cada propina ══════════════════════════════════════════════

alter table estook.movimiento_de_caja
  drop constraint movimiento_al_bote_solo_propina,
  drop column al_bote;

-- ═══ 1 · El ajuste, y lo que quedó sin usar ════════════════════════════════════

alter table estook.ajustes_del_tpv
  drop column propinas_en_el_cajon;

comment on column estook.ajustes_del_tpv.propina_al_cobrar is null;
comment on column estook.ajustes_del_tpv.repartir_propinas is null;
comment on table estook.reparto_de_propinas is
  'E5 (0152): cómo se repartieron las propinas en efectivo de una caja al cerrarla, a partes iguales entre los que habían fichado. Estook no da el dinero: lo apunta para el Z. Solo se añade.';

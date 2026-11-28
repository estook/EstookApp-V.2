-- 0140 · Las propinas, al bote (Richi, 27-nov; la Auditoría 3, con la maqueta de Ajustes del TPV · 0154)
--
-- Cómo lo quiere Richi: al cobrar en efectivo, «Han dejado propina», con **todo el cambio o una
-- cantidad**. Lo normal en un bar es que la propina vaya **a un bote aparte**, así que de fábrica la caja
-- **no la cuenta**: al cerrar espera el dinero sin las propinas. Quien las deja en el cajón enciende «Las
-- propinas se quedan en el cajón», y entonces sí las cuenta, como hasta ahora. **El reparto entre los
-- que han fichado, fuera del todo.**
--
--   · un ajuste: `propinas_en_el_cajon`, apagado de fábrica
--   · cada propina dice a dónde fue (`al_bote`), porque el ajuste puede cambiar a mitad del día y el Z de
--     ese día no puede cambiar con él
--   · el Z guarda las dos: las del cajón (`propinas`, suman en lo que debería haber) y las del bote
--     (`propinas_al_bote`, solo para que se vean)
--
-- **Lo que se va, se queda sin usar y se borra en una migración de después** (lección 276): la API de
-- antes lee `propina_al_cobrar`, `repartir_propinas`, `reparto_de_propinas` y `fichados_del_dia` hasta
-- que se despliega la nueva. Borrarlos aquí tiraría la caja en ese rato. En producción no había ni un
-- reparto ni una propina el 28-nov (leído antes de escribir esto).

-- ═══ 1 · El ajuste ═════════════════════════════════════════════════════════════

alter table estook.ajustes_del_tpv
  add column propinas_en_el_cajon  boolean  not null default false;

comment on column estook.ajustes_del_tpv.propinas_en_el_cajon is
  '0140: encendido, las propinas en efectivo se quedan en el cajón y la caja las cuenta; apagado (de fábrica), van a un bote aparte y la caja no las cuenta.';
comment on column estook.ajustes_del_tpv.propina_al_cobrar is
  'Sin usar desde la 0140 («Han dejado propina» sale siempre). Se borra en una migración de después.';
comment on column estook.ajustes_del_tpv.repartir_propinas is
  'Sin usar desde la 0140 (fuera el reparto). Se borra en una migración de después.';
comment on table estook.reparto_de_propinas is
  'E5 (0152). Sin usar desde la 0140 (fuera el reparto): no se escribe ni se lee. Se borra en una migración de después.';

-- ═══ 2 · A dónde fue cada propina ══════════════════════════════════════════════

alter table estook.movimiento_de_caja
  add column al_bote  boolean  not null default false,
  add constraint movimiento_al_bote_solo_propina check (not al_bote or tipo = 'propina');

comment on column estook.movimiento_de_caja.al_bote is
  '0140: la propina fue al bote y no está en el cajón; no suma en lo que debería haber. Solo en las propinas.';

-- ═══ 3 · Lo que se congela en el Z ═════════════════════════════════════════════

alter table estook.turno_de_caja
  add column propinas_al_bote  integer,
  add constraint turno_propinas_al_bote_en_rango
    check (propinas_al_bote is null or propinas_al_bote between 0 and 10000000);

comment on column estook.turno_de_caja.propinas is
  'Las propinas que se quedaron en el cajón al cerrar: suman en lo que debería haber (0152; desde la 0140, solo las del cajón).';
comment on column estook.turno_de_caja.propinas_al_bote is
  '0140: las propinas que fueron al bote ese turno, para el Z. No suman en lo que debería haber.';

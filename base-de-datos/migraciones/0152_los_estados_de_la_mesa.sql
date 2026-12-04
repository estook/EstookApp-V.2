-- 0152 · El rediseño del TPV de cristal · 2 · Los estados de la mesa (decisión 0163)
--
-- Richi, 4-dic: siete estados con su color y su icono, los pases P1, P2, P3… y el postre aparte.
-- La base cambia en tres cosas:
--
--   1. **El postre es el pase 9.** Era el 4, y ahora el botón de «Extra» es P3, y al mandarlo P4,
--      P5…: el 4 ya no puede ser el postre. Se cambia en las cuentas abiertas; las cerradas se
--      quedan como estaban (ya no se sirve nada de ellas).
--   2. **El aviso de «Marchar» se puede apagar**: sin minutos (nulo), la mesa sigue en «P1 listo»
--      hasta que el camarero marcha el siguiente.
--   3. **Los minutos de la campana**: lo que la cocina acaba de sacar lleva una campanita en la mesa
--      del plano estos minutos (3 de fábrica). Van en Ajustes del TPV › Colores, como «Marchar».

-- ── 1 · El postre, al pase 9, en las cuentas abiertas ────────────────────────────
-- Solo donde el 9 está libre (lo estará siempre: antes ningún pase llegaba ahí desde la sala).

update estook.pase p
   set numero = 9
  from estook.cuenta c
 where c.id = p.cuenta_id
   and c.liberada_en is null and c.anulada_en is null
   and p.numero = 4
   and not exists (select 1 from estook.pase n where n.cuenta_id = p.cuenta_id and n.numero = 9);

update estook.linea_de_cuenta l
   set pase = 9
  from estook.cuenta c
 where c.id = l.cuenta_id
   and c.liberada_en is null and c.anulada_en is null
   and l.pase = 4
   and not exists (
     select 1 from estook.linea_de_cuenta n where n.cuenta_id = l.cuenta_id and n.pase = 9
   );

-- ── 2 · «Marchar», que se puede apagar ──────────────────────────────────────────

alter table estook.ajustes_del_tpv
  alter column minutos_para_marchar drop not null;

comment on column estook.ajustes_del_tpv.minutos_para_marchar is
  'A los cuántos minutos de salir entero un pase avisa la sala de marchar el siguiente (0162). 0, al momento; nulo, no avisa (0163).';

-- ── 3 · Los minutos de la campana ───────────────────────────────────────────────

alter table estook.ajustes_del_tpv
  add column minutos_de_la_campana smallint not null default 3,
  add constraint ajustes_minutos_de_la_campana_razonables
    check (minutos_de_la_campana between 1 and 30);

comment on column estook.ajustes_del_tpv.minutos_de_la_campana is
  'Cuántos minutos lleva la mesa del plano la campanita de lo que la cocina acaba de sacar (0163).';

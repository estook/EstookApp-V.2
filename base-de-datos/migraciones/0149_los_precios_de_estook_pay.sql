-- 0149 · Estook Pay · 1 · Los precios nuevos (decisión 0160)
--
-- Richi, 2-dic-2026: **Esencial 39 €, Pro 69 € y Pay 79 €** por local y mes, más IVA, y la
-- Pausa a 9 €. **Cadena deja de ser un plan**: desde tres locales, cada uno paga un 5 % menos,
-- en cualquier plan. Los importes viven en `@estook/dominio` y en Stripe; aquí solo cambian los
-- nombres de plan que acepta la base.
--
--   A · el plan nuevo, `pay`, y fuera `cadena`, en el plan y en el plan al que se vuelve de la
--       Pausa
--   B · **lo que era Cadena pasa a Pro**, que es lo que era: «todo lo de Pro para grupos». Solo
--       hay pagos de prueba; el precio de Stripe que tengan lo cambia la API la próxima vez que
--       cambien su plan o sus locales, y mientras se lee como Pro (`delNombreDelPrecio`)

-- ═══════════════════════════════════════════════════════════════════════════
-- B · Lo que era Cadena, a Pro (antes de cambiar las reglas)
-- ═══════════════════════════════════════════════════════════════════════════

update estook.suscripcion set plan = 'pro' where plan = 'cadena';
update estook.suscripcion set vuelve_a_plan = 'pro' where vuelve_a_plan = 'cadena';

-- ═══════════════════════════════════════════════════════════════════════════
-- A · Los planes que acepta la base
-- ═══════════════════════════════════════════════════════════════════════════

alter table estook.suscripcion
  drop constraint suscripcion_plan_conocido,
  add constraint suscripcion_plan_conocido
    check (plan is null or plan in ('esencial', 'pro', 'pay', 'pausa')),
  drop constraint suscripcion_vuelve_a_plan_conocido,
  add constraint suscripcion_vuelve_a_plan_conocido
    check (vuelve_a_plan is null or vuelve_a_plan in ('esencial', 'pro', 'pay'));

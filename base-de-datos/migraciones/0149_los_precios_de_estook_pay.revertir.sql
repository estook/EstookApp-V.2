-- Deshace la 0149. Lo que era Pay vuelve a Pro (Pay no existía), y Cadena vuelve a aceptarse; lo
-- que era Cadena y pasó a Pro se queda en Pro: no se sabe cuál era.

update estook.suscripcion set plan = 'pro' where plan = 'pay';
update estook.suscripcion set vuelve_a_plan = 'pro' where vuelve_a_plan = 'pay';

alter table estook.suscripcion
  drop constraint suscripcion_plan_conocido,
  add constraint suscripcion_plan_conocido
    check (plan is null or plan in ('esencial', 'pro', 'cadena', 'pausa')),
  drop constraint suscripcion_vuelve_a_plan_conocido,
  add constraint suscripcion_vuelve_a_plan_conocido
    check (vuelve_a_plan is null or vuelve_a_plan in ('esencial', 'pro', 'cadena'));

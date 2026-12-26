import { DIAS_HACIA_ATRAS, hayCifrasGuardadas, ponerAlDiaLasCifras } from './cifras-del-dia.ts';
import type { Contexto } from './contrato.ts';
import { hayGeneroGuardado, ponerAlDiaElGenero } from './genero-del-dia.ts';
import { aparte, comoSiFuera } from './lo-que-avisa-el-reloj.ts';

/** Lo que se le deja de cada latido, que tiene más cosas que hacer. */
const SEGUNDOS_POR_LATIDO = 12;
const SEGUNDOS_DEL_GENERO = 6;
const LOCALES_POR_LATIDO = 300;

/**
 * **Las cifras de los días ya cerrados, hechas antes de que nadie las pida** (0225). Lo llama el reloj cada
 * hora: los locales con algo pendiente, como lo haría alguien que ve sus ventas. Lo que no dé tiempo, a la
 * hora siguiente; y si alguien lo mira antes, se hace entonces.
 */
export async function guardarLasCifrasDeCadaDia(
  contexto: Contexto,
  segundos: number = SEGUNDOS_POR_LATIDO,
): Promise<number> {
  if (!(await hayCifrasGuardadas(contexto))) return 0;
  const locales = await contexto.sql<
    { id: string; organizacion_id: string; nombre: string; persona_id: string }[]
  >`
    select l.id::text as id, l.organizacion_id::text as organizacion_id, l.nombre,
           q.persona_id::text as persona_id
      from estook.local l
     cross join lateral (
       -- El sistema no lee los puestos de nadie: quién ve las ventas lo dice la base, como en los avisos.
       select r.persona_id from estook.quien_recibe(l.id, array['dato.ventas']) r limit 1
     ) q
     where l.activo and not l.es_ejemplo
       -- Lo que le falta a cada uno, por su índice. El día de hoy no cuenta: se hace al mirarlo.
       and (exists (select 1 from estook.dia_cambiado x
                     where x.local_id = l.id and x.dia < current_date)
            or coalesce((select max(c.dia) from estook.cifra_del_dia c where c.local_id = l.id),
                        '-infinity') < current_date - 1
            or (select min(c.dia) from estook.cifra_del_dia c where c.local_id = l.id)
                 > greatest(l.creado_en::date, current_date - ${DIAS_HACIA_ATRAS}::int))
     order by random()
     limit ${LOCALES_POR_LATIDO}
  `;
  const hasta = performance.now() + segundos * 1000;
  const quedaTiempo = () => performance.now() < hasta;
  let hechos = 0;
  for (const local of locales) {
    if (!quedaTiempo()) break;
    hechos +=
      (await aparte(contexto, `guardar las cifras de ${local.nombre}`, (c) =>
        comoSiFuera(
          c,
          { personaId: local.persona_id, organizacionId: local.organizacion_id, localId: local.id },
          (suyo) => ponerAlDiaLasCifras(suyo, local.id, quedaTiempo),
        ),
      )) ?? 0;
  }
  return hechos;
}

/**
 * **El género de los días ya cerrados** (0230), igual que las ventas y con lo que quede de tiempo. Lo suma
 * alguien que ve los precios de compra de ese local.
 */
export async function guardarElGeneroDeCadaDia(
  contexto: Contexto,
  segundos: number = SEGUNDOS_DEL_GENERO,
): Promise<number> {
  if (!(await hayGeneroGuardado(contexto))) return 0;
  const locales = await contexto.sql<
    { id: string; organizacion_id: string; nombre: string; persona_id: string }[]
  >`
    select l.id::text as id, l.organizacion_id::text as organizacion_id, l.nombre,
           q.persona_id::text as persona_id
      from estook.local l
     cross join lateral (
       select r.persona_id
         from estook.quien_recibe(l.id, array['dato.precio_de_compra']) r limit 1
     ) q
     where l.activo and not l.es_ejemplo
       and (exists (select 1 from estook.genero_cambiado x
                     where x.local_id = l.id and x.dia < current_date)
            or coalesce((select max(g.dia) from estook.genero_del_dia g where g.local_id = l.id),
                        '-infinity') < current_date - 1
            or (select min(g.dia) from estook.genero_del_dia g where g.local_id = l.id)
                 > greatest(l.creado_en::date, current_date - ${DIAS_HACIA_ATRAS}::int))
     order by random()
     limit ${LOCALES_POR_LATIDO}
  `;
  const hasta = performance.now() + segundos * 1000;
  const quedaTiempo = () => performance.now() < hasta;
  let hechos = 0;
  for (const local of locales) {
    if (!quedaTiempo()) break;
    hechos +=
      (await aparte(contexto, `guardar el género de ${local.nombre}`, (c) =>
        comoSiFuera(
          c,
          { personaId: local.persona_id, organizacionId: local.organizacion_id, localId: local.id },
          (suyo) => ponerAlDiaElGenero(suyo, local.id, quedaTiempo),
        ),
      )) ?? 0;
  }
  return hechos;
}

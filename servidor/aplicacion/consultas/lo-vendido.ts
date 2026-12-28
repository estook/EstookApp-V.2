import { z } from 'zod';
import { jornadaDe, masDias, type FechaOperativa } from '@estook/dominio';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { elRelojYElFisco } from '../desviacion.ts';

/**
 * Escandallos › Resumen (M20 · 1, decisión 0149): los platos cobrados esta semana que no tienen escandallo y
 * siguen sin tenerlo. Sin un euro: lo lee también la cocina. Sale de `linea_bajada`, que es lo cobrado
 * congelado. Lo vendido plato a plato, en Negocio › Platos (`los_platos`, 0242).
 */

function elLocal(contexto: Contexto): string {
  const localId = contexto.sesion?.localId;
  if (!localId) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Hay que estar dentro de un local para ver lo que vende. Elige uno primero.',
    });
  }
  return localId;
}

export interface VendidosSinEscandallo {
  readonly desde: FechaOperativa;
  readonly platos: readonly {
    readonly platoId: string;
    readonly nombre: string;
    readonly uds: number;
  }[];
  /** Las unidades de todos, juntas: «14 ventas». */
  readonly uds: number;
}

/** Los días que mira «Vendidos sin escandallo»: la semana. */
const DIAS_SIN_ESCANDALLO = 7;

export const vendidosSinEscandallo = consulta<Record<string, never>, VendidosSinEscandallo>({
  nombre: 'vendidos_sin_escandallo',
  noEnGestion: true,
  entrada: z.object({}).strict(),
  exige: 'app.escandallos',

  async ejecutar(contexto) {
    const localId = elLocal(contexto);
    const local = await elRelojYElFisco(contexto, localId);
    const hoy = jornadaDe(contexto.ahora, local.zonaHoraria, local.corte);
    const desde = masDias(hoy, -(DIAS_SIN_ESCANDALLO - 1));
    // Los que **siguen** sin escandallo: el que ya se creó deja de salir, aunque lo de antes no restara.
    const filas = await contexto.sql<{ plato_id: string; nombre: string; uds: number }[]>`
      select b.plato_id::text as plato_id, p.nombre, sum(b.cantidad)::integer as uds
        from estook.linea_bajada b
        join estook.plato p on p.id = b.plato_id
       where b.local_id = ${localId}::uuid
         and b.estado = 'sin_escandallo'
         and b.jornada between ${desde}::date and ${hoy}::date
         and not exists (
           select 1 from estook.receta r
            join estook.linea_de_receta l on l.receta_id = r.id
           where r.plato_id = b.plato_id
         )
       group by b.plato_id, p.nombre
       order by sum(b.cantidad) desc, p.nombre
    `;
    return {
      desde,
      platos: filas.map((f) => ({ platoId: f.plato_id, nombre: f.nombre, uds: f.uds })),
      uds: filas.reduce((s, f) => s + f.uds, 0),
    };
  },
});

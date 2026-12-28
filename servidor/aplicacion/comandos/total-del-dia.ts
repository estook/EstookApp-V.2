import { loDeCadaDia } from '../cifras-del-dia.ts';
import { z } from 'zod';
import { fechaOperativa, esDeGestion, jornadaDe, masDias } from '@estook/dominio';
import { elLocalDeLaSesion, laOrganizacionDeLaSesion } from '../alta.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { elRelojYElFisco } from '../desviacion.ts';
import { laSuscripcionDe, paraElDominio } from '../pago.ts';
import { guardarElCierre, reabrirElCierre } from './cierre.ts';

/**
 * **El total del día** (0231), del plan de gestión: a mano o con la foto del cierre, uno o varios días a la vez.
 *
 * Es el cierre de caja de siempre (migración 0029), así que no hay dos sitios donde mirar lo vendido. Se corrige sin
 * pasos de más: escribirlo otra vez lo cambia, y queda quién puso cada cifra, cuál había y cuándo.
 */

const centimos = z.number().int().min(0).max(1_000_000_000);

const unDia = z
  .object({
    fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha se escribe así: 2026-09-30.'),
    /** Con IVA, como lo dice la caja. */
    total_centimos: centimos,
    no_se_abrio: z.boolean().optional(),
    efectivo_centimos: centimos.nullable().optional(),
    tarjeta_centimos: centimos.nullable().optional(),
    otros_centimos: centimos.nullable().optional(),
    tickets: z.number().int().min(0).max(100_000).nullable().optional(),
    origen: z.enum(['a_mano', 'foto']).optional(),
  })
  .strict()
  .refine((d) => (d.no_se_abrio === true) === (d.total_centimos === 0), {
    message: 'Escribe lo que se vendió, o marca que no se abrió.',
  });

export const entradaPonerLosTotales = z.object({ dias: z.array(unDia).min(1).max(31) }).strict();

type EntradaPonerLosTotales = z.infer<typeof entradaPonerLosTotales>;

/** Cuánto hacia atrás se puede poner: el año, para quien quiera traer sus totales de antes. */
const DIAS_HACIA_ATRAS = 366;

export const ponerLosTotales = comando<
  EntradaPonerLosTotales,
  { readonly dias: readonly { readonly fecha: string; readonly corregido: boolean }[] }
>({
  nombre: 'poner_los_totales',
  entrada: entradaPonerLosTotales,
  exige: 'dato.ventas',

  async ejecutar(contexto, entrada) {
    if (!contexto.personaId) throw new FalloDeAplicacion('sin_sesion');
    const localId = elLocalDeLaSesion(contexto);
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    await soloEnGestion(contexto, organizacionId);

    const local = await elRelojYElFisco(contexto, localId);
    const hoy = jornadaDe(contexto.ahora, local.zonaHoraria, local.corte);
    const masAntiguo = masDias(hoy, -DIAS_HACIA_ATRAS);
    const dias = [...entrada.dias].sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
    if (dias.some((d) => d.fecha > hoy || d.fecha < masAntiguo)) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['fecha'],
        porque: 'Se puede poner el total de hoy y de cualquier día del último año.',
      });
    }

    // Los días que cobró Estook TPV, antes de dejar Pro, se hayan cerrado o no.
    const primero = dias[0]?.fecha ?? hoy;
    const ultimo = dias.at(-1)?.fecha ?? hoy;
    const conVentas = new Set<string>(
      (
        (
          await loDeCadaDia(contexto, [localId], fechaOperativa(primero), fechaOperativa(ultimo))
        ).get(localId) ?? []
      )
        .filter((d) => d.lineas > 0)
        .map((d) => d.dia),
    );

    const hechos = [];
    for (const { fecha, no_se_abrio: noSeAbrio, ...lo } of dias) {
      const [habia] = await contexto.sql<
        { id: string; estado: string; origen: string; total: string; no_se_abrio: boolean }[]
      >`
        select id::text as id, estado, origen, total_centimos::text as total, no_se_abrio
          from estook.cierre_de_caja
         where local_id = ${localId}::uuid and fecha_operativa = ${fecha}::date
         for update
      `;
      if (habia?.origen === 'tpv' || conVentas.has(fecha)) {
        throw new FalloDeAplicacion('ya_hecho', {
          porque: 'Ese día ya tiene las ventas de Estook TPV, y no se suman dos veces.',
        });
      }
      const igual =
        habia?.estado === 'cerrada' &&
        Number(habia.total) === lo.total_centimos &&
        habia.no_se_abrio === (noSeAbrio === true);
      // Guardar dos veces lo mismo no es corregir: se queda quién lo puso la primera vez.
      if (igual) {
        hechos.push({ fecha, corregido: false });
        continue;
      }
      if (habia?.estado === 'cerrada') {
        const antes = habia.no_se_abrio
          ? 'no se abrió'
          : `${(Number(habia.total) / 100).toFixed(2).replace('.', ',')} €`;
        await reabrirElCierre(contexto, localId, organizacionId, habia.id, {
          fecha,
          motivo: `Total corregido. Antes: ${antes}`,
        });
      }
      await guardarElCierre(contexto, localId, organizacionId, fecha, lo, habia !== undefined);
      if (noSeAbrio === true) {
        await contexto.sql`
          update estook.cierre_de_caja set no_se_abrio = true
           where local_id = ${localId}::uuid and fecha_operativa = ${fecha}::date
        `;
      }
      hechos.push({ fecha, corregido: habia !== undefined });
    }
    return { dias: hechos };
  },
});

/** En los demás planes las ventas entran por la caja, y su día se cierra en Servicio. */
async function soloEnGestion(contexto: Contexto, organizacionId: string): Promise<void> {
  const fila = await laSuscripcionDe(contexto, organizacionId);
  if (fila === null || !esDeGestion(paraElDominio(fila))) {
    throw new FalloDeAplicacion('ya_hecho', {
      porque: 'Con tu plan, el día se cierra en Servicio › Cierres de caja.',
    });
  }
}

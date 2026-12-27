import { z } from 'zod';
import {
  diasEntre,
  fechaEnElLocal,
  fechaOperativa,
  queMirarHoy,
  type CosaQueMirar,
  type LoQueSeSabeParaMirar,
} from '@estook/dominio';
import { elLocalDeLaSesion } from '../alta.ts';
import { consulta, type Contexto } from '../contrato.ts';
import { elRelojYElFisco } from '../desviacion.ts';
import { elLibroDelLocal, loDeLaCuenta, type ElLibro } from '../escandallos.ts';
import { loQuePuede } from '../lo-que-puede.ts';
import { loQueHaCambiado } from './escandallos.ts';
import { compararPrecios } from './precios-de-compra.ts';

/**
 * **Qué mirar hoy**, del Panel del plan de gestión (0232): los precios que han subido, el plato que ha
 * empezado a dejar menos y cuánto hace que no se cuenta. No cuenta nada por su cuenta: pregunta a Precios, a
 * Escandallos y al Inventario, y el dominio decide si se dice. Cada cosa, solo a quien la puede ver.
 */

/** Frente a hace cuántos días: los mismos que Precios. */
const DIAS = 30;

export const queMirarHoyConsulta = consulta<
  Record<string, never>,
  { readonly cosas: readonly CosaQueMirar[] }
>({
  nombre: 'que_mirar_hoy',
  entrada: z.object({}).strict(),

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    const puede = await loQuePuede(contexto, localId, [
      'dato.precio_de_compra',
      'accion.enviar_pedidos',
      'app.escandallos',
      'dato.coste_de_plato',
      'accion.cerrar_recuento',
    ]);
    const vePrecios = puede.verTodos(['dato.precio_de_compra', 'accion.enviar_pedidos']);
    const vePlatos = puede.verTodos(['app.escandallos', 'dato.coste_de_plato']);
    const { zonaHoraria } = await elRelojYElFisco(contexto, localId);

    const libro = vePrecios || vePlatos ? await elLibroDelLocal(contexto, localId, vePlatos) : null;
    return {
      cosas: queMirarHoy({
        precios: vePrecios && libro !== null ? await losQueSuben(contexto, libro) : null,
        plato:
          vePlatos && libro !== null
            ? await elQueDejaMenos(contexto, localId, libro, zonaHoraria)
            : null,
        diasSinContar: puede.ver('accion.cerrar_recuento')
          ? await losDiasSinContar(contexto, localId, zonaHoraria)
          : null,
      }),
    };
  },
});

async function losQueSuben(
  contexto: Contexto,
  libro: ElLibro,
): Promise<LoQueSeSabeParaMirar['precios']> {
  const { suben } = await compararPrecios.ejecutar(contexto, {});
  const primero = suben[0];
  if (primero === undefined) return null;
  return {
    cuantos: new Set(suben.map((s) => s.productoId)).size,
    producto: primero.producto,
    dePrecioAPrecio: primero.dePrecioAPrecio,
    platos: cuantosPlatosLoLlevan(libro, primero.productoId),
  };
}

/** Los platos con ese producto, también dentro de una elaboración: el pulpo de la salsa cuenta. */
export function cuantosPlatosLoLlevan(
  libro: Pick<ElLibro, 'recetaDelPlato' | 'recetaDeLaElaboracion'>,
  productoId: string,
): number {
  const loLleva = (
    lineas: readonly {
      readonly productoId: string | null;
      readonly elaboracionId: string | null;
    }[],
    vistas: ReadonlySet<string>,
  ): boolean =>
    lineas.some((l) => {
      if (l.productoId === productoId) return true;
      if (l.elaboracionId === null || vistas.has(l.elaboracionId)) return false;
      const suya = libro.recetaDeLaElaboracion.get(l.elaboracionId);
      return suya !== undefined && loLleva(suya.lineas, new Set([...vistas, l.elaboracionId]));
    });
  return [...libro.recetaDelPlato.values()].filter((r) => loLleva(r.lineas, new Set())).length;
}

async function elQueDejaMenos(
  contexto: Contexto,
  localId: string,
  libro: ElLibro,
  zonaHoraria: string,
): Promise<LoQueSeSabeParaMirar['plato']> {
  const cuenta = await loDeLaCuenta(contexto, localId);
  if (cuenta.iva === null) return null;
  const { platos } = await loQueHaCambiado(contexto, localId, DIAS, libro, cuenta, zonaHoraria);
  // Vienen ordenados por lo que se ha movido su coste: el primero que ha subido es el que más deja de menos.
  const peor = platos.find((p) => p.diferenciaCentimos > 0 && p.dejaCentimos !== null);
  if (peor === undefined || peor.dejaCentimos === null || peor.dejabaCentimos === null) return null;
  return {
    id: peor.id,
    nombre: peor.nombre,
    deja: peor.dejaCentimos,
    antes: peor.dejabaCentimos,
    iva: cuenta.iva,
  };
}

/** Desde el último recuento cerrado. Sin ninguno, nulo: quien no ha contado nunca no va con retraso. */
async function losDiasSinContar(
  contexto: Contexto,
  localId: string,
  zonaHoraria: string,
): Promise<number | null> {
  const [fila] = await contexto.sql<{ contado_en: string | null }[]>`
    select to_char(max(i.contado_en) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as contado_en
      from estook.inventario i
     where i.local_id = ${localId}::uuid and i.estado = 'cerrado'
  `;
  if (fila === undefined || fila.contado_en === null) return null;
  return diasEntre(
    fechaOperativa(fechaEnElLocal(new Date(fila.contado_en), zonaHoraria)),
    fechaOperativa(fechaEnElLocal(contexto.ahora, zonaHoraria)),
  );
}

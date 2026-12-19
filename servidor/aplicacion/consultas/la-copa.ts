import { z } from 'zod';
import { SOLO_CON_HIELO, sirveParaLasCopas } from '@estook/dominio';
import { consulta, FalloDeAplicacion } from '../contrato.ts';
import { laCopaLeida } from '../la-copa.ts';
import { elLocalDelServicio } from '../sala.ts';
import { lasDosisDeLaCasa, puedeMontarLasBebidas } from './bebidas.ts';

/**
 * **La hoja de una copa** (0199, parte 2, punto 12), en Ajustes del TPV › Productos y precios: su
 * botella, su dosis y **sus refrescos**, los del almacén con los suyos marcados. Nada de los grupos de
 * otros platos.
 */

export interface LaCopa {
  readonly botella: string | null;
  /** Nula si su ficha lleva más cosas: entonces se cambia en Escandallos. */
  readonly dosisMl: number | null;
  readonly dosisDeLaCasaMl: number;
  /** La dosis es de su escandallo: hacen falta la carta y Escandallos. */
  readonly puedeCambiarLaDosis: boolean;
  /** El grupo que son sus refrescos; nulo si al pedirla no se pregunta con qué. */
  readonly grupoId: string | null;
  readonly refrescos: readonly {
    readonly productoId: string;
    readonly nombre: string;
    readonly puesto: boolean;
    /** Lo que suma al precio, en céntimos (el Red Bull, 1 €). Se cambia en «Cambiar» del grupo. */
    readonly suma: number;
  }[];
  /** Lo que se puede pedir sin gastar nada: «Solo, con hielo». */
  readonly sinRefresco: readonly { readonly nombre: string; readonly puesto: boolean }[];
  /** Las otras que comparten estos mismos refrescos. */
  readonly tambienEn: readonly string[];
}

export const laCopa = consulta<{ plato_id: string }, LaCopa>({
  nombre: 'la_copa',
  entrada: z.object({ plato_id: z.string().uuid() }).strict(),
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const [copa, dosis, puede] = await Promise.all([
      laCopaLeida(contexto, localId, entrada.plato_id),
      lasDosisDeLaCasa(contexto, localId),
      puedeMontarLasBebidas(contexto, localId),
    ]);
    if (!copa.esCopa) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Este producto no es una copa.' });
    }
    const opciones = copa.conQue?.opciones ?? [];
    const suyas = new Map(
      opciones.flatMap((o) => (o.anade === null ? [] : [[o.anade.productoId, o]])),
    );
    const otras = (copa.conQue?.platoIds ?? []).filter((id) => id !== entrada.plato_id);
    const nombres = await contexto.sql<{ id: string; nombre: string }[]>`
      select id::text as id, nombre from estook.plato where local_id = ${localId}::uuid and activo
    `;
    const nombreDe = new Map(nombres.map((p) => [p.id, p.nombre]));
    const libres = opciones.filter((o) => o.anade === null).map((o) => o.nombre);
    return {
      botella: copa.botella?.nombre ?? null,
      dosisMl: copa.dosisMl,
      dosisDeLaCasaMl: dosis.copaMl,
      puedeCambiarLaDosis: puede && copa.dosisMl !== null,
      grupoId: copa.conQue?.id ?? null,
      // Los del almacén que sirven para una copa, y los que ya tiene aunque ya no estén.
      refrescos: [...copa.productos.values()]
        .filter((p) => suyas.has(p.id) || (p.activo && sirveParaLasCopas(p)))
        .map((p) => ({
          productoId: p.id,
          nombre: suyas.get(p.id)?.nombre ?? p.nombre,
          puesto: suyas.has(p.id),
          suma: suyas.get(p.id)?.precioCentimos ?? 0,
        }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
      sinRefresco: [
        ...libres.map((nombre) => ({ nombre, puesto: true })),
        ...(libres.includes(SOLO_CON_HIELO) ? [] : [{ nombre: SOLO_CON_HIELO, puesto: false }]),
      ],
      tambienEn: otras
        .flatMap((id) => nombreDe.get(id) ?? [])
        .sort((a, b) => a.localeCompare(b, 'es')),
    };
  },
});

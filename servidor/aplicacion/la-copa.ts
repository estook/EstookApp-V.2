import { elConQueDe, esUnaCopa, type GrupoQueSeMira } from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { elLibroDelLocal, elVinculado, type ElLibro, type ProductoLeido } from './escandallos.ts';
import { losGruposDelLocal, type GrupoLeido } from './opciones.ts';

/**
 * **La copa, leída** (0199, parte 2, punto 12): su botella con su dosis y sus refrescos, que por dentro
 * son un grupo de opciones como los demás. La leen la botonera (para abrir su hoja), la hoja y el
 * comando que la cambia.
 */

/** Un grupo con lo que gasta cada opción como producto, que es como lo mira el dominio. */
interface GrupoMirado extends GrupoQueSeMira {
  readonly grupo: GrupoLeido;
}

const mirado = (grupo: GrupoLeido, productos: ReadonlyMap<string, ProductoLeido>): GrupoMirado => ({
  grupo,
  nombre: grupo.nombre,
  maximo: grupo.maximo,
  opciones: grupo.opciones.map((o) => ({
    producto: o.anade === null ? null : (productos.get(o.anade.productoId) ?? null),
    quitaAlgo: o.quita !== null,
  })),
});

export interface LaCopaLeida {
  readonly esCopa: boolean;
  /** Su botella, si se sirve de una tal cual; una con su ficha entera se cambia en Escandallos. */
  readonly botella: ProductoLeido | null;
  /** En mililitros; nula si no se sirve de una botella o no se mide así. */
  readonly dosisMl: number | null;
  /** Sus refrescos. Nulo si no se pregunta con qué. */
  readonly conQue: GrupoLeido | null;
}

function leida(
  platoId: string,
  libro: Pick<ElLibro, 'productos' | 'recetaDelPlato'>,
  grupos: readonly GrupoLeido[],
): LaCopaLeida {
  const vinculo = elVinculado(libro.recetaDelPlato.get(platoId));
  const producto = vinculo === null ? null : (libro.productos.get(vinculo.productoId) ?? null);
  const suyos = grupos
    .filter((g) => g.platoIds.includes(platoId))
    .map((g) => mirado(g, libro.productos));
  const dosisMl =
    vinculo?.unidad === 'ml'
      ? vinculo.cantidad
      : vinculo?.unidad === 'l'
        ? vinculo.cantidad * 1000
        : null;
  return {
    esCopa: esUnaCopa(producto, suyos),
    botella: producto,
    dosisMl,
    conQue: elConQueDe(suyos, esUnaCopa(producto, []))?.grupo ?? null,
  };
}

/** Los platos del local que son una copa: su botón abre otra hoja. */
export async function lasCopasDelLocal(
  contexto: Contexto,
  localId: string,
  platoIds: readonly string[],
): Promise<ReadonlySet<string>> {
  const [libro, grupos] = await Promise.all([
    elLibroDelLocal(contexto, localId, false),
    losGruposDelLocal(contexto, localId),
  ]);
  return new Set(platoIds.filter((id) => leida(id, libro, grupos).esCopa));
}

/** Una copa, con todo el almacén al lado para elegir sus refrescos. */
export async function laCopaLeida(
  contexto: Contexto,
  localId: string,
  platoId: string,
): Promise<LaCopaLeida & { readonly productos: ReadonlyMap<string, ProductoLeido> }> {
  const [libro, grupos] = await Promise.all([
    elLibroDelLocal(contexto, localId, false),
    losGruposDelLocal(contexto, localId),
  ]);
  return { ...leida(platoId, libro, grupos), productos: libro.productos };
}

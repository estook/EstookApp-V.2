import { PASE_DEL_POSTRE, esUnSuplementoDelPedido } from '@estook/dominio';
import type { LaMesa } from '../datos/tipos.ts';
import type { Borrador } from './comanda.ts';
import {
  CAFES_Y_COPAS,
  NADA_AL_FINAL,
  comoSeLlamaElSuplemento,
  deLaApi,
  delBorrador,
  esDelFinal,
  type LineaALaVista,
} from './laCuenta.ts';
import { lasUnidadesPagadas } from './loPagado.ts';
import { elNombreDeLaPestana, type PestanaDelPase } from './losPases.ts';

/**
 * **La comanda de la mesa, como en la maqueta de cristal** (0162, entrega 2 · 2): a la derecha, por
 * pases y en el mismo orden que sus pestañas (**Bebidas · P1 · P2 · Postre · P3**), cada uno con su
 * estado, lo que suma y, si espera, su «Marchar». **Lo nuevo va dentro de su pase**, en naranja y
 * con su − y su +, para que el camarero vea a dónde va antes de mandarlo.
 *
 * - Lo de la barra y lo que no prepara nadie (el pan, lo «tal cual»), en **Bebidas**: es la pestaña
 *   a la que van al tocarlos.
 * - **Los cafés, las copas y los licores, en «Cafés y copas», siempre el último** (0185, 5.4): se tocan
 *   como cualquier bebida, van a la barra en cuanto se mandan y no esperan al postre.
 * - Los menús, en **Menús**: la línea que se cobra. Sus platos van a su pase, sin precio.
 * - **El envío** a domicilio, el último de todos (0257): no es de ningún pase.
 * - Lo quitado sale tachado en su sitio, con su motivo, y no suma.
 */

/** El chip de cada pase. «Listo»: salió entero de cocina y aún no se ha marcado servido. */
export type ComoVaElGrupo = 'servido' | 'listo' | 'marcha' | 'espera' | 'nuevo';

export interface PaseDeLaComanda {
  readonly clave: string;
  readonly nombre: string;
  /** La pestaña a la que va lo que se toca de este grupo; nula en Menús. */
  readonly pestana: PestanaDelPase | null;
  readonly como: ComoVaElGrupo | null;
  /** El pase que espera y se puede marchar desde su cabecera. */
  readonly marchar: number | null;
  readonly sumaCentimos: number;
  readonly lineas: readonly LineaALaVista[];
}

/** En qué orden salen: el de las pestañas, y los pases que se añaden detrás del postre. */
function elOrden(numero: number): number {
  if (numero === PASE_DEL_POSTRE) return 3;
  return numero <= 2 ? numero : numero + 1;
}

type DeDonde = 'bebidas' | 'menus' | 'al_final' | 'envio' | number;

function aDondeVa(
  l: {
    readonly platoId: string | null;
    readonly menuId: string | null;
    readonly parteDe: string | null;
    readonly destino: 'cocina' | 'barra' | 'ninguno';
    readonly pase: number | null;
    readonly nombre: string;
  },
  alFinal: ReadonlySet<string>,
): DeDonde {
  if (esUnSuplementoDelPedido(l)) return 'envio';
  if (l.menuId !== null && l.parteDe === null) return 'menus';
  if (l.destino !== 'cocina') return esDelFinal(l, alFinal) ? 'al_final' : 'bebidas';
  return l.pase ?? 1;
}

function comoVaElGrupo(
  donde: DeDonde,
  mandadas: readonly LineaALaVista[],
  hayNuevas: boolean,
  mesa: LaMesa | undefined,
): ComoVaElGrupo | null {
  if (donde === 'menus' || donde === 'envio') return null;
  if (mandadas.length === 0) return hayNuevas ? 'nuevo' : null;
  if (donde === 'bebidas' || donde === 'al_final') {
    return mandadas.every((l) => l.salio || l.servida) ? 'servido' : 'marcha';
  }
  const pase = mesa?.pases.find((p) => p.numero === donde);
  if (pase === undefined) {
    if (mandadas.every((l) => l.salio)) return 'listo';
    return mandadas.some((l) => l.estado === 'en_marcha' || l.salio) ? 'marcha' : 'espera';
  }
  if (pase.marchadoEn === null) return 'espera';
  if (!pase.haSalido) return 'marcha';
  return mandadas.every((l) => l.servida) ? 'servido' : 'listo';
}

export function losPasesDeLaComanda(
  mesa: LaMesa | undefined,
  borrador: Borrador,
  /** Los platos que salen al final, de la carta (`losDelFinal`). */
  alFinal: ReadonlySet<string> = NADA_AL_FINAL,
): PaseDeLaComanda[] {
  const platos = mesa?.platos ?? [];
  const alergias = mesa?.alergias ?? [];
  const porPases = mesa?.porPases ?? true;
  const menuDe = (lineaId: string) => platos.find((x) => x.id === lineaId)?.menuId ?? null;
  const grupos = new Map<DeDonde, LineaALaVista[]>();
  const poner = (donde: DeDonde, linea: LineaALaVista) => {
    const ya = grupos.get(donde);
    if (ya === undefined) grupos.set(donde, [linea]);
    else ya.push(linea);
  };
  // Lo pagado de cada plato (0167), para decirlo en dorado.
  const pagadas = mesa === undefined ? new Map<string, number>() : lasUnidadesPagadas(mesa);
  // Lo de la API, en su orden; lo del aparato, detrás: es lo último que se ha tocado.
  for (const p of platos) {
    const linea = deLaApi(p, alergias, menuDe);
    const cuantas = pagadas.get(p.id);
    poner(aDondeVa(p, alFinal), cuantas === undefined ? linea : { ...linea, pagadas: cuantas });
  }
  for (const l of borrador) poner(aDondeVa(l, alFinal), delBorrador(l));

  const orden = [...grupos.keys()].sort((a, b) => peso(a) - peso(b));
  return orden.map((donde) => {
    const lineas = grupos.get(donde) ?? [];
    const vivas = lineas.filter((l) => l.quitada === null);
    const mandadas = vivas.filter((l) => !l.nueva && !l.guardada);
    const como = comoVaElGrupo(
      donde,
      mandadas,
      vivas.some((l) => l.nueva || l.guardada),
      mesa,
    );
    return {
      clave: typeof donde === 'number' ? `pase-${String(donde)}` : donde,
      nombre:
        typeof donde === 'number'
          ? porPases
            ? elNombreDeLaPestana(donde)
            : 'Cocina'
          : donde === 'envio'
            ? comoSeLlamaElSuplemento(platos.filter(esUnSuplementoDelPedido))
            : EL_NOMBRE[donde],
      pestana:
        donde === 'menus' || donde === 'envio' ? null : donde === 'al_final' ? 'bebidas' : donde,
      como,
      marchar: typeof donde === 'number' && porPases && como === 'espera' ? donde : null,
      sumaCentimos: vivas.reduce((suma, l) => suma + (l.importeCentimos ?? 0), 0),
      lineas,
    };
  });
}

const EL_NOMBRE = {
  bebidas: 'Bebidas',
  menus: 'Menús',
  al_final: CAFES_Y_COPAS,
} as const;

function peso(donde: DeDonde): number {
  if (donde === 'bebidas') return 0;
  if (donde === 'menus') return 0.5;
  if (donde === 'al_final') return Number.MAX_SAFE_INTEGER - 1;
  if (donde === 'envio') return Number.MAX_SAFE_INTEGER;
  return elOrden(donde);
}

/** Cuántas unidades lleva la mesa, para «· 7 unidades»: sin lo quitado ni el envío; un menú cuenta una vez. */
export function lasUnidades(grupos: readonly PaseDeLaComanda[]): number {
  return grupos
    .flatMap((g) => g.lineas)
    .filter((l) => l.quitada === null && !l.delMenu && l.esEnvio !== true)
    .reduce((suma, l) => suma + l.cantidad, 0);
}

/**
 * **Lo que dice debajo de los pases** (la maqueta): a dónde va lo que se toque.
 * «Se suma al P2, que espera a que lo marches».
 */
export function laNotaDelPase(mesa: LaMesa, marcada: PestanaDelPase): string {
  if (marcada === 'bebidas') return 'Lo de beber va a la barra';
  if (marcada === PASE_DEL_POSTRE) return 'El postre espera hasta que lo marches';
  const nombre = elNombreDeLaPestana(marcada);
  const pase = mesa.pases.find((p) => p.numero === marcada);
  return pase !== undefined && pase.marchadoEn === null
    ? `Se suma al ${nombre}, que espera a que lo marches`
    : `Lo que toques va al ${nombre}`;
}

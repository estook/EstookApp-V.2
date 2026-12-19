import type { ErrorDeLaApi, Respuesta } from '@estook/cliente-api';
import { laMarcaDeLaBebida, type Marca } from './lasMarcas.ts';

export interface BebidaQueSeMira {
  readonly id: string;
  readonly nombre: string;
  readonly activo: boolean;
  /** La suya o la prestada del almacén: si ya se ve algo, no se toca. */
  readonly tieneFoto: boolean;
  readonly esBebida: boolean;
  readonly delAlmacen: string | null;
}

export interface FotoQuePonemos {
  readonly id: string;
  readonly nombre: string;
  readonly marca: Marca;
  readonly porque: 'nombre' | 'almacen';
  readonly delAlmacen: string;
}

/** Las que se ofrecen de una vez: en la carta, sin foto, y con la marca exacta. La que duda, en su ficha. */
export function lasFotosQuePonemos(platos: readonly BebidaQueSeMira[]): readonly FotoQuePonemos[] {
  return platos.flatMap((p) => {
    if (!p.activo || p.tieneFoto) return [];
    const propuesta = laMarcaDeLaBebida(p);
    if (propuesta === null || propuesta.marca === null) return [];
    return [
      {
        id: p.id,
        nombre: p.nombre,
        marca: propuesta.marca,
        porque: propuesta.porque,
        delAlmacen: p.delAlmacen ?? '',
      },
    ];
  });
}

const NO_HA_LLEGADO: ErrorDeLaApi = {
  codigo: 'sin_conexion',
  quePasa: 'No hemos podido poner alguna foto.',
  queSePuedeHacer: 'Mira tu conexión y vuelve a intentarlo.',
  boton: null,
};

/**
 * **De una en una, y la que falla no arrastra a las demás**: cuenta las puestas, y devuelve el primer
 * fallo para decirlo. Las que no se pusieron se quedan en la lista para probar otra vez.
 */
export async function ponerEnFila<T extends { readonly id: string }>(
  lista: readonly T[],
  poner: (uno: T) => Promise<Respuesta<unknown>>,
  alAvanzar: (cuantas: number) => void,
): Promise<{ readonly hechas: readonly string[]; readonly fallo: ErrorDeLaApi | null }> {
  const hechas: string[] = [];
  let fallo: ErrorDeLaApi | null = null;
  for (const [i, uno] of lista.entries()) {
    try {
      const respuesta = await poner(uno);
      if (respuesta.ok) hechas.push(uno.id);
      else fallo ??= respuesta.error;
    } catch {
      fallo ??= NO_HA_LLEGADO;
    }
    alAvanzar(i + 1);
  }
  return { hechas, fallo };
}

import type { ClienteApi, ErrorDeLaApi, Respuesta } from '@estook/cliente-api';
import { nuevaCorrelacionId } from '@estook/utiles';

/**
 * Lo apuntado en la tablet sin internet (0238), guardado en ella hasta que vuelve.
 *
 * La misma idea que en el móvil (0070): cada cosa lleva su clave desde que se hace, así que no se apunta dos
 * veces, y se manda diciendo **cuánto hace**, porque la hora la pone Estook. Lo que Estook no admite al subir
 * no desaparece: se queda a la vista con su porqué hasta que alguien lo ve.
 */
export interface EnLaCola {
  readonly id: string;
  readonly personaId: string;
  readonly nombre: string;
  readonly operacion: string;
  readonly entrada: unknown;
  readonly hechoEn: number;
  readonly que: string;
  /** Por qué no se pudo apuntar. Sin él, sigue esperando. */
  readonly porque?: string;
}

const DONDE_VIVE = 'estook.tablet-del-appcc.cola';
const oyentes = new Set<() => void>();

function leer(): readonly EnLaCola[] {
  try {
    const guardado = JSON.parse(globalThis.localStorage.getItem(DONDE_VIVE) ?? '[]') as unknown;
    return Array.isArray(guardado) ? (guardado as readonly EnLaCola[]) : [];
  } catch {
    return [];
  }
}

let cola: readonly EnLaCola[] | null = null;
export const laCola = (): readonly EnLaCola[] => (cola ??= leer());

function poner(nueva: readonly EnLaCola[]): void {
  cola = nueva;
  try {
    globalThis.localStorage.setItem(DONDE_VIVE, JSON.stringify(nueva));
  } catch {
    // Sin sitio donde guardarlo, vale mientras la pantalla siga abierta.
  }
  for (const oyente of oyentes) oyente();
}

export function escucharLaCola(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

export const meterEnLaCola = (cosa: EnLaCola) => {
  poner([...laCola(), cosa]);
};
export const sacarDeLaCola = (id: string) => {
  poner(laCola().filter((c) => c.id !== id));
};
export const vaciarLaCola = () => {
  poner([]);
};
export const loQueEspera = () => laCola().filter((c) => c.porque === undefined);

/** Lo que se arregla esperando: se para y se reintenta más tarde. */
const ESPERAR: ReadonlySet<string> = new Set([
  'sin_conexion',
  'demasiados_intentos',
  'fallo_nuestro',
  'aparato_parado',
]);

export async function mandar<T>(
  cliente: ClienteApi,
  llave: string,
  cosa: Pick<EnLaCola, 'id' | 'personaId' | 'operacion' | 'entrada'>,
  mas: { readonly hechoHaceMs?: number; readonly pin?: string } = {},
): Promise<Respuesta<T>> {
  return cliente.ejecutar<T>(
    'hacer_en_la_tablet_del_appcc',
    {
      llave,
      persona_id: cosa.personaId,
      operacion: cosa.operacion,
      entrada: cosa.entrada,
      ...(mas.pin === undefined ? {} : { pin: mas.pin }),
    },
    {
      claveDeIdempotencia: cosa.id,
      ...(mas.hechoHaceMs === undefined ? {} : { hechoHaceMs: mas.hechoHaceMs }),
    },
  );
}

let subiendo: Promise<number> | null = null;

/** Sube lo que espera, en su orden, y se para en cuanto algo no sale. Nunca dos veces a la vez. */
export function subirLaCola(cliente: ClienteApi, llave: string): Promise<number> {
  subiendo ??= (async () => {
    let salidas = 0;
    for (const cosa of loQueEspera()) {
      const respuesta = await mandar(cliente, llave, cosa, {
        hechoHaceMs: Math.max(0, Date.now() - cosa.hechoEn),
      });
      if (respuesta.ok) {
        sacarDeLaCola(cosa.id);
        salidas += 1;
      } else if (ESPERAR.has(respuesta.error.codigo)) {
        break;
      } else {
        poner(
          laCola().map((c) => (c.id === cosa.id ? { ...c, porque: respuesta.error.quePasa } : c)),
        );
      }
    }
    return salidas;
  })().finally(() => {
    subiendo = null;
  });
  return subiendo;
}

export const claveNueva = () => nuevaCorrelacionId();

/** Un error dicho aquí, con la misma forma que los de Estook. */
export const elError = (quePasa: string, queSePuedeHacer: string): ErrorDeLaApi => ({
  codigo: 'en_la_tablet',
  quePasa,
  queSePuedeHacer,
  boton: null,
});

import type {
  EnQueVaLaDevolucion,
  LoQueSePaga,
  PagoEnTapaya,
  PorInternet,
  Tapaya,
} from './tapaya.ts';
import { TapayaNoContesta } from './tapaya.ts';

/**
 * **Un Tapaya de mentira que cobra por internet** (0267): guarda cada pago como lo guardaría el suyo, y falla
 * cuando se le dice. Cobrar dos veces lo mismo, o soltar lo cobrado, revienta la prueba.
 */
export interface PagoDeMentira {
  readonly que: LoQueSePaga;
  estado: 'ready' | 'authorized' | 'successful' | 'declined' | 'cancelled';
  importe: number;
  cerrada: boolean;
  /** En la pantalla de su banco, a medio pagar. */
  pagando: boolean;
  cobrado: number;
  devuelto: number;
  venceEn: string;
}

type Orden = 'abrir' | 'cerrar' | 'elPago' | 'cobrar' | 'soltar' | 'devolver' | 'laDevolucion';

export function tapayaPorInternet() {
  const pagos = new Map<string, PagoDeMentira>();
  const ordenes: string[] = [];
  const claves = new Set<string>();
  /** Lo que falla la próxima vez: sin hacerlo, o hecho y con la respuesta perdida. */
  let falla: { readonly orden: Orden; readonly hecho: boolean } | null = null;
  let elBancoDice: 'si' | 'no' = 'si';
  let devuelve: EnQueVaLaDevolucion = 'hecha';

  const suyo = (localId: string, pago: string) => {
    const p = pagos.get(pago);
    if (p === undefined || p.que.localId !== localId)
      throw new Error('Ese pago no es de ese local.');
    return p;
  };
  async function orden<T>(cual: Orden, hacer: () => T): Promise<T> {
    ordenes.push(cual);
    const f = falla?.orden === cual ? falla : null;
    if (f !== null) falla = null;
    if (f !== null && !f.hecho) throw new TapayaNoContesta(null, 'de mentira');
    const hecho = hacer();
    if (f !== null) throw new TapayaNoContesta(null, 'de mentira, después de hacerlo');
    return Promise.resolve(hecho);
  }
  /** Una orden con su número se hace una vez, aunque se repita. */
  const unaVez = (clave: string, hacer: () => void) => {
    if (claves.has(clave)) return;
    claves.add(clave);
    hacer();
  };

  const porInternet: PorInternet = {
    abrir: (que) =>
      orden('abrir', () => {
        if (!pagos.has(que.pedidoId)) {
          pagos.set(que.pedidoId, {
            que,
            estado: 'ready',
            importe: que.importeCentimos,
            cerrada: false,
            pagando: false,
            cobrado: 0,
            devuelto: 0,
            venceEn: '2099-01-01T00:00:00Z',
          });
        }
        return {
          sesion: `cs_${que.pedidoId}`,
          enlace: `https://checkout.tapaya.com/${que.pedidoId}`,
        };
      }),
    cerrar: (localId, sesion) =>
      orden('cerrar', () => {
        const p = suyo(localId, sesion.slice(3));
        // Como el suyo: una página ya pagada, o pagándose, no se cierra (su 409).
        if (!p.cerrada && (p.pagando || p.estado !== 'ready')) return false;
        p.cerrada = true;
        return true;
      }),
    elPago: (localId, pedidoId) =>
      orden('elPago', (): PagoEnTapaya | null => {
        const p = suyo(localId, pedidoId);
        return p.estado === 'ready'
          ? null
          : {
              id: pedidoId,
              pedidoId,
              estado: p.estado,
              importe: p.importe,
              moneda: 'EUR',
              cobrado: p.cobrado,
              venceEn: p.venceEn,
            };
      }),
    cobrar: (localId, pago, importe, clave) =>
      orden('cobrar', () => {
        const p = suyo(localId, pago);
        unaVez(clave, () => {
          if (p.estado !== 'authorized') throw new Error(`No se cobra lo que está ${p.estado}.`);
          if (elBancoDice === 'no') p.estado = 'declined';
          else {
            p.estado = 'successful';
            p.cobrado = importe;
          }
        });
      }),
    soltar: (localId, pago, clave) =>
      orden('soltar', () => {
        const p = suyo(localId, pago);
        unaVez(clave, () => {
          if (p.estado !== 'authorized') throw new Error(`No se suelta lo que está ${p.estado}.`);
          p.estado = 'cancelled';
        });
      }),
    devolver: (localId, pago, importe, clave) =>
      orden('devolver', () => {
        const p = suyo(localId, pago);
        unaVez(clave, () => {
          if (p.devuelto + importe > p.cobrado) throw new Error('Se devuelve más de lo cobrado.');
          p.devuelto += importe;
        });
        return { id: `dev-${clave}`, como: devuelve };
      }),
    laDevolucion: () => orden('laDevolucion', () => devuelve),
  };

  return {
    porInternet,
    /** Todo lo que se le ha pedido, en orden. */
    ordenes,
    pagos,
    elDe: (pedidoId: string) => {
      const p = pagos.get(pedidoId);
      if (p === undefined) throw new Error('Ese pedido no ha abierto ninguna página de pago.');
      return p;
    },
    /** El cliente paga en su página: queda retenido. */
    paga: (pedidoId: string) => {
      const p = pagos.get(pedidoId);
      if (p === undefined || p.cerrada) throw new Error('Esa página ya no deja pagar.');
      p.estado = 'authorized';
      p.pagando = false;
    },
    /** Está en la pantalla de su banco: su página no se deja cerrar, y aún no hay pago. */
    estaPagando: (pedidoId: string) => {
      const p = pagos.get(pedidoId);
      if (p === undefined || p.cerrada) throw new Error('Esa página ya no deja pagar.');
      p.pagando = true;
    },
    fallara: (cual: Orden, hecho = false) => {
      falla = { orden: cual, hecho };
    },
    elBancoDira: (que: 'si' | 'no') => {
      elBancoDice = que;
    },
    lasDevolucionesQuedan: (como: EnQueVaLaDevolucion) => {
      devuelve = como;
    },
  };
}

const NO_TOCA = () => Promise.reject(new Error('Aquí no se da de alta a nadie.'));

/** Un Tapaya entero que solo sabe cobrar por internet. */
export function soloPorInternet(
  porInternet: PorInternet,
  pruebanEn: readonly string[],
  entorno: Tapaya['entorno'] = 'pruebas',
): Tapaya {
  return {
    entorno,
    pruebanEn,
    porInternet,
    darDeAlta: NO_TOCA,
    elAlta: NO_TOCA,
    subirUnPapel: NO_TOCA,
    contestar: NO_TOCA,
    invitar: NO_TOCA,
    ponerElNombre: NO_TOCA,
  };
}

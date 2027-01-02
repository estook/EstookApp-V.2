import type { ElLogoDelTicket, PapelCompuesto } from '@estook/dominio';
import type { ComoEstaElPapel, ComoSalio } from '@estook/impresion';
import type { LoQueSabeElCentro } from './el-centro.ts';
import type { ImpresoraParaMandar } from './los-caminos.ts';

/**
 * **La cola de la caja** (T5 · 1, decisión 0119; Anexo 6.5): lo que hace el programa con su
 * llave, también con la caja bloqueada y sin nadie dentro.
 *
 *   1 · pide a la API lo que tiene que imprimir (`la_cola_de_la_caja`), ya compuesto
 *   2 · mira cómo está cada impresora; sin papel o sin responder, va por **la de reserva**
 *   3 · manda cada papel **en orden**, uno detrás de otro, en el idioma de su impresora y por su
 *       camino (`los-caminos.ts`, 0179)
 *   4 · dice a la API cómo salió cada uno y cómo está cada impresora (`apuntar_lo_impreso`)
 *
 * **Si el router le cambia la dirección** (0179): la que no responde y tiene huella se busca otra vez
 * (`volverAEncontrar`); si aparece, se imprime ahí y se le dice a la API.
 *
 * **El cajón** (0170, antes de la prueba en el local del amigo): se abre **aunque la impresora no
 * tenga papel** (el pulso no gasta papel) y **nunca por la de reserva**, que sería abrir el cajón de
 * otra impresora, o ninguno. Y no se abre tarde: la API no da el que lleva más de 20 segundos.
 *
 * Una vuelta cada vez que llega el toque al segundo, y una por minuto por si se pierde. **Nunca
 * dos vueltas a la vez**: lo que llega mientras tanto, se hace en la siguiente. Lo que no sale
 * vuelve a la cola y lo intenta la vuelta siguiente (la API lo para a los cinco intentos).
 */

export interface TrabajoParaLaCaja {
  readonly id: string;
  readonly tipo: string;
  readonly papel: PapelCompuesto;
  readonly impresora: ImpresoraDeLaCola & { readonly nombre: string };
  readonly reserva: ImpresoraDeLaCola | null;
}

/** Una impresora de la cola: con su id, dónde está y, desde la 1.10.0, cómo se le habla. */
export type ImpresoraDeLaCola = ImpresoraParaMandar & { readonly id: string };

/** Las que imprime esta caja, como las da la API (0179: con su cajón y su clase). */
export type ImpresoraDeLaCaja = ImpresoraDeLaCola & {
  readonly nombre: string;
  readonly tieneCajon?: boolean;
};

export interface LaColaQueDaLaApi {
  readonly trabajos: readonly TrabajoParaLaCaja[];
  readonly temaAlSegundo: string | null;
  readonly impresoras: readonly ImpresoraDeLaCaja[];
  /** Lo que necesita el centro para cuando falte internet (T5 · 2 · 2, 0123). */
  readonly elCentro?: LoQueSabeElCentro;
  /** El logo del ticket, solo cuando no es el que ya tiene la caja (0280). Nulo por dentro: ya no hay. */
  readonly logo?: { readonly version: string | null; readonly logo: ElLogoDelTicket | null };
}

export type EstadoDeLaImpresora = 'lista' | 'poco_papel' | 'sin_papel' | 'no_responde';

export interface LoQueSeApunta {
  readonly trabajos: readonly {
    readonly id: string;
    readonly salio: boolean;
    readonly por_la_reserva: boolean;
    readonly error: string | null;
  }[];
  readonly impresoras: readonly { readonly id: string; readonly estado: EstadoDeLaImpresora }[];
}

/** Lo de fuera, para poder probarlo sin red ni impresoras. */
export interface LoDeFuera {
  leerLaCola(): Promise<LaColaQueDaLaApi>;
  /** Falla si Estook no lo ha apuntado: entonces se apunta en la vuelta siguiente. */
  apuntar(lo: LoQueSeApunta): Promise<void>;
  mandar(impresora: ImpresoraParaMandar, papel: PapelCompuesto): Promise<ComoSalio>;
  comoEsta(impresora: ImpresoraParaMandar): Promise<ComoEstaElPapel | 'no_responde'>;
  /**
   * **Buscarla otra vez por su huella** (0179), si no responde: su dirección nueva, o nula. Se le dice
   * a la API con `apuntarLaDireccion`.
   */
  volverAEncontrar?(impresora: ImpresoraDeLaCola): Promise<string | null>;
  apuntarLaDireccion?(id: string, direccion: string): Promise<void>;
}

function elEstado(como: ComoEstaElPapel | 'no_responde'): EstadoDeLaImpresora {
  return como === 'bien' ? 'lista' : como;
}

const SE_PUEDE_IMPRIMIR: ReadonlySet<EstadoDeLaImpresora> = new Set(['lista', 'poco_papel']);
/** El cajón no gasta papel: sin papel, también se abre. */
const SE_PUEDE_ABRIR_EL_CAJON: ReadonlySet<EstadoDeLaImpresora> = new Set([
  'lista',
  'poco_papel',
  'sin_papel',
]);

export interface ComoFueLaVuelta {
  readonly impresos: number;
  readonly fallidos: number;
  readonly temaAlSegundo: string | null;
  readonly impresoras: readonly ImpresoraDeLaCaja[];
  readonly elCentro?: LoQueSabeElCentro;
}

/** Lo que salió y Estook aún no sabe: por qué impresora fue, por su id. */
export type LoImpresoSinApuntar = Map<string, { readonly porLaReserva: boolean }>;

/**
 * **Una vuelta**: lee la cola, imprime en orden y lo apunta. **Lo que salió y no se pudo apuntar** (se cortó
 * internet justo entonces, 0216) vuelve en la cola siguiente: se apunta, y no se imprime otra vez. Dos
 * papeles iguales en la cocina son dos platos hechos.
 */
export async function unaVuelta(
  fuera: LoDeFuera,
  sinApuntar: LoImpresoSinApuntar = new Map(),
): Promise<ComoFueLaVuelta> {
  const cola = await fuera.leerLaCola();
  const estados = new Map<string, EstadoDeLaImpresora>();
  /** Las que se volvieron a encontrar en otra dirección en esta vuelta. */
  const nuevas = new Map<string, string>();
  /** Dónde está ahora (si se volvió a encontrar) y si es un cajón suelto (eso lo dice la lista). */
  const dondeEsta = <T extends ImpresoraDeLaCola>(i: T): T => {
    const nueva = nuevas.get(i.id);
    const clase = i.clase ?? cola.impresoras.find((c) => c.id === i.id)?.clase;
    return {
      ...i,
      ...(nueva === undefined ? {} : { direccion: nueva }),
      ...(clase === undefined ? {} : { clase }),
    };
  };
  const comoEstaYa = async (impresora: ImpresoraDeLaCola): Promise<EstadoDeLaImpresora> => {
    const sabido = estados.get(impresora.id);
    if (sabido !== undefined) return sabido;
    let estado = elEstado(await fuera.comoEsta(dondeEsta(impresora)));
    if (estado === 'no_responde' && fuera.volverAEncontrar !== undefined) {
      const nueva = await fuera.volverAEncontrar(impresora).catch(() => null);
      if (nueva !== null && nueva !== impresora.direccion) {
        nuevas.set(impresora.id, nueva);
        estado = elEstado(await fuera.comoEsta(dondeEsta(impresora)));
        await fuera.apuntarLaDireccion?.(impresora.id, nueva).catch(() => undefined);
      }
    }
    estados.set(impresora.id, estado);
    return estado;
  };

  const apuntados: LoQueSeApunta['trabajos'][number][] = [];
  for (const t of cola.trabajos) {
    const yaSalio = sinApuntar.get(t.id);
    if (yaSalio !== undefined) {
      apuntados.push({
        id: t.id,
        salio: true,
        por_la_reserva: yaSalio.porLaReserva,
        error: null,
      });
      continue;
    }
    const estado = await comoEstaYa(t.impresora);
    const esElCajon = t.tipo === 'cajon';
    let salio: ComoSalio = {
      salio: false,
      porque: estado === 'sin_papel' ? 'Sin papel' : 'No responde',
    };
    if ((esElCajon ? SE_PUEDE_ABRIR_EL_CAJON : SE_PUEDE_IMPRIMIR).has(estado)) {
      salio = await fuera.mandar(dondeEsta(t.impresora), t.papel);
      if (!salio.salio) estados.set(t.impresora.id, 'no_responde');
    }
    let porLaReserva = false;
    // El cajón, nunca por la de reserva: abriría el de otra impresora, o ninguno.
    if (!salio.salio && !esElCajon && t.reserva !== null) {
      const deLaReserva = await comoEstaYa(t.reserva);
      if (SE_PUEDE_IMPRIMIR.has(deLaReserva)) {
        const otra = await fuera.mandar(dondeEsta(t.reserva), t.papel);
        if (otra.salio) {
          salio = otra;
          porLaReserva = true;
        } else {
          estados.set(t.reserva.id, 'no_responde');
        }
      }
    }
    if (salio.salio) sinApuntar.set(t.id, { porLaReserva });
    apuntados.push({
      id: t.id,
      salio: salio.salio,
      por_la_reserva: porLaReserva,
      error: salio.salio ? null : (salio.porque ?? 'No ha salido'),
    });
  }

  // Y cómo están las que no han tenido nada que imprimir: para la franja de la sala.
  for (const i of cola.impresoras) await comoEstaYa(i);

  if (apuntados.length > 0 || estados.size > 0) {
    await fuera.apuntar({
      trabajos: apuntados,
      impresoras: [...estados.entries()].map(([id, estado]) => ({ id, estado })),
    });
    for (const a of apuntados) sinApuntar.delete(a.id);
  }
  return {
    impresos: apuntados.filter((a) => a.salio).length,
    fallidos: apuntados.filter((a) => !a.salio).length,
    temaAlSegundo: cola.temaAlSegundo,
    impresoras: cola.impresoras.map(dondeEsta),
    ...(cola.elCentro === undefined ? {} : { elCentro: cola.elCentro }),
  };
}

/**
 * **La cola en marcha**: una vuelta al despertar (el toque, o al conectar) y otra cada minuto,
 * sin pisarse. Lo que falla no la para: la siguiente vuelta lo intenta otra vez.
 */
export class LaColaEnMarcha {
  private reloj: ReturnType<typeof setInterval> | null = null;
  private enMarcha: Promise<void> | null = null;
  private otraVez = false;
  private ultima: ComoFueLaVuelta | null = null;
  private conectada = false;
  private readonly sinApuntar: LoImpresoSinApuntar = new Map();

  constructor(
    private readonly fuera: LoDeFuera,
    private readonly cadaMs = 60_000,
    private readonly alAcabar: (vuelta: ComoFueLaVuelta) => void = () => undefined,
  ) {}

  empezar(): void {
    if (this.reloj !== null) return;
    this.reloj = setInterval(() => {
      this.despertar();
    }, this.cadaMs);
    this.despertar();
  }

  parar(): void {
    if (this.reloj !== null) clearInterval(this.reloj);
    this.reloj = null;
  }

  /** Que dé una vuelta ya; si está dando una, otra al acabar. */
  despertar(): void {
    if (this.enMarcha !== null) {
      this.otraVez = true;
      return;
    }
    this.enMarcha = (async () => {
      do {
        this.otraVez = false;
        try {
          this.ultima = await unaVuelta(this.fuera, this.sinApuntar);
          this.conectada = true;
          this.alAcabar(this.ultima);
        } catch {
          // Sin internet o sin API: la siguiente vuelta. Nada se pierde: sigue en la cola.
          this.conectada = false;
        }
      } while (this.quiereOtraVuelta());
      this.enMarcha = null;
    })();
  }

  /** Si mientras daba la vuelta llegó otro toque, y la cola sigue en marcha. */
  private quiereOtraVuelta(): boolean {
    return this.otraVez && this.reloj !== null;
  }

  /** Para las pruebas: espera a que acabe la vuelta que haya. */
  async esperar(): Promise<void> {
    while (this.enMarcha !== null) await this.enMarcha;
  }

  /** Si está dando una vuelta: entonces no se le pregunta nada a las impresoras (el cajón espera). */
  ocupada(): boolean {
    return this.enMarcha !== null;
  }

  comoVa(): { readonly conectada: boolean; readonly porSalir: number } {
    return { conectada: this.conectada, porSalir: this.ultima?.fallidos ?? 0 };
  }
}

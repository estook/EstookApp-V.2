import type { ErrorDeLaApi } from '@estook/cliente-api';
import type { DentroDelTpv } from '../datos/tipos.ts';
import { elPorque } from '../logica/elPorque.ts';
import { enLaMesaDeOtro, laQueYaEstaAbierta } from './enLaMesaDeOtro.ts';
import {
  laCuentaDe,
  LO_DE_LA_CAJA,
  loQueEspera,
  vaDetrasDeLoQueEspera,
  type CosaPorSubir,
} from './laCola.ts';

/**
 * **Subir lo guardado al volver internet** (T5 · 2 · 1): en orden, una cosa detrás de otra,
 * cada una con su clave y **cuánto hace** que se hizo (la hora la pone el servidor). Sin
 * pantalla: quien llama le da cómo mandar y qué hacer con cada resultado, y así se prueba.
 *
 *   · **Una entrada sin internet** (el PIN cifrado) sube delante de lo de esa persona, y su
 *     turno pasa a lo que quedaba suyo en la cola.
 *   · **Sin red otra vez**, se para: lo que queda sigue en la cola, en su orden.
 *   · **Lo que Estook no acepta** se queda apuntado con el porqué, para que alguien lo mire,
 *     y se sigue con lo demás: una cosa rara no deja lo de los otros sin subir.
 *   · **Lo de la caja nunca se queda sin subir** (M20C · 2, 0157): si el turno de quien cobró ya no
 *     vale (internet volvió al día siguiente), lo sube quien esté dentro, diciendo quién lo hizo. Si
 *     no hay nadie dentro, espera.
 *   · **Lo que espera a otro aparato** (el efectivo que dejó un comandero, sus cobros antes del
 *     cierre) se queda en su sitio, y detrás, en su orden, lo de la caja y lo de esa mesa. **Lo demás de la
 *     sala sigue** (0216): la cocina no deja de recibir por un cobro que espera. Se vuelve a intentar.
 *   · **Una mesa que otro aparato ya abrió** (0216): lo que quedaba de esa cuenta sube a la abierta.
 */

export type Respuesta =
  | { readonly ok: true; readonly datos: unknown }
  | { readonly ok: false; readonly error: ErrorDeLaApi };

export type Mandar = (
  turno: string | null,
  nombre: string,
  entrada: unknown,
  clave: string,
  haceMs: number,
  /** Ya llegó a la cocina por la caja de centro (0123): Estook no lo vuelve a imprimir. */
  porLaCaja: boolean,
) => Promise<Respuesta>;

export interface AlSubir {
  readonly subida: (id: string) => void;
  readonly fallo: (id: string, porque: string) => void;
  /** Espera a otro aparato, o a que entre alguien: no es un fallo, se vuelve a intentar (0157). */
  readonly espera?: (id: string, porque: string) => void;
  /** La entrada de quien entró sin internet ya subió: este es su turno de verdad. */
  readonly entro: (entradaId: string, dentro: DentroDelTpv) => void;
  /** La mesa ya estaba abierta en otro aparato: lo que queda de `de` se guarda en `a` (0216). */
  readonly mudar?: (de: string, a: string) => void;
}

export interface LoSubido {
  readonly subidas: number;
  readonly fallidas: number;
  /** Se cortó otra vez: lo que queda espera a la próxima. */
  readonly sinRed: boolean;
  /** Algo espera a otro aparato o a que entre alguien: lo de después, también (0157). */
  readonly espera?: boolean;
}

const SIN_SU_ENTRADA =
  'No se pudo comprobar el PIN de quien lo hizo. Si hace falta, hazlo otra vez desde la mesa.';

const QUE_ENTRE_ALGUIEN =
  'Espera a que alguien entre en este aparato con su PIN: lo sube a nombre de quien lo hizo.';

const EL_PIN_NO_VALE: ReadonlySet<string> = new Set([
  'pin_desconocido',
  'demasiados_intentos',
  'aparato_parado',
]);

/** Lo que lleva dinero de la caja, y pide demostrar quién fue si lo sube otra persona (0210). */
const PIDE_SU_PRUEBA: ReadonlySet<string> = new Set(['abrir_caja', 'cerrar_caja', 'mover_dinero']);

/**
 * **Lo que demuestra que lo hizo quien dice** (0210): el turno que abrió con su PIN, o el PIN cifrado con
 * el que entró sin internet. Si ya lleva el PIN que tecleó al abrir el cajón, vale ese.
 */
function laPruebaDe(cosa: CosaPorSubir, cola: readonly CosaPorSubir[]): Record<string, unknown> {
  if (!PIDE_SU_PRUEBA.has(cosa.nombre)) return {};
  if (cosa.entrada !== null && typeof cosa.entrada === 'object' && 'hecho_por' in cosa.entrada) {
    return {};
  }
  if ('turno' in cosa.con) return { su_turno: cosa.con.turno };
  if (!('entrada' in cosa.con)) return {};
  const suEntrada = cosa.con.entrada;
  const entro = cola.find((c) => c.id === suEntrada)?.entrada as
    { readonly pin_cifrado?: unknown } | undefined;
  return typeof entro?.pin_cifrado === 'string' ? { su_pin_cifrado: entro.pin_cifrado } : {};
}

export async function subirLaCola(
  cola: readonly CosaPorSubir[],
  mandar: Mandar,
  ahora: () => number,
  al: AlSubir,
  /** **Quien está dentro ahora** (0157): sube lo de la caja si el turno de quien lo hizo ya no vale. */
  turnoDeAhora: () => string | null = () => null,
): Promise<LoSubido> {
  const turnos = new Map<string, string>();
  let subidas = 0;
  let fallidas = 0;

  /** Las mesas con algo que espera a otro aparato; nulo si no espera nada. */
  let esperando: Set<string> | null = null;

  let quedan = loQueEspera(cola);
  while (quedan[0] !== undefined) {
    const cosa = quedan[0];
    quedan = quedan.slice(1);
    if (esperando !== null && vaDetrasDeLoQueEspera(cosa, esperando)) continue;
    // Lo fichado en la caja sin internet lleva su PIN cifrado: no sube con el turno de nadie.
    const sinTurno = cosa.nombre === 'entrar_con_pin' || 'sinTurno' in cosa.con;
    const deLaCaja = LO_DE_LA_CAJA.has(cosa.nombre);
    const turno =
      'turno' in cosa.con
        ? cosa.con.turno
        : 'entrada' in cosa.con
          ? turnos.get(cosa.con.entrada)
          : undefined;
    const haceMs = Math.max(0, ahora() - cosa.hechoEn);
    /** Lo de la caja, con el turno de quien esté dentro y a nombre de quien lo hizo. */
    const conQuienEste = async (): Promise<Respuesta | 'nadie'> => {
      const elDeAhora = turnoDeAhora();
      if (elDeAhora === null || elDeAhora === turno) return 'nadie';
      return conSuPrueba(elDeAhora, {
        ...laPruebaDe(cosa, cola),
        ...(cosa.entrada as Record<string, unknown>),
        hecho_por: cosa.quien.id,
      });
    };
    /**
     * Si el PIN cifrado ya no vale (lo cambió después), sube sin él: Estook espera entonces a un
     * encargado (0210). Lo de la caja nunca se pierde por eso.
     */
    const conSuPrueba = async (conTurno: string | null, entrada: unknown): Promise<Respuesta> => {
      const mandado = (lo: unknown) =>
        mandar(conTurno, cosa.nombre, lo, cosa.id, haceMs, cosa.enLaCaja === true);
      const primera = await mandado(entrada);
      if (primera.ok || !EL_PIN_NO_VALE.has(primera.error.codigo)) return primera;
      const { su_pin_cifrado, ...sinEl } = (entrada ?? {}) as Record<string, unknown>;
      return su_pin_cifrado === undefined ? primera : mandado(sinEl);
    };
    let respuesta: Respuesta | 'nadie';
    if (!sinTurno && turno === undefined) {
      if (!deLaCaja) {
        // Su entrada no subió: sin ella no se sabe quién lo hizo, y nadie lo firma por otro.
        al.fallo(cosa.id, SIN_SU_ENTRADA);
        fallidas += 1;
        continue;
      }
      respuesta = await conQuienEste();
    } else {
      respuesta = await conSuPrueba(sinTurno ? null : (turno ?? null), cosa.entrada);
      if (!respuesta.ok && respuesta.error.codigo === 'sin_sesion' && deLaCaja) {
        respuesta = await conQuienEste();
      }
    }
    if (respuesta === 'nadie') {
      al.espera?.(cosa.id, QUE_ENTRE_ALGUIEN);
      return { subidas, fallidas, sinRed: false, espera: true };
    }
    if (!respuesta.ok && respuesta.error.codigo === 'todavia_no') {
      al.espera?.(cosa.id, elPorque(respuesta.error));
      esperando ??= new Set();
      const cuenta = laCuentaDe(cosa);
      if (cuenta !== null) esperando.add(cuenta);
      continue;
    }
    if (respuesta.ok) {
      if (cosa.nombre === 'entrar_con_pin') {
        const dentro = respuesta.datos as DentroDelTpv;
        turnos.set(cosa.id, dentro.turno);
        al.entro(cosa.id, dentro);
      }
      al.subida(cosa.id);
      subidas += 1;
      continue;
    }
    if (respuesta.error.codigo === 'sin_conexion') return { subidas, fallidas, sinRed: true };
    // Bloquear un turno que ya no vale es lo que se quería: ya está cerrado.
    if (cosa.nombre === 'bloquear' && respuesta.error.codigo === 'sin_sesion') {
      al.subida(cosa.id);
      subidas += 1;
      continue;
    }
    // Marchar lo ya marchado es lo que se quería: lo marchó otro mientras tanto (0215).
    if (cosa.nombre === 'marchar' && respuesta.error.detalle?.['yaMarchado'] === true) {
      al.subida(cosa.id);
      subidas += 1;
      continue;
    }
    const abierta = laQueYaEstaAbierta(cosa, respuesta.error);
    if (abierta !== null && cosa.cuentaId !== undefined) {
      quedan = enLaMesaDeOtro(quedan, cosa.cuentaId, abierta);
      al.mudar?.(cosa.cuentaId, abierta);
      al.subida(cosa.id);
      subidas += 1;
      continue;
    }
    al.fallo(cosa.id, elPorque(respuesta.error));
    fallidas += 1;
  }
  return { subidas, fallidas, sinRed: false, ...(esperando === null ? {} : { espera: true }) };
}

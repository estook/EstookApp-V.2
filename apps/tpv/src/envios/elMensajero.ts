import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  apuntarQueNoLlego,
  escucharLosEnvios,
  losDeLaMesa,
  losEnvios,
  marcarQueTarda,
  quitarEnvio,
  type Envio,
} from './losEnvios.ts';

/**
 * **Quien lleva los envíos** (0215), sin pantalla: se le da cómo mandar y qué hacer con cada cosa, y así
 * se prueba.
 *
 *   · **Lo de una mesa, de uno en uno y en su orden**; las demás mesas, a la vez.
 *   · **Sin respuesta, se repite con la misma clave**: si el primero llegó, Estook contesta lo mismo y no
 *     lo hace otra vez.
 *   · **Sin internet de verdad** (se pregunta otra cosa y tampoco contesta), lo de esa mesa pasa a la cola
 *     de sin internet, en su orden, y la cocina lo recibe por la caja, como siempre.
 *   · **Un «no» de Estook** no se repite: vuelve a la mesa y se avisa.
 */

export type LoQueContesta =
  | { readonly ok: true; readonly datos: unknown }
  | { readonly ok: false; readonly error: ErrorDeLaApi };

export interface LoQueNecesita {
  readonly mandar: (envio: Envio) => Promise<LoQueContesta>;
  readonly hayInternet: () => Promise<boolean>;
  /** Vuelve a leer su mesa, antes de darlo por acabado: lo que se ve después es lo que dice Estook. */
  readonly releer: (cuentaId: string) => Promise<void>;
  /** Los pasa a la cola de sin internet. Dice si la cocina ya los tiene por la caja. */
  readonly guardarSinInternet: (envios: readonly Envio[]) => Promise<boolean>;
  readonly alAcabar: (envio: Envio, como: ComoAcabo) => void;
  readonly esperar: (ms: number) => Promise<void>;
  readonly ahora: () => number;
}

export type ComoAcabo =
  | { readonly como: 'llego'; readonly datos: unknown }
  | { readonly como: 'guardado'; readonly porLaCaja: boolean }
  | { readonly como: 'no_llego'; readonly porque: string };

/** Desde cuándo se dice que tarda. */
export const TARDA_MS = 8_000;
/** Una respuesta que tarda más de esto no es un parpadeo de la red: se mira si hay internet. */
const NO_ES_UN_PARPADEO_MS = 4_000;
/** Los fallos nuestros se repiten, pocas veces. */
const VECES_SI_ES_NUESTRO = 3;
/** Encontrado al abrir la app horas después: ya no se manda solo a la cocina. */
export const YA_ES_TARDE_MS = 2 * 60 * 60 * 1000;

const SE_CERRO_EL_TURNO = 'Se cerró el turno de quien lo mandó antes de que llegara.';
const SE_QUEDO_DE_ANTES = 'Se quedó a medias al cerrar la aplicación hace más de dos horas.';
const LO_DE_ANTES_NO_LLEGO = 'Antes no llegó lo que se mandó de esta mesa.';

function elPorque(error: ErrorDeLaApi): string {
  if (error.codigo === 'sin_sesion') return SE_CERRO_EL_TURNO;
  const porque = error.detalle?.['porque'];
  return typeof porque === 'string' ? porque : `${error.quePasa} ${error.queSePuedeHacer}`;
}

/** Marchar lo ya marchado es lo que se quería: lo marchó otro, o el primer intento. */
function yaEstaba(envio: Envio, error: ErrorDeLaApi): boolean {
  return envio.que === 'marchar' && error.detalle?.['yaMarchado'] === true;
}

export interface ElMensajero {
  /** Lleva lo que haya, y lo que se apunte después. */
  readonly empezar: () => void;
  readonly parar: () => void;
}

export function crearElMensajero(con: LoQueNecesita): ElMensajero {
  const enMarcha = new Set<string>();
  const suyo = { parado: true };
  const estaParado = () => suyo.parado;
  let dejarDeEscuchar: (() => void) | null = null;

  const noLlego = (envio: Envio, porque: string) => {
    apuntarQueNoLlego(envio, porque);
    con.alAcabar(envio, { como: 'no_llego', porque });
  };

  async function llevar(envio: Envio): Promise<boolean> {
    if (con.ahora() - envio.hechoEn > YA_ES_TARDE_MS) {
      noLlego(envio, SE_QUEDO_DE_ANTES);
      return false;
    }
    const reloj = setTimeout(() => {
      marcarQueTarda(envio.id);
    }, TARDA_MS);
    try {
      let sinRespuesta = 0;
      let nuestros = 0;
      for (;;) {
        const salio = con.ahora();
        const dice = await con.mandar(envio);
        if (estaParado()) return false;
        if (dice.ok || yaEstaba(envio, dice.error)) {
          await con.releer(envio.cuentaId);
          quitarEnvio(envio.id);
          con.alAcabar(envio, {
            como: 'llego',
            datos: dice.ok ? dice.datos : { pase: envio.pase },
          });
          return true;
        }
        if (dice.error.codigo === 'sin_conexion') {
          sinRespuesta += 1;
          const parpadeo = sinRespuesta === 1 && con.ahora() - salio < NO_ES_UN_PARPADEO_MS;
          if (!parpadeo && !(await con.hayInternet())) {
            if (estaParado()) return false;
            const todos = losDeLaMesa(envio.cuentaId);
            const porLaCaja = await con.guardarSinInternet(todos);
            for (const e of todos) {
              quitarEnvio(e.id);
              con.alAcabar(e, { como: 'guardado', porLaCaja });
            }
            return true;
          }
          await con.esperar(Math.min(8_000, 1_000 * 2 ** (sinRespuesta - 1)));
        } else if (dice.error.codigo === 'fallo_nuestro' && (nuestros += 1) < VECES_SI_ES_NUESTRO) {
          await con.esperar(1_000 * nuestros);
        } else {
          noLlego(envio, elPorque(dice.error));
          await con.releer(envio.cuentaId);
          return false;
        }
        if (estaParado()) return false;
      }
    } finally {
      clearTimeout(reloj);
    }
  }

  async function llevarLosDe(cuentaId: string): Promise<void> {
    let bien = true;
    for (;;) {
      const [siguiente] = losDeLaMesa(cuentaId);
      if (estaParado() || siguiente === undefined) return;
      // Marchar detrás de algo que no llegó sería marchar otra cosa: no se hace, y se dice.
      if (!bien && siguiente.que === 'marchar') noLlego(siguiente, LO_DE_ANTES_NO_LLEGO);
      else bien = await llevar(siguiente);
    }
  }

  const empujar = () => {
    if (estaParado()) return;
    for (const cuentaId of new Set(losEnvios().pendientes.map((e) => e.cuentaId))) {
      if (enMarcha.has(cuentaId)) continue;
      enMarcha.add(cuentaId);
      void llevarLosDe(cuentaId).finally(() => {
        enMarcha.delete(cuentaId);
        // Lo apuntado justo al acabar, que no se quede esperando a otro toque.
        if (losDeLaMesa(cuentaId).length > 0) empujar();
      });
    }
  };

  return {
    empezar: () => {
      if (!estaParado()) return;
      suyo.parado = false;
      dejarDeEscuchar = escucharLosEnvios(empujar);
      empujar();
    },
    parar: () => {
      suyo.parado = true;
      dejarDeEscuchar?.();
      dejarDeEscuchar = null;
    },
  };
}

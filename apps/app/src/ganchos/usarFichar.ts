import { useCallback, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { laDiferenciaConElServidor, usarConElReloj } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { MiFichaje } from '../equipo/contrato.ts';
import { elFichajeAhora } from '../equipo/fichajeVivo.ts';
import { hacerOGuardar } from '../sinConexion/cola.ts';

/**
 * Fichar, con la ubicación (M6½).
 *
 * ── La ubicación se pide siempre, y nunca bloquea ───────────────────────────
 *
 * «Añadir en fichar obligatorio pedir obtener ubicación para fichar.» Se pide
 * **siempre**, antes de mandar nada, y eso es la parte obligatoria.
 *
 * Y si el aparato no la da, **se ficha igual** y se apunta por qué no la había. Un
 * teléfono con el GPS apagado, un sótano sin señal o un permiso denegado hace seis
 * meses en otro navegador no pueden dejar a nadie sin poder entrar a su turno: eso
 * es lo que «nunca se bloquea a nadie por cuadrar» significa cuando lo que está en
 * juego es el registro horario de una persona.
 *
 * Rechazarlo, además, sale peor: lo que consigue es que la gente fiche desde el
 * ordenador de la oficina cuando el móvil no va, y entonces el dato es peor que no
 * tenerlo. Un dato que falta y se dice es un dato; un botón que no responde es un
 * problema.
 *
 * ── Los tres motivos, y por qué son tres y no un texto ──────────────────────
 *
 * Porque la pregunta que se hace después es «¿a cuánta gente le está fallando
 * esto?», y eso no se contesta con frases sueltas. El navegador distingue los tres
 * casos y se guardan tal cual:
 *
 *   `la_nego`              alguien dijo que no al permiso
 *   `sin_senal`            el aparato no ha conseguido situarse
 *   `no_la_da_el_aparato`  este navegador no tiene geolocalización
 *
 * ── Y por qué hay un tope de espera ────────────────────────────────────────
 *
 * Porque el GPS de un móvil dentro de una cocina puede tardar **medio minuto** o
 * no llegar nunca, y ese medio minuto lo pasa una persona mirando un botón que no
 * hace nada con el turno ya empezado. Ocho segundos y se ficha con lo que haya.
 */

/** Lo que se manda al servidor: la posición, o el motivo por el que no la hay. */
export type DondeEstoy =
  | { readonly donde: { latitud: number; longitud: number; precision?: number } }
  | { readonly sin_donde: 'la_nego' | 'sin_senal' | 'no_la_da_el_aparato' };

/** Cuánto se espera a la posición exacta, una vez dado el permiso. */
const ESPERA_AL_GPS = 8_000;

/** Y a la aproximada —la de la wifi—, si la exacta no llega. */
const ESPERA_A_LA_APROXIMADA = 5_000;

/**
 * Lo que puede tardar una persona en contestar «¿Permitir la ubicación?».
 *
 * ── El fallo que esto arregla ────────────────────────────────────────────────
 *
 * El primer fichaje de verdad se guardó «sin señal». No faltaba señal: el reloj
 * de ocho segundos **empezaba a contar con la pregunta del permiso delante**, y
 * leerla y pulsar «Permitir» se come esos ocho segundos. El `timeout` del propio
 * navegador no cuenta ese rato —empieza cuando hay permiso—; el nuestro sí.
 *
 * Así que, mientras la pregunta está delante, se espera lo que haga falta, con un
 * tope por si nadie contesta nunca.
 */
const ESPERA_CON_LA_PREGUNTA_DELANTE = 60_000;

/** Si el navegador ya sabe que puede, que no, o si va a preguntar. */
async function comoEstaElPermiso(): Promise<'dado' | 'negado' | 'lo_preguntara'> {
  try {
    const estado = await navigator.permissions.query({ name: 'geolocation' });
    if (estado.state === 'granted') return 'dado';
    if (estado.state === 'denied') return 'negado';
    return 'lo_preguntara';
  } catch {
    // Safari antiguo no tiene `permissions`: se trata como si fuera a preguntar,
    // que es lo que da más margen.
    return 'lo_preguntara';
  }
}

/** Una petición de posición, con su tope. Nunca lanza. */
function unaPosicion(opciones: PositionOptions, tope: number): Promise<DondeEstoy> {
  return new Promise<DondeEstoy>((resolver) => {
    let contestado = false;
    const contestar = (respuesta: DondeEstoy) => {
      if (contestado) return;
      contestado = true;
      resolver(respuesta);
    };

    // El reloj propio, además del `timeout` de la API: en algunos navegadores el
    // suyo no salta si el permiso se queda esperando una respuesta que nadie da.
    const reloj = setTimeout(() => {
      contestar({ sin_donde: 'sin_senal' });
    }, tope);

    navigator.geolocation.getCurrentPosition(
      (posicion) => {
        clearTimeout(reloj);
        contestar({
          donde: {
            latitud: posicion.coords.latitude,
            longitud: posicion.coords.longitude,
            // `accuracy` puede venir como `NaN` en aparatos raros, y entonces no
            // se manda: un número que no es un número no dice nada.
            ...(Number.isFinite(posicion.coords.accuracy)
              ? { precision: Math.trunc(posicion.coords.accuracy) }
              : {}),
          },
        });
      },
      (fallo) => {
        clearTimeout(reloj);
        // 1 es PERMISSION_DENIED. Los otros dos —posición no disponible y tiempo
        // agotado— son lo mismo desde el punto de vista de quien ficha: no hay
        // señal.
        contestar({ sin_donde: fallo.code === 1 ? 'la_nego' : 'sin_senal' });
      },
      opciones,
    );
  });
}

/**
 * Preguntar al navegador dónde está.
 *
 * **No lanza nunca.** Cualquier fallo es un motivo, porque el resultado de esta
 * función se usa para fichar y fichar no puede fallar por esto.
 *
 * Dos intentos: primero la posición **exacta** —el GPS del móvil—, y si no llega,
 * la **aproximada** —la que da la wifi, en uno o dos segundos—. Un ordenador o un
 * TPV no tienen GPS, y dentro de una cocina el del móvil puede no llegar nunca;
 * la aproximada sí, y con su precisión apuntada vale para saber si se fichó en
 * el local o en casa.
 */
export async function preguntarDondeEstoy(): Promise<DondeEstoy> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    return { sin_donde: 'no_la_da_el_aparato' };
  }

  const permiso = await comoEstaElPermiso();
  if (permiso === 'negado') return { sin_donde: 'la_nego' };

  const exacta = await unaPosicion(
    { enableHighAccuracy: true, timeout: ESPERA_AL_GPS, maximumAge: 30_000 },
    permiso === 'lo_preguntara' ? ESPERA_CON_LA_PREGUNTA_DELANTE : ESPERA_AL_GPS + 500,
  );
  if (!('sin_donde' in exacta) || exacta.sin_donde !== 'sin_senal') return exacta;

  return unaPosicion(
    { enableHighAccuracy: false, timeout: ESPERA_A_LA_APROXIMADA, maximumAge: 300_000 },
    ESPERA_A_LA_APROXIMADA + 500,
  );
}

export interface Fichar {
  readonly mio: MiFichaje | undefined;
  readonly cargando: boolean;
  /**
   * Si no se ha podido leer (entrega V, 23-sep). **No es lo mismo que no poder
   * fichar**: el widget del Panel lo confundía y le decía a Richi, director, «tu
   * acceso no incluye fichar» el día que la API iba por delante de la base.
   */
  readonly noSeHaPodidoLeer: boolean;
  readonly volverALeer: () => void;
  /** Mientras se busca la ubicación y se manda. Es lo que dura el botón apagado. */
  readonly fichando: boolean;
  /** Qué está pasando, para decirlo en el botón: «Buscando dónde estás…». */
  readonly paso: 'quieto' | 'buscando_ubicacion' | 'apuntando';
  readonly error: ErrorDeLaApi | null;
  /**
   * El último fichaje, para poder decir «fichado a las 09:12, en el local». Con
   * `guardado`, se hizo sin señal: está en el móvil y sale solo al volver (0070).
   */
  readonly acabaDe: {
    readonly entro: boolean;
    readonly metros: number | null;
    readonly guardado?: boolean;
  } | null;
  readonly entrar: () => void;
  readonly salir: () => void;
  /** La pausa de descanso (0068): no pide la ubicación, cuelga del turno. */
  readonly empezarPausa: () => void;
  readonly volverDeLaPausa: () => void;
  readonly olvidarElAviso: () => void;
}

/**
 * **Lo que se ve al fichar sin señal** (0070): lo mismo que si hubiera salido, para que
 * nadie toque dos veces «Fichar la entrada». Cuando llega a Estook, lo que diga el
 * servidor manda.
 */
function comoQuedaSinSenal(
  mio: MiFichaje | undefined,
  que: 'fichar_entrada' | 'fichar_salida' | 'empezar_pausa' | 'acabar_pausa',
): MiFichaje | undefined {
  if (mio === undefined) return mio;
  // Solo para pintarlo mientras no llega: la hora de verdad la pone el servidor (regla 10).
  const ahora = new Date(Date.now()).toISOString();
  if (que === 'fichar_entrada') {
    return {
      ...mio,
      abierto: {
        fichajeId: 'sin-mandar',
        entroEn: ahora,
        local: mio.abierto?.local ?? '',
        localId: mio.abierto?.localId ?? '',
        minutos: 0,
        metros: null,
      },
    };
  }
  if (que === 'fichar_salida') return { ...mio, abierto: null, enPausaDesde: null };
  if (que === 'empezar_pausa') return { ...mio, enPausaDesde: ahora };
  return { ...mio, enPausaDesde: null };
}

export function usarFichar(): Fichar {
  const { cliente, yo } = usarSesion();
  const cache = useQueryClient();
  const [paso, setPaso] = useState<Fichar['paso']>('quieto');
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [acabaDe, setAcabaDe] = useState<Fichar['acabaDe']>(null);

  const consulta = useQuery({
    queryKey: ['mi_fichaje'],
    queryFn: async (): Promise<MiFichaje> => {
      const respuesta = await cliente.consultar<MiFichaje>('mi_fichaje');
      if (!respuesta.ok) throw new Error(respuesta.error.codigo);
      return respuesta.datos;
    },
    // Un minuto: es lo que tarda en cambiar el «llevas 3 h 12 min» a los 13. Más
    // corto sería una peticion por minuto para mover un número, y más largo
    // dejaría el contador parado mientras alguien lo mira.
    staleTime: 60_000,
  });

  const pausa = useCallback(
    async (que: 'empezar_pausa' | 'acabar_pausa') => {
      setError(null);
      setPaso('apuntando');
      // Sin señal se guarda y sale sola al volver (0070).
      const hecho = await hacerOGuardar(
        cliente,
        que,
        {},
        {
          de: yo?.personaId ?? '',
          que: que === 'empezar_pausa' ? 'Empezar la pausa' : 'Volver de la pausa',
        },
      );
      setPaso('quieto');
      if (hecho.tipo === 'error') {
        setError(hecho.error);
        return;
      }
      if (hecho.tipo === 'guardado') {
        cache.setQueryData<MiFichaje>(['mi_fichaje'], (mio) => comoQuedaSinSenal(mio, que));
        return;
      }
      await cache.invalidateQueries({ queryKey: ['mi_fichaje'] });
      await cache.invalidateQueries({ queryKey: ['fichajes_de_hoy'] });
    },
    [cliente, cache, yo?.personaId],
  );

  const fichar = useCallback(
    async (que: 'fichar_entrada' | 'fichar_salida') => {
      setError(null);
      setPaso('buscando_ubicacion');
      const donde = await preguntarDondeEstoy();

      setPaso('apuntando');
      // **Sin señal se guarda** (0070, mejora 15): la ubicación sí se tiene (el GPS
      // no necesita datos), y la hora la pone el servidor al volver.
      const hecho = await hacerOGuardar<{ metros: number | null; enElLocal: boolean | null }>(
        cliente,
        que,
        donde,
        { de: yo?.personaId ?? '', que: que === 'fichar_entrada' ? 'Entrada' : 'Salida' },
      );
      setPaso('quieto');

      if (hecho.tipo === 'error') {
        setError(hecho.error);
        return;
      }
      if (hecho.tipo === 'guardado') {
        setAcabaDe({ entro: que === 'fichar_entrada', metros: null, guardado: true });
        cache.setQueryData<MiFichaje>(['mi_fichaje'], (mio) => comoQuedaSinSenal(mio, que));
        return;
      }

      setAcabaDe({ entro: que === 'fichar_entrada', metros: hecho.datos.metros });
      // Lo que cambia con un fichaje: lo mío, quién está trabajando y el resumen
      // del equipo. Las tres se piden desde sitios distintos, así que se invalidan
      // aquí y no en cada pantalla.
      await cache.invalidateQueries({ queryKey: ['mi_fichaje'] });
      await cache.invalidateQueries({ queryKey: ['fichajes_de_hoy'] });
      await cache.invalidateQueries({ queryKey: ['resumen_del_equipo'] });
      await cache.invalidateQueries({ queryKey: ['un_indicador'] });
      await cache.invalidateQueries({ queryKey: ['una_persona'] });
      await cache.invalidateQueries({ queryKey: ['mi_primer_dia'] });
    },
    [cliente, cache, yo?.personaId],
  );

  // **En vivo** (0171): «Hoy llevas…» se mueve en el segundo en que se cumple cada minuto.
  const recibido = consulta.dataUpdatedAt;
  const diferencia = laDiferenciaConElServidor(consulta.data?.leidoEn, recibido);
  const vivo = usarConElReloj(
    (ahora) =>
      consulta.data === undefined
        ? undefined
        : {
            base: consulta.data,
            mio: elFichajeAhora(consulta.data, ahora + diferencia, recibido + diferencia),
          },
    (a, b) =>
      a === b ||
      (a !== undefined &&
        b !== undefined &&
        a.base === b.base &&
        a.mio.minutosDeHoy === b.mio.minutosDeHoy &&
        a.mio.abierto?.minutos === b.mio.abierto?.minutos),
  );
  const mio = vivo?.mio;

  return {
    mio,
    cargando: consulta.isPending,
    noSeHaPodidoLeer: consulta.isError,
    volverALeer: () => {
      void consulta.refetch();
    },
    fichando: paso !== 'quieto',
    paso,
    error,
    acabaDe,
    entrar: () => {
      void fichar('fichar_entrada');
    },
    salir: () => {
      void fichar('fichar_salida');
    },
    empezarPausa: () => {
      void pausa('empezar_pausa');
    },
    volverDeLaPausa: () => {
      void pausa('acabar_pausa');
    },
    olvidarElAviso: () => {
      setAcabaDe(null);
    },
  };
}

/**
 * Lo que se dice al acabar de fichar, igual en el Panel y en el «+»: apuntado, a
 * cuántos metros, o **guardado sin señal**, que sale solo al volver (0070).
 */
export function loQueDiceElFichaje(acabaDe: NonNullable<Fichar['acabaDe']>): {
  readonly texto: string;
  readonly guardado: boolean;
} {
  if (acabaDe.guardado === true) {
    return {
      texto: `${acabaDe.entro ? 'Entrada' : 'Salida'} guardada sin señal: sale sola al volver.`,
      guardado: true,
    };
  }
  const metros = acabaDe.metros === null ? '' : `, a ${String(acabaDe.metros)} m del local`;
  return { texto: `${acabaDe.entro ? 'Entrada' : 'Salida'} apuntada${metros}.`, guardado: false };
}

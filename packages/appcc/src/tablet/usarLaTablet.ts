import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ClienteApi, ErrorDeLaApi } from '@estook/cliente-api';
import type { LoDeLaTablet, PersonaDeLaTablet } from '../contrato.ts';
import { conLoPendiente } from '../loPendiente.ts';
import { SOLO_CON_INTERNET, type ResultadoDeApuntar } from '../puerta.tsx';
import {
  claveNueva,
  elError,
  escucharLaCola,
  laCola,
  loQueEspera,
  mandar,
  meterEnLaCola,
  subirLaCola,
} from './laCola.ts';

/** Lo que sabe y lo que apunta la tablet de cocina (0238), con internet o sin él. */

const CADA = 30_000;
const COPIA = 'estook.tablet-del-appcc.copia';

/** Lo último que contestó Estook, para seguir viéndolo sin internet y al encender. */
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- la forma la afirma quien la guardó
function leerLaCopia<T>(cual: string): T | undefined {
  try {
    const guardada = globalThis.localStorage.getItem(`${COPIA}.${cual}`);
    return guardada === null ? undefined : (JSON.parse(guardada) as T);
  } catch {
    return undefined;
  }
}
function guardarLaCopia(cual: string, datos: unknown): void {
  try {
    globalThis.localStorage.setItem(`${COPIA}.${cual}`, JSON.stringify(datos));
  } catch {
    // Sin sitio, solo se pierde lo de verlo sin internet.
  }
}

/** Lo que se guarda para verlo sin internet: lo del día y lo que se puede enfriar o etiquetar. */
const CON_COPIA: ReadonlySet<string> = new Set(['appcc_para_la_cocina', 'appcc_los_alergenos']);

export class FalloDeLaTablet extends Error {
  constructor(readonly error: ErrorDeLaApi) {
    super(error.codigo);
  }
}

export function usarLaTablet(cliente: ClienteApi, llave: string) {
  const cache = useQueryClient();
  const cola = useSyncExternalStore(escucharLaCola, laCola, laCola);
  const clave = useMemo(() => ['la_tablet_del_appcc', llave] as const, [llave]);
  const lectura = useQuery({
    queryKey: clave,
    queryFn: async () => {
      const respuesta = await cliente.ejecutar<LoDeLaTablet>('la_tablet_del_appcc', { llave });
      if (respuesta.ok) {
        guardarLaCopia('hoy', respuesta.datos);
        return { ...respuesta.datos, conInternet: true };
      }
      const copia = leerLaCopia<LoDeLaTablet>('hoy');
      if (respuesta.error.codigo !== 'sin_conexion' || copia === undefined) {
        throw new FalloDeLaTablet(respuesta.error);
      }
      return { ...copia, conInternet: false };
    },
    refetchInterval: CADA,
    refetchOnWindowFocus: true,
    // Sin internet también se pregunta: la contesta la copia.
    networkMode: 'always',
    retry: false,
  });

  const refrescar = useCallback(
    () =>
      Promise.all(
        [
          'la_tablet_del_appcc',
          'appcc_lo_de_dentro',
          'appcc_para_la_cocina',
          'appcc_los_alergenos',
          'appcc_del_pedido',
        ].map((k) => cache.invalidateQueries({ queryKey: [k] })),
      ),
    [cache],
  );

  // Al volver internet, sube lo guardado, y se vuelve a leer.
  const conInternet = lectura.data?.conInternet === true;
  const leidoEn = lectura.dataUpdatedAt;
  const esperan = cola.some((c) => c.porque === undefined);
  useEffect(() => {
    if (!conInternet || !esperan) return;
    void subirLaCola(cliente, llave).then((salidas) => (salidas > 0 ? refrescar() : undefined));
  }, [conInternet, esperan, leidoEn, cliente, llave, refrescar]);

  const datos = lectura.data;
  const hoy = useMemo(
    () =>
      datos === undefined
        ? undefined
        : conLoPendiente(
            datos.hoy,
            cola
              .filter((c) => c.porque === undefined)
              .map((c) => ({
                comando: c.operacion,
                entrada: c.entrada,
                hechoEn: c.hechoEn,
                yo: { personaId: c.personaId, nombre: c.nombre },
              })),
            null,
            Date.now(),
          ),
    [datos, cola],
  );

  const leerComo = useCallback(
    async <T>(
      quien: PersonaDeLaTablet,
      consulta: string,
      entrada: Readonly<Record<string, string>>,
    ): Promise<T> => {
      const respuesta = await cliente.ejecutar<T>('ver_en_la_tablet_del_appcc', {
        llave,
        persona_id: quien.personaId,
        consulta,
        entrada,
      });
      if (respuesta.ok) {
        if (CON_COPIA.has(consulta)) guardarLaCopia(consulta, respuesta.datos);
        return respuesta.datos;
      }
      const copia = CON_COPIA.has(consulta) ? leerLaCopia<T>(consulta) : undefined;
      if (copia !== undefined && respuesta.error.codigo === 'sin_conexion') return copia;
      throw new Error(respuesta.error.codigo);
    },
    [cliente, llave],
  );

  /**
   * Apuntar a nombre de quien ha tocado su cara. **En orden**: si algo espera, esto se pone detrás; contar qué
   * se hizo con un problema antes de que suba el problema sería decirle a Estook algo que no conoce.
   */
  const apuntarComo = useCallback(
    async <T>(
      quien: PersonaDeLaTablet,
      operacion: string,
      entrada: unknown,
      que: string,
      pedirElPin: () => Promise<string | null>,
    ): Promise<ResultadoDeApuntar<T>> => {
      const cosa = {
        id: claveNueva(),
        personaId: quien.personaId,
        nombre: quien.nombre,
        operacion,
        entrada,
        hechoEn: Date.now(),
        que,
      };
      if (SOLO_CON_INTERNET.has(operacion)) {
        let pin: string | undefined;
        if (operacion === 'resolver_el_problema') {
          const puesto = await pedirElPin();
          if (puesto === null) {
            return {
              tipo: 'error',
              error: elError('No se ha guardado.', 'Falta el PIN de quien lo da por resuelto.'),
            };
          }
          pin = puesto;
        }
        await subirLaCola(cliente, llave);
        if (loQueEspera().length > 0) {
          return {
            tipo: 'error',
            error: elError(
              'Ahora no hay internet.',
              'Lo apuntado está guardado. Esto se hace cuando vuelva.',
            ),
          };
        }
        const respuesta = await mandar<T>(cliente, llave, cosa, pin === undefined ? {} : { pin });
        if (!respuesta.ok) return { tipo: 'error', error: respuesta.error };
        await refrescar();
        return { tipo: 'hecho', datos: respuesta.datos };
      }
      if (loQueEspera().length > 0) {
        meterEnLaCola(cosa);
        await subirLaCola(cliente, llave);
        await refrescar();
        return { tipo: 'guardado' };
      }
      const respuesta = await mandar<T>(cliente, llave, cosa);
      if (respuesta.ok) {
        await refrescar();
        return { tipo: 'hecho', datos: respuesta.datos };
      }
      if (respuesta.error.codigo === 'sin_conexion') {
        meterEnLaCola(cosa);
        await refrescar();
        return { tipo: 'guardado' };
      }
      return { tipo: 'error', error: respuesta.error };
    },
    [cliente, llave, refrescar],
  );

  return {
    datos,
    hoy,
    conInternet,
    esperan: cola.filter((c) => c.porque === undefined).length,
    noSubieron: cola.filter((c) => c.porque !== undefined),
    fallo:
      lectura.error instanceof FalloDeLaTablet && datos === undefined ? lectura.error.error : null,
    /** Quitada desde Estook: aunque quede una copia, ya no enseña nada. */
    quitada:
      lectura.error instanceof FalloDeLaTablet && lectura.error.error.codigo === 'aparato_retirado',
    leerComo,
    apuntarComo,
  };
}

/** Al quitarla, no se queda nada del local en ella. */
export function olvidarLasCopias(): void {
  try {
    for (const cual of ['hoy', ...CON_COPIA]) {
      globalThis.localStorage.removeItem(`${COPIA}.${cual}`);
    }
  } catch {
    // Sin almacenamiento no había nada que quitar.
  }
}

import { useCallback, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { puedeVer } from '@estook/permisos';
import type { AppccDeHoy } from '../appcc/contrato.ts';
import { conLoPendiente } from '../appcc/loPendiente.ts';
import {
  guardarParaDespues,
  hacerOGuardar,
  loPendienteDe,
  mandarLoPendiente,
} from '../sinConexion/cola.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLoPendiente } from './usarLaRed.ts';
import { usarLectura } from './usarLectura.ts';

/** Lo que cambia al apuntar algo: hoy, el historial y, si se tira o se devuelve, el Almacén. */
const LO_QUE_CAMBIA = [
  'appcc_de_hoy',
  'appcc_del_mes',
  'appcc_del_dia',
  'appcc_del_pedido',
  'appcc_lo_de_dentro',
];
const DEL_ALMACEN = ['mis_productos', 'almacen_hoy', 'mis_mermas', 'merma_de_hoy', 'mis_albaranes'];

/** Lo que decide quien lleva el APPCC sobre todo el día: se hace viéndolo al día, no a ciegas. */
const SOLO_CON_INTERNET: ReadonlySet<string> = new Set([
  'cerrar_el_appcc',
  'resolver_el_problema',
  'corregir_en_el_appcc',
  'aprobar_el_appcc',
]);

/** Hoy en el APPCC, con lo apuntado en este móvil que aún no ha subido (0236). */
export function usarElAppccDeHoy(activa = true) {
  const { yo, permisos } = usarSesion();
  const lectura = usarLectura<AppccDeHoy>(
    'appcc_de_hoy',
    {},
    activa && puedeVer(permisos, 'accion.apuntar_appcc'),
  );
  const { pendientes } = usarLoPendiente(yo?.personaId ?? null);
  const datos = useMemo(
    () =>
      lectura.data === undefined
        ? undefined
        : conLoPendiente(
            lectura.data,
            pendientes,
            yo === null ? null : { personaId: yo.personaId, nombre: yo.nombre },
            Date.now(),
          ),
    [lectura.data, pendientes, yo],
  );
  return { ...lectura, datos };
}

export type ResultadoDeApuntar<T> =
  | { readonly tipo: 'hecho'; readonly datos: T }
  | { readonly tipo: 'guardado' }
  | { readonly tipo: 'error'; readonly error: ErrorDeLaApi };

/**
 * Apuntar en el APPCC, con señal o sin ella.
 *
 * **En orden**: si queda algo sin subir, esto se pone detrás y sale después. Contar qué se hizo con un
 * problema antes de que suba el problema sería decirle a Estook algo que no conoce.
 */
export function usarApuntarEnElAppcc() {
  const { cliente, yo } = usarSesion();
  const cache = useQueryClient();
  const de = yo?.personaId ?? '';

  return useCallback(
    async function apuntar<T>(
      comando: string,
      entrada: unknown,
      que: string,
      tocaElAlmacen = false,
    ): Promise<ResultadoDeApuntar<T>> {
      let resultado: ResultadoDeApuntar<T>;
      if (SOLO_CON_INTERNET.has(comando)) {
        // Lo que se guardó sin señal va antes: el día se cierra con todo dentro.
        await mandarLoPendiente(cliente, de);
        const respuesta = await cliente.ejecutar<T>(comando, entrada);
        resultado = respuesta.ok
          ? { tipo: 'hecho', datos: respuesta.datos }
          : { tipo: 'error', error: respuesta.error };
      } else if (loPendienteDe(de).length > 0) {
        await guardarParaDespues(comando, entrada, { de, que });
        await mandarLoPendiente(cliente, de);
        resultado = { tipo: 'guardado' };
      } else {
        resultado = await hacerOGuardar<T>(cliente, comando, entrada, { de, que });
      }
      if (resultado.tipo !== 'error') {
        await Promise.all(
          [...LO_QUE_CAMBIA, ...(tocaElAlmacen ? DEL_ALMACEN : [])].map((clave) =>
            cache.invalidateQueries({ queryKey: [clave] }),
          ),
        );
      }
      return resultado;
    },
    [cliente, de, cache],
  );
}

/** Refrescar el APPCC tras un comando que no se guarda sin señal. */
export function usarRefrescarElAppcc() {
  const cache = useQueryClient();
  return useCallback(
    () => Promise.all(LO_QUE_CAMBIA.map((clave) => cache.invalidateQueries({ queryKey: [clave] }))),
    [cache],
  );
}

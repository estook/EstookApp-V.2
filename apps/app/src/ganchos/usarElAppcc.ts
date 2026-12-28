import { useCallback, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  conLoPendiente,
  SOLO_CON_INTERNET,
  type AppccDeHoy,
  type ResultadoDeApuntar,
} from '@estook/appcc';
import { puedeVer } from '@estook/permisos';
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
  'appcc_para_la_cocina',
  'appcc_los_alergenos',
  // Para Sanidad (0239).
  'appcc_en_el_panel',
  'appcc_los_papeles',
  'appcc_las_instrucciones',
  'appcc_el_plan',
  'appcc_el_repaso',
  'appcc_el_lote',
  'appcc_la_retirada',
  'appcc_para_sanidad',
];
const DEL_ALMACEN = ['mis_productos', 'almacen_hoy', 'mis_mermas', 'merma_de_hoy', 'mis_albaranes'];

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

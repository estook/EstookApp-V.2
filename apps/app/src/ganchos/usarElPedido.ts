import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarLectura } from './usarLectura.ts';
import { usarRefrescarCompras } from './usarRefrescarCompras.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import {
  SIN_CAMBIOS,
  comoSeManda,
  hayCambios,
  loQueQueda,
  yaGuardado,
  type Cambios,
} from '../compras/cambiosDelPedido.ts';
import type { UnPedido } from '../compras/contrato.ts';

/** Lo que se espera después del último toque: varios «+» seguidos son un solo guardado. */
const ESPERA_MS = 700;
/** Cada cuánto se vuelve a intentar si no hay conexión. */
const OTRA_VEZ_MS = 6_000;
/** Lo que se arregla solo volviendo a intentarlo: ahí no se pierde nada de lo puesto. */
const SE_REINTENTA: ReadonlySet<string> = new Set(['sin_conexion', 'fallo_nuestro']);

/**
 * Un pedido que **se guarda solo** (0199, 24).
 *
 *   · Un guardado cada vez, y lo que se toque mientras sale en el siguiente.
 *   · Si otra persona lo ha cambiado, se lee lo suyo, se pone lo tuyo encima y se guarda.
 *   · Sin conexión se queda en la pantalla, se dice y se vuelve a intentar.
 *   · Al salir de la página se guarda lo que falte.
 *
 * Uno ya enviado **no**: el proveedor ya lo tiene, y se guarda con su botón (`soloAMano`).
 */
export function usarElPedido(pedidoId: string, soloAMano: boolean) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const refrescar = usarRefrescarCompras();
  const consulta = usarLectura<UnPedido>('un_pedido', { pedido_id: pedidoId });

  const [cambios, setCambios] = useState<Cambios>(SIN_CAMBIOS);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const pendiente = useRef<Cambios>(SIN_CAMBIOS);
  const enMarcha = useRef<Promise<ErrorDeLaApi | null> | null>(null);
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seHaGuardado = useRef(false);
  const montado = useRef(true);

  const poner = useCallback((c: Cambios) => {
    pendiente.current = c;
    if (montado.current) setCambios(c);
  }, []);

  const guardarLoQueHay = useCallback(async (): Promise<ErrorDeLaApi | null> => {
    const clave = ['un_pedido', { pedido_id: pedidoId }];
    let conflictos = 0;
    while (hayCambios(pendiente.current)) {
      const datos = cache.getQueryData<UnPedido>(clave);
      if (datos === undefined) return null;
      const salen = pendiente.current;
      const respuesta = await cliente.ejecutar<{ version?: string }>(
        'cambiar_pedido',
        comoSeManda(datos, salen),
      );
      if (!respuesta.ok) {
        const { codigo } = respuesta.error;
        if (codigo === 'lo_cambio_otra_persona' && conflictos < 5) {
          conflictos += 1;
          await cache.refetchQueries({ queryKey: clave, exact: true });
          continue;
        }
        if (!SE_REINTENTA.has(codigo)) {
          // Un «no» de verdad (ya se ha enviado, un producto desactivado): se ve lo que hay.
          poner(loQueQueda(pendiente.current, salen));
          await cache.refetchQueries({ queryKey: clave, exact: true });
        }
        return respuesta.error;
      }
      seHaGuardado.current = true;
      // Una lectura que salió antes de guardar traería lo de antes.
      await cache.cancelQueries({ queryKey: clave, exact: true });
      cache.setQueryData<UnPedido>(clave, yaGuardado(datos, salen, respuesta.datos.version));
      poner(loQueQueda(pendiente.current, salen));
    }
    return null;
  }, [cache, cliente, pedidoId, poner]);

  /** Guarda ya lo que falte. Devuelve el error, si no ha podido. */
  const guardar = useCallback(async (): Promise<ErrorDeLaApi | null> => {
    if (reloj.current !== null) clearTimeout(reloj.current);
    reloj.current = null;
    do {
      enMarcha.current ??= guardarLoQueHay().finally(() => {
        enMarcha.current = null;
      });
      const fallo = await enMarcha.current;
      if (montado.current) setError(fallo);
      if (fallo !== null) {
        if (montado.current && !soloAMano && SE_REINTENTA.has(fallo.codigo)) {
          reloj.current = setTimeout(() => void guardar(), OTRA_VEZ_MS);
        }
        return fallo;
      }
    } while (hayCambios(pendiente.current));
    return null;
  }, [guardarLoQueHay, soloAMano]);

  const cambiar = useCallback(
    (que: (antes: Cambios) => Cambios) => {
      poner(que(pendiente.current));
      if (soloAMano) return;
      if (reloj.current !== null) clearTimeout(reloj.current);
      reloj.current = setTimeout(() => void guardar(), ESPERA_MS);
    },
    [guardar, poner, soloAMano],
  );

  /** Deja lo que hay sin guardar y vuelve a lo leído. Solo tiene sentido en uno ya enviado. */
  const dejarlo = useCallback(() => {
    poner(SIN_CAMBIOS);
    setError(null);
  }, [poner]);

  // Con el último `guardar` a mano, para lo que pasa al salir y al volver la conexión.
  const ultimo = useRef({ guardar, refrescar, soloAMano });
  useEffect(() => {
    ultimo.current = { guardar, refrescar, soloAMano };
  });
  useEffect(() => {
    montado.current = true;
    const yaMismo = () => {
      if (!ultimo.current.soloAMano && hayCambios(pendiente.current)) void ultimo.current.guardar();
    };
    const alEsconderse = () => {
      if (document.visibilityState === 'hidden') yaMismo();
    };
    window.addEventListener('online', yaMismo);
    document.addEventListener('visibilitychange', alEsconderse);
    return () => {
      window.removeEventListener('online', yaMismo);
      document.removeEventListener('visibilitychange', alEsconderse);
      montado.current = false;
      const { guardar: guardarlo, refrescar: volverALeer, soloAMano: aMano } = ultimo.current;
      const falta = !aMano && hayCambios(pendiente.current);
      if (falta) void guardarlo().then(() => volverALeer());
      else if (seHaGuardado.current) void volverALeer();
    };
  }, []);

  /**
   * Después de enviarlo, de invitar a alguien o de que diga «Listo». Se espera a lo que enseña esta
   * página, para que la hoja se cierre con lo nuevo ya puesto; lo de las demás pantallas se lee por
   * detrás: esperar a todo dejaba la hoja abierta varios segundos con mala conexión.
   */
  const releer = useCallback(async () => {
    await Promise.all(
      ['un_pedido', 'ayuda_con_el_pedido'].map((clave) =>
        cache.invalidateQueries({ queryKey: [clave] }),
      ),
    );
    void refrescar();
  }, [cache, refrescar]);

  return { consulta, cambios, cambiar, guardar, dejarlo, releer, error, setError };
}

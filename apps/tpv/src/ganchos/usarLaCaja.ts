import { useCallback, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarSesion } from '../sesion/Sesion.tsx';
import { FalloDeLaSala, usarAlSegundo, usarLaCola } from './usarLaSala.ts';
import type { ComoVaLaCaja, LaCajaDelAparato } from '../caja/tipos.ts';
import { laCajaParaWindows } from '../datos/laCajaParaWindows.ts';
import { guardarLaCopia, leerLaCopia } from '../sinInternet/laCopia.ts';
import { laCola } from '../sinInternet/laCola.ts';
import { decirLaCajaAbierta, hayCaja, loCobradoEnLaCaja } from '../sinInternet/laCaja.ts';
import {
  comoVaConLoGuardado,
  laCajaConLoGuardado,
  losCobrosDeLaCola,
  type CobroParaLaCaja,
} from '../sinInternet/laCajaSinInternet.ts';

/** Con los avisos al momento, cada dos minutos por si alguno se pierde; sin ellos, como antes. */
const POR_SI_ACASO = 120_000;
const SIN_AVISOS = 30_000;

/** Cómo se lee la caja: la misma lectura para verla y para tenerla lista. */
function laLecturaDeLaCaja(cliente: ReturnType<typeof usarSesion>['cliente']) {
  return {
    queryKey: ['caja', 'la_caja'],
    queryFn: async () => {
      const respuesta = await cliente.consultar<LaCajaDelAparato>('la_caja', {});
      if (respuesta.ok) {
        guardarLaCopia('la_caja', respuesta.datos);
        return respuesta.datos;
      }
      if (respuesta.error.codigo === 'sin_conexion') {
        const guardada = leerLaCopia<LaCajaDelAparato>('la_caja');
        if (guardada !== undefined) return guardada;
      }
      throw new FalloDeLaSala(respuesta.error);
    },
    // **Media hora en la memoria** (0205), y no cinco minutos: quien lleva un rato en otra pantalla
    // abre Cobrar con ella y se pone al día por detrás. Estook comprueba la caja al cobrar.
    gcTime: 30 * 60_000,
  };
}

/**
 * **La caja, lista antes de cobrar** (0205). El comandero no la enseña en ningún sitio, así que la
 * primera vez que se le daba a «Cobrar» había que esperar a leerla. Se lee al entrar en la mesa.
 */
export function usarTenerListaLaCaja(cobra: boolean): void {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  useEffect(() => {
    if (!cobra) return;
    // Si no se puede leer ahora, no pasa nada: Cobrar la lee al abrirse, y lo dice.
    cache.query({ ...laLecturaDeLaCaja(cliente), staleTime: 60_000 }).catch(() => undefined);
  }, [cobra, cache, cliente]);
}

/**
 * **La caja de este aparato** (0144): si está abierta, lo que se propone al abrir, los ajustes y lo
 * que puede hacer quien está. Se relee al cambiar algo de la caja: si la
 * abre, la cierra, la entrega o le mueve dinero otro aparato, avisa al momento (0225).
 *
 * **Sin internet** (M20C · 2, 0157), lo último que leyó el aparato, con lo abierto o cerrado aquí
 * sin internet: la caja sigue cobrando.
 */
export function usarLaCaja() {
  const { cliente } = usarSesion();
  const cola = usarLaCola();
  const conectado = usarAlSegundo();
  const leida = useQuery({
    ...laLecturaDeLaCaja(cliente),
    refetchInterval: conectado ? POR_SI_ACASO : SIN_AVISOS,
  });
  const data = useMemo(
    () => (leida.data === undefined ? undefined : laCajaConLoGuardado(leida.data, cola)),
    [leida.data, cola],
  );
  // **La caja de centro sabe qué caja está abierta** (0157): en ella van los cobros de los comanderos.
  const turnoAbierto = data?.cajon == null ? undefined : (data.abierta?.turnoId ?? null);
  useEffect(() => {
    if (turnoAbierto === undefined || laCajaParaWindows() === null || !hayCaja()) return;
    void decirLaCajaAbierta(turnoAbierto);
  }, [turnoAbierto]);
  return { ...leida, data };
}

/** Lo que se guarda de «Cómo va», con la hora a la que se leyó. */
interface ComoVaLeido {
  readonly datos: ComoVaLaCaja;
  readonly en: number;
}

/**
 * **«Cómo va»** (el X). Sin internet (0157): lo último que dijo Estook, más lo cobrado y movido aquí
 * sin internet y lo que los comanderos cobraron a través de la caja. `sinInternet` dice cuántos cobros
 * van sin confirmar todavía.
 */
export function usarComoVa(activo = true) {
  const { cliente, aparato } = usarSesion();
  const caja = usarLaCaja();
  const cola = usarLaCola();
  const leido = useQuery({
    queryKey: ['caja', 'como_va_la_caja'],
    enabled: activo,
    queryFn: async (): Promise<{
      readonly leido: ComoVaLeido | null;
      readonly deOtros: readonly CobroParaLaCaja[];
      readonly sinInternet: boolean;
    }> => {
      const r = await cliente.consultar<ComoVaLaCaja>('como_va_la_caja', {});
      if (r.ok) {
        const leido = { datos: r.datos, en: Date.now() };
        guardarLaCopia('como_va', leido);
        return { leido, deOtros: [], sinInternet: false };
      }
      if (r.error.codigo !== 'sin_conexion' && r.error.codigo !== 'no_existe') {
        throw new FalloDeLaSala(r.error);
      }
      if (r.error.codigo === 'no_existe' && !laCola().some((c) => c.nombre === 'abrir_caja')) {
        throw new FalloDeLaSala(r.error);
      }
      // Lo que cobraron los comanderos a través de la caja (lo de esta caja ya está en su cola).
      const enLaCaja = await loCobradoEnLaCaja();
      const deOtros = (enLaCaja?.cobros ?? [])
        .filter((c) => c.terminalId !== aparato.terminalId)
        .map((c) => ({
          id: c.lo.id,
          turnoId: c.lo.turnoId,
          en: Date.parse(c.lo.cobradoEn),
          pagos: c.lo.pagos,
          propina: c.lo.propina,
          propinaAlBote: c.lo.propinaAlBote,
        }));
      return { leido: leerLaCopia<ComoVaLeido>('como_va') ?? null, deOtros, sinInternet: true };
    },
  });
  const data = useMemo(() => {
    if (leido.data === undefined || caja.data === undefined) return undefined;
    if (!leido.data.sinInternet && leido.data.leido !== null) {
      return { ...leido.data.leido.datos, sinInternet: 0 };
    }
    const deAqui = losCobrosDeLaCola(cola);
    const ids = new Set(deAqui.map((c) => c.id));
    return comoVaConLoGuardado({
      leido: leido.data.leido,
      caja: caja.data,
      cobros: [...deAqui, ...leido.data.deOtros.filter((c) => !ids.has(c.id))],
      cola,
    });
  }, [leido.data, caja.data, cola]);
  return { ...leido, data, cajaCargando: caja.isLoading };
}

/** Lo de la caja y la sala, otra vez: después de abrir, cobrar, mover dinero o cerrar. */
export function usarRecargarLaCaja(): () => Promise<void> {
  const cache = useQueryClient();
  return useCallback(async () => {
    await Promise.all([
      cache.invalidateQueries({ queryKey: ['caja'] }),
      cache.invalidateQueries({ queryKey: ['sala'] }),
    ]);
  }, [cache]);
}

/** Si el fallo pide el PIN de un encargado (`lo_aprueba_un_encargado`). */
export function pideEncargado(error: ErrorDeLaApi | null): boolean {
  return error?.codigo === 'lo_aprueba_un_encargado';
}

/** Un id para lo que nace en el aparato: repetir el mismo toque no hace dos cosas (0121). */
export function idNuevo(): string {
  return crypto.randomUUID();
}

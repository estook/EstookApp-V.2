import { useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { coloresDeLosRestaurantes } from '@estook/ui';
import type { PeriodoDelCentro } from '@estook/dominio';
import { puedeVer } from '@estook/permisos';
import {
  CLAVE_DE_MIS_CHATS,
  type AppccDeLosLocales,
  type MisChats,
  type MisRestaurantes,
} from '../centro/contrato.ts';
import { usarSesion } from '../sesion/Sesion.tsx';

/** Lo que comparten las pantallas del Centro de control (0230) y el botón de volver a él. */

const CADA_MINUTO = 60_000;
export const CLAVE_DE_MIS_RESTAURANTES = 'mis_restaurantes';

/** Sus restaurantes, con lo de hoy, la semana o el mes. Se pone al día cada minuto con la app a la vista. */
export function usarMisRestaurantes(
  periodo: PeriodoDelCentro = 'hoy',
): UseQueryResult<MisRestaurantes> {
  const { cliente } = usarSesion();
  return useQuery({
    queryKey: [CLAVE_DE_MIS_RESTAURANTES, periodo],
    refetchInterval: CADA_MINUTO,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<MisRestaurantes> => {
      const respuesta = await cliente.consultar<MisRestaurantes>('mis_restaurantes', { periodo });
      if (!respuesta.ok) throw new Error(respuesta.error.codigo);
      return respuesta.datos;
    },
  });
}

/** El APPCC de los restaurantes en los que lo lleva (0239). */
export function usarElAppccDeTodos(cuando: 'hoy' | '30_dias'): UseQueryResult<AppccDeLosLocales> {
  const { cliente } = usarSesion();
  return useQuery({
    queryKey: ['appcc_de_los_locales', cuando],
    refetchInterval: CADA_MINUTO,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<AppccDeLosLocales> => {
      const respuesta = await cliente.consultar<AppccDeLosLocales>('appcc_de_los_locales', {
        cuando,
      });
      if (!respuesta.ok) throw new Error(respuesta.error.codigo);
      return respuesta.datos;
    },
  });
}

/** Los chats de todos, separados por restaurante. */
export function usarMisChats(activa = true): UseQueryResult<MisChats> {
  const { cliente } = usarSesion();
  return useQuery({
    queryKey: CLAVE_DE_MIS_CHATS,
    enabled: activa,
    refetchInterval: CADA_MINUTO,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<MisChats> => {
      const respuesta = await cliente.consultar<MisChats>('mis_chats', {});
      if (!respuesta.ok) throw new Error(respuesta.error.codigo);
      return respuesta.datos;
    },
  });
}

/** Los suyos en la empresa en la que está, por su nombre y con su color. */
export function usarLosMios(): readonly {
  readonly id: string;
  readonly nombre: string;
  readonly color: string;
}[] {
  const { yo } = usarSesion();
  const organizacion = yo?.organizacion?.id;
  const locales = yo?.locales;
  return useMemo(() => {
    const suyos = (locales ?? []).filter((l) => l.organizacionId === organizacion);
    const colores = coloresDeLosRestaurantes(suyos);
    return suyos.map((l) => ({
      id: l.id,
      nombre: l.nombre,
      color: colores.get(l.id) ?? '#56656a',
    }));
  }, [locales, organizacion]);
}

export function usarElColorDe(): (id: string) => string {
  const mios = usarLosMios();
  return useCallback((id: string) => mios.find((l) => l.id === id)?.color ?? '#56656a', [mios]);
}

/**
 * Cómo se llama: «Centro de control» si lleva cifras de alguno; «Tus restaurantes» para quien trabaja en
 * varios y no las ve (una cocinera). Lo dice lo último que contestó el servidor; antes de eso, su alcance.
 */
export function usarComoSeLlama(): { readonly nombre: string; readonly corto: string } {
  const { yo } = usarSesion();
  const cache = useQueryClient();
  const conocidos = cache
    .getQueriesData<MisRestaurantes>({ queryKey: [CLAVE_DE_MIS_RESTAURANTES] })
    .flatMap(([, datos]) => datos?.restaurantes ?? []);
  const llevaCifras =
    conocidos.length === 0
      ? (yo?.organizacion?.alcance ?? 'local') !== 'local' ||
        puedeVer(yo?.permisos ?? {}, 'dato.ventas')
      : conocidos.some((r) => r.ventas !== null);
  return llevaCifras
    ? { nombre: 'Centro de control', corto: 'Centro' }
    : { nombre: 'Tus restaurantes', corto: 'Volver' };
}

/**
 * Lo que tiene su menú además de lo de todos: el APPCC de quien lo lleva, y Comparar si ve las cifras de dos o
 * más. Nulo mientras no se sabe.
 */
export function usarLoDeSuCentro(): { readonly appcc: boolean; readonly comparar: boolean } | null {
  const restaurantes = usarMisRestaurantes().data?.restaurantes;
  const { nombre } = usarComoSeLlama();
  const cuantos = usarLosMios().length;
  return useMemo(() => {
    if (restaurantes === undefined) return null;
    return {
      appcc: restaurantes.some((r) => r.llevaElAppcc === true),
      // Con uno solo del que se ven las cifras no hay con quién comparar.
      comparar:
        nombre === 'Centro de control' &&
        cuantos > 1 &&
        restaurantes.filter((r) => r.ventas !== null).length > 1,
    };
  }, [restaurantes, nombre, cuantos]);
}

/** Desde qué pantalla del Centro se entró: al volver, se sigue ahí. Al recargar, empieza por el Resumen. */
let desdeDonde = '/';

/** Entrar en un restaurante, en su Panel o en lo que toca. */
export function usarEntrarEn(): (id: string, ir?: string | null) => Promise<void> {
  const { cambiarDeSitio } = usarSesion();
  const navegar = useNavigate();
  // Con su ancla: desde la hoja de «Tus locales» se vuelve a la hoja, no a la sección (0272).
  const { pathname, hash } = useLocation();
  return useCallback(
    async (id, ir) => {
      desdeDonde = pathname + hash;
      // Si el cambio no sale, no se navega: quedarse aquí es lo único honesto.
      if (!(await cambiarDeSitio({ local: id }))) return;
      void navegar(ir ?? '/');
    },
    [cambiarDeSitio, navegar, pathname, hash],
  );
}

/** Volver al Centro de control, a la pantalla desde la que se entró. */
export function usarVolverAlCentro(): () => Promise<void> {
  const { cambiarDeSitio } = usarSesion();
  const navegar = useNavigate();
  return useCallback(async () => {
    if (!(await cambiarDeSitio({ local: null }))) return;
    void navegar(desdeDonde);
    desdeDonde = '/';
  }, [cambiarDeSitio, navegar]);
}

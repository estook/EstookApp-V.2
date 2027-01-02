import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { puedeEditar } from '@estook/permisos';
import { FalloDeLaApi } from '../datos/FalloDeLaApi.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import {
  ajustesQueVe,
  llevaElLocal,
  type Ajuste,
  type QuienMira,
} from '../pantallas/lasSeccionesDeAjustes.ts';
import { laCuenta, type LaCuenta, type LoQueSeSabe } from '../ajustes/comoVanLosAjustes.ts';
import { desdeCuando } from '../ajustes/desdeCuando.ts';
import type { ComoVanLosAjustes } from '../ajustes/contrato.ts';
import { usarSiSeVeElCobroConTarjeta } from './usarMiCobroConTarjeta.ts';
import type { LaPuestaEnMarcha } from './usarLaPuestaEnMarcha.ts';

/** Lo de `como_van_los_ajustes`. Se relee al abrir Ajustes y al cerrar cada hoja, no a cada paso. */
export const CLAVE_DE_COMO_VAN = 'como_van_los_ajustes';
const CINCO_MINUTOS = 5 * 60_000;

export interface LosAjustes {
  readonly quien: QuienMira;
  /** Los que esta persona ve, en su orden. */
  readonly ajustes: readonly Ajuste[];
  readonly sabe: LoQueSeSabe;
  /** La Puesta en marcha. Nula a quien no lleva el local, y hasta que se sabe cómo va. */
  readonly cuenta: LaCuenta | null;
  /** Si tiene Puesta en marcha: quien lleva un local. Un empleado, no. */
  readonly conPuesta: boolean;
  /** Mientras no se sabe cómo va el local. */
  readonly llegando: boolean;
  /** Si todavía no se sabe si el cobro con tarjeta se le ofrece. */
  readonly preguntandoElCobro: boolean;
}

/**
 * **Los Ajustes de quien mira** (0272): cuáles ve, cómo está cada uno y cuánto le queda.
 *
 * Lo usan la pantalla de Ajustes, el buscador universal y el número del menú, con la misma petición en la
 * caché. A quien no lleva el local no se le pregunta nada: la API se lo negaría.
 */
export function usarLosAjustes({
  activa = true,
  alAbrir = false,
}: {
  readonly activa?: boolean;
  /** En la pantalla de Ajustes: se relee al entrar, que se viene de hacer algo en otra. */
  readonly alAbrir?: boolean;
} = {}): LosAjustes {
  const { cliente, yo, permisos } = usarSesion();
  const local = yo?.local ?? null;
  const tieneLocal = local !== null;
  const cuenta = yo?.cuenta ?? null;
  const llevaLaSuscripcion = cuenta?.laLlevo === true;
  const loLleva = llevaElLocal(permisos, tieneLocal);

  // Este, siempre (0199, punto 7): así ya se sabe al abrir Ajustes, y la sección no aparece de golpe.
  const cobro = usarSiSeVeElCobroConTarjeta(tieneLocal && llevaLaSuscripcion);
  const van = useQuery<ComoVanLosAjustes, FalloDeLaApi>({
    queryKey: [CLAVE_DE_COMO_VAN, local?.id ?? null],
    enabled: activa && loLleva,
    staleTime: CINCO_MINUTOS,
    refetchOnMount: alAbrir ? 'always' : true,
    queryFn: async () => {
      const respuesta = await cliente.consultar<ComoVanLosAjustes>('como_van_los_ajustes');
      if (!respuesta.ok) throw new FalloDeLaApi(respuesta.error);
      return respuesta.datos;
    },
  });
  // La misma clave que la tarjeta del Panel, que la relee cada vez que se vuelve a él.
  const puesta = useQuery({
    queryKey: ['la_puesta_en_marcha', {}],
    enabled: activa && loLleva,
    staleTime: CINCO_MINUTOS,
    refetchOnMount: alAbrir ? 'always' : true,
    queryFn: async (): Promise<LaPuestaEnMarcha> => {
      const respuesta = await cliente.consultar<LaPuestaEnMarcha>('la_puesta_en_marcha', {});
      if (!respuesta.ok) throw new Error(respuesta.error.codigo);
      return respuesta.datos;
    },
  });

  const datos = van.data;
  // Con la API sin poner al día no se sabe: se ofrece, y dentro cada uno dice lo que hay.
  // Si ya falló, sigue sin saberse mientras se vuelve a preguntar: si no, la Puesta en marcha saldría y se iría.
  const sinSaberlo = datos === undefined && (van.isError || van.errorUpdateCount > 0);
  const organizacion = yo?.organizacion ?? null;
  const deToda = organizacion?.alcance === 'organizacion';
  const llevaLaEmpresa = deToda && (organizacion.laLlevo ?? puedeEditar(permisos, 'app.ajustes'));
  const invitaALaEmpresa =
    deToda && (organizacion.puedoInvitar ?? puedeEditar(permisos, 'accion.invitar_personas'));
  const quien = useMemo<QuienMira>(
    () => ({
      permisos,
      tieneLocal,
      tieneOrganizacion: organizacion !== null,
      llevaLaSuscripcion,
      llevaLaEmpresa,
      invitaALaEmpresa,
      veElCobroConTarjeta: cobro.seVe,
      conEstookTpv: cuenta?.conEstookTpv !== false,
      enGestion: cuenta?.enGestion === true,
      enPausa: cuenta?.enPausa === true,
      conFacturacion: sinSaberlo || (datos?.facturacion ?? null) !== null,
      conUber: sinSaberlo || datos?.canales?.uber.abierto === true,
      conGlovo: sinSaberlo || datos?.canales?.glovo.abierto === true,
    }),
    [
      permisos,
      tieneLocal,
      organizacion,
      llevaLaEmpresa,
      invitaALaEmpresa,
      llevaLaSuscripcion,
      cobro.seVe,
      cuenta,
      datos,
      sinSaberlo,
    ],
  );

  const ajustes = useMemo(() => ajustesQueVe(quien), [quien]);
  const sabe = useMemo<LoQueSeSabe>(
    () => ({
      van: datos,
      cuenta:
        cuenta === null
          ? null
          : {
              como: cuenta.como,
              diasQuedan: cuenta.diasQuedan,
              enPausa: cuenta.enPausa === true,
              conEstookTpv: cuenta.conEstookTpv !== false,
            },
      correoDeRecuperacion: llevaLaEmpresa ? { puesto: organizacion.correoDeRecuperacion } : null,
      uberSeSolto: desdeCuando(datos?.canales?.uber.soltadaEn ?? null),
    }),
    [datos, cuenta, llevaLaEmpresa, organizacion],
  );
  // En Pausa no hay nada que poner en marcha: se mira y no se toca. Vuelve al volver.
  const conPuesta = loLleva && !sinSaberlo && cuenta?.enPausa !== true;
  return {
    quien,
    ajustes,
    sabe,
    cuenta: useMemo(
      () =>
        conPuesta && datos !== undefined && !puesta.isLoading
          ? laCuenta(ajustes, sabe, puesta.data)
          : null,
      [conPuesta, datos, puesta.isLoading, puesta.data, ajustes, sabe],
    ),
    conPuesta,
    llegando: loLleva && van.isLoading && !sinSaberlo,
    preguntandoElCobro: cobro.preguntando,
  };
}

/** Lo que se espera desde que se entra: lo del Panel va primero, y esto no corre prisa. */
const DESPUES_DEL_PANEL_MS = 1500;

/** Si ya ha pasado lo de entrar, y se puede preguntar lo que no corre prisa. */
export function usarDespuesDelPanel(): boolean {
  const [ya, setYa] = useState(false);
  useEffect(() => {
    const espera = window.setTimeout(() => {
      setYa(true);
    }, DESPUES_DEL_PANEL_MS);
    return () => {
      window.clearTimeout(espera);
    };
  }, []);
  return ya;
}

/**
 * **El número de «Ajustes»** en el menú y en la barra de abajo (0272): lo que le queda por hacer a quien mira.
 * Cero si no le queda nada, si no lleva el local o si el local es de ejemplo, que no se acaba nunca.
 */
export function usarLoQueQuedaEnAjustes(): number {
  const { cuenta, sabe } = usarLosAjustes({ activa: usarDespuesDelPanel() });
  return cuenta === null || sabe.van?.ejemplo === true ? 0 : cuenta.toca.length;
}

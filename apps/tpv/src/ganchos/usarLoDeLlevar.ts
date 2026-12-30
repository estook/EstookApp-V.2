import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  esUnTelefonoEntero,
  lasCifrasDelTelefono,
  LETRAS_PARA_BUSCAR_LA_CALLE,
  MINUTOS_DE_PREPARACION,
  type CalleQueSePropone,
} from '@estook/dominio';
import { laDiferenciaConElServidor, usarElReloj } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import type {
  ElClienteDeLlevar,
  ElEnvioDeLlevar,
  ElReparto,
  LasIntegraciones,
  LoDeLlevar,
} from '../datos/tipos.ts';
import { guardarLaCopia, leerLaCopia } from '../sinInternet/laCopia.ts';
import { estamosSinInternet } from '../sinInternet/laConexion.ts';
import type { LosMinutosDeLlevar } from '../llevar/logica.ts';
import { FalloDeLaSala, usarAlSegundo } from './usarLaSala.ts';

/**
 * **Para llevar** en Estook TPV (M29 · 1 · 1, 0181). Va con la sala (`['sala', …]`): el toque al segundo
 * que despierta el plano lo vuelve a leer, así lo que la cocina tacha o se cobra en otro aparato se ve
 * aquí al momento. **Sin internet, lo último leído**, como el plano.
 */

const CADA_POCO = 8_000;
const POR_SI_ACASO = 60_000;

async function leerLoDeLlevar(cliente: ReturnType<typeof usarSesion>['cliente']) {
  const respuesta = await cliente.consultar<LoDeLlevar>('lo_de_llevar', {});
  if (respuesta.ok) {
    guardarLaCopia('lo_de_llevar', respuesta.datos);
    return respuesta.datos;
  }
  if (respuesta.error.codigo === 'sin_conexion') {
    const guardado = leerLaCopia<LoDeLlevar>('lo_de_llevar');
    if (guardado !== undefined) return guardado;
  }
  throw new FalloDeLaSala(respuesta.error);
}

export function usarLoDeLlevar() {
  const { cliente } = usarSesion();
  const conectado = usarAlSegundo();
  const leido = useQuery({
    queryKey: ['sala', 'lo_de_llevar'],
    queryFn: () => leerLoDeLlevar(cliente),
    refetchInterval: conectado ? POR_SI_ACASO : CADA_POCO,
  });
  // **En vivo** (0171): los minutos y el ámbar cuentan con la hora del servidor, cada diez segundos.
  const reloj = usarElReloj(10_000);
  const diferencia = laDiferenciaConElServidor(leido.data?.leidoEn, leido.dataUpdatedAt);
  // `diferencia`, para lo que cuenta segundos (la cuenta atrás de Uber, 0183) con su propio reloj.
  return { ...leido, ahora: reloj + diferencia, diferencia };
}

/**
 * **Los minutos del local**, para «Lo antes posible · sobre las 21:49» en la hoja del cliente: lo que tarda
 * la cocina y lo que se tarda en llegar (0253). De lo que ya leyó el tablero; si no lo leyó, se lee una
 * vez. Sin leerlo, el de fábrica.
 */
export function usarLosMinutosDeLlevar(activo: boolean): LosMinutosDeLlevar {
  const { cliente } = usarSesion();
  const leido = useQuery({
    queryKey: ['sala', 'lo_de_llevar'],
    queryFn: () => leerLoDeLlevar(cliente),
    enabled: activo,
  });
  return {
    preparacion: leido.data?.minutosDePreparacion ?? MINUTOS_DE_PREPARACION,
    reparto: leido.data?.minutosDeReparto ?? null,
  };
}

/** El envío y el pedido mínimo del local (0257). Sin leerlos, o con una API de antes, no hay. */
export function usarElEnvioDeLlevar(activo: boolean): ElEnvioDeLlevar {
  const { cliente } = usarSesion();
  const leido = useQuery({
    queryKey: ['sala', 'lo_de_llevar'],
    queryFn: () => leerLoDeLlevar(cliente),
    enabled: activo,
  });
  return {
    envioCentimos: leido.data?.envioCentimos ?? null,
    pedidoMinimoCentimos: leido.data?.pedidoMinimoCentimos ?? null,
  };
}

const ESPERA_AL_ESCRIBIR = 300;

/**
 * **Las calles que se parecen a lo escrito** (0257), del callejero oficial y en el municipio del local. Es una
 * ayuda: si tarda, si no hay o si no hay internet, no sale nada y se escribe a mano, como siempre.
 */
export function usarLasCalles(texto: string, activo: boolean): readonly CalleQueSePropone[] {
  const { cliente } = usarSesion();
  const [buscado, setBuscado] = useState('');
  useEffect(() => {
    const reloj = window.setTimeout(() => {
      setBuscado(texto.trim());
    }, ESPERA_AL_ESCRIBIR);
    return () => {
      window.clearTimeout(reloj);
    };
  }, [texto]);
  const leido = useQuery({
    queryKey: ['las_calles', buscado.toLowerCase()],
    enabled: activo && buscado.length >= LETRAS_PARA_BUSCAR_LA_CALLE && !estamosSinInternet(),
    queryFn: async () => {
      const respuesta = await cliente.ejecutar<readonly CalleQueSePropone[]>('buscar_la_calle', {
        texto: buscado,
      });
      return respuesta.ok ? respuesta.datos : [];
    },
    // Lo de antes sigue mientras llega lo nuevo: la lista no parpadea a cada letra.
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
    retry: false,
  });
  return activo && texto.trim().length >= LETRAS_PARA_BUSCAR_LA_CALLE ? (leido.data ?? []) : [];
}

/** Quién es ese teléfono en el local: con nueve cifras, se busca solo. */
export function usarElClienteDeLlevar(telefono: string) {
  const { cliente } = usarSesion();
  const cifras = lasCifrasDelTelefono(telefono);
  return useQuery({
    queryKey: ['sala', 'el_cliente_de_llevar', cifras],
    enabled: esUnTelefonoEntero(telefono),
    queryFn: async () => {
      const respuesta = await cliente.consultar<ElClienteDeLlevar | null>('el_cliente_de_llevar', {
        telefono: cifras,
      });
      if (respuesta.ok) return respuesta.datos;
      // Sin internet no se recuerda a nadie: se escribe a mano.
      if (respuesta.error.codigo === 'sin_conexion') return null;
      throw new FalloDeLaSala(respuesta.error);
    },
    staleTime: 60_000,
  });
}

/** Ajustes › Integraciones: el tiempo de preparación, el ámbar y las plataformas. */
export function usarLasIntegraciones() {
  const { cliente } = usarSesion();
  return useQuery({
    queryKey: ['sala', 'las_integraciones'],
    queryFn: async () => {
      const respuesta = await cliente.consultar<LasIntegraciones>('las_integraciones', {});
      if (respuesta.ok) return respuesta.datos;
      throw new FalloDeLaSala(respuesta.error);
    },
  });
}

/** Ajustes › Reparto (0253): lo que se tarda en llegar a casa del cliente. */
export function usarElReparto() {
  const { cliente } = usarSesion();
  return useQuery({
    queryKey: ['sala', 'el_reparto'],
    queryFn: async () => {
      const respuesta = await cliente.consultar<ElReparto>('el_reparto', {});
      if (respuesta.ok) return respuesta.datos;
      throw new FalloDeLaSala(respuesta.error);
    },
  });
}

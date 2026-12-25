import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { crearCliente, esEstookQuienNoResponde, type ClienteApi } from '@estook/cliente-api';
import { tokenDelAparato } from '@estook/dominio';
import { DIRECCION_DE_LA_API } from '../datos/cliente.ts';
import type { LaMesa } from '../datos/tipos.ts';
import { guardarSinInternet } from '../envios/aLaCola.ts';
import { crearElMensajero, type ComoAcabo } from '../envios/elMensajero.ts';
import { elSegundoToque, vigilarElSegundoToque } from '../envios/elSegundoToque.ts';
import {
  apuntarEnvio,
  escucharLosEnvios,
  losDeLaMesa,
  losEnvios,
  type Envio,
  type LosEnvios,
} from '../envios/losEnvios.ts';
import { comoPedido, type Borrador } from '../logica/comanda.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { laCola, loQueEspera } from '../sinInternet/laCola.ts';
import { estamosSinInternet, marcarLaConexion } from '../sinInternet/laConexion.ts';

/** Lo que se espera a cada intento: menos que lo demás, porque se repite solo. */
const TOPE_DE_UN_INTENTO_MS = 10_000;
const TOPE_DE_LA_PREGUNTA_MS = 5_000;
/** Lo que se espera a releer antes de decir que ya está. */
const TOPE_DE_RELEER_MS = 4_000;

export function usarLosEnvios(): LosEnvios {
  return useSyncExternalStore(escucharLosEnvios, losEnvios);
}

// ── Lo que acaba, para decirlo en la mesa que se está mirando ──

type AlAcabar = (envio: Envio, como: ComoAcabo) => void;
const escuchanElFinal = new Set<AlAcabar>();

export function usarCuandoAcabe(cuentaId: string, alAcabar: AlAcabar): void {
  const hacer = useRef(alAcabar);
  hacer.current = alAcabar;
  useEffect(() => {
    const escucha: AlAcabar = (envio, como) => {
      if (envio.cuentaId === cuentaId) hacer.current(envio, como);
    };
    escuchanElFinal.add(escucha);
    return () => {
      escuchanElFinal.delete(escucha);
    };
  }, [cuentaId]);
}

const esperar = (ms: number) =>
  new Promise<void>((listo) => {
    setTimeout(listo, ms);
  });

async function releerLaMesa(cache: QueryClient, cuentaId: string): Promise<void> {
  await Promise.race([
    Promise.all([
      // También si ya no se está mirando: es la copia que usaría si se fuera internet.
      cache.invalidateQueries({
        queryKey: ['sala', 'la_mesa', cuentaId],
        exact: true,
        refetchType: 'all',
      }),
      cache.invalidateQueries({ queryKey: ['sala', 'el_plano'], exact: true }),
    ]),
    esperar(TOPE_DE_RELEER_MS),
  ]);
  void cache.invalidateQueries({
    queryKey: ['sala'],
    predicate: (q) => q.queryKey[1] !== 'la_mesa' && q.queryKey[1] !== 'el_plano',
  });
}

/**
 * **Los envíos salen del aparato, no de la pantalla** (0215): se llevan desde la puerta, así que siguen
 * aunque se cambie de mesa, se bloquee o se recargue. Cada uno sale con el turno de quien lo mandó.
 */
export function usarElMensajero(llave: string, aparato: string): void {
  const cache = useQueryClient();
  const nombre = useRef(aparato);
  nombre.current = aparato;
  useEffect(() => {
    const clientes = new Map<string, ClienteApi>();
    const clienteDe = (turno: string, topeMs: number): ClienteApi => {
      const clave = `${turno}:${String(topeMs)}`;
      const ya = clientes.get(clave);
      if (ya !== undefined) return ya;
      const nuevo = crearCliente({
        base: DIRECCION_DE_LA_API,
        token: () => tokenDelAparato(turno, llave),
        topeMs: () => topeMs,
      });
      clientes.set(clave, nuevo);
      return nuevo;
    };
    let ultimoTurno = '';
    const mensajero = crearElMensajero({
      mandar: async (envio) => {
        ultimoTurno = envio.turno;
        const respuesta = await clienteDe(envio.turno, TOPE_DE_UN_INTENTO_MS).ejecutar(
          envio.que === 'mandar' ? 'mandar_a_cocina' : 'marchar',
          envio.entrada,
          { claveDeIdempotencia: envio.id },
        );
        // Un fallo suelto no es quedarse sin internet: eso lo dice la pregunta de después.
        if (respuesta.ok || respuesta.error.codigo !== 'sin_conexion') marcarLaConexion(true);
        return respuesta;
      },
      hayInternet: async () => {
        const respuesta = await clienteDe(ultimoTurno, TOPE_DE_LA_PREGUNTA_MS).consultar(
          'yo_en_el_tpv',
        );
        const hay = respuesta.ok || respuesta.error.codigo !== 'sin_conexion';
        marcarLaConexion(hay, !respuesta.ok && esEstookQuienNoResponde(respuesta.error));
        return hay;
      },
      releer: (cuentaId) => releerLaMesa(cache, cuentaId),
      guardarSinInternet: (envios) => guardarSinInternet(envios, nombre.current),
      alAcabar: (envio, como) => {
        if (como.como === 'no_llego' && 'vibrate' in navigator) navigator.vibrate([200, 100, 200]);
        for (const escucha of [...escuchanElFinal]) escucha(envio, como);
      },
      esperar,
      ahora: () => Date.now(),
    });
    mensajero.empezar();
    const dejarDeVigilar = vigilarElSegundoToque();
    return () => {
      dejarDeVigilar();
      mensajero.parar();
    };
  }, [llave, cache]);
}

// ── Mandar y marchar ──

/** Si esta mesa tiene algo guardado sin internet: lo nuevo va detrás, por la misma cola. */
function tieneAlgoGuardado(cuentaId: string): boolean {
  return loQueEspera(laCola()).some(
    (c) => c.cuentaId === cuentaId || JSON.stringify(c.entrada).includes(cuentaId),
  );
}

export function usarMandarPorDetras() {
  const { yo, seSubeCon } = usarSesion();
  const turno = 'turno' in seSubeCon ? seSubeCon.turno : null;

  /** Sin internet, o con lo de antes de esta mesa guardado en el aparato, va por la cola de siempre. */
  const vaPorDetras = useCallback(
    (cuentaId: string): boolean =>
      turno !== null &&
      (losDeLaMesa(cuentaId).length > 0 || (!estamosSinInternet() && !tieneAlgoGuardado(cuentaId))),
    [turno],
  );

  const comun = useCallback(
    () => ({
      id: crypto.randomUUID(),
      quien: { id: yo.personaId, nombre: yo.nombre },
      turno: turno ?? '',
      hechoEn: Date.now(),
    }),
    [yo, turno],
  );

  const mandar = useCallback(
    (lo: {
      readonly cuentaId: string;
      readonly titulo: string;
      readonly lineas: Borrador;
      /** Los que otro aparato dejó sin mandar en la mesa: salen con estos. */
      readonly deLaMesa: readonly string[];
      readonly subeLoVendido: boolean | undefined;
      readonly deMomento?: LaMesa;
    }) => {
      elSegundoToque.seHaMandado();
      apuntarEnvio({
        ...comun(),
        que: 'mandar',
        cuentaId: lo.cuentaId,
        titulo: lo.titulo,
        entrada: {
          cuenta_id: lo.cuentaId,
          ...(lo.lineas.length === 0 ? {} : { platos: comoPedido(lo.lineas, lo.subeLoVendido) }),
        },
        lineas: lo.lineas,
        platos: [...lo.lineas.map((l) => l.id), ...lo.deLaMesa],
        pase: null,
        ...(lo.deMomento === undefined ? {} : { deMomento: lo.deMomento }),
      });
    },
    [comun],
  );

  const marchar = useCallback(
    (cuentaId: string, titulo: string, pase: number) => {
      elSegundoToque.seHaMandado();
      apuntarEnvio({
        ...comun(),
        que: 'marchar',
        cuentaId,
        titulo,
        entrada: { cuenta_id: cuentaId, pase },
        lineas: [],
        platos: [],
        pase,
      });
    },
    [comun],
  );

  return { vaPorDetras, mandar, marchar };
}

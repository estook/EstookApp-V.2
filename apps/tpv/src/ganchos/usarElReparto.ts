import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { MiReparto, PedidoParaLlevar } from '../datos/tipos.ts';
import { tocar } from '../cocina/sonidos.ts';
import {
  cambiarElReparto,
  clienteDelReparto,
  elRepartoDeAqui,
  escucharElReparto,
  type RepartoDeAqui,
} from '../reparto/elRepartoDeAqui.ts';
import { comoFue, elEnvio, elSiguiente } from '../reparto/elMensajero.ts';
import { loMio, PARA_DESHACER_MS, type PorMandar } from '../reparto/loMio.ts';
import { FalloDeLaSala } from './usarLaSala.ts';

export function usarElRepartoDeAqui(): RepartoDeAqui | null {
  return useSyncExternalStore(escucharElReparto, elRepartoDeAqui);
}

/** Mientras hay pedidos en la cocina, cada poco: lo que sale tiene que aparecer enseguida. */
const CADA_MS = 10_000;
const OTRA_VEZ_MS = 8_000;

/** Lo que Estook no ha podido apuntar, y por qué. */
export interface LoQueDiceEstook {
  readonly texto: string;
  /** Se está intentando otra vez; si no, se ha quitado de la lista. */
  readonly espera: boolean;
}

/**
 * **El reparto, vivo** (0255): lee lo suyo cada pocos segundos, le suma lo que aún no ha llegado, y lo va
 * mandando. Si la llave deja de valer, es que la caja ya ha recibido su dinero.
 */
export function usarMiReparto(aqui: RepartoDeAqui) {
  const { turno } = aqui;
  const cliente = useMemo(
    () =>
      clienteDelReparto(turno, () => {
        cambiarElReparto((antes) => (antes.turno === turno ? { acabado: true } : {}));
      }),
    [turno],
  );
  const leido = useQuery({
    queryKey: ['reparto', turno],
    enabled: cliente !== null && !aqui.acabado,
    refetchInterval: CADA_MS,
    queryFn: async () => {
      if (cliente === null) throw new Error('Este aparato ya no está vinculado.');
      const respuesta = await cliente.consultar<MiReparto>('mi_reparto', {});
      if (respuesta.ok) {
        cambiarElReparto(() => ({ leido: respuesta.datos }));
        return respuesta.datos;
      }
      // Sin cobertura, lo último que se leyó.
      const guardado = elRepartoDeAqui()?.leido ?? null;
      if (respuesta.error.codigo === 'sin_conexion' && guardado !== null) return guardado;
      throw new FalloDeLaSala(respuesta.error);
    },
  });
  const { refetch } = leido;
  const [dice, setDice] = useState<LoQueDiceEstook | null>(null);

  // ── Lo que ha marcado, en su orden ──
  const mandando = useRef(false);
  const noAntesDe = useRef(0);
  useEffect(() => {
    if (cliente === null) return;
    const mirar = async () => {
      const c = elSiguiente(elRepartoDeAqui()?.cola ?? [], Date.now());
      if (c === null || mandando.current || Date.now() < noAntesDe.current) return;
      mandando.current = true;
      const { nombre, entrada } = elEnvio(c);
      const como = comoFue(
        await cliente.ejecutar(nombre, entrada, {
          claveDeIdempotencia: c.id,
          hechoHaceMs: Math.max(0, Date.now() - c.hechoEn),
        }),
      );
      if (como.es === 'espera') {
        noAntesDe.current = Date.now() + OTRA_VEZ_MS;
        setDice(como.porque === null ? null : { texto: como.porque, espera: true });
      } else {
        // Primero se lee, y luego se quita: así no reaparece un momento en la lista.
        await refetch();
        cambiarElReparto((antes) => ({ cola: antes.cola.filter((x) => x.id !== c.id) }));
        setDice(como.es === 'no_es_suyo' ? { texto: como.porque, espera: false } : null);
      }
      mandando.current = false;
    };
    const reloj = window.setInterval(() => void mirar(), 1_000);
    const alVolver = () => {
      noAntesDe.current = 0;
      void mirar();
    };
    window.addEventListener('online', alVolver);
    return () => {
      window.clearInterval(reloj);
      window.removeEventListener('online', alVolver);
    };
  }, [cliente, refetch]);

  const datos = leido.data ?? aqui.leido ?? undefined;
  const mio = datos === undefined ? null : loMio(datos, aqui.cola, aqui.orden);

  // Lo que sale de la cocina suena, si está esperando en el local.
  const listos = datos?.listos;
  const conocidos = useRef<ReadonlySet<string> | null>(null);
  const esperando = (mio?.enLaCalle.length ?? 0) === 0;
  useEffect(() => {
    if (listos === undefined) return;
    const antes = conocidos.current;
    conocidos.current = new Set(listos.map((p) => p.cuentaId));
    if (esperando && antes !== null && listos.some((p) => !antes.has(p.cuentaId))) tocar('nueva');
  }, [listos, esperando]);

  const marcar = useCallback(
    (p: PedidoParaLlevar, que: PorMandar['que'], importe: number, sinDeshacer = false): string => {
      const ahora = Date.now();
      const id = crypto.randomUUID();
      cambiarElReparto((antes) => ({
        cola: [
          ...antes.cola,
          {
            id,
            cuentaId: p.cuentaId,
            que,
            importe,
            numero: p.numero ?? null,
            nombre: p.nombre,
            hechoEn: ahora,
            saleEn: ahora + (sinDeshacer ? 0 : PARA_DESHACER_MS),
          },
        ],
      }));
      return id;
    },
    [],
  );
  /** Solo lo que aún no ha salido hacia Estook. */
  const deshacer = useCallback((id: string) => {
    cambiarElReparto((antes) => ({
      cola: antes.cola.filter((c) => c.id !== id || c.saleEn <= Date.now()),
    }));
  }, []);

  return { cliente, leido, datos, mio, dice, marcar, deshacer };
}

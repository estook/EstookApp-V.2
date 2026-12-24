import type { CuentaEnElPlano, ElPlano, LaMesa } from '../datos/tipos.ts';
import type { Borrador } from '../logica/comanda.ts';
import type { Envio } from './losEnvios.ts';

/**
 * **Lo que va de camino, en la pantalla** (0215): la mesa dice «Enviando» hasta que Estook contesta. No se
 * adelanta nada de lo que dirá la cocina: el color, el total y qué pase sale los dice Estook al leerlo.
 */

/** El plano con «Enviando» en sus mesas, sin pedir que se haga otra vez lo que ya va de camino. */
export function elPlanoConLosEnvios(plano: ElPlano, pendientes: readonly Envio[]): ElPlano {
  if (pendientes.length === 0) return plano;
  const mesas = new Set(pendientes.map((e) => e.cuentaId));
  const marchandose = (cuentaId: string, pase: number) =>
    pendientes.some((e) => e.cuentaId === cuentaId && e.que === 'marchar' && e.pase === pase);
  const poner = (c: CuentaEnElPlano): CuentaEnElPlano =>
    !mesas.has(c.cuentaId)
      ? c
      : {
          ...c,
          enviando: true,
          retraso: false,
          retrasoPor: null,
          ...(c.loSiguiente.que === 'marchar' && marchandose(c.cuentaId, c.loSiguiente.pase)
            ? { loSiguiente: { que: 'pedir' } as const }
            : {}),
        };
  return {
    ...plano,
    tocaMarchar: plano.tocaMarchar.filter((t) => !marchandose(t.cuentaId, t.pase)),
    zonas: plano.zonas.map((z) => ({
      ...z,
      mesas: z.mesas.map((m) => (m.cuenta === null ? m : { ...m, cuenta: poner(m.cuenta) })),
    })),
    sinMesa: plano.sinMesa.map(poner),
  };
}

export interface LoQueVaDeCamino {
  /** Los platos que se están mandando, por su número: «Enviando» en vez de «Sin mandar». */
  readonly platos: ReadonlySet<string>;
  /** Los de este aparato que la mesa leída aún no trae. */
  readonly lineas: Borrador;
  /** Los pases que se están marchando. */
  readonly pases: ReadonlySet<number>;
}

export function loQueVaDeCamino(
  pendientes: readonly Envio[],
  mesa: LaMesa | undefined,
): LoQueVaDeCamino {
  const conocidos = new Set(mesa?.platos.map((p) => p.id));
  return {
    platos: new Set(pendientes.flatMap((e) => e.platos)),
    lineas: pendientes.flatMap((e) => e.lineas).filter((l) => !conocidos.has(l.id)),
    pases: new Set(pendientes.flatMap((e) => (e.pase === null ? [] : [e.pase]))),
  };
}

/**
 * Lo apuntado, sin lo que ya va de camino ni lo que la cocina ya tiene: si un envío llegó y su respuesta
 * se perdió, sus platos no se quedan como «Sin mandar».
 */
export function loQueFaltaPorMandar(
  apuntado: Borrador,
  deCamino: LoQueVaDeCamino,
  mesa: LaMesa | undefined,
): Borrador {
  const mandados = new Set(
    mesa?.platos.filter((p) => p.estado !== 'sin_mandar').map((p) => p.id) ?? [],
  );
  const faltan = apuntado.filter((l) => !deCamino.platos.has(l.id) && !mandados.has(l.id));
  return faltan.length === apuntado.length ? apuntado : faltan;
}

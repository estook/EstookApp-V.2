import { laMesaAhora } from '@estook/dominio';
import type { CuentaEnElPlano, ElPlano } from '../datos/tipos.ts';

/**
 * **El plano en vivo** (0171; Richi, 8-dic: «he tenido que dar a actualizar para que se moviera el
 * tiempo… tiene que ser live, todo el rato»). La API dice cómo estaba cada mesa al leer; el aparato
 * **vuelve a contarla cada segundo** con la misma función que el servidor (`laMesaAhora`) y la hora
 * del servidor. Así los minutos, el paso a «Marchar», el rojo del retraso, la campana y «Cobro» llegan
 * en el segundo en que tocan, sin esperar a la siguiente lectura (que con los avisos al momento es de
 * un minuto, por si acaso).
 *
 * Con una API de antes, que no manda lo que se sabe (`sabe`), se suman a sus minutos los que han
 * pasado desde que se leyó: los números se mueven, aunque el estado espere a la siguiente lectura.
 */

const UN_MINUTO = 60_000;

/** Una cuenta en un instante: la hora del servidor `ahora`, leída en `leidoEn` (ms). */
export function laCuentaAhora(
  cuenta: CuentaEnElPlano,
  plano: Pick<ElPlano, 'minutosDeLasMesas'>,
  ahora: number,
  leidoEn: number,
): CuentaEnElPlano {
  const local = plano.minutosDeLasMesas;
  if (cuenta.sabe !== undefined && local !== undefined) {
    const vivo = laMesaAhora(cuenta.sabe, local, ahora);
    return {
      ...cuenta,
      minutos: vivo.minutos,
      comoVa: vivo.comoVa,
      minutosEnElEstado: vivo.minutosEnElEstado,
      colorDelTiempo: vivo.colorDelTiempo,
      paseListo: vivo.paseListo,
      retraso: vivo.retrasoPor !== null,
      retrasoPor: vivo.retrasoPor,
      pidieronLaCuenta: vivo.pidieronLaCuenta,
      cuentaPedida: vivo.cuentaPedida,
      campana: vivo.campana,
    };
  }
  // Una API de antes: lo que dijo, más los minutos pasados desde entonces.
  const pasados = Math.max(0, Math.floor((ahora - leidoEn) / UN_MINUTO));
  if (pasados === 0) return cuenta;
  const mas = (n: number | null | undefined) => (typeof n === 'number' ? n + pasados : n);
  return {
    ...cuenta,
    minutos: cuenta.minutos + pasados,
    ...(cuenta.minutosEnElEstado === undefined
      ? {}
      : { minutosEnElEstado: mas(cuenta.minutosEnElEstado) ?? null }),
    ...(cuenta.retrasoPor === undefined || cuenta.retrasoPor === null
      ? {}
      : { retrasoPor: { ...cuenta.retrasoPor, minutos: cuenta.retrasoPor.minutos + pasados } }),
  };
}

/**
 * El plano entero en un instante: cada mesa con su cuenta contada de nuevo, su estado, y la lista de
 * «toca marchar», que sale de los estados.
 */
export function elPlanoAhora(plano: ElPlano, ahora: number, leidoEn: number): ElPlano {
  const vivas = new Map<string, CuentaEnElPlano>();
  const ahoraDe = (c: CuentaEnElPlano) => {
    const viva = laCuentaAhora(c, plano, ahora, leidoEn);
    vivas.set(c.cuentaId, viva);
    return viva;
  };
  const zonas = plano.zonas.map((z) => ({
    ...z,
    mesas: z.mesas.map((m) => {
      if (m.cuenta === null) return m;
      const cuenta = ahoraDe(m.cuenta);
      return { ...m, estado: cuenta.comoVa ?? m.estado, cuenta };
    }),
  }));
  const sinMesa = plano.sinMesa.map(ahoraDe);
  // «Toca marchar»: con lo que se sabe, sale de los estados de ahora; con una API de antes, el suyo.
  const conLoQueSeSabe = plano.minutosDeLasMesas !== undefined;
  const tocaMarchar = conLoQueSeSabe
    ? [...vivas.values()].flatMap((c) => {
        if (c.comoVa !== 'toca_marchar' || c.loSiguiente.que !== 'marchar') return [];
        const pase = c.loSiguiente.pase;
        const antes = plano.tocaMarchar.find((t) => t.cuentaId === c.cuentaId);
        return [
          {
            cuentaId: c.cuentaId,
            titulo: c.titulo,
            pase,
            salioEl: antes?.salioEl ?? c.sabe?.paseListo ?? pase - 1,
            ...(c.minutosEnElEstado === null || c.minutosEnElEstado === undefined
              ? {}
              : { haceMin: c.minutosEnElEstado }),
          },
        ];
      })
    : plano.tocaMarchar.map((t) => {
        const pasados = Math.max(0, Math.floor((ahora - leidoEn) / UN_MINUTO));
        return t.haceMin === undefined ? t : { ...t, haceMin: t.haceMin + pasados };
      });
  return { ...plano, zonas, sinMesa, tocaMarchar };
}

/**
 * **Lo que cambia con el reloj, en una línea**: si no cambia, la pantalla no se vuelve a pintar. Solo
 * lo que la sala ve (minutos, estado, rojo, campana, color, cuenta pedida).
 */
export function laFirmaDelTiempo(plano: ElPlano): string {
  const deLaCuenta = (c: CuentaEnElPlano) =>
    [
      c.cuentaId,
      c.minutos,
      c.comoVa,
      c.minutosEnElEstado,
      c.colorDelTiempo,
      c.paseListo,
      c.retrasoPor?.por,
      c.retrasoPor?.minutos,
      c.retraso,
      c.pidieronLaCuenta,
      c.cuentaPedida,
      c.campana,
    ].join(':');
  return [
    ...plano.zonas.flatMap((z) =>
      z.mesas.flatMap((m) => (m.cuenta === null ? [] : [deLaCuenta(m.cuenta)])),
    ),
    ...plano.sinMesa.map(deLaCuenta),
    ...plano.tocaMarchar.map((t) => `${t.cuentaId}>${String(t.haceMin)}`),
  ].join('|');
}

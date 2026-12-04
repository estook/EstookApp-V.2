import { MINUTOS_PARA_LA_CUENTA, MINUTOS_PARA_MARCHAR } from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { loDelLocalParaImprimir } from './impresion.ts';
import { enNombreDelSistema } from './pago.ts';

/**
 * **Quién marca lo servido en un local** (R2 · 2, decisión 0132; la pausa del 5-nov, punto 1.2).
 *
 * De fábrica tacha la cocina, como siempre. Con «Los camareros también marcan lo servido»
 * (Ajustes del TPV › Cocina y barra), la sala también. Y **donde solo hay papel la sala lo
 * marca siempre**: nadie tacha, y es la única forma de que el plano sepa qué ha salido.
 *
 * **Lo de la barra, siempre la sala** (la Ampliación, 0153, fallo 2): la bebida la lleva el
 * camarero, y la mesa espera hasta que él la marca servida. Si la barra tiene pantalla y la tacha,
 * queda «lista», para ir a por ella.
 */
export interface LoServidoDelLocal {
  /** La opción del local: los camareros también marcan lo servido. */
  readonly camarerosMarcan: boolean;
  /** Los minutos de «¿Cuenta?» del local. */
  readonly minutosParaLaCuenta: number;
  /** Lo de la cocina y lo de la barra solo en papel: nadie lo tacha. */
  readonly cocinaSoloEnPapel: boolean;
  readonly barraSoloEnPapel: boolean;
}

export async function loServidoDelLocal(
  contexto: Contexto,
  localId: string,
): Promise<LoServidoDelLocal> {
  const [filas, papel] = await Promise.all([
    contexto.sql<{ camareros_marcan: boolean; minutos_para_la_cuenta: number }[]>`
      select camareros_marcan, minutos_para_la_cuenta
        from estook.la_cocina_del_local(${localId}::uuid)
    `,
    loDelLocalParaImprimir(contexto, localId),
  ]);
  const fila = filas[0];
  return {
    camarerosMarcan: fila?.camareros_marcan ?? false,
    minutosParaLaCuenta: fila?.minutos_para_la_cuenta ?? MINUTOS_PARA_LA_CUENTA,
    cocinaSoloEnPapel: papel?.cocinaSaleEn === 'papel',
    barraSoloEnPapel: papel?.barraSaleEn === 'papel',
  };
}

/** Si la sala puede marcar servido lo de la cocina o lo de la barra. */
export function laSalaMarca(lo: LoServidoDelLocal, destino: 'cocina' | 'barra'): boolean {
  return destino === 'barra' || lo.camarerosMarcan || lo.cocinaSoloEnPapel;
}

/** Si la sala puede marcar algo servido en este local (el botón «Servido» de la mesa). */
export function laSalaMarcaAlgo(_lo: LoServidoDelLocal): boolean {
  // Lo de la barra lo marca siempre la sala (0153): el botón «Servido» sale en todos los locales.
  return true;
}

/**
 * **A los cuántos minutos de salir un pase avisa la sala de marchar el siguiente** (el rediseño del
 * TPV, 0162): de los ajustes del TPV, como cómo sale la cocina (0126). Lo lee el plano en cualquier
 * aparato de sala, y lo cambia la caja en Ajustes › Colores.
 */
export async function losMinutosParaMarchar(contexto: Contexto, localId: string): Promise<number> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ minutos_para_marchar: number }[]>`
      select minutos_para_marchar from estook.ajustes_del_tpv where local_id = ${localId}::uuid
    `,
  );
  return filas[0]?.minutos_para_marchar ?? MINUTOS_PARA_MARCHAR;
}

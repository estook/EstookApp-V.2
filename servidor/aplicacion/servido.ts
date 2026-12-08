import {
  MINUTOS_DE_ESPERA,
  MINUTOS_PARA_REVISAR,
  MINUTOS_DE_LA_BEBIDA,
  MINUTOS_DE_LA_CAMPANA,
  MINUTOS_PARA_LA_CUENTA,
  MINUTOS_PARA_MARCHAR,
} from '@estook/dominio';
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
  /** Los minutos de «Cobro» del local (0163). */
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

/** Los minutos de la sala que van en Ajustes del TPV › Colores (0162, 0163). */
export interface LosMinutosDeLaSala {
  /** A los cuántos minutos de salir un pase avisa de marchar el siguiente; nulo, no avisa. */
  readonly marchar: number | null;
  /** Cuántos minutos lleva la campana lo que la cocina acaba de sacar. */
  readonly campana: number;
  /** A los cuántos minutos se pone en rojo la bebida pedida y sin servir (0167). */
  readonly bebida: number;
  /**
   * A los cuántos minutos se pone en rojo lo que la sala tiene que hacer y no hace (0169): sin pedir,
   * sin mandar, «Marchar» desde el aviso y la cuenta pedida sin cobrar.
   */
  readonly espera: number;
  /** A los cuántos minutos abierta va la mesa a «A revisar» (0170): 150 de fábrica. */
  readonly revisar: number;
}

/**
 * **Los minutos de «Marchar», de la campana, de la bebida, de la espera y de «A revisar»** (el
 * rediseño del TPV, 0162, 0163, 0167, 0169 y 0170): de los ajustes del TPV, como cómo sale la cocina (0126). Los lee el plano en
 * cualquier aparato de sala, y los cambia la caja en Ajustes › Colores. Sin ajustes, los de fábrica.
 *
 * Se leen de la fila entera (`to_jsonb`): **con la API desplegada antes de migrar** falta la columna
 * de la espera, y entonces vale la de fábrica en vez de tumbar el plano (lección 225).
 */
export async function losMinutosDeLaSala(
  contexto: Contexto,
  localId: string,
): Promise<LosMinutosDeLaSala> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        fila: {
          minutos_para_marchar: number | null;
          minutos_de_la_campana: number;
          minutos_de_la_bebida: number;
          minutos_de_espera?: number;
          minutos_para_revisar?: number;
        };
      }[]
    >`
      select to_jsonb(a) as fila
        from estook.ajustes_del_tpv a where a.local_id = ${localId}::uuid
    `,
  );
  const fila = filas[0]?.fila;
  return fila === undefined
    ? {
        marchar: MINUTOS_PARA_MARCHAR,
        campana: MINUTOS_DE_LA_CAMPANA,
        bebida: MINUTOS_DE_LA_BEBIDA,
        espera: MINUTOS_DE_ESPERA,
        revisar: MINUTOS_PARA_REVISAR,
      }
    : {
        marchar: fila.minutos_para_marchar,
        campana: fila.minutos_de_la_campana,
        bebida: fila.minutos_de_la_bebida,
        espera: fila.minutos_de_espera ?? MINUTOS_DE_ESPERA,
        revisar: fila.minutos_para_revisar ?? MINUTOS_PARA_REVISAR,
      };
}

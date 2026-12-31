import {
  MINUTOS_DEL_AMBAR_PARA_LLEVAR,
  MINUTOS_DE_PREPARACION,
  MINUTOS_DE_REPARTO,
} from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { hayNumeroDeLlevar } from './el-numero-de-llevar.ts';
import { enNombreDelSistema } from './pago.ts';

/** Los dos minutos de Para llevar, de los ajustes del TPV; sin fila, los de fábrica. */
export interface LosMinutosDeLlevar {
  readonly preparacion: number;
  readonly ambar: number;
  /** Lo que se tarda en llegar a casa del cliente (0253). Nulo con la base de antes de la 0211. */
  readonly reparto: number | null;
  /** «Apuntar quién lleva cada pedido» (0255). Apagado de fábrica, y con la base de antes. */
  readonly apuntarElReparto: boolean;
  /** Dónde suena el aviso de un pedido nuevo de una plataforma (0183). */
  readonly suenaEn: 'todos' | 'caja';
  /** Si se imprime en cocina al aceptarlo (0183). */
  readonly imprimirAlAceptar: boolean;
}

export async function losMinutosDeLlevar(
  contexto: Contexto,
  localId: string,
): Promise<LosMinutosDeLlevar> {
  // De la fila entera (`to_jsonb`): con la API desplegada antes de migrar, los de fábrica (lección 225).
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        fila: {
          minutos_de_preparacion?: number;
          minutos_del_ambar_para_llevar?: number;
          minutos_de_reparto?: number;
          apuntar_el_reparto?: boolean;
          aviso_de_llevar_suena_en?: 'todos' | 'caja';
          imprimir_al_aceptar?: boolean;
        };
      }[]
    >`
      select to_jsonb(a) as fila from estook.ajustes_del_tpv a where a.local_id = ${localId}::uuid
    `,
  );
  const fila = filas[0]?.fila;
  return {
    preparacion: fila?.minutos_de_preparacion ?? MINUTOS_DE_PREPARACION,
    ambar: fila?.minutos_del_ambar_para_llevar ?? MINUTOS_DEL_AMBAR_PARA_LLEVAR,
    reparto:
      fila?.minutos_de_reparto ?? ((await hayNumeroDeLlevar(contexto)) ? MINUTOS_DE_REPARTO : null),
    apuntarElReparto: fila?.apuntar_el_reparto ?? false,
    suenaEn: fila?.aviso_de_llevar_suena_en ?? 'todos',
    imprimirAlAceptar: fila?.imprimir_al_aceptar ?? true,
  };
}

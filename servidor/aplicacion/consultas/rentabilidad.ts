import { z } from 'zod';
import {
  TOPE_EN_EUROS,
  centimosDeMicroEuros,
  elMesDe,
  loQueNosQueda,
  loQueNosCuesta,
  type GastoFijo,
  type LaCuentaDeUnMes,
} from '@estook/dominio';
import { lasComisiones, loDeCadaCliente } from '../comisiones.ts';
import { consulta } from '../contrato.ts';
import {
  MESES_DE_LA_GRAFICA,
  elQueToca,
  loQueQuedaEsteMes,
  losFijosDe,
  losGastos,
  porCadaCliente,
  type LoQueNosDeja,
  type LosGastosDeUnMes,
} from '../rentabilidad.ts';
import { losClientes, sinLoBuscable, type ClienteEnLista } from './clientes.ts';

/**
 * La pantalla Rentabilidad del admin (0245, apartados 6 y 8; decisión 0251): la cuenta del mes, cada mes de
 * los que ya van, y los clientes que menos dejan.
 */

/** Cuántos salen en «Lo que deja cada cliente». Los demás, en Clientes. */
const LOS_QUE_MENOS_DEJAN = 6;

export interface UnMesDeLaRentabilidad {
  readonly mes: string;
  readonly pagado: number;
  readonly comisiones: number;
  readonly cuesta: number;
  readonly fijos: number;
  readonly queda: number;
}

export interface LaRentabilidad {
  readonly mes: string;
  /** El mes en curso, línea a línea. */
  readonly cuenta: Omit<LaCuentaDeUnMes, 'porCliente'> & {
    readonly fijos: number;
    readonly queda: number;
  };
  readonly gastos: readonly GastoFijo[];
  readonly porVendedor: readonly { readonly nombre: string; readonly importe: number }[];
  /** Lo más que puede gastar en IA un local en un mes. */
  readonly topeDeLaIa: number;
  /** Del más antiguo al de ahora, doce como mucho. */
  readonly meses: readonly UnMesDeLaRentabilidad[];
  /** Los gastos que hay que confirmar: el mes pasado más antiguo sin confirmar, o el de ahora. */
  readonly porConfirmar: LosGastosDeUnMes & {
    /** Ya ha acabado: se confirma. Si no, todavía se está a tiempo de escribirlos. */
    readonly toca: boolean;
    /** Lo que ha contado Estook ese mes, para compararlo con su factura. */
    readonly iaContada: number;
  };
  readonly clientes: readonly (LoQueNosDeja & {
    readonly cliente: ClienteEnLista;
    /** En qué mes suyo va, y de dónde sale la comisión. */
    readonly mes: number | null;
    readonly porque: string;
  })[];
}

export const adminLaRentabilidad = consulta<
  Record<string, never>,
  { readonly rentabilidad: LaRentabilidad | null }
>({
  nombre: 'admin_la_rentabilidad',
  entrada: z.object({}).strict(),
  soloAdmin: true,

  async ejecutar(contexto) {
    const { clientes } = await losClientes(contexto);
    const c = await lasComisiones(contexto, clientes);
    const este = await loQueQuedaEsteMes(contexto, c, clientes, { conDescuentos: true });
    if (c === null || este === null) return { rentabilidad: null };

    const { porCliente, ...cuenta } = este.cuenta;
    const { empieza } = este.guardado;
    const gastos = await losGastos(contexto, empieza, este.mes);
    const fijosDe = new Map(gastos.map((g) => [g.mes, losFijosDe(g)]));
    const fijos = fijosDe.get(este.mes) ?? 0;

    const cerrados = await contexto.sql<
      {
        mes: string;
        pagado: number;
        comisiones: number;
        ia: number;
        stripe: number;
        verifacti: number;
        servidor: number;
      }[]
    >`
      select to_char(mes, 'YYYY-MM') as mes, pagado, comisiones, ia, stripe, verifacti, servidor
        from plataforma.mes_de_la_rentabilidad where modo = ${c.modo}
       order by mes_de_la_rentabilidad.mes
    `;
    const enLaGrafica = (m: (typeof cerrados)[number]): UnMesDeLaRentabilidad => ({
      mes: m.mes,
      pagado: m.pagado,
      comisiones: m.comisiones,
      cuesta: loQueNosCuesta(m),
      fijos: fijosDe.get(m.mes) ?? 0,
      queda: loQueNosQueda(m, fijosDe.get(m.mes) ?? 0),
    });

    const nombres = await contexto.sql<{ id: string; nombre: string }[]>`
      select id, nombre from plataforma.vendedor order by nombre
    `;
    // Si no están todos sin confirmar, siempre queda el de ahora, que no se puede confirmar todavía.
    const toca = elQueToca(gastos) ?? {
      mes: este.mes,
      gastos: [],
      confirmado: false,
      facturaDeLaIa: null,
    };
    const deja = porCadaCliente(este);
    const conSuMes = loDeCadaCliente(c, clientes);
    return {
      rentabilidad: {
        mes: este.mes,
        cuenta: { ...cuenta, fijos, queda: loQueNosQueda(cuenta, fijos) },
        gastos: gastos.at(-1)?.gastos ?? [],
        porVendedor: nombres.flatMap((v) => {
          const importe = porCliente
            .filter((x) => x.vendedorId === v.id)
            .reduce((s, x) => s + x.comision, 0);
          return importe === 0 ? [] : [{ nombre: v.nombre, importe }];
        }),
        topeDeLaIa: centimosDeMicroEuros(TOPE_EN_EUROS.mes),
        meses: [...cerrados, { mes: este.mes, ...cuenta }]
          .map(enLaGrafica)
          .slice(-MESES_DE_LA_GRAFICA),
        porConfirmar: {
          ...toca,
          toca: toca.mes < elMesDe(contexto.ahora),
          iaContada:
            toca.mes === este.mes ? cuenta.ia : (cerrados.find((m) => m.mes === toca.mes)?.ia ?? 0),
        },
        clientes: clientes
          .flatMap((x) => {
            const suyo = deja[x.organizacionId];
            const va = conSuMes[x.organizacionId];
            return suyo === undefined
              ? []
              : [
                  {
                    cliente: sinLoBuscable(x),
                    mes: va?.mes ?? null,
                    porque: x.vendedor === null ? '' : (va?.porque ?? ''),
                    ...suyo,
                  },
                ];
          })
          .sort((a, b) => a.queda - b.queda || a.cliente.nombre.localeCompare(b.cliente.nombre))
          .slice(0, LOS_QUE_MENOS_DEJAN),
      },
    };
  },
});

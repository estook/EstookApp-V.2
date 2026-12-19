import { z } from 'zod';
import { losRepartosCancelados } from '../lo-de-las-plataformas.ts';
import {
  MOTIVO_DE_DEVOLUCION,
  VUELVE_AL_ALMACEN_CON,
  jornadaDe,
  loVendidoPorProducto,
  masDias,
  sinLoCorregido,
  type FechaOperativa,
  type LineaCobrada,
  type LoCorregidoDeUnaLinea,
  type ProductoVendido,
} from '@estook/dominio';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { elIvaDeLoVendido, elRelojYElFisco } from '../desviacion.ts';
import { loQuePuede } from '../lo-que-puede.ts';
import { enNombreDelSistema } from '../pago.ts';
import { laCartaParaReconocer, loCobradoConSuPlato } from '../que-plato-es.ts';

/**
 * Lo vendido, plato a plato (M20 · 1, decisión 0149):
 *
 *   lo_vendido_por_producto   Negocio › Ventas › Por producto: lo cobrado en Estook TPV, junto por
 *                             plato, sin IVA, con lo que costó el día que se vendió. Para quien ve las
 *                             ventas; el coste, solo para quien ve lo que cuesta un plato.
 *   vendidos_sin_escandallo   Escandallos › Resumen: los platos cobrados esta semana que no tienen
 *                             escandallo y siguen sin tenerlo. Sin un euro: lo lee también la cocina.
 *
 * Las dos leen `linea_bajada`, que es lo cobrado congelado: lo que dijo la cuenta al cobrarla. «Por
 * producto» le quita después lo anulado y lo devuelto (la Auditoría 3, 16.1), como hace Cobros.
 */

/**
 * **Lo anulado y lo devuelto de cada plato cobrado** (la Auditoría 3, 16.1). Las devoluciones apuntan
 * la posición de la línea en el ticket (`facturacion.rectificacion`), y cada plato cobrado sabe cuál es
 * la suya (`cobro_de_linea`). Se lee como el sistema, como Cobros: quien pregunta ya ve las ventas, y
 * solo se leen los platos de su local que ya ha leído.
 *
 * **Un plato pagado en varios cobros** (la mesa que paga y se queda, 0167): de «4 Cañas», 1 en un
 * ticket y 3 en otro. Se suma lo de todos sus tickets; si se anula uno solo, sus unidades cuentan como
 * devueltas, y el plato solo sale entero si se anulan todos.
 */
async function loCorregido(
  contexto: Contexto,
  localId: string,
  lineas: readonly string[],
): Promise<Map<string, LoCorregidoDeUnaLinea>> {
  if (lineas.length === 0) return new Map();
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        linea_id: string;
        anulada: boolean;
        devueltas: number;
        al_almacen: number;
        devuelto: number;
        unidades: number;
        precio: number;
      }[]
    >`
      select cl.linea_id::text as linea_id,
             exists (select 1 from facturacion.anulacion a where a.documento_id = c.documento_id)
               as anulada,
             coalesce(sum((e ->> 'cantidad')::int), 0)::int as devueltas,
             coalesce(sum((e ->> 'cantidad')::int)
                        filter (where r.motivo = ${MOTIVO_DE_DEVOLUCION[VUELVE_AL_ALMACEN_CON]}), 0)::int
               as al_almacen,
             coalesce(sum((e ->> 'importe')::int), 0)::int as devuelto,
             max(coalesce(cl.cantidad, x.cantidad))::int as unidades,
             max(x.precio_centimos)::int as precio
        from estook.cobro_de_linea cl
        join estook.linea_de_cuenta x on x.id = cl.linea_id
        join estook.cobro c on c.id = cl.cobro_id and c.local_id = ${localId}::uuid
        left join facturacion.rectificacion r
          on r.documento_id = c.documento_id and r.clase = 'devolucion'
        left join lateral jsonb_array_elements(coalesce(r.lineas, '[]'::jsonb)) e
          on (e ->> 'linea')::int = cl.posicion
       where cl.linea_id = any (${lineas as string[]}::uuid[]) and not cl.al_saldar
       group by cl.linea_id, cl.cobro_id, c.documento_id
    `,
  );
  const porLinea = new Map<string, (typeof filas)[number][]>();
  for (const f of filas) porLinea.set(f.linea_id, [...(porLinea.get(f.linea_id) ?? []), f]);
  return new Map(
    [...porLinea].map(([lineaId, suyas]) => {
      const vivas = suyas.filter((f) => !f.anulada);
      const anuladas = suyas.filter((f) => f.anulada);
      return [
        lineaId,
        {
          anulada: vivas.length === 0,
          devueltas:
            vivas.reduce((s, f) => s + f.devueltas, 0) +
            anuladas.reduce((s, f) => s + f.unidades, 0),
          alAlmacen: vivas.reduce((s, f) => s + f.al_almacen, 0),
          devuelto:
            vivas.reduce((s, f) => s + f.devuelto, 0) +
            anuladas.reduce((s, f) => s + f.unidades * f.precio, 0),
        },
      ];
    }),
  );
}

function elLocal(contexto: Contexto): string {
  const localId = contexto.sesion?.localId;
  if (!localId) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Hay que estar dentro de un local para ver lo que vende. Elige uno primero.',
    });
  }
  return localId;
}

export interface LoVendidoPorProductoEnEstook {
  readonly desde: string;
  readonly hasta: string;
  /** Si quien mira ve lo que cuesta un plato: sin eso, no viajan ni el coste ni el food cost. */
  readonly conCoste: boolean;
  readonly productos: readonly ProductoVendido[];
  readonly ventas: number;
  readonly coste: number | null;
  readonly ventasConCoste: number | null;
  readonly foodCost: number | null;
  readonly sinEscandallo: number;
}

export const losVendidosPorProducto = consulta<
  { dias?: string | undefined },
  LoVendidoPorProductoEnEstook
>({
  nombre: 'lo_vendido_por_producto',
  entrada: z
    .object({
      dias: z.enum(['1', '7', '30']).optional(),
    })
    .strict(),
  exige: 'dato.ventas',

  async ejecutar(contexto, entrada) {
    const localId = elLocal(contexto);
    const local = await elRelojYElFisco(contexto, localId);
    const hoy = jornadaDe(contexto.ahora, local.zonaHoraria, local.corte);
    const dias = Number(entrada.dias ?? '7');
    const desde = masDias(hoy, -(dias - 1));
    // El IVA de lo que se cobró esos días (0185, 1 · 2), fuera del Promise.all: la suma de los tickets
    // se hace como sistema, y no debe tocar lo de al lado.
    const iva = (await elIvaDeLoVendido(contexto, localId, local, desde, hoy)).delPeriodo;
    const [puede, filas] = await Promise.all([
      loQuePuede(contexto, localId, ['dato.coste_de_plato']),
      contexto.sql<
        {
          linea_id: string;
          cobro_id: string;
          plato_id: string | null;
          menu_id: string | null;
          menu_de: string | null;
          nombre: string;
          plato: string | null;
          seccion: string | null;
          cantidad: number;
          importe_centimos: number;
          estado: LineaCobrada['estado'];
          coste_milesimas: string | null;
          cuenta_id: string | null;
        }[]
      >`
        select b.linea_id::text as linea_id, b.cobro_id::text as cobro_id,
               b.plato_id::text as plato_id,
               b.menu_id::text as menu_id, b.menu_de::text as menu_de, b.nombre,
               p.nombre as plato, sc.nombre as seccion, b.cantidad, b.importe_centimos, b.estado,
               b.coste_milesimas::text as coste_milesimas,
               -- Un pedido de plataforma (0193); leída de la fila entera: sin la 0169 no hay columna.
               to_jsonb(b) ->> 'cuenta_id' as cuenta_id
          from estook.linea_bajada b
          left join estook.plato p on p.id = b.plato_id
          left join estook.seccion_de_carta sc on sc.id = p.seccion_id
         where b.local_id = ${localId}::uuid
           and b.jornada between ${desde}::date and ${hoy}::date
      `,
    ]);
    const conCoste = puede.ver('dato.coste_de_plato');
    const corregido = await loCorregido(contexto, localId, [
      ...new Set(filas.map((f) => f.linea_id)),
    ]);
    // **Un pedido que canceló la plataforma ya no es una venta** (0193).
    const cancelados = await losRepartosCancelados(
      contexto,
      localId,
      filas.map((f) => f.cuenta_id),
    );
    const cobradas: LineaCobrada[] = filas
      .filter((f) => f.cuenta_id === null || !cancelados.has(f.cuenta_id))
      .map((f) => ({
        lineaId: f.linea_id,
        platoId: f.plato_id,
        menuId: f.menu_id,
        menuDe: f.menu_de,
        // El nombre de hoy en la carta; si el plato ya no está, el que tenía al cobrarlo.
        nombre: f.plato ?? f.nombre,
        seccion: f.seccion,
        cantidad: f.cantidad,
        importeCentimos: f.importe_centimos,
        estado: f.estado,
        costeMilesimas: f.coste_milesimas === null ? null : Number(f.coste_milesimas),
      }));
    // **Un plato, una fila** (0198): la venta que se quedó solo con el nombre, con su plato.
    const conPlato = cobradas.some((l) => l.platoId === null && l.menuId === null)
      ? loCobradoConSuPlato(cobradas, await laCartaParaReconocer(contexto, localId))
      : cobradas;
    const cuenta = loVendidoPorProducto(sinLoCorregido(conPlato, corregido), iva);
    // **El coste no se esconde: no se manda** a quien no lo ve (la regla de Almacén y Escandallos).
    return {
      desde,
      hasta: hoy,
      conCoste,
      productos: conCoste
        ? cuenta.productos
        : cuenta.productos.map((p) => ({ ...p, coste: null, foodCost: null })),
      ventas: cuenta.ventas,
      coste: conCoste ? cuenta.coste : null,
      ventasConCoste: conCoste ? cuenta.ventasConCoste : null,
      foodCost: conCoste ? cuenta.foodCost : null,
      sinEscandallo: cuenta.sinEscandallo,
    };
  },
});

export interface VendidosSinEscandallo {
  readonly desde: FechaOperativa;
  readonly platos: readonly {
    readonly platoId: string;
    readonly nombre: string;
    readonly uds: number;
  }[];
  /** Las unidades de todos, juntas: «14 ventas». */
  readonly uds: number;
}

/** Los días que mira «Vendidos sin escandallo»: la semana. */
const DIAS_SIN_ESCANDALLO = 7;

export const vendidosSinEscandallo = consulta<Record<string, never>, VendidosSinEscandallo>({
  nombre: 'vendidos_sin_escandallo',
  entrada: z.object({}).strict(),
  exige: 'app.escandallos',

  async ejecutar(contexto) {
    const localId = elLocal(contexto);
    const local = await elRelojYElFisco(contexto, localId);
    const hoy = jornadaDe(contexto.ahora, local.zonaHoraria, local.corte);
    const desde = masDias(hoy, -(DIAS_SIN_ESCANDALLO - 1));
    // Los que **siguen** sin escandallo: el que ya se creó deja de salir, aunque lo de antes no restara.
    const filas = await contexto.sql<{ plato_id: string; nombre: string; uds: number }[]>`
      select b.plato_id::text as plato_id, p.nombre, sum(b.cantidad)::integer as uds
        from estook.linea_bajada b
        join estook.plato p on p.id = b.plato_id
       where b.local_id = ${localId}::uuid
         and b.estado = 'sin_escandallo'
         and b.jornada between ${desde}::date and ${hoy}::date
         and not exists (
           select 1 from estook.receta r
            join estook.linea_de_receta l on l.receta_id = r.id
           where r.plato_id = b.plato_id
         )
       group by b.plato_id, p.nombre
       order by sum(b.cantidad) desc, p.nombre
    `;
    return {
      desde,
      platos: filas.map((f) => ({ platoId: f.plato_id, nombre: f.nombre, uds: f.uds })),
      uds: filas.reduce((s, f) => s + f.uds, 0),
    };
  },
});

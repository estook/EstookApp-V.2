import { z } from 'zod';
import {
  QUE_ES_CADA_SALIDA,
  fechaOperativa,
  horaDeCorte,
  jornadaDe,
  masDias,
  foodCostSinIva,
  claveDePlato,
  precioPorUnidad,
  sinAcentos,
  sinElIva,
  porcentajeDe,
} from '@estook/dominio';
import {
  juntasPorPlataforma,
  loDeLasPlataformas,
  loQueSeLlevan,
  loVendidoPorTodas,
  sinIvaDeLasPlataformas,
  type LoDeUnaPlataforma,
} from '../lo-de-las-plataformas.ts';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { elIvaDeLoVendido, elRelojYElFisco } from '../desviacion.ts';
import { enNombreDelSistema } from '../pago.ts';

/**
 * Lo que ha entrado (M6½).
 *
 * ── Y el food cost, que es la mitad del asunto ──────────────────────────────
 *
 * Con las ventas de un día y lo que se gastó de género ese día, Estook puede decir
 * por fin **qué porcentaje de lo que entra se va en comida**. Es el número que un
 * gerente busca cada mañana y el que no existía.
 *
 * Se calcula con el consumo del libro de movimientos —salidas y mermas valoradas a
 * su coste medio— y no con las compras del día, y esa distinción importa: un día
 * que llega un pedido de dos mil euros no tiene un food cost del 300 %, tiene el
 * mismo de siempre y una compra. **Se mide lo que se gasta, no lo que se compra.**
 *
 * Mientras no exista el emparejamiento de M20, el consumo que se cuenta es el que
 * alguien ha apuntado a mano; cuando llegue, cada venta lo generará sola. La cifra
 * lleva escrito de dónde sale, como todas.
 */

function elLocal(contexto: Contexto): string {
  const localId = contexto.sesion?.localId;
  if (!localId) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Hay que estar dentro de un local para ver sus ventas. Elige uno primero.',
    });
  }
  return localId;
}

interface FichaDeCierre {
  readonly jornada: string;
  readonly comoSeCierra: string;
  readonly tpv: string | null;
}

async function comoCierra(contexto: Contexto, localId: string): Promise<FichaDeCierre> {
  const filas = await contexto.sql<
    { zona_horaria: string; hora_de_corte: string; como: string; tpv: string | null }[]
  >`
    select zona_horaria, to_char(hora_de_corte, 'HH24:MI') as hora_de_corte,
           como_se_cierra::text as como, tpv
      from estook.local where id = ${localId}
  `;
  const fila = filas[0];
  if (!fila) throw new FalloDeAplicacion('local_ajeno');
  return {
    jornada: jornadaDe(contexto.ahora, fila.zona_horaria, horaDeCorte(fila.hora_de_corte)),
    comoSeCierra: fila.como,
    tpv: fila.tpv,
  };
}

export interface UnCierre {
  readonly cierreId: string;
  readonly fecha: string;
  /** Lo cobrado ese día, **con IVA**: lo que dice la caja. */
  readonly totalCentimos: number;
  /** Lo mismo **sin IVA** (la Auditoría 3, 16.3), para Negocio › Ventas › Resumen. */
  readonly sinIvaCentimos: number;
  readonly efectivoCentimos: number | null;
  readonly tarjetaCentimos: number | null;
  readonly otrosCentimos: number | null;
  readonly comensales: number | null;
  readonly tickets: number | null;
  readonly origen: string;
  readonly notas: string | null;
  readonly quien: string | null;
  readonly cerradoEn: string;
  readonly cuantasLineas: number;
  /** Lo que se gastó de género esa jornada, a coste medio. Con permiso. */
  readonly consumoCentimos?: number | null;
  /**
   * El food cost de esa jornada, sobre lo vendido sin IVA (auditoría del 20-oct). Con
   * permiso. La pantalla lo calculaba con la caja con IVA.
   */
  readonly foodCost?: number | null;
  /** Lo de Uber Eats y Glovo ese día (0193): lo cobran ellas, no está en la caja. */
  readonly plataformas: readonly LoDeUnaPlataforma[];
  /** Lo vendido: la caja más las plataformas, con IVA y sin él. */
  readonly vendidoCentimos: number;
  readonly vendidoSinIvaCentimos: number;
  /**
   * Las cajas de Estook TPV de ese día (0193): cuándo se abrió la primera y se cerró la última, y si
   * cuadró el efectivo. Nulo sin cajas, o para quien no ve la caja. Solo en `mis_cierres`.
   */
  readonly caja?: LasCajasDelDia | null;
}

export interface LasCajasDelDia {
  readonly abrioEn: string;
  /** Nulo si alguna sigue abierta. */
  readonly cerroEn: string | null;
  /** Lo contado menos lo que debería haber, de las ya cerradas. */
  readonly diferencia: number;
}

/**
 * **Las cajas de cada día** (0193), para «Cada cierre» en Negocio: una fila por día, por el índice del
 * turno (local y fecha). Las ve quien ve la caja, como en Cierres de caja; si no, ninguna.
 */
async function lasCajasDeCadaDia(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
): Promise<ReadonlyMap<string, LasCajasDelDia>> {
  const [puede] = await contexto.sql<{ ve: boolean }[]>`
    select estook.ve_la_caja(${localId}::uuid) as ve
  `;
  if (puede?.ve !== true) return new Map();
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      { fecha: string; abrio_en: string; cerro_en: string | null; diferencia: number }[]
    >`
      select to_char(t.fecha_operativa, 'YYYY-MM-DD') as fecha,
             to_char(min(t.abierta_en) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as abrio_en,
             case when bool_and(t.cerrada_en is not null)
                  then to_char(max(t.cerrada_en) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
             end as cerro_en,
             coalesce(sum(t.diferencia), 0)::integer as diferencia
        from estook.turno_de_caja t
       where t.local_id = ${localId}::uuid
         and t.fecha_operativa between ${desde}::date and ${hasta}::date
       group by t.fecha_operativa
    `,
  );
  return new Map(
    filas.map((f) => [
      f.fecha,
      { abrioEn: f.abrio_en, cerroEn: f.cerro_en, diferencia: f.diferencia },
    ]),
  );
}

export interface SalidaMisCierres {
  readonly cierres: readonly UnCierre[];
  readonly jornada: string;
  readonly comoSeCierra: string;
  readonly tpv: string | null;
  readonly desde: string;
  readonly hasta: string;
  /** Si la jornada de hoy ya está cerrada. Es lo que decide la tarjeta del Panel. */
  readonly hoyEstaCerrado: boolean;
  readonly totalDelPeriodoCentimos: number;
  /** Lo facturado en el periodo, sin IVA (16.3): la suma de cada día sin IVA. */
  readonly sinIvaDelPeriodoCentimos: number;
  readonly diasConVentas: number;
  readonly puedeCerrar: boolean;
  readonly puedeVerCostes: boolean;
  readonly consumoDelPeriodoCentimos?: number | null;
  /** Lo que se va en género de cada cien euros que entran. Nulo si no se sabe. */
  readonly foodCost?: number | null;
  /**
   * **Lo vendido por las plataformas en el periodo** (0193), cada una con lo suyo: con los días que
   * tienen cierre y los que solo tuvieron pedidos (hoy, si ya se cerró).
   */
  readonly plataformasDelPeriodo: readonly LoDeUnaPlataforma[];
  /** Lo vendido en el periodo: la caja más las plataformas, con IVA y sin él. */
  readonly vendidoDelPeriodoCentimos: number;
  readonly vendidoSinIvaDelPeriodoCentimos: number;
  /** **Lo que se llevan las plataformas: un gasto, aparte de lo vendido** (Richi, 17-dic). */
  readonly gastosDePlataformasCentimos: number;
}

export const entradaMisCierres = z
  .object({
    desde: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    hasta: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    limite: z.coerce.number().int().min(1).max(400).optional(),
    /** Cuántos días hacia atrás. La fecha la pone el servidor (regla 10). */
    dias: z.coerce.number().int().min(1).max(730).optional(),
  })
  .strict();

export type EntradaMisCierres = z.infer<typeof entradaMisCierres>;

/** Cuántos días trae por defecto. Un mes: es el periodo del que se habla. */
const POR_DEFECTO_DIAS = 30;

export const misCierres = consulta<EntradaMisCierres, SalidaMisCierres>({
  nombre: 'mis_cierres',
  noEnGestion: true,
  entrada: entradaMisCierres,
  exige: 'dato.ventas',

  async ejecutar(contexto, entrada) {
    const localId = elLocal(contexto);
    const ficha = await comoCierra(contexto, localId);

    const hasta = entrada.hasta ?? ficha.jornada;
    const desde =
      entrada.desde ?? masDias(fechaOperativa(hasta), -((entrada.dias ?? POR_DEFECTO_DIAS) - 1));
    const limite = entrada.limite ?? 90;

    const permisos = await contexto.sql<{ cerrar: boolean; costes: boolean }[]>`
      select estook.puede_editar('app.servicio', ${localId}::uuid)
             and estook.puede_editar('dato.ventas', ${localId}::uuid) as cerrar,
             estook.puede_ver('dato.precio_de_compra', ${localId}::uuid) as costes
    `;
    const puedeCerrar = permisos[0]?.cerrar === true;
    const puedeVerCostes = permisos[0]?.costes === true;

    const filas = await contexto.sql<
      {
        id: string;
        fecha: string;
        total: string;
        efectivo: string | null;
        tarjeta: string | null;
        otros: string | null;
        comensales: number | null;
        tickets: number | null;
        origen: string;
        notas: string | null;
        quien: string | null;
        cerrado_en: string;
        cuantas: number;
        consumo: string | null;
      }[]
    >`
      select c.id, to_char(c.fecha_operativa, 'YYYY-MM-DD') as fecha,
             c.total_centimos::text as total,
             c.efectivo_centimos::text as efectivo,
             c.tarjeta_centimos::text as tarjeta,
             c.otros_centimos::text as otros,
             c.comensales, c.tickets, c.origen, c.notas,
             p.nombre as quien,
             to_char(c.cerrado_en, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as cerrado_en,
             (select count(*)::int from estook.linea_de_cierre l where l.cierre_id = c.id) as cuantas,
             -- El consumo de esa jornada: lo que salió de cámara valorado a su
             -- coste medio. Salidas y mermas; las entradas no, y los ajustes
             -- tampoco: un ajuste es género que apareció o desapareció sin saber
             -- por dónde, y meterlo aquí haría que cuadrar la cámara moviera el
             -- food cost.
             (
               -- Con su signo (0212): lo que vuelve al almacén resta, no se gasta dos veces.
               select sum(round(-m.cantidad * m.coste_medio_despues / 1000))::text
                 from estook.movimiento_que_cuenta m
                 join estook.producto pr on pr.id = m.producto_id
                where m.local_id = c.local_id
                  and m.fecha_operativa = c.fecha_operativa
                  -- Y las ventas (0034): género que salió de la cámara y se
                  -- vendió sigue siendo género que salió, y cuesta lo que costó.
                  and m.tipo in ('salida', 'merma', 'venta', 'consumo')
                  -- Lo devuelto al proveedor y lo que se lleva otro local no se ha gastado (0213), como
                  -- en el food cost real.
                  and not (m.tipo = 'salida' and (
                    coalesce(m.origen, '') = 'devolucion'
                    or coalesce(m.motivo, '') like ${QUE_ES_CADA_SALIDA.traspaso.nombre} || '%'))
                  and not pr.es_ejemplo
             ) as consumo
        from estook.cierre_de_caja c
        left join estook.persona p on p.id = c.cerrado_por
       where c.local_id = ${localId}
         and c.fecha_operativa >= ${desde}::date
         and c.fecha_operativa <= ${hasta}::date
       order by c.fecha_operativa desc
       limit ${limite}
    `;

    const total = filas.reduce((suma, f) => suma + Number(f.total), 0);
    const consumo = filas.reduce((suma, f) => suma + Number(f.consumo ?? 0), 0);
    // El food cost, sin IVA (auditoría del 20-oct), y lo facturado sin IVA (la Auditoría 3, 16.3;
    // Richi, 28-nov): Negocio va sin IVA, y la caja y sus cierres, con IVA. **El IVA, el de lo que se
    // cobró cada día** (0185, 1 · 2): para llevar, cada plato con el suyo; sin tickets, el del local.
    const iva = await elIvaDeLoVendido(
      contexto,
      localId,
      await elRelojYElFisco(contexto, localId),
      fechaOperativa(desde),
      fechaOperativa(hasta),
    );
    const sinIva = filas.map((f) => sinElIva(Number(f.total), iva.delDia(f.fecha)));

    // **Las plataformas** (0193): cada día con cierre, con lo suyo; y los días que solo tuvieron
    // pedidos, también (hoy, solo si ya se cerró, como la caja). Su comisión, aparte, como gasto.
    const deLasPlataformas = await loDeLasPlataformas(
      contexto,
      localId,
      fechaOperativa(desde),
      fechaOperativa(hasta),
    );
    const hoyEstaCerrado = filas.some((f) => f.fecha === ficha.jornada);
    const diasDePlataformas = [...deLasPlataformas.entries()].filter(
      ([fecha]) => fecha < ficha.jornada || (fecha === ficha.jornada && hoyEstaCerrado),
    );
    const plataformasDelPeriodo = juntasPorPlataforma(diasDePlataformas.map(([, p]) => p));
    const vendidoPlataformas = loVendidoPorTodas(plataformasDelPeriodo);
    const sinIvaPlataformas = diasDePlataformas.reduce(
      (s, [fecha, p]) => s + sinIvaDeLasPlataformas(p, iva.delDia(fecha)),
      0,
    );
    const sinIvaCaja = sinIva.reduce((suma, c) => suma + c, 0);
    const delDia = (fecha: string) => deLasPlataformas.get(fecha) ?? [];
    const cajas = await lasCajasDeCadaDia(
      contexto,
      localId,
      fechaOperativa(desde),
      fechaOperativa(hasta),
    );

    return {
      cierres: filas.map((f, i) => {
        const plataformas = delDia(f.fecha);
        const vendidoSinIva =
          (sinIva[i] ?? 0) + sinIvaDeLasPlataformas(plataformas, iva.delDia(f.fecha));
        return {
          cierreId: f.id,
          fecha: f.fecha,
          totalCentimos: Number(f.total),
          sinIvaCentimos: sinIva[i] ?? 0,
          efectivoCentimos: f.efectivo === null ? null : Number(f.efectivo),
          tarjetaCentimos: f.tarjeta === null ? null : Number(f.tarjeta),
          otrosCentimos: f.otros === null ? null : Number(f.otros),
          comensales: f.comensales,
          tickets: f.tickets,
          origen: f.origen,
          notas: f.notas,
          quien: f.quien,
          cerradoEn: f.cerrado_en,
          cuantasLineas: f.cuantas,
          ...(puedeVerCostes
            ? {
                consumoCentimos: Number(f.consumo ?? 0),
                // Lo que salió para las plataformas también es consumo: va contra todo lo vendido.
                foodCost:
                  plataformas.length === 0
                    ? foodCostSinIva(Number(f.consumo ?? 0), Number(f.total), iva.delDia(f.fecha))
                    : porcentajeDe(Number(f.consumo ?? 0), vendidoSinIva),
              }
            : {}),
          plataformas,
          vendidoCentimos: Number(f.total) + loVendidoPorTodas(plataformas),
          vendidoSinIvaCentimos: vendidoSinIva,
          caja: cajas.get(f.fecha) ?? null,
        };
      }),
      jornada: ficha.jornada,
      comoSeCierra: ficha.comoSeCierra,
      tpv: ficha.tpv,
      desde,
      hasta,
      hoyEstaCerrado,
      totalDelPeriodoCentimos: total,
      sinIvaDelPeriodoCentimos: sinIvaCaja,
      diasConVentas: filas.length,
      puedeCerrar,
      puedeVerCostes,
      ...(puedeVerCostes
        ? {
            consumoDelPeriodoCentimos: consumo,
            // Un porcentaje con un decimal. Nulo cuando no hay ventas: un food
            // cost sin denominador no es cero, es que no se sabe, y poner cero
            // ahí sería inventarse la cifra más importante de la pantalla.
            foodCost:
              plataformasDelPeriodo.length === 0
                ? foodCostSinIva(consumo, total, iva.delPeriodo)
                : porcentajeDe(consumo, sinIvaCaja + sinIvaPlataformas),
          }
        : {}),
      plataformasDelPeriodo,
      vendidoDelPeriodoCentimos: total + vendidoPlataformas,
      vendidoSinIvaDelPeriodoCentimos: sinIvaCaja + sinIvaPlataformas,
      gastosDePlataformasCentimos: loQueSeLlevan(plataformasDelPeriodo),
    };
  },
});

// ── Un cierre, con sus líneas ────────────────────────────────────────────────

export interface SalidaUnCierre {
  readonly cierre: UnCierre | null;
  readonly lineas: readonly {
    readonly concepto: string;
    readonly unidades: number;
    readonly importeCentimos: number | null;
  }[];
  readonly fecha: string;
  /** El estado del día (M16a, 0105). Abierto si no tiene cierre. */
  readonly jornada: {
    readonly estado: 'abierta' | 'cerrada' | 'reabierta';
    /** Si es la jornada de ahora: lo único que se puede cerrar con gente dentro. */
    readonly esHoy: boolean;
    /** Las veces que se reabrió, la última primero, con su motivo. */
    readonly reaperturas: readonly {
      readonly motivo: string;
      readonly quien: string | null;
      readonly cuando: string;
    }[];
    /** Cuántos siguen fichados ahora, si es hoy. */
    readonly siguenDentro: number | null;
  };
  readonly comoSeCierra: string;
  readonly puedeCerrar: boolean;
  /**
   * El precio de cada plato, para proponer el importe: **el de sala de la carta** (M10 ·
   * 1, 0102), y lo que no está en la carta, lo que costó la última vez que se apuntó.
   */
  readonly platosConocidos: readonly {
    readonly clave: string;
    readonly concepto: string;
    readonly precioUnidadCentimos: number;
    /** Si el precio sale de la carta, y no de un cierre de antes. */
    readonly deLaCarta: boolean;
  }[];
  /**
   * Lo que se ha vendido apuntándolo en Almacén esa jornada (0034).
   *
   * **Es una propuesta, no un apunte.** El dinero de una jornada tiene un solo
   * dueño, que es este cierre; si una salida de cámara sumara por su cuenta y
   * además se metiera el papel de la caja, el día se contaría dos veces y no se
   * vería. Así que aquí sale lo vendido, con su nombre y su importe, y se añade
   * a las líneas **si alguien lo dice**.
   */
  readonly vendidoEnCamara: readonly {
    readonly concepto: string;
    readonly unidades: number;
    /**
     * Su precio, si se sabe: el de la carta con ese nombre (M10 · 1, 0102) o, si no
     * está en la carta, lo que costó la última vez que se cerró ese concepto (0035).
     *
     * **No sale del producto**: un ingrediente no tiene precio de venta.
     */
    readonly precioUnidadCentimos: number | null;
    /** Si ese concepto ya está entre las líneas del cierre: no se añade dos veces. */
    readonly yaEstaPuesto: boolean;
  }[];
}

export const unCierre = consulta<{ fecha?: string | undefined }, SalidaUnCierre>({
  nombre: 'un_cierre',
  noEnGestion: true,
  entrada: z
    .object({
      fecha: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
    })
    .strict(),
  exige: 'dato.ventas',

  async ejecutar(contexto, entrada) {
    const localId = elLocal(contexto);
    const ficha = await comoCierra(contexto, localId);
    const fecha = entrada.fecha ?? ficha.jornada;

    const permisos = await contexto.sql<{ cerrar: boolean }[]>`
      select estook.puede_editar('app.servicio', ${localId}::uuid)
             and estook.puede_editar('dato.ventas', ${localId}::uuid) as cerrar
    `;

    const filas = await contexto.sql<
      {
        id: string;
        fecha: string;
        total: string;
        efectivo: string | null;
        tarjeta: string | null;
        otros: string | null;
        comensales: number | null;
        tickets: number | null;
        origen: string;
        notas: string | null;
        quien: string | null;
        cerrado_en: string;
        estado: string;
      }[]
    >`
      select c.id, to_char(c.fecha_operativa, 'YYYY-MM-DD') as fecha, c.estado,
             c.total_centimos::text as total,
             c.efectivo_centimos::text as efectivo,
             c.tarjeta_centimos::text as tarjeta,
             c.otros_centimos::text as otros,
             c.comensales, c.tickets, c.origen, c.notas,
             p.nombre as quien,
             to_char(c.cerrado_en, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as cerrado_en
        from estook.cierre_de_caja c
        left join estook.persona p on p.id = c.cerrado_por
       where c.local_id = ${localId} and c.fecha_operativa = ${fecha}::date
    `;

    const fila = filas[0];

    // ── La jornada (M16a, 0105): cerrada, reabierta y por qué ──────────────
    const reaperturas =
      fila === undefined
        ? []
        : await contexto.sql<{ motivo: string; quien: string | null; cuando: string }[]>`
            select r.motivo, p.nombre as quien,
                   to_char(r.reabierta_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as cuando
              from estook.reapertura_de_jornada r
              left join estook.persona p on p.id = r.reabierta_por
             where r.cierre_id = ${fila.id}
             order by r.reabierta_en desc
             limit 20
          `;
    // Quién sigue fichado al cerrar hoy: «quedan dos dentro» es el olvido de cada noche.
    // Solo cuántos, sin nombres: lo que se viene a hacer es cerrar la caja (0078).
    const esHoy = fecha === ficha.jornada;
    const dentro = esHoy
      ? await contexto.sql<{ cuantos: number }[]>`
          select count(*)::int as cuantos from estook.quien_trabaja_ahora(${localId}::uuid)
        `
      : [];

    const lineas =
      fila === undefined
        ? []
        : await contexto.sql<{ concepto: string; unidades: string; importe: string | null }[]>`
            select concepto, unidades::text as unidades, importe_centimos::text as importe
              from estook.linea_de_cierre
             where cierre_id = ${fila.id}
             order by importe_centimos desc nulls last, unidades desc
          `;

    // **El precio de la carta** (M10 · 1, 0102; Plan, M10: «y le da el precio al cierre
    // de caja»): el de sala, que es el canal de la caja. Se escribe «croquetas, 3» y los
    // 28,50 € ya están puestos.
    // Y los menús (M10 · 2, 0104): «Menú del día, 23» sale con su precio, como un plato.
    const deLaCarta = await contexto.sql<{ nombre: string; precio: number }[]>`
      select nombre, precio_centimos as precio from estook.plato
       where local_id = ${localId} and activo and precio_centimos > 0
      union all
      select nombre, precio_centimos as precio from estook.menu
       where local_id = ${localId} and activo and precio_centimos > 0
    `;
    // Y lo que no está en la carta (el fuera de carta de hoy), con lo que costó **la
    // última vez que se apuntó**.
    const conocidos = await contexto.sql<
      { clave: string; concepto: string; unidades: string; importe: string }[]
    >`
      select distinct on (l.concepto_normalizado)
             l.concepto_normalizado as clave, l.concepto,
             l.unidades::text as unidades, l.importe_centimos::text as importe
        from estook.linea_de_cierre l
        join estook.cierre_de_caja c on c.id = l.cierre_id
       where c.local_id = ${localId}
         and l.importe_centimos > 0
         and c.fecha_operativa >= ${fecha}::date - 180
       order by l.concepto_normalizado, c.fecha_operativa desc, l.id desc
       limit 300
    `;

    // ── Lo vendido desde Almacén esa jornada ──────────────────────────────
    //
    // Agrupado por producto y **con sus unidades, no con un importe**: un
    // ingrediente no tiene precio de venta (0035). El importe, si se sabe, sale
    // de lo que costó ese mismo concepto la última vez que se cerró la caja —que
    // es lo que hay más cerca de una carta hasta que exista la carta— y se
    // calcula abajo, con `precioDe`.
    const vendido = await contexto.sql<{ concepto: string; unidades: string }[]>`
      select p.nombre as concepto, sum(abs(m.cantidad))::text as unidades
        from estook.movimiento_que_cuenta m
        join estook.producto p on p.id = m.producto_id
       where m.local_id = ${localId}
         and m.fecha_operativa = ${fecha}::date
         and m.tipo::text = 'venta'
         and not p.es_ejemplo
       group by p.nombre
       order by sum(abs(m.cantidad)) desc
       limit 100
    `;

    const yaPuestos = new Set(lineas.map((l) => sinAcentos(l.concepto.trim().toLowerCase())));

    const enLaCarta = new Map(
      deLaCarta.map((p) => [
        claveDePlato(p.nombre),
        {
          clave: claveDePlato(p.nombre),
          concepto: p.nombre,
          precioUnidadCentimos: p.precio,
          deLaCarta: true,
        },
      ]),
    );
    const platosConocidos = [
      ...enLaCarta.values(),
      ...conocidos.flatMap((plato) => {
        const precio = precioPorUnidad(Number(plato.importe), Number(plato.unidades));
        return precio === null || enLaCarta.has(plato.clave)
          ? []
          : [
              {
                clave: plato.clave,
                concepto: plato.concepto,
                precioUnidadCentimos: precio,
                deLaCarta: false,
              },
            ];
      }),
    ];

    // Lo mismo sin IVA (la Auditoría 3, 16.3), como en la lista de cierres: el de ese día (0185).
    const tipoDelCierre =
      fila === undefined
        ? null
        : (
            await elIvaDeLoVendido(
              contexto,
              localId,
              await elRelojYElFisco(contexto, localId),
              fechaOperativa(fila.fecha),
              fechaOperativa(fila.fecha),
            )
          ).delPeriodo;
    // Lo de las plataformas ese día (0193), aparte de la caja.
    const plataformas =
      fila === undefined
        ? []
        : ((await loDeLasPlataformas(contexto, localId, fila.fecha, fila.fecha)).get(fila.fecha) ??
          []);

    return {
      cierre:
        fila === undefined
          ? null
          : {
              cierreId: fila.id,
              fecha: fila.fecha,
              totalCentimos: Number(fila.total),
              sinIvaCentimos: sinElIva(Number(fila.total), tipoDelCierre),
              efectivoCentimos: fila.efectivo === null ? null : Number(fila.efectivo),
              tarjetaCentimos: fila.tarjeta === null ? null : Number(fila.tarjeta),
              otrosCentimos: fila.otros === null ? null : Number(fila.otros),
              comensales: fila.comensales,
              tickets: fila.tickets,
              origen: fila.origen,
              notas: fila.notas,
              quien: fila.quien,
              cerradoEn: fila.cerrado_en,
              cuantasLineas: lineas.length,
              plataformas,
              vendidoCentimos: Number(fila.total) + loVendidoPorTodas(plataformas),
              vendidoSinIvaCentimos:
                sinElIva(Number(fila.total), tipoDelCierre) +
                sinIvaDeLasPlataformas(plataformas, tipoDelCierre),
            },
      lineas: lineas.map((l) => ({
        concepto: l.concepto,
        unidades: Number(l.unidades),
        importeCentimos: l.importe === null ? null : Number(l.importe),
      })),
      fecha,
      jornada: {
        estado:
          fila === undefined ? 'abierta' : fila.estado === 'reabierta' ? 'reabierta' : 'cerrada',
        esHoy,
        reaperturas,
        siguenDentro: dentro[0]?.cuantos ?? null,
      },
      comoSeCierra: ficha.comoSeCierra,
      puedeCerrar: permisos[0]?.cerrar === true,
      platosConocidos,
      vendidoEnCamara: vendido.map((v) => {
        const precio =
          platosConocidos.find((p) => p.clave === claveDePlato(v.concepto))?.precioUnidadCentimos ??
          null;
        return {
          concepto: v.concepto,
          unidades: Number(v.unidades),
          precioUnidadCentimos: precio,
          yaEstaPuesto: yaPuestos.has(sinAcentos(v.concepto.trim().toLowerCase())),
        };
      }),
    };
  },
});

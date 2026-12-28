import { z } from 'zod';
import {
  DIAS_DE_LO_COMPRADO,
  DIAS_DEL_CAMBIO,
  aQuienSeLeCompra,
  comoHaCambiado,
  comoHaPasado,
  comoPrecioPorUnidad,
  comoVaLoPactado,
  comoVariacion,
  diasEntre,
  diferenciaAlMes,
  enSuDia,
  eurosPorUnidadVisible,
  fechaOperativa,
  loQueHaCambiadoElPrecio,
  loQueSeCompraAlMes,
  losMesesDeLaGrafica,
  masDias,
  milesimas,
  precioDelDia,
  preciosPorMes,
  quienLoDejaMejor,
  valeParaAhorrar,
  type CambioDeUnPrecio,
  type ComoVaLoPactado,
  type Comparacion,
  type FechaOperativa,
  type LibroDeRecetas,
  type LineaDelEscandallo,
  type PrecioApuntado,
} from '@estook/dominio';
import { elRelojDelLocal } from '../compras.ts';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { elRelojYElFisco } from '../desviacion.ts';
import {
  elEscandalloDe,
  elLibroDeOtroDia,
  elLibroDelLocal,
  loDeLaCuenta,
  loQueSeEligeDe,
} from '../escandallos.ts';
import { loQuePuede } from '../lo-que-puede.ts';
import { productosActivos, type ProductoEnLista } from './almacen.ts';
import { losPlatos } from './mi-carta.ts';
import { elLocal } from './pedidos.ts';

/**
 * Compras · Precios (0199, apartado 26).
 *
 *   comparar_precios       lo que sube y lo que baja frente a hace un mes, dónde se puede ahorrar y
 *                          si te respetan lo pactado, **en euros al mes con lo que compras de verdad**.
 *   un_precio_de_compra    un producto: lo que te ha cobrado cada proveedor en seis meses, quién lo
 *                          deja más barato y cuánto lo notan los platos que lo llevan.
 *
 * Las cuentas son de `precios-de-compra.ts`, en el dominio. Aquí solo se lee y se junta. Las dos
 * piden ver los precios de compra; los platos, además, ver lo que cuestan.
 */

// ── Lo que se lee ────────────────────────────────────────────────────────────

interface PrecioLeido extends PrecioApuntado {
  readonly productoId: string;
  readonly proveedorId: string;
  readonly proveedor: string;
  /** Si se le sigue comprando: a uno desactivado no se le puede pedir. */
  readonly proveedorActivo: boolean;
  readonly precioCentimos: number;
  readonly factor: number;
  readonly formato: string | null;
}

interface LoComprado {
  /** De cada proveedor, en unidades de uso, en los últimos noventa días y sin lo devuelto. */
  readonly porProveedor: Map<string, number>;
  /** La última vez que cada uno lo trajo. */
  readonly ultimaVez: Map<string, FechaOperativa>;
}

interface LoQueSeSabe {
  readonly hoy: FechaOperativa;
  readonly productos: readonly ProductoEnLista[];
  /** De cada producto, su historia con cada proveedor, en el orden en que se puso. */
  readonly precios: ReadonlyMap<string, ReadonlyMap<string, readonly PrecioLeido[]>>;
  readonly comprado: ReadonlyMap<string, LoComprado>;
  /** Desde hace cuántos días se sabe lo que se compra de cada producto. */
  readonly dias: (productoId: string) => number;
}

/** Lo de un producto, o lo de todos, desde la fecha que haga falta. */
async function loQueSeSabe(
  contexto: Contexto,
  localId: string,
  productoId: string | null,
  desde: (hoy: FechaOperativa) => FechaOperativa,
): Promise<LoQueSeSabe> {
  const reloj = await elRelojDelLocal(contexto, localId);
  const hoy = reloj.jornada;
  const [productos, filas, compras, principio] = await Promise.all([
    productosActivos(contexto, localId, productoId),
    contexto.sql<
      {
        producto_id: string;
        proveedor_id: string;
        proveedor: string;
        proveedor_activo: boolean;
        precio: string;
        factor: string;
        formato: string | null;
        coste: string;
        desde: string;
        hasta: string | null;
      }[]
    >`
      select pr.producto_id, pr.proveedor_id, pv.nombre as proveedor, pv.activo as proveedor_activo,
             pr.precio_centimos::text as precio, pr.factor::text as factor, pr.formato,
             pr.coste_milesimas::text as coste,
             -- El día de su papel: un albarán de la semana pasada se cobró la semana pasada, aunque
             -- se registre hoy, que es desde cuándo se guarda el precio.
             to_char(least(pr.desde, coalesce(papel.fecha, pr.desde)), 'YYYY-MM-DD') as desde,
             to_char(pr.hasta, 'YYYY-MM-DD') as hasta
        from estook.precio_de_producto pr
        join estook.proveedor pv on pv.id = pr.proveedor_id
        join estook.producto p on p.id = pr.producto_id
        left join lateral (
          select (pr.referencia ->> 'albaranId')::uuid as id offset 0
        ) su_papel on true
        -- Preguntado por su id, cada uno: uniéndolos, la base repasaba los de todos por cada precio (0225).
        left join lateral (
          select (select a.fecha from estook.albaran a where a.id = su_papel.id) as fecha
        ) papel on true
       where p.local_id = ${localId}::uuid and p.activo and not p.es_ejemplo
         and (${productoId}::uuid is null or p.id = ${productoId}::uuid)
         and (pr.hasta is null or pr.hasta >= ${desde(hoy)}::date)
         -- Si ha pasado de contarse por kilos a contarse por piezas, lo de antes no se compara.
         and pr.unidad_de_uso = p.unidad_de_uso
       order by pr.desde, pr.creado_en
    `,
    contexto.sql<
      {
        producto_id: string;
        proveedor_id: string;
        comprado: string;
        primera: string;
        ultima: string | null;
      }[]
    >`
      select l.producto_id, a.proveedor_id,
             coalesce(sum(case when a.tipo = 'devolucion' then -l.cantidad else l.cantidad end)
               filter (where a.fecha > ${hoy}::date - ${DIAS_DE_LO_COMPRADO}::int), 0)::text as comprado,
             to_char(min(a.fecha), 'YYYY-MM-DD') as primera,
             to_char(max(a.fecha) filter (where a.tipo = 'entrega' and l.cantidad > 0),
                     'YYYY-MM-DD') as ultima
        from estook.albaran a
        join estook.linea_de_albaran l on l.albaran_id = a.id
       where a.local_id = ${localId}::uuid and not a.es_ejemplo
         and a.fecha > ${hoy}::date - 366
         and (${productoId}::uuid is null or l.producto_id = ${productoId}::uuid)
       group by l.producto_id, a.proveedor_id
    `,
    contexto.sql<{ producto_id: string | null; desde: string }[]>`
      select pr.producto_id, to_char(min(pr.desde), 'YYYY-MM-DD') as desde
        from estook.precio_de_producto pr
        join estook.producto p on p.id = pr.producto_id
       where p.local_id = ${localId}::uuid
         and (${productoId}::uuid is null or p.id = ${productoId}::uuid)
       group by pr.producto_id
      union all
      -- Y la primera compra del local: antes de ella no se sabía lo que se compraba.
      select null, to_char(min(a.fecha), 'YYYY-MM-DD')
        from estook.albaran a
       where a.local_id = ${localId}::uuid and not a.es_ejemplo
      having min(a.fecha) is not null
    `,
  ]);

  const precios = new Map<string, Map<string, PrecioLeido[]>>();
  for (const f of filas) {
    const suyos = precios.get(f.producto_id) ?? new Map<string, PrecioLeido[]>();
    precios.set(f.producto_id, suyos);
    const historia = suyos.get(f.proveedor_id) ?? [];
    suyos.set(f.proveedor_id, historia);
    historia.push({
      productoId: f.producto_id,
      proveedorId: f.proveedor_id,
      proveedor: f.proveedor,
      proveedorActivo: f.proveedor_activo,
      precioCentimos: Number(f.precio),
      factor: Number(f.factor),
      formato: f.formato,
      costeMilesimas: Number(f.coste),
      desde: fechaOperativa(f.desde),
      hasta: f.hasta === null ? null : fechaOperativa(f.hasta),
    });
  }

  for (const suyos of precios.values()) {
    for (const [proveedorId, historia] of suyos) suyos.set(proveedorId, enSuDia(historia));
  }

  const comprado = new Map<string, LoComprado>();
  for (const c of compras) {
    const suyo = comprado.get(c.producto_id) ?? { porProveedor: new Map(), ultimaVez: new Map() };
    comprado.set(c.producto_id, suyo);
    if (Number(c.comprado) > 0) suyo.porProveedor.set(c.proveedor_id, Number(c.comprado));
    if (c.ultima !== null) suyo.ultimaVez.set(c.proveedor_id, fechaOperativa(c.ultima));
  }

  const desdeCuando = new Map(principio.map((x) => [x.producto_id, x.desde] as const));
  const primeraCompra = desdeCuando.get(null);
  // Dado de alta hoy con compras de hace un mes: se compra desde hace un mes.
  for (const c of compras) {
    const antes = desdeCuando.get(c.producto_id);
    if (antes === undefined || c.primera < antes) desdeCuando.set(c.producto_id, c.primera);
  }
  return {
    hoy,
    productos,
    precios,
    comprado,
    dias: (id) => {
      const suyo = desdeCuando.get(id) ?? hoy;
      const empieza = primeraCompra !== undefined && primeraCompra > suyo ? primeraCompra : suyo;
      return diasEntre(fechaOperativa(empieza), hoy) + 1;
    },
  };
}

// ── Lo que sale de juntarlo ──────────────────────────────────────────────────

interface UnProveedorDelProducto {
  readonly vigente: PrecioLeido;
  readonly cambio: CambioDeUnPrecio | null;
  /** Lo que se le compra al mes, en unidades de uso. */
  readonly alMes: number;
  /** La última vez que se vio su precio: al ponerlo, o al cobrarlo en una compra. */
  readonly vistoEl: FechaOperativa;
}

interface LoDeUnProducto {
  readonly producto: ProductoEnLista;
  /** Los que lo sirven con un precio que vale hoy, del más barato al más caro. */
  readonly proveedores: readonly UnProveedorDelProducto[];
  /** A quien se le compra de verdad. */
  readonly actual: UnProveedorDelProducto | null;
  /** Los que lo dejan más barato que él, con lo que se ahorraría al mes. */
  readonly masBaratos: readonly {
    readonly quien: UnProveedorDelProducto;
    readonly ahorroCentimos: number | null;
  }[];
}

function loDeUnProducto(sabe: LoQueSeSabe, producto: ProductoEnLista): LoDeUnProducto {
  const { hoy } = sabe;
  const comprado = sabe.comprado.get(producto.id);
  const porProveedor = comprado?.porProveedor ?? new Map<string, number>();
  const dias = sabe.dias(producto.id);

  const alMesDe = (proveedorId: string): number => {
    const suyo = porProveedor.get(proveedorId);
    if (suyo !== undefined) return loQueSeCompraAlMes(suyo, dias);
    // Sin ninguna compra registrada, lo que se gasta: es a quien se le comprará.
    return porProveedor.size === 0 && proveedorId === producto.proveedorId
      ? (producto.consumo.porDia ?? 0) * 30
      : 0;
  };

  const proveedores = [...(sabe.precios.get(producto.id)?.values() ?? [])]
    .flatMap((historia): UnProveedorDelProducto[] => {
      const vigente = historia.findLast((p) => p.hasta === null);
      if (vigente === undefined) return [];
      const ultima = comprado?.ultimaVez.get(vigente.proveedorId);
      return [
        {
          vigente,
          cambio: loQueHaCambiadoElPrecio(historia, hoy),
          alMes: alMesDe(vigente.proveedorId),
          vistoEl: ultima !== undefined && ultima > vigente.desde ? ultima : vigente.desde,
        },
      ];
    })
    .sort((a, b) => a.vigente.costeMilesimas - b.vigente.costeMilesimas);

  const quien = aQuienSeLeCompra(porProveedor, producto.proveedorId);
  const actual = proveedores.find((p) => p.vigente.proveedorId === quien) ?? null;
  return {
    producto,
    proveedores,
    actual,
    masBaratos:
      actual === null
        ? []
        : proveedores
            .filter(
              (p) =>
                p.vigente.costeMilesimas < actual.vigente.costeMilesimas &&
                p.vigente.proveedorActivo &&
                valeParaAhorrar(p.vistoEl, hoy),
            )
            .map((p) => {
              const diferencia = diferenciaAlMes(
                actual.vigente.costeMilesimas,
                p.vigente.costeMilesimas,
                actual.alMes,
              );
              return {
                quien: p,
                // Menos de un céntimo al mes no es un ahorro: no se dice una cifra.
                ahorroCentimos: diferencia === null || diferencia === 0 ? null : 0 - diferencia,
              };
            }),
  };
}

const porUnidad = (p: { readonly costeMilesimas: number }, unidad: string) =>
  comoPrecioPorUnidad(milesimas(p.costeMilesimas), unidad);

// ── Lo pactado ───────────────────────────────────────────────────────────────

export interface UnoPactado {
  readonly id: string;
  readonly productoId: string;
  readonly producto: string;
  readonly proveedorId: string;
  readonly proveedor: string;
  readonly precioCentimos: number;
  readonly hasta: string | null;
  readonly cobradoCentimos: number | null;
  /** Te cobran más de lo pactado. Es lo que hay que reclamar. */
  readonly porEncima: boolean;
  readonly comoVa: ComoVaLoPactado;
  readonly pactadoPorUnidad: string;
  readonly cobradoPorUnidad: string | null;
}

async function loPactado(
  contexto: Contexto,
  localId: string,
  productoId: string | null,
  sabe: LoQueSeSabe,
): Promise<UnoPactado[]> {
  const filas = await contexto.sql<
    {
      id: string;
      producto_id: string;
      producto: string;
      unidad: string;
      proveedor_id: string;
      proveedor: string;
      precio: string;
      factor: string;
      coste: string;
      hasta: string | null;
    }[]
  >`
    select pp.id, pp.producto_id, p.nombre as producto, pp.unidad_de_uso::text as unidad,
           pp.proveedor_id, pv.nombre as proveedor, pp.precio_centimos::text as precio,
           pp.factor::text as factor, pp.coste_milesimas::text as coste,
           to_char(pp.hasta, 'YYYY-MM-DD') as hasta
      from estook.precio_pactado pp
      join estook.producto p on p.id = pp.producto_id
      join estook.proveedor pv on pv.id = pp.proveedor_id
     where p.local_id = ${localId}::uuid and pp.anulado_en is null
       and (${productoId}::uuid is null or p.id = ${productoId}::uuid)
     order by p.nombre, pv.nombre
  `;
  return filas.map((f) => {
    const cobrado =
      sabe.precios
        .get(f.producto_id)
        ?.get(f.proveedor_id)
        ?.findLast((p) => p.hasta === null) ?? null;
    const comoVa = comoVaLoPactado(
      {
        precioCentimos: Number(f.precio),
        factor: Number(f.factor),
        costeMilesimas: Number(f.coste),
        hasta: f.hasta === null ? null : fechaOperativa(f.hasta),
      },
      cobrado,
      sabe.hoy,
    );
    return {
      id: f.id,
      productoId: f.producto_id,
      producto: f.producto,
      proveedorId: f.proveedor_id,
      proveedor: f.proveedor,
      precioCentimos: Number(f.precio),
      hasta: f.hasta,
      cobradoCentimos: cobrado?.precioCentimos ?? null,
      porEncima: comoVa === 'por_encima',
      comoVa,
      pactadoPorUnidad: comoPrecioPorUnidad(milesimas(Number(f.coste)), f.unidad),
      cobradoPorUnidad: cobrado === null ? null : porUnidad(cobrado, f.unidad),
    };
  });
}

// ── La pestaña ───────────────────────────────────────────────────────────────

export interface PrecioComparado {
  readonly proveedorId: string;
  readonly proveedor: string;
  readonly costeMilesimas: number;
  readonly costePorUnidad: string;
  readonly precioCentimos: number;
  readonly formato: string | null;
  readonly desde: string;
}

export interface UnoQueCambia {
  readonly productoId: string;
  readonly producto: string;
  readonly proveedorId: string;
  readonly proveedor: string;
  /** «6,90 → 8,20 €/l» */
  readonly dePrecioAPrecio: string;
  /** «+19 %» */
  readonly variacion: string;
  /** Lo que cuesta al mes, con su signo. Nulo si no se le compra: no hay con qué contarlo. */
  readonly alMesCentimos: number | null;
  readonly desde: string;
}

export interface DondeAhorrar {
  readonly productoId: string;
  readonly producto: string;
  readonly mejor: string;
  readonly mejorPorUnidad: string;
  readonly actual: string;
  readonly actualPorUnidad: string;
  readonly ahorroAlMesCentimos: number | null;
}

export interface SalidaCompararPrecios {
  readonly resumen: {
    /** Lo que cuesta de más al mes lo que ha subido. */
    readonly subidoAlMesCentimos: number;
    /** Lo que se puede ahorrar al mes cambiando de proveedor. */
    readonly ahorroAlMesCentimos: number;
  };
  readonly suben: readonly UnoQueCambia[];
  readonly bajan: readonly UnoQueCambia[];
  readonly ahorrar: readonly DondeAhorrar[];
  readonly pactados: readonly UnoPactado[];
  /**
   * Las dos listas de la pantalla de antes (M7). Las lee todavía la app de quien no la ha vuelto a
   * abrir desde que cambió; la de ahora no.
   */
  readonly comparaciones: readonly {
    readonly productoId: string;
    readonly producto: string;
    readonly unidadDeUso: string;
    readonly precios: readonly PrecioComparado[];
    readonly comparacion: Comparacion;
  }[];
  readonly subidas: readonly {
    readonly productoId: string;
    readonly producto: string;
    readonly proveedor: string;
    readonly frase: string;
    readonly desde: string;
  }[];
}

/** Lo que más dinero mueve, arriba; lo que no se compra, al final. */
const porDinero = (a: number | null, b: number | null) =>
  (b === null ? -1 : Math.abs(b)) - (a === null ? -1 : Math.abs(a));

export const compararPrecios = consulta<Record<string, never>, SalidaCompararPrecios>({
  nombre: 'comparar_precios',
  entrada: z.object({}).strict(),
  exige: 'dato.precio_de_compra',

  async ejecutar(contexto) {
    const localId = elLocal(contexto);
    const sabe = await loQueSeSabe(contexto, localId, null, (hoy) =>
      masDias(hoy, -DIAS_DEL_CAMBIO),
    );
    const todos = sabe.productos.map((p) => loDeUnProducto(sabe, p));

    const cambian = todos.flatMap(({ producto, proveedores }) =>
      proveedores.flatMap(({ vigente, cambio, alMes }) =>
        cambio === null
          ? []
          : [
              {
                sube: cambio.variacion > 0,
                antes: cambio.antesMilesimas,
                ahora: cambio.ahoraMilesimas,
                fila: {
                  productoId: producto.id,
                  producto: producto.nombre,
                  proveedorId: vigente.proveedorId,
                  proveedor: vigente.proveedor,
                  dePrecioAPrecio: comoHaPasado(
                    cambio.antesMilesimas,
                    cambio.ahoraMilesimas,
                    producto.unidadDeUso,
                  ),
                  variacion: comoVariacion(cambio.variacion),
                  alMesCentimos: diferenciaAlMes(
                    cambio.antesMilesimas,
                    cambio.ahoraMilesimas,
                    alMes,
                  ),
                  desde: cambio.desde,
                } satisfies UnoQueCambia,
                variacion: Math.abs(cambio.variacion),
              },
            ],
      ),
    );
    cambian.sort(
      (a, b) => porDinero(a.fila.alMesCentimos, b.fila.alMesCentimos) || b.variacion - a.variacion,
    );
    const suben = cambian.filter((c) => c.sube);

    const ahorrar = todos
      .flatMap(({ producto, actual, masBaratos }): DondeAhorrar[] => {
        const mejor = masBaratos[0];
        if (actual === null || mejor === undefined) return [];
        return [
          {
            productoId: producto.id,
            producto: producto.nombre,
            mejor: mejor.quien.vigente.proveedor,
            mejorPorUnidad: porUnidad(mejor.quien.vigente, producto.unidadDeUso),
            actual: actual.vigente.proveedor,
            actualPorUnidad: porUnidad(actual.vigente, producto.unidadDeUso),
            ahorroAlMesCentimos: mejor.ahorroCentimos,
          },
        ];
      })
      .sort((a, b) => porDinero(a.ahorroAlMesCentimos, b.ahorroAlMesCentimos));

    const pactados = await loPactado(contexto, localId, null, sabe);
    return {
      resumen: {
        subidoAlMesCentimos: suben.reduce((suma, s) => suma + (s.fila.alMesCentimos ?? 0), 0),
        ahorroAlMesCentimos: ahorrar.reduce((suma, a) => suma + (a.ahorroAlMesCentimos ?? 0), 0),
      },
      suben: suben.map((s) => s.fila),
      bajan: cambian.filter((c) => !c.sube).map((c) => c.fila),
      ahorrar,
      // Lo que hay que reclamar, lo primero.
      pactados: [...pactados].sort((a, b) => Number(b.porEncima) - Number(a.porEncima)),
      comparaciones: todos.flatMap(({ producto, proveedores }) => {
        const precios = proveedores.map(({ vigente: v }) => ({
          proveedorId: v.proveedorId,
          proveedor: v.proveedor,
          costeMilesimas: v.costeMilesimas,
          costePorUnidad: porUnidad(v, producto.unidadDeUso),
          precioCentimos: v.precioCentimos,
          formato: v.formato,
          desde: v.desde,
        }));
        const comparacion = quienLoDejaMejor(
          precios,
          producto.proveedorId,
          producto.consumo.porDia,
          producto.unidadDeUso,
        );
        return comparacion === null
          ? []
          : [
              {
                productoId: producto.id,
                producto: producto.nombre,
                unidadDeUso: producto.unidadDeUso,
                precios,
                comparacion,
              },
            ];
      }),
      subidas: suben.map((s) => ({
        productoId: s.fila.productoId,
        producto: s.fila.producto,
        proveedor: s.fila.proveedor,
        frase: comoHaCambiado(s.antes, s.ahora).frase,
        desde: s.fila.desde,
      })),
    };
  },
});

/**
 * **Lo que más ha subido de precio en un local** y más se nota al mes (0230): «Pulpo, de 14,20 a 17,90 €/kg».
 * Lo lee el Centro de control cuando el género de un restaurante se dispara. Nulo si no ha subido nada.
 */
export async function loQueMasHaSubido(
  contexto: Contexto,
  localId: string,
): Promise<string | null> {
  const [primero] = await lasSubidas(contexto, localId);
  if (primero === undefined) return null;
  const { producto, cambio } = primero;
  return `${producto.nombre}, de ${comoHaPasado(
    cambio.antesMilesimas,
    cambio.ahoraMilesimas,
    producto.unidadDeUso,
  ).replace(' → ', ' a ')}`;
}

/** Lo que ha subido frente a hace un mes, primero lo que más se nota en el dinero. */
async function lasSubidas(contexto: Contexto, localId: string, productoId: string | null = null) {
  const sabe = await loQueSeSabe(contexto, localId, productoId, (hoy) =>
    masDias(hoy, -DIAS_DEL_CAMBIO),
  );
  return sabe.productos
    .flatMap((p) => {
      const lo = loDeUnProducto(sabe, p);
      return lo.proveedores.flatMap(({ cambio, alMes }) =>
        cambio === null || cambio.variacion <= 0
          ? []
          : [
              {
                producto: p,
                cambio,
                alMes: diferenciaAlMes(cambio.antesMilesimas, cambio.ahoraMilesimas, alMes),
              },
            ],
      );
    })
    .sort((a, b) => porDinero(a.alMes, b.alMes) || b.cambio.variacion - a.cambio.variacion);
}

/** Un producto que ha subido y lo que deja con él un plato, antes y ahora (0242). */
export interface UnaSubidaQueSeNota {
  readonly productoId: string;
  readonly producto: string;
  /** «18 %» */
  readonly variacion: string;
  /** «11,90 a 14,05 €/kg» */
  readonly deCuantoACuanto: string;
  readonly desde: string;
  /** Lo que cuesta de más al mes, en céntimos. Nulo si no se sabe cuánto se compra. */
  readonly alMes: number | null;
  /** El plato que más lo nota, o el que se pregunta. Nulo si ninguno de la carta lo lleva. */
  readonly plato: {
    readonly id: string;
    readonly nombre: string;
    /** Lo que cuesta y lo que deja una ración, sin IVA, en céntimos. */
    readonly costaba: number;
    readonly cuesta: number;
    readonly dejaba: number;
    readonly deja: number;
  } | null;
}

/**
 * **La subida que más se nota** en el local o, si se pregunta por uno, en ese plato (0242, Negocio › Resumen y
 * la ficha de un plato). Las mismas cuentas que Almacén › Precios. Nula si no ha subido nada.
 */
export async function laSubidaQueMasSeNota(
  contexto: Contexto,
  localId: string,
  platoId: string | null = null,
): Promise<UnaSubidaQueSeNota | null> {
  const subidas = await lasSubidas(contexto, localId);
  if (subidas.length === 0) return null;
  const [libro, cuenta, local] = await Promise.all([
    elLibroDelLocal(contexto, localId, true),
    loDeLaCuenta(contexto, localId),
    elRelojYElFisco(contexto, localId),
  ]);
  const haceUnMes = new Date(contexto.ahora.getTime() - DIAS_DEL_CAMBIO * 24 * 60 * 60 * 1000);
  const [todos, entonces] = await Promise.all([
    losPlatos(contexto, localId, null, libro),
    elLibroDeOtroDia(contexto, localId, haceUnMes, local.zonaHoraria, libro),
  ]);
  const platos = todos.filter((p) => p.activo && (platoId === null || p.id === platoId));
  const loQueDejaCon = (conQue: typeof libro, plato: (typeof platos)[number]) => {
    const e = elEscandalloDe(
      libro.recetaDelPlato.get(plato.id),
      plato,
      conQue.libro,
      cuenta,
      loQueSeEligeDe(conQue, plato.id),
    );
    return e.costeCentimos === null || e.precioSinIvaCentimos === null
      ? null
      : { coste: e.costeCentimos, deja: e.precioSinIvaCentimos - e.costeCentimos };
  };
  for (const { producto, cambio, alMes } of subidas) {
    const suyo = libro.libro.productos.get(producto.id);
    const conElDeAntes =
      suyo === undefined
        ? null
        : {
            ...libro,
            libro: {
              ...libro.libro,
              productos: new Map(libro.libro.productos).set(producto.id, {
                ...suyo,
                costeMilesimas:
                  entonces.libro.productos.get(producto.id)?.costeMilesimas ??
                  cambio.antesMilesimas,
              }),
            },
          };
    const [elQueMas] =
      conElDeAntes === null
        ? []
        : platos
            .filter((plato) =>
              loLleva(libro.recetaDelPlato.get(plato.id)?.lineas ?? [], producto.id, libro.libro),
            )
            .flatMap((plato) => {
              const antes = loQueDejaCon(conElDeAntes, plato);
              const ahora = loQueDejaCon(libro, plato);
              return antes === null || ahora === null || antes.deja <= ahora.deja
                ? []
                : [{ plato, antes, ahora }];
            })
            .sort((a, b) => b.antes.deja - b.ahora.deja - (a.antes.deja - a.ahora.deja));
    // De un plato en concreto, solo vale la que lleva él; en el local, la que más dinero se nota.
    if (platoId !== null && elQueMas === undefined) continue;
    return {
      productoId: producto.id,
      producto: producto.nombre,
      variacion: comoVariacion(cambio.variacion).replace(/^\+/, ''),
      deCuantoACuanto: comoHaPasado(
        cambio.antesMilesimas,
        cambio.ahoraMilesimas,
        producto.unidadDeUso,
      ).replace(' → ', ' a '),
      desde: cambio.desde,
      alMes,
      plato:
        elQueMas === undefined
          ? null
          : {
              id: elQueMas.plato.id,
              nombre: elQueMas.plato.nombre,
              costaba: elQueMas.antes.coste,
              cuesta: elQueMas.ahora.coste,
              dejaba: elQueMas.antes.deja,
              deja: elQueMas.ahora.deja,
            },
    };
  }
  return null;
}

// ── Un producto ──────────────────────────────────────────────────────────────

/** Las líneas de la gráfica: más de tres no se distinguen ni se leen en un móvil. */
const LINEAS_DE_LA_GRAFICA = 3;

export interface PlatoQueLoNota {
  readonly id: string;
  readonly nombre: string;
  /** Lo que cuesta de cada venta, en tanto por ciento, con el precio de hace un mes y con el de hoy. */
  readonly antes: number | null;
  readonly ahora: number | null;
}

export interface UnPrecioDeCompra {
  readonly producto: { readonly id: string; readonly nombre: string };
  /** A quién se le compra y a cuánto. Nulo si nadie tiene un precio que valga hoy. */
  readonly actual: {
    readonly proveedorId: string;
    readonly proveedor: string;
    readonly costePorUnidad: string;
    /** «+9 %», frente a hace un mes. */
    readonly variacion: string | null;
    readonly sube: boolean;
    readonly alMesCentimos: number | null;
  } | null;
  readonly grafica: {
    /** «kg», «l», «ud» */
    readonly unidad: string;
    readonly meses: readonly string[];
    readonly lineas: readonly {
      readonly proveedorId: string;
      readonly proveedor: string;
      readonly euros: readonly (number | null)[];
    }[];
  };
  /** Los que lo dejan más barato, con lo que se ahorra al mes. */
  readonly masBaratos: readonly {
    readonly proveedorId: string;
    readonly proveedor: string;
    readonly costePorUnidad: string;
    readonly ahorroAlMesCentimos: number | null;
  }[];
  /** Cuántos lo venden con un precio que vale hoy: con uno solo no hay con quién comparar. */
  readonly cuantosLoVenden: number;
  /** Los formatos que hacen falta, para «Pedirle»: lo que sugiere el Almacén, o uno. */
  readonly paraPedir: number;
  readonly pactados: readonly UnoPactado[];
  /** Los platos que lo llevan. Nulo a quien no ve lo que cuestan. */
  readonly platos: readonly PlatoQueLoNota[] | null;
  /** Cada precio que ha habido en estos meses, del último al primero. */
  readonly historia: readonly {
    readonly proveedor: string;
    readonly desde: string;
    readonly costePorUnidad: string;
    readonly precioCentimos: number;
    readonly formato: string | null;
  }[];
}

/** Si una receta lleva un producto, también dentro de una elaboración. */
function loLleva(
  lineas: readonly LineaDelEscandallo[],
  productoId: string,
  libro: LibroDeRecetas,
  vistas: ReadonlySet<string> = new Set(),
): boolean {
  return lineas.some((l) => {
    if (l.productoId !== null) return l.productoId === productoId;
    if (l.elaboracionId === null || vistas.has(l.elaboracionId)) return false;
    const dentro = libro.elaboraciones.get(l.elaboracionId);
    return (
      dentro !== undefined &&
      loLleva(dentro.lineas, productoId, libro, new Set([...vistas, l.elaboracionId]))
    );
  });
}

/**
 * Lo que cuesta de cada venta cada plato que lo lleva, **con el precio de hace un mes y con el de
 * hoy de este producto**, y todo lo demás igual. El de hoy es el mismo que dice Escandallos.
 */
async function losPlatosQueLoNotan(
  contexto: Contexto,
  localId: string,
  productoId: string,
  /** Lo que cobraba hace un mes a quien se le compra, por si entonces no se sabía lo que costaba. */
  cobraba: number | null,
): Promise<PlatoQueLoNota[]> {
  const [libro, cuenta, local] = await Promise.all([
    elLibroDelLocal(contexto, localId, true),
    loDeLaCuenta(contexto, localId),
    elRelojYElFisco(contexto, localId),
  ]);
  const haceUnMes = new Date(contexto.ahora.getTime() - DIAS_DEL_CAMBIO * 24 * 60 * 60 * 1000);
  const [platos, entonces] = await Promise.all([
    losPlatos(contexto, localId, null, libro),
    elLibroDeOtroDia(contexto, localId, haceUnMes, local.zonaHoraria, libro),
  ]);

  // El libro de hoy, con solo este producto a lo que costaba entonces.
  const suyo = libro.libro.productos.get(productoId);
  const costaba = entonces.libro.productos.get(productoId)?.costeMilesimas ?? cobraba;
  const conElDeAntes =
    suyo === undefined || costaba === null
      ? null
      : {
          ...libro,
          libro: {
            ...libro.libro,
            productos: new Map(libro.libro.productos).set(productoId, {
              ...suyo,
              costeMilesimas: costaba,
            }),
          },
        };

  const loNotan: PlatoQueLoNota[] = [];
  for (const plato of platos) {
    if (!plato.activo) continue;
    const receta = libro.recetaDelPlato.get(plato.id);
    const enLaReceta = loLleva(receta?.lineas ?? [], productoId, libro.libro);
    const alElegir = (libro.loQueSeElige?.get(plato.id) ?? []).some((g) =>
      loLleva(g.anaden, productoId, libro.libro),
    );
    if (!enLaReceta && !alElegir) continue;
    const foodCost = (cual: typeof libro) =>
      elEscandalloDe(receta, plato, cual.libro, cuenta, loQueSeEligeDe(cual, plato.id)).foodCost;
    loNotan.push({
      id: plato.id,
      nombre: plato.nombre,
      antes: conElDeAntes === null ? null : foodCost(conElDeAntes),
      ahora: foodCost(libro),
    });
  }
  const movido = (p: PlatoQueLoNota) =>
    p.antes === null || p.ahora === null ? 0 : Math.abs(p.ahora - p.antes);
  return loNotan.sort(
    (a, b) =>
      movido(b) - movido(a) ||
      (b.ahora ?? -1) - (a.ahora ?? -1) ||
      a.nombre.localeCompare(b.nombre, 'es'),
  );
}

export const unPrecioDeCompra = consulta<{ producto_id: string }, UnPrecioDeCompra>({
  nombre: 'un_precio_de_compra',
  entrada: z.object({ producto_id: z.string().uuid() }).strict(),
  exige: 'dato.precio_de_compra',

  async ejecutar(contexto, entrada) {
    const localId = elLocal(contexto);
    const primerMes = (hoy: FechaOperativa) => losMesesDeLaGrafica(hoy)[0]?.dia ?? hoy;
    const [sabe, puede] = await Promise.all([
      loQueSeSabe(contexto, localId, entrada.producto_id, primerMes),
      loQuePuede(contexto, localId, ['app.escandallos', 'dato.coste_de_plato']),
    ]);
    const producto = sabe.productos[0];
    if (producto === undefined) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Ese producto no está, está desactivado o no es de este local.',
      });
    }
    const suyo = loDeUnProducto(sabe, producto);
    const { actual, masBaratos, proveedores } = suyo;
    const unidad = producto.unidadDeUso;
    const meses = losMesesDeLaGrafica(sabe.hoy);

    // Primero a quien se le compra, que es siempre la misma línea; luego, los más baratos.
    const historias = [...(sabe.precios.get(producto.id)?.entries() ?? [])];
    const orden = [
      ...(actual === null ? [] : [actual.vigente.proveedorId]),
      ...proveedores.map((p) => p.vigente.proveedorId),
      ...historias.map(([id]) => id),
    ];
    const historiaDelActual = historias.find(([id]) => id === actual?.vigente.proveedorId)?.[1];
    const enLaGrafica = [...new Set(orden)].slice(0, LINEAS_DE_LA_GRAFICA);

    const [pactados, platos] = await Promise.all([
      loPactado(contexto, localId, producto.id, sabe),
      puede.verTodos(['app.escandallos', 'dato.coste_de_plato'])
        ? losPlatosQueLoNotan(
            contexto,
            localId,
            producto.id,
            historiaDelActual === undefined
              ? null
              : (precioDelDia(historiaDelActual, masDias(sabe.hoy, -DIAS_DEL_CAMBIO))
                  ?.costeMilesimas ?? null),
          )
        : Promise.resolve(null),
    ]);

    return {
      producto: { id: producto.id, nombre: producto.nombre },
      actual:
        actual === null
          ? null
          : {
              proveedorId: actual.vigente.proveedorId,
              proveedor: actual.vigente.proveedor,
              costePorUnidad: porUnidad(actual.vigente, unidad),
              variacion: actual.cambio === null ? null : comoVariacion(actual.cambio.variacion),
              sube: (actual.cambio?.variacion ?? 0) > 0,
              alMesCentimos:
                actual.cambio === null
                  ? null
                  : diferenciaAlMes(
                      actual.cambio.antesMilesimas,
                      actual.cambio.ahoraMilesimas,
                      actual.alMes,
                    ),
            },
      grafica: {
        unidad: eurosPorUnidadVisible(milesimas(0), unidad).unidad,
        meses: meses.map((m) => m.nombre),
        lineas: enLaGrafica.flatMap((id) => {
          const historia = historias.find(([cual]) => cual === id)?.[1];
          const ultimo = historia?.at(-1);
          if (historia === undefined || ultimo === undefined) return [];
          return [
            {
              proveedorId: id,
              proveedor: ultimo.proveedor,
              euros: preciosPorMes(historia, meses, unidad),
            },
          ];
        }),
      },
      masBaratos: masBaratos.map((m) => ({
        proveedorId: m.quien.vigente.proveedorId,
        proveedor: m.quien.vigente.proveedor,
        costePorUnidad: porUnidad(m.quien.vigente, unidad),
        ahorroAlMesCentimos: m.ahorroCentimos,
      })),
      cuantosLoVenden: proveedores.length,
      paraPedir: producto.sugerencia?.formatos ?? 1,
      pactados,
      platos,
      historia: historias
        .flatMap(([, historia]) => [...historia])
        .sort((a, b) => (a.desde < b.desde ? 1 : a.desde > b.desde ? -1 : 0))
        .map((p) => ({
          proveedor: p.proveedor,
          desde: p.desde,
          costePorUnidad: porUnidad(p, unidad),
          precioCentimos: p.precioCentimos,
          formato: p.formato,
        })),
    };
  },
});

import { z } from 'zod';
import { documentoDeLaCompra } from '@estook/documentos';
import {
  comoVaLaFactura,
  conSimbolo,
  centimos,
  conciliar,
  fechaEnLetra,
  fechaOperativa,
  hastaCuandoSeGuardaLaFactura,
  numeroParaWhatsApp,
  REDONDEO_DE_LA_FACTURA,
  textoParaReclamar,
  type AlbaranQueSeReclama,
  type EstadoDeLaFactura,
} from '@estook/dominio';
import type { PapelDeCompra } from '../comandos/recibir.ts';
import { elProveedor, elRelojDelLocal } from '../compras.ts';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { hacerElPdf, hechoEl, laMarcaDelLocal, type UnPdf } from '../documentos.ts';
import { enOtrasFacturas, type AlbaranGuardado } from '../facturas-de-compra.ts';
import {
  elPapelDeLaFactura,
  hayFacturaEntera,
  type PapelDeLaFactura,
} from '../papel-de-factura.ts';
import { componerLinea, lasLineas, unAlbaran, type LineaDelAlbaran } from './albaranes.ts';
import { elLocal } from './pedidos.ts';

/**
 * Las facturas de compra (M7; 0199, apartados 22 y 25): la lista, una, y lo que está sin factura.
 *
 * Todo pide `dato.precio_de_compra`: una factura es dinero entero, y a quien no ve precios no le
 * llega ni la lista. Las que se han quitado no salen en ningún sitio.
 */

export interface FacturaEnLista {
  readonly id: string;
  readonly tipo: 'factura' | 'abono';
  readonly numero: string;
  readonly fecha: string;
  readonly venceEl: string | null;
  readonly proveedorId: string;
  readonly proveedor: string;
  readonly baseCentimos: number;
  readonly totalCentimos: number | null;
  readonly estado: 'sin_conciliar' | 'conciliada' | 'con_diferencia';
  readonly diferenciaCentimos: number | null;
  readonly notas: string | null;
  readonly albaranes: number;
  readonly quienLaApunto: string | null;
  /** Cómo está, dicho: «Cuadra», «Falta un albarán: el 8809», «Te cobran 12,40 € de más». */
  readonly comoVa: EstadoDeLaFactura;
  readonly cargosCentimos: number;
  /** Cuándo se le reclamó al proveedor. */
  readonly reclamadaEn: string | null;
  readonly resueltaComo: 'a_mano' | 'abono' | null;
}

const VISTAS = [
  'todas',
  'no_cuadran',
  'falta_albaran',
  // Las de antes: una pantalla abierta desde ayer las sigue pidiendo.
  'sin_conciliar',
  'con_diferencia',
] as const;

export const entradaMisFacturas = z
  .object({
    vista: z.enum(VISTAS).optional(),
    proveedor_id: z.string().uuid().optional(),
    limite: z.coerce.number().int().min(1).max(200).optional(),
    salto: z.coerce.number().int().min(0).max(100_000).optional(),
  })
  .strict();

export type EntradaMisFacturas = z.infer<typeof entradaMisFacturas>;

/** Lo nuevo de la 0177, leído de la fila entera: antes de migrar, no está y ya. */
interface LoNuevo {
  readonly cargos_centimos?: number;
  readonly albaranes_del_papel?: readonly AlbaranGuardado[];
  readonly arregla_a?: string | null;
  readonly reclamada_en?: string | null;
  readonly resuelta_en?: string | null;
  readonly resuelta_como?: 'a_mano' | 'abono' | null;
}

interface FilaDeFactura {
  id: string;
  tipo: 'factura' | 'abono';
  numero: string;
  fecha: string;
  vence_el: string | null;
  proveedor_id: string;
  proveedor: string;
  base: string;
  total: string | null;
  estado: 'sin_conciliar' | 'conciliada' | 'con_diferencia';
  diferencia: string | null;
  notas: string | null;
  albaranes: number;
  sin_precio: number;
  quien: string | null;
  registrada_en: string;
  entera: LoNuevo;
}

function componerFactura(f: FilaDeFactura): FacturaEnLista {
  const diferenciaCentimos = f.diferencia === null ? null : Number(f.diferencia);
  return {
    id: f.id,
    tipo: f.tipo,
    numero: f.numero,
    fecha: f.fecha,
    venceEl: f.vence_el,
    proveedorId: f.proveedor_id,
    proveedor: f.proveedor,
    baseCentimos: Number(f.base),
    totalCentimos: f.total === null ? null : Number(f.total),
    estado: f.estado,
    diferenciaCentimos,
    notas: f.notas,
    albaranes: f.albaranes,
    quienLaApunto: f.quien,
    comoVa: comoVaLaFactura({
      esAbono: f.tipo === 'abono',
      diferenciaCentimos,
      faltan: (f.entera.albaranes_del_papel ?? [])
        .filter((a) => a.como === 'falta')
        .map((a) => a.numero),
      sinPrecio: f.sin_precio,
      resuelta: (f.entera.resuelta_en ?? null) !== null,
    }),
    cargosCentimos: Number(f.entera.cargos_centimos ?? 0),
    reclamadaEn: f.entera.reclamada_en ?? null,
    resueltaComo: f.entera.resuelta_como ?? null,
  };
}

export interface SinFacturaTodavia {
  readonly proveedorId: string;
  readonly proveedor: string;
  readonly compras: number;
  readonly devoluciones: number;
  readonly desde: string;
  /** Sin IVA, con lo devuelto restado. */
  readonly sumaCentimos: number;
}

export interface SalidaMisFacturas {
  readonly facturas: readonly FacturaEnLista[];
  readonly hayMas: boolean;
  readonly cuantos: Readonly<
    Record<'sinConciliar' | 'conDiferencia' | 'todas' | 'noCuadran' | 'faltaAlbaran', number>
  >;
  /** De quién falta la factura, cuántas compras son y cuánto suman. Los tiques no cuentan. */
  readonly esperan: readonly SinFacturaTodavia[];
  readonly hoy: string;
}

export const misFacturas = consulta<EntradaMisFacturas, SalidaMisFacturas>({
  nombre: 'mis_facturas',
  entrada: entradaMisFacturas,
  exige: 'dato.precio_de_compra',

  async ejecutar(contexto, entrada) {
    const localId = elLocal(contexto);
    const vista = entrada.vista ?? 'todas';
    const limite = entrada.limite ?? 50;
    const salto = entrada.salto ?? 0;

    // Lo que decide en qué filtro cae cada una, en un solo sitio y para las dos lecturas. Es
    // `comoVaLaFactura` contado en la base: lo vigila `las-facturas-de-compra.prueba.ts`.
    const cuantos = await contexto.sql<
      {
        id: string;
        como: 'cuadra' | 'no_cuadra' | 'falta_albaran';
        estado: FacturaEnLista['estado'];
      }[]
    >`
      with suyas as (
        select f.id, f.estado::text as estado, f.diferencia_centimos, f.fecha, f.registrada_en,
               to_jsonb(f) ->> 'resuelta_en' as resuelta,
               coalesce((to_jsonb(f) ->> 'faltan')::int, 0) as faltan,
               exists (
                 select 1 from estook.albaran a
                   join estook.linea_de_albaran l on l.albaran_id = a.id
                  where a.factura_id = f.id and l.cantidad > 0
                    and l.importe_centimos is null and l.importe_facturado_centimos is null
               ) as sin_precio
          from estook.factura_de_compra f
         where f.local_id = ${localId}
           and to_jsonb(f) ->> 'quitada_en' is null
           and (${entrada.proveedor_id ?? null}::uuid is null
                or f.proveedor_id = ${entrada.proveedor_id ?? null}::uuid)
      )
      select id::text as id, estado,
             case
               when resuelta is not null then 'cuadra'
               when faltan > 0 or estado = 'sin_conciliar' then 'falta_albaran'
               when sin_precio or abs(diferencia_centimos) > ${REDONDEO_DE_LA_FACTURA} then 'no_cuadra'
               else 'cuadra'
             end as como
        from suyas
       order by fecha desc, registrada_en desc
    `;
    const deLaVista = cuantos.filter((f) =>
      vista === 'todas'
        ? true
        : vista === 'no_cuadran'
          ? f.como === 'no_cuadra'
          : vista === 'falta_albaran'
            ? f.como === 'falta_albaran'
            : f.estado === vista,
    );
    const ids = deLaVista.slice(salto, salto + limite).map((f) => f.id);
    const filas = await lasFacturas(contexto, localId, ids);

    const esperan = await contexto.sql<
      {
        proveedor_id: string;
        proveedor: string;
        compras: number;
        devoluciones: number;
        desde: string;
        suma: string;
      }[]
    >`
      select a.proveedor_id::text as proveedor_id, pv.nombre as proveedor,
             count(*) filter (where a.tipo = 'entrega')::int as compras,
             count(*) filter (where a.tipo = 'devolucion')::int as devoluciones,
             to_char(min(a.fecha), 'YYYY-MM-DD') as desde,
             sum((case when a.tipo = 'devolucion' then -1 else 1 end) * coalesce((
               select sum(coalesce(l.importe_facturado_centimos, l.importe_centimos))
                 from estook.linea_de_albaran l where l.albaran_id = a.id), 0))::text as suma
        from estook.albaran a
        join estook.proveedor pv on pv.id = a.proveedor_id
       where a.local_id = ${localId} and a.factura_id is null
         and coalesce(to_jsonb(a) ->> 'papel', 'albaran') <> 'tique'
         and (${entrada.proveedor_id ?? null}::uuid is null
              or a.proveedor_id = ${entrada.proveedor_id ?? null}::uuid)
       group by a.proveedor_id, pv.nombre
       order by min(a.fecha), pv.nombre
    `;

    return {
      facturas: filas.map(componerFactura),
      hayMas: deLaVista.length > salto + limite,
      cuantos: {
        sinConciliar: cuantos.filter((f) => f.estado === 'sin_conciliar').length,
        conDiferencia: cuantos.filter((f) => f.estado === 'con_diferencia').length,
        todas: cuantos.length,
        noCuadran: cuantos.filter((f) => f.como === 'no_cuadra').length,
        faltaAlbaran: cuantos.filter((f) => f.como === 'falta_albaran').length,
      },
      esperan: esperan.map((e) => ({
        proveedorId: e.proveedor_id,
        proveedor: e.proveedor,
        compras: e.compras,
        devoluciones: e.devoluciones,
        desde: e.desde,
        sumaCentimos: Number(e.suma),
      })),
      hoy: (await elRelojDelLocal(contexto, localId)).hoy,
    };
  },
});

/** Esas facturas, en ese orden. Solo las de este local, y ninguna quitada. */
async function lasFacturas(
  contexto: Contexto,
  localId: string,
  ids: readonly string[],
): Promise<readonly FilaDeFactura[]> {
  if (ids.length === 0) return [];
  const filas = await contexto.sql<FilaDeFactura[]>`
    select f.id::text as id, f.tipo::text as tipo, f.numero, to_char(f.fecha, 'YYYY-MM-DD') as fecha,
           to_char(f.vence_el, 'YYYY-MM-DD') as vence_el, f.proveedor_id, pv.nombre as proveedor,
           f.base_centimos::text as base, f.total_centimos::text as total, f.estado::text as estado,
           f.diferencia_centimos::text as diferencia, f.notas,
           (select count(*)::int from estook.albaran a where a.factura_id = f.id) as albaranes,
           (select count(*)::int from estook.albaran a
              join estook.linea_de_albaran l on l.albaran_id = a.id
             where a.factura_id = f.id and l.cantidad > 0
               and l.importe_centimos is null and l.importe_facturado_centimos is null) as sin_precio,
           pe.nombre as quien,
           to_char(f.registrada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as registrada_en,
           to_jsonb(f) as entera
      from estook.factura_de_compra f
      join estook.proveedor pv on pv.id = f.proveedor_id
      left join estook.persona pe on pe.id = f.registrada_por
     where f.local_id = ${localId} and f.id = any(${`{${ids.join(',')}}`}::text::uuid[])
       and to_jsonb(f) ->> 'quitada_en' is null
  `;
  const deId = new Map(filas.map((f) => [f.id, f] as const));
  return ids.flatMap((id) => deId.get(id) ?? []);
}

export interface AlbaranDeLaFactura {
  readonly id: string;
  readonly tipo: 'entrega' | 'devolucion';
  readonly papel: PapelDeCompra;
  readonly numero: string | null;
  readonly fecha: string;
  readonly conIncidencias: boolean;
  readonly lineas: readonly LineaDelAlbaran[];
}

interface FilaDeAlbaran {
  id: string;
  tipo: 'entrega' | 'devolucion';
  numero: string | null;
  fecha: string;
  con_incidencias: boolean;
  papel: PapelDeCompra;
}

async function conSusLineas(
  sql: Contexto['sql'],
  filas: readonly FilaDeAlbaran[],
): Promise<AlbaranDeLaFactura[]> {
  if (filas.length === 0) return [];
  const lineas = await lasLineas(
    sql,
    filas.map((a) => a.id),
  );
  return filas.map((a) => ({
    id: a.id,
    tipo: a.tipo,
    papel: a.papel,
    numero: a.numero,
    fecha: a.fecha,
    conIncidencias: a.con_incidencias,
    lineas: lineas.filter((l) => l.albaran_id === a.id).map((l) => componerLinea(l, true)),
  }));
}

const loQueSuma = (a: AlbaranDeLaFactura) =>
  a.lineas.reduce((s, l) => s + (l.importeFacturadoCentimos ?? l.importeCentimos ?? 0), 0);

// ── Una factura ──────────────────────────────────────────────────────────────

export interface SalidaUnaFactura {
  readonly factura: FacturaEnLista;
  readonly albaranes: readonly AlbaranDeLaFactura[];
  readonly frase: string | null;
  /** Los albaranes que lista el papel, y cómo está cada uno. */
  readonly delPapel: readonly AlbaranGuardado[];
  /** La factura que arregla este abono. */
  readonly arregla: { readonly id: string; readonly numero: string } | null;
  /** El abono que la ha cerrado. */
  readonly suAbono: { readonly id: string; readonly numero: string } | null;
  readonly papel: readonly PapelDeLaFactura[];
  /** El último día que se guarda su papel. */
  readonly seGuardaHasta: string;
  readonly registradaEn: string;
  /** Para reclamar, si hay qué: el texto y por dónde. */
  readonly reclamar: {
    readonly texto: string;
    readonly whatsapp: string | null;
    readonly correo: string | null;
    readonly asunto: string;
  } | null;
}

export const unaFactura = consulta<{ factura_id: string }, SalidaUnaFactura>({
  nombre: 'una_factura',
  entrada: z.object({ factura_id: z.string().uuid() }).strict(),
  exige: 'dato.precio_de_compra',

  async ejecutar(contexto, entrada) {
    const localId = elLocal(contexto);
    const [fila] = await lasFacturas(contexto, localId, [entrada.factura_id]);
    if (fila === undefined) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Esa factura no está, o no es de este local.',
      });
    }
    const suyos = await contexto.sql<FilaDeAlbaran[]>`
      select id::text as id, tipo::text as tipo, numero, to_char(fecha, 'YYYY-MM-DD') as fecha,
             con_incidencias, coalesce(to_jsonb(albaran) ->> 'papel', 'albaran') as papel
        from estook.albaran where factura_id = ${fila.id}::uuid order by fecha, recibido_en
    `;
    const albaranes = await conSusLineas(contexto.sql, suyos);
    const factura = componerFactura(fila);
    const delPapel = fila.entera.albaranes_del_papel ?? [];
    const entera = await hayFacturaEntera(contexto);
    const sumaCentimos = conciliar(
      factura.tipo,
      0,
      albaranes.map((a) => ({
        tipo: a.tipo,
        lineas: a.lineas.map((l) => ({
          importeCentimos: l.importeCentimos ?? null,
          importeFacturadoCentimos: l.importeFacturadoCentimos ?? null,
        })),
      })),
    ).sumaCentimos;

    const [arregla] =
      (fila.entera.arregla_a ?? null) === null
        ? []
        : await contexto.sql<{ id: string; numero: string }[]>`
            select id::text as id, numero from estook.factura_de_compra
             where id = ${fila.entera.arregla_a ?? null}::uuid and local_id = ${localId}
          `;
    const [suAbono] = entera
      ? await contexto.sql<{ id: string; numero: string }[]>`
          select id::text as id, numero from estook.factura_de_compra
           where arregla_a = ${fila.id}::uuid and local_id = ${localId} and quitada_en is null
           order by registrada_en desc limit 1
        `
      : [];

    return {
      factura,
      albaranes,
      frase: factura.comoVa.frase,
      delPapel,
      arregla: arregla ?? null,
      suAbono: suAbono ?? null,
      papel: entera ? await elPapelDeLaFactura(contexto, localId, fila.id) : [],
      seGuardaHasta: `${String(Number(hastaCuandoSeGuardaLaFactura(factura.fecha).slice(0, 4)) - 1)}-12-31`,
      registradaEn: fila.registrada_en,
      reclamar:
        factura.comoVa.reclamaCentimos === 0
          ? null
          : await comoReclamarla(contexto, factura, albaranes, delPapel, sumaCentimos),
    };
  },
});

/** El mensaje, con lo que se sabe: qué albarán cobra de más, o el que no ha llegado. */
async function comoReclamarla(
  contexto: Contexto,
  factura: FacturaEnLista,
  albaranes: readonly AlbaranDeLaFactura[],
  delPapel: readonly AlbaranGuardado[],
  sumaCentimos: number,
): Promise<NonNullable<SalidaUnaFactura['reclamar']>> {
  const proveedor = await elProveedor(contexto, factura.proveedorId);
  const marca = await laMarcaDelLocal(contexto, proveedor.localId);
  const casos = delPapel.flatMap((a): AlbaranQueSeReclama[] => {
    const base = { numero: a.numero, importeCentimos: a.importe_centimos };
    if (a.como === 'no_ha_llegado') return [{ ...base, como: 'no_ha_llegado' }];
    if (a.como === 'en_otra') {
      return [{ ...base, como: 'en_otra', enLaFactura: a.en_la_factura ?? null }];
    }
    const compra = albaranes.find((x) => x.id === a.albaran_id);
    if (compra === undefined || a.importe_centimos === null) return [];
    const registrado = loQueSuma(compra);
    return a.importe_centimos - registrado > REDONDEO_DE_LA_FACTURA
      ? [{ ...base, como: 'cobra_mas', registradoCentimos: registrado }]
      : [];
  });
  // Solo se cuenta por albaranes si entre ellos explican lo que falta: si no, por el total.
  const explican = casos.reduce(
    (s, c) => s + (c.importeCentimos ?? 0) - (c.registradoCentimos ?? 0),
    0,
  );
  const vale =
    casos.some((c) => c.importeCentimos === null) ||
    Math.abs(explican - factura.comoVa.reclamaCentimos) <= REDONDEO_DE_LA_FACTURA;
  return {
    texto: textoParaReclamar({
      esAbono: factura.tipo === 'abono',
      proveedor: proveedor.nombre,
      contacto: proveedor.contacto,
      local: marca.nombreDelLocal,
      numero: factura.numero,
      fecha: factura.fecha,
      baseCentimos: factura.baseCentimos,
      cargosCentimos: factura.cargosCentimos,
      sumaCentimos,
      reclamaCentimos: factura.comoVa.reclamaCentimos,
      albaranes: vale ? casos : [],
    }),
    whatsapp: numeroParaWhatsApp(proveedor.whatsapp ?? proveedor.telefono),
    correo: proveedor.correo,
    asunto: `${factura.tipo === 'abono' ? 'Abono' : 'Factura'} ${factura.numero} · ${marca.nombreDelLocal}`,
  };
}

// ── Lo que puede cubrir una factura ──────────────────────────────────────────

export interface SalidaParaConciliar {
  readonly proveedor: {
    readonly id: string;
    readonly nombre: string;
    readonly diasDePago: number | null;
  };
  /** Sus compras sin factura; y, si se está cambiando una, también las que ya cubre. */
  readonly albaranes: readonly AlbaranDeLaFactura[];
  /** Los que ya están en otra factura, por su número: si esta los trae, se cobran dos veces. */
  readonly yaFacturados: readonly { readonly numero: string; readonly factura: string }[];
  /** Las suyas que cobraron de más: un abono puede arreglar una. */
  readonly cobraronDeMas: readonly {
    readonly id: string;
    readonly numero: string;
    readonly fecha: string;
    readonly deMasCentimos: number;
  }[];
}

export const paraConciliar = consulta<
  { proveedor_id: string; factura_id?: string | undefined },
  SalidaParaConciliar
>({
  nombre: 'para_conciliar',
  entrada: z
    .object({ proveedor_id: z.string().uuid(), factura_id: z.string().uuid().optional() })
    .strict(),
  exige: 'dato.precio_de_compra',

  async ejecutar(contexto, entrada) {
    const localId = elLocal(contexto);
    const proveedor = await elProveedor(contexto, entrada.proveedor_id);
    if (proveedor.localId !== localId) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Ese proveedor no es de este local.' });
    }
    const suya = entrada.factura_id ?? null;
    // Un tique no espera factura (0175). Las últimas, y se enseñan de la más vieja a la más nueva.
    const sinFactura = await contexto.sql<FilaDeAlbaran[]>`
      select * from (
        select a.id::text as id, a.tipo::text as tipo, a.numero,
               to_char(a.fecha, 'YYYY-MM-DD') as fecha, a.con_incidencias, a.recibido_en,
               coalesce(to_jsonb(a) ->> 'papel', 'albaran') as papel
          from estook.albaran a
         where a.proveedor_id = ${proveedor.id}::uuid
           and ((a.factura_id is null and coalesce(to_jsonb(a) ->> 'papel', 'albaran') <> 'tique')
                or a.factura_id = ${suya}::uuid)
         order by (a.factura_id is not null) desc, a.fecha desc, a.recibido_en desc
         limit 200
      ) x order by fecha, recibido_en
    `;
    const entera = await hayFacturaEntera(contexto);
    const deMas = entera
      ? await contexto.sql<{ id: string; numero: string; fecha: string; de_mas: string }[]>`
          select f.id::text as id, f.numero, to_char(f.fecha, 'YYYY-MM-DD') as fecha,
                 f.diferencia_centimos::text as de_mas
            from estook.factura_de_compra f
           where f.proveedor_id = ${proveedor.id}::uuid and f.local_id = ${localId}
             and f.tipo = 'factura' and f.quitada_en is null
             and f.diferencia_centimos > ${REDONDEO_DE_LA_FACTURA}
             and (f.resuelta_en is null
                  or f.id = (select arregla_a from estook.factura_de_compra where id = ${suya}::uuid))
           order by f.fecha desc limit 20
        `
      : [];
    return {
      proveedor: { id: proveedor.id, nombre: proveedor.nombre, diasDePago: proveedor.diasDePago },
      albaranes: await conSusLineas(contexto.sql, sinFactura),
      yaFacturados: [...(await enOtrasFacturas(contexto, localId, proveedor.id, suya))].map(
        ([numero, factura]) => ({ numero, factura }),
      ),
      cobraronDeMas: deMas.map((f) => ({
        id: f.id,
        numero: f.numero,
        fecha: f.fecha,
        deMasCentimos: Number(f.de_mas),
      })),
    };
  },
});

// ── Una compra en PDF ────────────────────────────────────────────────────────

const NOMBRE_DEL_PAPEL = { albaran: 'Albarán', factura: 'Factura', tique: 'Tique' } as const;

/**
 * Los datos de una compra, en PDF (0199, 25). La foto del albarán se borra a los 3 meses; los datos
 * se guardan 6 años y se descargan cuando hagan falta.
 */
export const compraEnPdf = consulta<{ albaran_id: string }, UnPdf>({
  nombre: 'compra_en_pdf',
  entrada: z.object({ albaran_id: z.string().uuid() }).strict(),
  exige: 'dato.precio_de_compra',

  async ejecutar(contexto, entrada) {
    const { albaran, lineas } = await unAlbaran.ejecutar(contexto, entrada);
    const marca = await laMarcaDelLocal(contexto, elLocal(contexto));
    const devolucion = albaran.tipo === 'devolucion';
    const papel = devolucion ? 'Devolución' : NOMBRE_DEL_PAPEL[albaran.papel];
    const eur = (n: number | null | undefined) =>
      n === null || n === undefined ? 'Sin precio' : conSimbolo(centimos(n));
    const titulo = albaran.numero === null ? papel : `${papel} ${albaran.numero}`;
    const html = documentoDeLaCompra({
      marca,
      hechoEl: hechoEl(contexto.ahora, marca.zonaHoraria),
      titulo,
      proveedor: albaran.proveedor,
      fecha: fechaEnLetra(fechaOperativa(albaran.fecha)),
      datos: [
        ...(albaran.quienLoRecibio === null
          ? []
          : [{ que: 'La registró', cual: albaran.quienLoRecibio }]),
        ...(albaran.numeroDePedido === null
          ? []
          : [{ que: 'Del pedido', cual: String(albaran.numeroDePedido) }]),
        ...((albaran.facturaNumero ?? null) === null
          ? []
          : [{ que: 'Factura', cual: albaran.facturaNumero ?? '' }]),
      ],
      lineas: lineas.map((l) => ({
        producto: l.producto,
        detalle:
          [
            l.lote === null ? null : `Lote ${l.lote}`,
            l.caducaEl === null ? null : `Caduca el ${fechaEnLetra(fechaOperativa(l.caducaEl))}`,
            l.nota,
          ]
            .filter((t) => t !== null && t !== '')
            .join(' · ') || null,
        cantidad: loQueLlego(l),
        importe: eur(l.importeFacturadoCentimos ?? l.importeCentimos),
      })),
      suma: eur(albaran.totalCentimos ?? 0),
      notas: albaran.notas,
    });
    const limpio = titulo
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    return hacerElPdf(contexto, html, {
      nombre: `${limpio || 'compra'}-${albaran.fecha}.pdf`,
      pie: `${titulo} · ${albaran.proveedor} · ${marca.nombreDelLocal}`,
    });
  },
});

/** «3 × Caja 10 kg», o «6,2 kg» si va a peso. */
function loQueLlego(l: LineaDelAlbaran): string {
  const n = (x: number) => x.toLocaleString('es-ES', { maximumFractionDigits: 3 });
  if (!l.pesoVariable && l.formatos !== null) {
    return `${n(l.formatos)} × ${l.formato ?? l.unidadDeUso}`;
  }
  const grande = l.unidadDeUso === 'g' ? 'kg' : l.unidadDeUso === 'ml' ? 'l' : null;
  return grande !== null && l.cantidad >= 1000
    ? `${n(l.cantidad / 1000)} ${grande}`
    : `${n(l.cantidad)} ${l.unidadDeUso}`;
}

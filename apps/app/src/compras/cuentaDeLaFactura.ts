import {
  comoVaLaFactura,
  conciliar,
  lineasQueNoCuadran,
  numeroDelPapel,
  queComprasCubre,
  REDONDEO_DE_LA_FACTURA,
  type EstadoDeLaFactura,
  type LineaDelProveedor,
} from '@estook/dominio';
import type {
  AlbaranParaLaFactura,
  LineaDelAlbaran,
  ParaConciliar,
  UnaFactura,
} from './contrato.ts';

/**
 * «Revisa la factura» (0199, apartado 25): lo que cobra, contra lo registrado, mientras se toca.
 * La cuenta es la del dominio, la misma que hace el servidor al guardarla. Aquí no se pinta nada.
 */

/** Los datos que se escriben o se leen del papel. */
export interface DatosDeLaFactura {
  readonly esAbono: boolean;
  readonly numero: string;
  readonly fecha: string;
  readonly venceEl: string | null;
  readonly baseCentimos: number;
  readonly totalCentimos: number | null;
  /** Portes, envases y descuentos: van en la base y no son una compra. */
  readonly cargosCentimos: number;
}

/** Lo que se sabe mientras se escribe: cualquier dato puede faltar. */
export type DatosAEscribir = {
  readonly [K in keyof DatosDeLaFactura]: DatosDeLaFactura[K] | null;
};

export const SIN_DATOS: DatosAEscribir = {
  esAbono: false,
  numero: '',
  fecha: null,
  venceEl: null,
  baseCentimos: null,
  totalCentimos: null,
  cargosCentimos: 0,
};

export interface ListadoEnElPapel {
  readonly numero: string;
  readonly fecha: string | null;
  readonly importeCentimos: number | null;
  readonly compraId: string | null;
  readonly noHaLlegado: boolean;
}

/** «¿Cuál es el bueno?»: el importe de la factura, o el que se registró. */
export type ElBueno = 'factura' | 'mio';

export interface Revision {
  readonly marcadas: ReadonlySet<string>;
  readonly delPapel: readonly ListadoEnElPapel[];
  /** Por línea de albarán, lo que dice la factura. */
  readonly correcciones: ReadonlyMap<string, number>;
  readonly elBueno: ReadonlyMap<string, ElBueno>;
  readonly arreglaA: string | null;
}

const loRegistrado = (l: LineaDelAlbaran) => l.importeCentimos ?? null;

/** Lo que suma una compra, con lo corregido. Sin signo. */
export function loQueSumaLaCompra(
  compra: AlbaranParaLaFactura,
  correcciones: ReadonlyMap<string, number> = new Map(),
): number {
  return compra.lineas.reduce((s, l) => s + (correcciones.get(l.id) ?? loRegistrado(l) ?? 0), 0);
}

/** Una devolución resta en una factura; en un abono, la que resta es una compra. */
export const signoDe = (compra: AlbaranParaLaFactura, esAbono: boolean): 1 | -1 =>
  (compra.tipo === 'devolucion') === esAbono ? 1 : -1;

const sinPrecioEn = (
  compra: AlbaranParaLaFactura,
  correcciones: ReadonlyMap<string, number>,
): readonly LineaDelAlbaran[] =>
  compra.lineas.filter(
    (l) => l.cantidad > 0 && loRegistrado(l) === null && !correcciones.has(l.id),
  );

// ── Empezar ──────────────────────────────────────────────────────────────────

/** Una factura recién leída o escrita: qué compras cubre, ya marcadas. */
export function laRevisionDeEntrada(
  datos: DatosDeLaFactura,
  delPapel: readonly {
    readonly numero: string;
    readonly fecha: string | null;
    readonly importeCentimos: number | null;
  }[],
  lineas: readonly LineaDelProveedor[],
  compras: readonly AlbaranParaLaFactura[],
  /** La compra desde la que se ha pulsado «Adjuntar factura». */
  desdeLaCompra: string | null,
  /** Lo que otras facturas suyas cobraron de más: un abono puede ser de una. */
  cobraronDeMas: ParaConciliar['cobraronDeMas'] = [],
): Revision {
  const cubre = queComprasCubre(
    {
      esAbono: datos.esAbono,
      numero: datos.numero,
      fecha: datos.fecha,
      baseCentimos: datos.baseCentimos,
      cargosCentimos: datos.cargosCentimos,
      albaranes: delPapel,
    },
    compras.map((c) => ({
      id: c.id,
      tipo: c.tipo,
      numero: c.numero,
      fecha: c.fecha,
      sumaCentimos: loQueSumaLaCompra(c),
    })),
  );
  const contado = datos.baseCentimos - datos.cargosCentimos;
  const laQueArregla = datos.esAbono
    ? cobraronDeMas.filter((f) => Math.abs(f.deMasCentimos - contado) <= REDONDEO_DE_LA_FACTURA)
    : [];
  const arreglaA = laQueArregla.length === 1 ? (laQueArregla[0]?.id ?? null) : null;

  let marcadas = new Set(arreglaA === null ? cubre.marcadas : []);
  const suya = compras.find((c) => c.id === desdeLaCompra);
  if (suya !== undefined && !marcadas.has(suya.id)) {
    // Si el papel no dice cuáles son, la compra desde la que se ha adjuntado es la que manda.
    const laExplica = Math.abs(loQueSumaLaCompra(suya) - contado) <= REDONDEO_DE_LA_FACTURA;
    if (cubre.delPapel.length === 0 && laExplica) marcadas = new Set([suya.id]);
    else marcadas.add(suya.id);
  }

  // Lo que entró sin precio lo pone la factura, si lo dice.
  const correcciones = new Map<string, number>();
  for (const c of compras) {
    if (!marcadas.has(c.id) || sinPrecioEn(c, correcciones).length === 0) continue;
    const sus = lasLineasDeLaCompra(c, cubre.delPapel, lineas, marcadas.size);
    if (sus.length === 0) continue;
    const dicen = lineasQueNoCuadran(
      c.lineas
        .filter((l) => l.cantidad > 0)
        .map((l) => ({ id: l.id, producto: l.producto, importeCentimos: loRegistrado(l) })),
      sus,
    );
    for (const { id, diceLaFactura } of dicen) {
      const linea = c.lineas.find((l) => l.id === id);
      if (linea !== undefined && loRegistrado(linea) === null && diceLaFactura !== null) {
        if (diceLaFactura >= 0) correcciones.set(id, diceLaFactura);
      }
    }
  }
  return {
    marcadas,
    delPapel: cubre.delPapel.map((a) => ({
      numero: a.numero,
      fecha: a.fecha,
      importeCentimos: a.importeCentimos,
      compraId: a.compraId,
      noHaLlegado: false,
    })),
    correcciones,
    elBueno: new Map(),
    arreglaA,
  };
}

/** Una factura ya guardada, tal como se dejó: para cambiar qué compras cubre. */
export function laRevisionGuardada(datos: UnaFactura): Revision {
  const correcciones = new Map<string, number>();
  const elBueno = new Map<string, ElBueno>();
  for (const a of datos.albaranes) {
    for (const l of a.lineas) {
      if (l.importeFacturadoCentimos === null || l.importeFacturadoCentimos === undefined) continue;
      correcciones.set(l.id, l.importeFacturadoCentimos);
      elBueno.set(a.id, 'factura');
    }
  }
  return {
    marcadas: new Set(datos.albaranes.map((a) => a.id)),
    delPapel: datos.delPapel.map((a) => ({
      numero: a.numero,
      fecha: a.fecha,
      importeCentimos: a.importe_centimos,
      compraId: a.albaran_id,
      noHaLlegado: a.como === 'no_ha_llegado',
    })),
    correcciones,
    elBueno,
    arreglaA: datos.arregla?.id ?? null,
  };
}

// ── Las líneas del papel de una compra ───────────────────────────────────────

/** Lo que dice el papel de esa compra. Vacío si no lo detalla. */
export function lasLineasDeLaCompra(
  compra: AlbaranParaLaFactura,
  delPapel: readonly { readonly numero: string; readonly compraId: string | null }[],
  lineas: readonly LineaDelProveedor[],
  cuantasMarcadas: number,
): readonly LineaDelProveedor[] {
  const suyo = delPapel.find((a) => a.compraId === compra.id);
  if (suyo !== undefined) {
    const suyas = lineas.filter((l) => numeroDelPapel(l.albaran) === numeroDelPapel(suyo.numero));
    if (suyas.length > 0) return suyas;
  }
  // Una sola compra: todas las líneas del papel son suyas.
  return cuantasMarcadas === 1 && delPapel.length <= 1 ? lineas : [];
}

// ── La cuenta ────────────────────────────────────────────────────────────────

export interface CompraEnLaRevision {
  readonly compra: AlbaranParaLaFactura;
  readonly marcada: boolean;
  /** Lo que suma, con lo corregido y con su signo. */
  readonly sumaCentimos: number;
  /**
   * Lo que cobra la factura por ella y lo que se registró, si no coinciden. Es lo que se pregunta:
   * «¿cuál es el bueno?». Sigue ahí con lo ya contestado, para poder cambiarlo.
   */
  readonly noCuadra: { readonly cobra: number; readonly registrado: number } | null;
  readonly sinPrecio: number;
}

export interface FaltaEnLaRevision extends ListadoEnElPapel {
  /** Ya está en otra factura: se cobra dos veces. */
  readonly enLaFactura: string | null;
}

export interface CuentaDeLaFactura {
  readonly estado: EstadoDeLaFactura;
  readonly sumaCentimos: number;
  readonly diferenciaCentimos: number | null;
  /** Lo que no cuadra, primero. */
  readonly compras: readonly CompraEnLaRevision[];
  /** Los que cobra y no están entre las compras. */
  readonly faltan: readonly FaltaEnLaRevision[];
  readonly cuantas: number;
}

export function laCuenta(
  datos: DatosDeLaFactura,
  revision: Revision,
  compras: readonly AlbaranParaLaFactura[],
  contra: Pick<ParaConciliar, 'yaFacturados' | 'cobraronDeMas'>,
): CuentaDeLaFactura {
  const { marcadas, correcciones } = revision;
  const enOtra = new Map(
    contra.yaFacturados.map((a) => [numeroDelPapel(a.numero), a.factura] as const),
  );
  const suyas = compras.filter((c) => marcadas.has(c.id));
  const arreglada = contra.cobraronDeMas.find((f) => f.id === revision.arreglaA);
  const explicado = datos.cargosCentimos + (arreglada?.deMasCentimos ?? 0);
  const cuenta = conciliar(
    datos.esAbono ? 'abono' : 'factura',
    datos.baseCentimos,
    suyas.map((c) => ({
      tipo: c.tipo,
      lineas: c.lineas.map((l) => ({
        importeCentimos: loRegistrado(l),
        importeFacturadoCentimos: correcciones.get(l.id) ?? null,
      })),
    })),
    explicado,
  );

  const faltan = revision.delPapel
    .filter((a) => a.compraId === null)
    .map((a) => ({ ...a, enLaFactura: enOtra.get(numeroDelPapel(a.numero)) ?? null }));
  const cobraDeMas = faltan.some((a) => a.enLaFactura !== null || a.noHaLlegado);
  const hayConQue = suyas.length > 0 || arreglada !== undefined || cobraDeMas;
  const diferencia = hayConQue ? cuenta.diferenciaCentimos : null;

  const lasCompras = compras.map((compra): CompraEnLaRevision => {
    const marcada = marcadas.has(compra.id);
    const signo = signoDe(compra, datos.esAbono);
    const registrado = signo * loQueSumaLaCompra(compra);
    const sinPrecio = marcada ? sinPrecioEn(compra, correcciones).length : 0;
    const entroSinPrecio = sinPrecioEn(compra, new Map()).length > 0;
    const suyo = revision.delPapel.find((a) => a.compraId === compra.id)?.importeCentimos ?? null;
    // Si el papel no dice lo que cobra por cada una y solo hay una, es todo lo que cobra.
    const cobra = suyo ?? (suyas.length === 1 && marcada ? datos.baseCentimos - explicado : null);
    return {
      compra,
      marcada,
      sumaCentimos: signo * loQueSumaLaCompra(compra, correcciones),
      noCuadra:
        marcada &&
        !entroSinPrecio &&
        cobra !== null &&
        Math.abs(cobra - registrado) > REDONDEO_DE_LA_FACTURA
          ? { cobra, registrado }
          : null,
      sinPrecio,
    };
  });
  const urge = (c: CompraEnLaRevision) =>
    c.noCuadra !== null || c.sinPrecio > 0 ? 0 : c.marcada ? 1 : 2;
  return {
    estado: comoVaLaFactura({
      esAbono: datos.esAbono,
      diferenciaCentimos: diferencia,
      faltan: faltan.filter((a) => a.enLaFactura === null && !a.noHaLlegado).map((a) => a.numero),
      sinPrecio: lasCompras.reduce((s, c) => s + c.sinPrecio, 0),
    }),
    sumaCentimos: cuenta.sumaCentimos,
    diferenciaCentimos: diferencia,
    compras: lasCompras
      .map((c, i) => ({ c, i }))
      .sort((a, b) => urge(a.c) - urge(b.c) || a.i - b.i)
      .map(({ c }) => c),
    faltan,
    cuantas: suyas.length,
  };
}

// ── Tocar ────────────────────────────────────────────────────────────────────

/**
 * Marcar o desmarcar una compra. Si se marca una que el papel no había reconocido y le falta un
 * albarán, es ese: el que suma igual, el de su día o el único que falta.
 */
export function alMarcar(
  revision: Revision,
  compra: AlbaranParaLaFactura,
  esAbono: boolean,
): Revision {
  const marcadas = new Set(revision.marcadas);
  if (marcadas.delete(compra.id)) {
    const correcciones = new Map(revision.correcciones);
    for (const l of compra.lineas) correcciones.delete(l.id);
    const elBueno = new Map(revision.elBueno);
    elBueno.delete(compra.id);
    return { ...revision, marcadas, correcciones, elBueno };
  }
  marcadas.add(compra.id);
  const sueltos = revision.delPapel.filter((a) => a.compraId === null && !a.noHaLlegado);
  if (sueltos.length === 0 || revision.delPapel.some((a) => a.compraId === compra.id)) {
    return { ...revision, marcadas };
  }
  const suma = signoDe(compra, esAbono) * loQueSumaLaCompra(compra);
  const suyo =
    sueltos.find(
      (a) =>
        a.importeCentimos !== null && Math.abs(a.importeCentimos - suma) <= REDONDEO_DE_LA_FACTURA,
    ) ??
    sueltos.find((a) => a.fecha === compra.fecha) ??
    (sueltos.length === 1 ? sueltos[0] : undefined);
  return {
    ...revision,
    marcadas,
    delPapel: revision.delPapel.map((a) => (a === suyo ? { ...a, compraId: compra.id } : a)),
  };
}

/** «El de la factura»: los productos que no coinciden, con lo que dice el papel si se sabe. */
export function alDecirCualEsElBueno(
  revision: Revision,
  compra: AlbaranParaLaFactura,
  cual: ElBueno,
  lineas: readonly LineaDelProveedor[],
): Revision {
  const correcciones = new Map(revision.correcciones);
  for (const l of compra.lineas) correcciones.delete(l.id);
  const elBueno = new Map(revision.elBueno).set(compra.id, cual);
  if (cual === 'factura') {
    for (const { id, diceLaFactura } of losQueNoCuadran(revision, compra, lineas)) {
      if (diceLaFactura !== null && diceLaFactura >= 0) correcciones.set(id, diceLaFactura);
    }
  }
  return { ...revision, correcciones, elBueno };
}

/** Los productos que se enseñan para corregir. Si el papel no los detalla, todos. */
export function losQueNoCuadran(
  revision: Pick<Revision, 'delPapel' | 'marcadas'>,
  compra: AlbaranParaLaFactura,
  lineas: readonly LineaDelProveedor[],
): readonly { readonly id: string; readonly diceLaFactura: number | null }[] {
  const entraron = compra.lineas.filter((l) => l.cantidad > 0);
  const suyas = lasLineasDeLaCompra(compra, revision.delPapel, lineas, revision.marcadas.size);
  const salen = lineasQueNoCuadran(
    entraron.map((l) => ({ id: l.id, producto: l.producto, importeCentimos: loRegistrado(l) })),
    suyas,
  );
  // El papel trae un producto de más y los tuyos coinciden: se pueden mirar todos.
  return salen.length > 0 ? salen : entraron.map((l) => ({ id: l.id, diceLaFactura: null }));
}

export function alCorregir(revision: Revision, lineaId: string, importe: number | null): Revision {
  const correcciones = new Map(revision.correcciones);
  if (importe === null) correcciones.delete(lineaId);
  else correcciones.set(lineaId, importe);
  return { ...revision, correcciones };
}

export function alDecirQueNoHaLlegado(revision: Revision, numero: string): Revision {
  return {
    ...revision,
    delPapel: revision.delPapel.map((a) =>
      a.numero === numero ? { ...a, noHaLlegado: !a.noHaLlegado } : a,
    ),
  };
}

// ── Lo que se manda ──────────────────────────────────────────────────────────

export function comoSeMandaLaRevision(
  revision: Revision,
  compras: readonly AlbaranParaLaFactura[],
): {
  readonly albaranes: readonly string[];
  readonly correcciones: readonly {
    readonly linea_de_albaran_id: string;
    readonly importe_centimos: number;
  }[];
  readonly albaranes_del_papel: readonly {
    readonly numero: string;
    readonly fecha: string | null;
    readonly importe_centimos: number | null;
    readonly albaran_id: string | null;
    readonly no_ha_llegado: boolean;
  }[];
  readonly arregla_a: string | null;
} {
  const suyas = compras.filter((c) => revision.marcadas.has(c.id));
  // Una corrección igual a lo registrado no corrige nada: no abre un precio.
  const correcciones = suyas.flatMap((c) =>
    c.lineas.flatMap((l) => {
      const dice = revision.correcciones.get(l.id);
      return dice === undefined || dice === loRegistrado(l)
        ? []
        : [{ linea_de_albaran_id: l.id, importe_centimos: dice }];
    }),
  );
  return {
    albaranes: suyas.map((c) => c.id),
    correcciones,
    albaranes_del_papel: revision.delPapel.map((a) => ({
      numero: a.numero,
      fecha: a.fecha,
      importe_centimos: a.importeCentimos,
      albaran_id: a.compraId,
      no_ha_llegado: a.noHaLlegado,
    })),
    arregla_a: revision.arreglaA,
  };
}

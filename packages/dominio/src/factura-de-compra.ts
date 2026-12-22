import { elNumero, laFechaDe } from './albaran-numeros.ts';
import { comoLoEscribe } from './albaran-que-producto.ts';
import { centimos, conSimbolo, desdeEuros } from './dinero.ts';
import { parecido } from './parecido.ts';
import { fechaEnLetra } from './textos.ts';
import { fechaOperativa } from './tiempo.ts';

/**
 * La factura de un proveedor, contra lo que se registró (0199, apartados 22 y 25).
 *
 * **La IA copia y Estook calcula**, como con el albarán: aquí se pasan a céntimos las cifras
 * copiadas, se comprueba que la base y el IVA dan el total, se busca qué compras cubre y se dice
 * cómo está. Sin red ni base: lo usan el servidor y la pantalla, y dicen lo mismo.
 */

/** Hasta 5 céntimos es redondeo: el proveedor redondea cada línea, y Estook también. */
export const REDONDEO_DE_LA_FACTURA = 5;

const esLoMismo = (a: number, b: number) => Math.abs(a - b) <= REDONDEO_DE_LA_FACTURA;

/** «A-26/004512», «a26 4512»: sin signos ni ceros delante, como se compara el número de un papel. */
export function numeroDelPapel(numero: string): string {
  return numero
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/^0+/, '');
}

// ── Lo copiado, revisado ─────────────────────────────────────────────────────

export interface FacturaCopiada {
  readonly tipo: 'factura' | 'abono' | 'albaran' | 'tique' | 'otro';
  readonly numero: string;
  readonly fecha: string;
  readonly vence: string;
  readonly albaranes: readonly {
    readonly numero: string;
    readonly fecha: string;
    readonly importe: string;
  }[];
  readonly lineas: readonly {
    readonly albaran: string;
    readonly texto: string;
    readonly importe: string;
  }[];
  readonly cargos: readonly { readonly texto: string; readonly importe: string }[];
  readonly ivas: readonly { readonly base: string; readonly cuota: string }[];
  readonly base: string;
  readonly total: string;
}

export interface AlbaranQueLista {
  readonly numero: string;
  readonly fecha: string | null;
  /** Sin IVA. Nulo si el papel no lo dice, o si lo que dice no suma su base. */
  readonly importeCentimos: number | null;
}

export interface LineaDelProveedor {
  /** De qué albarán de la lista, por su número. Vacío si el papel no lo dice. */
  readonly albaran: string;
  readonly texto: string;
  readonly importeCentimos: number;
}

export const DATOS_QUE_FALTAN = ['numero', 'fecha', 'base'] as const;
export type DatoQueFalta = (typeof DATOS_QUE_FALTAN)[number];

export interface FacturaRevisada {
  readonly esAbono: boolean;
  readonly numero: string | null;
  readonly fecha: string | null;
  readonly venceEl: string | null;
  readonly baseCentimos: number | null;
  readonly totalCentimos: number | null;
  /** Lo que cobra y no es un producto, con signo: portes, envases, un descuento general. */
  readonly cargos: readonly { readonly texto: string; readonly importeCentimos: number }[];
  readonly albaranes: readonly AlbaranQueLista[];
  readonly lineas: readonly LineaDelProveedor[];
  /** Lo que no se ha leído y sin lo que no se puede guardar. */
  readonly faltan: readonly DatoQueFalta[];
  /** La base y su IVA dan el total: se ha leído bien. Si no, se pide mirarlo. */
  readonly suma: boolean;
}

function dinero(escrito: string): number | null {
  const n = elNumero(escrito);
  return n === null ? null : desdeEuros(n);
}

const suma = (lista: readonly number[]) => lista.reduce((s, n) => s + n, 0);

/** Lo copiado del papel, en céntimos y comprobado. Lo que no cuadra no se da por bueno. */
export function revisarLaFactura(papel: FacturaCopiada, hoy: string): FacturaRevisada {
  const ivas = papel.ivas.flatMap((i) => {
    const base = dinero(i.base);
    const cuota = dinero(i.cuota);
    // El recargo de equivalencia va en su fila, con cuota y sin base.
    return base === null && cuota === null ? [] : [{ base, cuota: cuota ?? 0 }];
  });
  const deLosIvas = ivas.every((i) => i.base === null) ? null : suma(ivas.map((i) => i.base ?? 0));
  const cuotas = suma(ivas.map((i) => i.cuota));
  const escrita = dinero(papel.base);
  const total = dinero(papel.total);

  // Se redondea por cada tipo de IVA: con tres tipos, tres céntimos más o menos.
  const daElTotal = (base: number | null): base is number =>
    base !== null && total !== null && ivas.length > 0 && esLoMismo(base + cuotas, total);
  const base = daElTotal(deLosIvas)
    ? deLosIvas
    : daElTotal(escrita)
      ? escrita
      : (escrita ?? deLosIvas);
  const cuadraPorDentro = daElTotal(base);

  // Hay quien escribe los abonos en negativo, y quien no pone que lo es.
  const esAbono = papel.tipo === 'abono' || (base ?? total ?? 0) < 0;
  const signo = esAbono && (base ?? total ?? 0) < 0 ? -1 : 1;
  const conSigno = (n: number | null) => (n === null ? null : n * signo);
  const suBase = conSigno(base);

  const cargos = papel.cargos.flatMap((c) => {
    const importe = conSigno(dinero(c.importe));
    return importe === null || importe === 0
      ? []
      : [{ texto: c.texto.trim().slice(0, 80), importeCentimos: importe }];
  });
  const deCargos = suma(cargos.map((c) => c.importeCentimos));
  const lineas = papel.lineas.flatMap((l): LineaDelProveedor[] => {
    const importe = conSigno(dinero(l.importe));
    return importe === null
      ? []
      : [{ albaran: l.albaran.trim(), texto: l.texto.trim(), importeCentimos: importe }];
  });
  // Los cargos solo se apartan si van en la base **aparte** de los productos.
  const deLineas = suma(lineas.map((l) => l.importeCentimos));
  const cargosDentro =
    suBase !== null && lineas.length > 0 && esLoMismo(deLineas, suBase) && deCargos !== 0;
  const losCargos = cargosDentro ? [] : cargos;

  const listados = papel.albaranes
    .map((a) => ({
      numero: a.numero.trim().slice(0, 60),
      fecha: laFechaDe(a.fecha),
      importe: conSigno(dinero(a.importe)),
    }))
    .filter((a) => numeroDelPapel(a.numero) !== '')
    // El mismo albarán repetido en dos hojas es uno.
    .filter(
      (a, i, todos) =>
        todos.findIndex((b) => numeroDelPapel(b.numero) === numeroDelPapel(a.numero)) === i,
    );
  const porLineas = (numero: string) =>
    suma(
      lineas
        .filter((l) => numeroDelPapel(l.albaran) === numeroDelPapel(numero))
        .map((l) => l.importeCentimos),
    );
  const aparte = suma(losCargos.map((c) => c.importeCentimos));
  // Lo que cobra por cada albarán solo se cree si entre todos dan la base: hay papeles que lo
  // ponen con IVA, y una cifra mal leída señalaría una compra que está bien.
  const daLaBase = (importes: readonly (number | null)[]) =>
    suBase !== null &&
    importes.length > 0 &&
    importes.every((n) => n !== null) &&
    Math.abs(suma(importes.map((n) => n ?? 0)) + aparte - suBase) <=
      Math.max(REDONDEO_DE_LA_FACTURA, importes.length);
  const escritos = listados.map((a) => a.importe);
  const sumados = listados.map((a) => porLineas(a.numero));
  const importes = daLaBase(escritos) ? escritos : daLaBase(sumados) ? sumados : null;

  const numero = papel.numero.trim().slice(0, 60);
  const fecha = laFechaDe(papel.fecha);
  const laFecha = fecha !== null && fecha <= hoy ? fecha : null;
  const vence = laFechaDe(papel.vence);
  const elTotal = conSigno(total);
  return {
    esAbono,
    numero: numero === '' ? null : numero,
    fecha: laFecha,
    venceEl: vence !== null && laFecha !== null && vence >= laFecha ? vence : null,
    baseCentimos: suBase !== null && suBase >= 0 ? suBase : null,
    totalCentimos: elTotal !== null && elTotal >= 0 ? elTotal : null,
    cargos: losCargos,
    albaranes: listados.map((a, i) => ({
      numero: a.numero,
      fecha: a.fecha,
      importeCentimos: importes?.[i] ?? null,
    })),
    lineas,
    faltan: [
      ...(numero === '' ? (['numero'] as const) : []),
      ...(laFecha === null ? (['fecha'] as const) : []),
      ...(suBase === null || suBase < 0 ? (['base'] as const) : []),
    ],
    suma: cuadraPorDentro,
  };
}

// ── Qué compras cubre ────────────────────────────────────────────────────────

export interface CompraParaUnir {
  readonly id: string;
  readonly tipo: 'entrega' | 'devolucion';
  readonly numero: string | null;
  readonly fecha: string;
  /** Lo que suma lo registrado, sin IVA. */
  readonly sumaCentimos: number;
}

export interface AlbaranCasado extends AlbaranQueLista {
  /** La compra registrada, o nula si no está. */
  readonly compraId: string | null;
}

export interface LoQueCubre {
  readonly marcadas: readonly string[];
  readonly delPapel: readonly AlbaranCasado[];
}

/** Con menos cifras, dos números cualquiera acaban igual. */
const CIFRAS_PARA_PARECERSE = 3;

function acabaIgual(a: string, b: string): boolean {
  const [corto, largo] = a.length <= b.length ? [a, b] : [b, a];
  return corto.length >= CIFRAS_PARA_PARECERSE && largo.endsWith(corto);
}

/**
 * Las compras que cubre una factura. Por los albaranes que lista: su número, y si no está, lo que
 * suma y su día. **Si el papel no los lista**, la única que suma igual, las del mes que suman igual
 * o, si no, todas las que estaban sin factura hasta su fecha: se ve qué no cuadra y se desmarca.
 */
export function queComprasCubre(
  papel: {
    readonly esAbono: boolean;
    readonly numero: string | null;
    readonly fecha: string | null;
    readonly baseCentimos: number | null;
    readonly cargosCentimos: number;
    readonly albaranes: readonly AlbaranQueLista[];
  },
  compras: readonly CompraParaUnir[],
): LoQueCubre {
  const libres = new Set(compras.map((c) => c.id));
  const unir = (vale: (c: CompraParaUnir) => boolean): string | null => {
    const estas = compras.filter((c) => libres.has(c.id) && vale(c));
    // Si pueden ser dos, no se elige por la persona.
    const una = estas.length === 1 ? estas[0] : undefined;
    if (una === undefined) return null;
    libres.delete(una.id);
    return una.id;
  };
  const suNumero = (c: CompraParaUnir) => numeroDelPapel(c.numero ?? '');

  if (papel.albaranes.length > 0) {
    // De lo más seguro a lo menos, y cada pasada con todos: que uno dudoso no le quite el suyo a otro.
    const pasadas: readonly ((a: AlbaranQueLista, c: CompraParaUnir) => boolean)[] = [
      (a, c) => suNumero(c) !== '' && suNumero(c) === numeroDelPapel(a.numero),
      (a, c) => suNumero(c) !== '' && acabaIgual(suNumero(c), numeroDelPapel(a.numero)),
      (a, c) =>
        a.fecha === c.fecha &&
        a.importeCentimos !== null &&
        esLoMismo(a.importeCentimos, c.sumaCentimos),
      // Registrada sin número: por su día, o por lo que suma.
      (a, c) => suNumero(c) === '' && a.fecha === c.fecha,
      (a, c) =>
        suNumero(c) === '' &&
        a.importeCentimos !== null &&
        esLoMismo(a.importeCentimos, c.sumaCentimos),
    ];
    const casados = papel.albaranes.map((a) => ({ ...a, compraId: null as string | null }));
    for (const pasa of pasadas) {
      for (const a of casados) a.compraId ??= unir((c) => pasa(a, c));
    }
    return {
      marcadas: casados.flatMap((a) => (a.compraId === null ? [] : [a.compraId])),
      delPapel: casados,
    };
  }

  const suyo = numeroDelPapel(papel.numero ?? '');
  const mismoPapel = suyo === '' ? null : unir((c) => suNumero(c) === suyo);
  if (mismoPapel !== null) return { marcadas: [mismoPapel], delPapel: [] };

  const signo = (c: CompraParaUnir) => ((c.tipo === 'devolucion') === papel.esAbono ? 1 : -1);
  const objetivo = papel.baseCentimos === null ? null : papel.baseCentimos - papel.cargosCentimos;
  const hasta = compras.filter((c) => papel.fecha === null || c.fecha <= papel.fecha);
  const deLoSuyo = hasta.filter((c) => signo(c) === 1);
  const delMes = (lista: readonly CompraParaUnir[]) =>
    lista.filter((c) => papel.fecha !== null && c.fecha.slice(0, 7) === papel.fecha.slice(0, 7));
  if (objetivo !== null) {
    const igual = deLoSuyo.filter((c) => esLoMismo(c.sumaCentimos, objetivo));
    if (igual.length === 1 && igual[0] !== undefined) {
      return { marcadas: [igual[0].id], delPapel: [] };
    }
    for (const lista of [delMes(deLoSuyo), delMes(hasta), deLoSuyo, hasta]) {
      if (
        lista.length > 0 &&
        esLoMismo(suma(lista.map((c) => signo(c) * c.sumaCentimos)), objetivo)
      ) {
        return { marcadas: lista.map((c) => c.id), delPapel: [] };
      }
    }
  }
  return { marcadas: deLoSuyo.map((c) => c.id), delPapel: [] };
}

// ── Qué producto no cuadra ───────────────────────────────────────────────────

export interface LineaRegistrada {
  readonly id: string;
  readonly producto: string;
  /** Lo que se registró, sin IVA. Nulo si entró sin precio. */
  readonly importeCentimos: number | null;
}

/**
 * De una compra que no cuadra, **sus productos que no están en la factura con ese importe**, y lo que
 * dice la factura de cada uno si se sabe. Se quitan las que coinciden; si solo queda una a cada
 * lado, es esa; si quedan varias, por el nombre.
 */
export function lineasQueNoCuadran(
  registradas: readonly LineaRegistrada[],
  delPapel: readonly LineaDelProveedor[],
): readonly { readonly id: string; readonly diceLaFactura: number | null }[] {
  const quedan = [...delPapel];
  const sueltas: LineaRegistrada[] = [];
  for (const l of registradas) {
    const iguales = quedan.filter((p) => p.importeCentimos === l.importeCentimos);
    const suya =
      iguales.length <= 1
        ? iguales[0]
        : [...iguales].sort(
            (a, b) =>
              parecido(comoLoEscribe(b.texto), comoLoEscribe(l.producto)) -
              parecido(comoLoEscribe(a.texto), comoLoEscribe(l.producto)),
          )[0];
    if (suya === undefined) sueltas.push(l);
    else quedan.splice(quedan.indexOf(suya), 1);
  }
  if (delPapel.length === 0) return registradas.map((l) => ({ id: l.id, diceLaFactura: null }));
  if (sueltas.length === 1 && quedan.length === 1 && sueltas[0] !== undefined) {
    return [{ id: sueltas[0].id, diceLaFactura: quedan[0]?.importeCentimos ?? null }];
  }
  return sueltas.map((l) => {
    const mejor = quedan
      .map((p) => ({
        p,
        cuanto: parecido(comoLoEscribe(p.texto), comoLoEscribe(l.producto)),
      }))
      .sort((a, b) => b.cuanto - a.cuanto)[0];
    if (mejor === undefined || mejor.cuanto < 0.3) return { id: l.id, diceLaFactura: null };
    quedan.splice(quedan.indexOf(mejor.p), 1);
    return { id: l.id, diceLaFactura: mejor.p.importeCentimos };
  });
}

// ── Cómo está ────────────────────────────────────────────────────────────────

export type ComoVaLaFactura =
  'cuadra' | 'resuelta' | 'falta_albaran' | 'sin_compras' | 'sin_precio' | 'de_mas' | 'de_menos';

export interface EstadoDeLaFactura {
  readonly como: ComoVaLaFactura;
  readonly tono: 'bien' | 'atencion' | 'mal';
  readonly frase: string;
  /** Lo que se puede reclamar: lo que cobran de más o abonan de menos. Cero si nada. */
  readonly reclamaCentimos: number;
}

/** Cómo está una factura, con las mismas palabras en la lista, en su ficha y al revisarla. */
export function comoVaLaFactura(f: {
  readonly esAbono: boolean;
  /**
   * La base, menos lo explicado y menos lo que suman sus compras. **Nula si no hay con qué
   * compararla**: ni una compra, ni otra factura que arregle, ni un albarán que no haya llegado.
   */
  readonly diferenciaCentimos: number | null;
  /** Los números de los albaranes que lista y no están registrados. */
  readonly faltan: readonly string[];
  readonly sinPrecio?: number;
  readonly resuelta?: boolean;
}): EstadoDeLaFactura {
  const bien = { tono: 'bien', reclamaCentimos: 0 } as const;
  const ojo = { tono: 'atencion', reclamaCentimos: 0 } as const;
  if (f.resuelta === true) return { como: 'resuelta', frase: 'Resuelta', ...bien };
  if (f.faltan.length > 0) {
    return {
      como: 'falta_albaran',
      frase:
        f.faltan.length === 1
          ? `Falta un albarán: el ${f.faltan[0] ?? ''}`
          : `Faltan ${String(f.faltan.length)} albaranes`,
      ...ojo,
    };
  }
  if (f.diferenciaCentimos === null) {
    return { como: 'sin_compras', frase: 'Sin las compras que cubre', ...ojo };
  }
  if ((f.sinPrecio ?? 0) > 0) {
    return {
      como: 'sin_precio',
      frase:
        f.sinPrecio === 1
          ? 'Falta el precio de 1 producto'
          : `Falta el precio de ${String(f.sinPrecio)} productos`,
      ...ojo,
    };
  }
  const dif = f.diferenciaCentimos;
  if (Math.abs(dif) <= REDONDEO_DE_LA_FACTURA) return { como: 'cuadra', frase: 'Cuadra', ...bien };
  const cuanto = conSimbolo(centimos(Math.abs(dif)));
  const verbo = f.esAbono ? 'Te abonan' : 'Te cobran';
  // De más en una factura y de menos en un abono: en los dos casos, el dinero falta en el local.
  const enContra = f.esAbono ? dif < 0 : dif > 0;
  return {
    como: dif > 0 ? 'de_mas' : 'de_menos',
    tono: enContra ? 'mal' : 'atencion',
    frase: `${verbo} ${cuanto} de ${dif > 0 ? 'más' : 'menos'}`,
    reclamaCentimos: enContra ? Math.abs(dif) : 0,
  };
}

// ── Reclamar ─────────────────────────────────────────────────────────────────

export interface AlbaranQueSeReclama {
  readonly numero: string;
  /** Lo que cobra la factura por él. */
  readonly importeCentimos: number | null;
  readonly como: 'no_ha_llegado' | 'en_otra' | 'cobra_mas';
  /** Lo que se registró, si cobra más. */
  readonly registradoCentimos?: number;
  /** La otra factura en la que ya estaba. */
  readonly enLaFactura?: string | null;
}

/** «15 de diciembre»: del año ya se sabe, es de hace unos días. */
const elDia = (fecha: string) => fechaEnLetra(fechaOperativa(fecha)).replace(/ de \d{4}$/, '');

/**
 * El mensaje para reclamar, escrito. **Lo envía una persona** desde su WhatsApp o su correo, y puede
 * cambiarlo antes: Estook no escribe a nadie por su cuenta.
 */
export function textoParaReclamar(r: {
  readonly esAbono: boolean;
  readonly proveedor: string;
  readonly contacto: string | null;
  readonly local: string;
  readonly numero: string;
  readonly fecha: string;
  readonly baseCentimos: number;
  readonly cargosCentimos: number;
  readonly sumaCentimos: number;
  readonly reclamaCentimos: number;
  readonly albaranes: readonly AlbaranQueSeReclama[];
}): string {
  const eur = (n: number) => conSimbolo(centimos(n));
  const frases = r.albaranes.map((a) => {
    const por = a.importeCentimos === null ? '' : `, de ${eur(a.importeCentimos)}`;
    if (a.como === 'no_ha_llegado') {
      return `cobra el albarán ${a.numero}${por}${por === '' ? '' : ','} y esa entrega no nos ha llegado`;
    }
    if (a.como === 'en_otra') {
      return `cobra el albarán ${a.numero}${por}${por === '' ? '' : ','} y ya estaba en la factura ${a.enLaFactura ?? 'anterior'}`;
    }
    const cobra = a.importeCentimos ?? 0;
    const suyo = a.registradoCentimos ?? 0;
    return `cobra ${eur(cobra)} por el albarán ${a.numero}, y lo que nos llegó suma ${eur(suyo)}: son ${eur(cobra - suyo)} de más, sin IVA`;
  });
  const papel = `${r.esAbono ? 'El abono' : 'La factura'} ${r.numero}, del ${elDia(r.fecha)},`;
  const contamos = r.baseCentimos - r.cargosCentimos;
  const que =
    frases.length === 0
      ? [
          r.esAbono
            ? `${papel} es de ${eur(contamos)}, y lo que os devolvimos suma ${eur(r.sumaCentimos)}: faltan ${eur(r.reclamaCentimos)}, sin IVA.`
            : `${papel} cobra ${eur(contamos)}, y lo que nos llegó suma ${eur(r.sumaCentimos)}: son ${eur(r.reclamaCentimos)} de más, sin IVA.`,
        ]
      : frases.length === 1
        ? [`${papel} ${frases[0] ?? ''}.`]
        : [
            `${papel} tiene ${String(frases.length)} cosas que no nos cuadran:`,
            ...frases.map((f) => `· ${f.charAt(0).toUpperCase()}${f.slice(1)}.`),
          ];
  const quien = r.contacto === null || r.contacto.trim() === '' ? r.proveedor : r.contacto.trim();
  return [
    `Hola, ${quien}:`,
    '',
    ...que,
    '',
    '¿Nos podéis hacer un abono? Gracias.',
    '',
    r.local,
  ].join('\n');
}

// ── Cuánto se guarda ─────────────────────────────────────────────────────────

/** Los años que se guarda el papel de una factura (Código de Comercio, art. 30). */
export const ANOS_QUE_SE_GUARDA_LA_FACTURA = 6;

/**
 * El primer día en que ya se puede borrar. Los 6 años se cuentan desde que **acaba el año** de la
 * factura, que es cuando se cierran sus cuentas: así nunca se borra antes de tiempo.
 */
export function hastaCuandoSeGuardaLaFactura(fecha: string): string {
  return `${String(Number(fecha.slice(0, 4)) + ANOS_QUE_SE_GUARDA_LA_FACTURA + 1)}-01-01`;
}

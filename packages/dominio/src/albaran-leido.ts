import { desdeEuros, porCantidad, centimos } from './dinero.ts';
import { sinIva } from './iva.ts';
import { comoEncaja, comoLoEscribe, elCandidato } from './albaran-que-producto.ts';
import { aSuBase, cuantoTrae, limpiaLaUnidad, vaDeAcuerdo } from './albaran-unidades.ts';
import { elNumero, laFechaDe, losNumerosDe } from './albaran-numeros.ts';

/**
 * Lo que la IA copia de un albarán o un tique, **comprobado** (0199, apartados 15 y 18).
 *
 * Ninguna IA lee siempre bien. Lo que sí se puede exigir es que **un error no llegue callado
 * al almacén**. Por eso se reparten el trabajo:
 *
 *   · **La IA copia**: cada cifra, como texto y tal cual («1.250», «2 CJ», «10+5»). No
 *     convierte, no suma y no decide qué unidad es.
 *   · **Estook calcula**, aquí: pasa las cifras a números, comprueba que cantidad × precio −
 *     descuento dé el importe y que las líneas sumen el papel, quita el IVA si lo llevan, y
 *     pasa cajas y kilos a como se guarda cada producto.
 *   · **Lo que no se puede comprobar se pregunta.** Nunca se pone un 1.
 *
 * Todo son cuentas puras: se prueban sin IA y sin gastar.
 */

// ═══ Lo que copia la IA ═══════════════════════════════════════════════════════

export interface LineaCopiada {
  /** En qué foto está, empezando por 1. */
  readonly pagina: number;
  /** La descripción del papel, tal cual. */
  readonly texto: string;
  /** El nombre de tu producto que cree que es, o vacío. */
  readonly producto: string;
  /** La cantidad que se multiplica por el precio. */
  readonly cantidad: string;
  /** «KG», «CJ», «UD»…, tal cual. */
  readonly unidad: string;
  /** Si el papel trae además cuántas cajas o bultos son. */
  readonly bultos: string;
  readonly precio: string;
  /** «10», «10+5»: en tanto por ciento. */
  readonly descuento: string;
  readonly importe: string;
  readonly iva: string;
  readonly lote: string;
  readonly caduca: string;
  /** Falso si alguna cifra de la línea no se lee bien. */
  readonly se_lee: boolean;
  /**
   * Si no es ninguno de tus productos, cómo se llamaría en una cocina: «ALMEJA JAPONESA MALLA 1K»
   * → «Almeja japonesa» (0199, apartado 21). Es una propuesta: una persona la ve antes de crearlo.
   */
  readonly nombre?: string;
}

export interface PapelCopiado {
  readonly tipo: 'albaran' | 'factura' | 'tique' | 'otro';
  readonly numero: string;
  readonly fecha: string;
  readonly proveedor: string;
  /** Lo que pone el papel de quien lo emite (0199, apartado 21). Vacío si no viene. */
  readonly proveedor_nif?: string;
  readonly proveedor_telefono?: string;
  readonly proveedor_correo?: string;
  /** Si alguna hoja es de otro papel (otro número u otro proveedor), su número. */
  readonly otro_papel?: string;
  /** «Página 1 de 3»: el 3. Vacío si no lo dice. */
  readonly hojas: string;
  readonly precios_con_iva: 'si' | 'no' | 'no_lo_dice';
  readonly lineas: readonly LineaCopiada[];
  /** Portes, envases que se devuelven y descuentos de todo el papel. */
  readonly cargos: readonly { readonly texto: string; readonly importe: string }[];
  readonly ivas: readonly {
    readonly tipo: string;
    readonly base: string;
    readonly cuota: string;
  }[];
  readonly suma_del_papel: string;
}

/** Uno de tus productos, con lo que hace falta para saber si cuadra. */
export interface ProductoParaLeer {
  readonly id: string;
  readonly nombre: string;
  readonly formato: string | null;
  /** Cuánto trae un formato, en la unidad en que se guarda. */
  readonly factor: number;
  readonly unidadDeUso: string;
  readonly pesoVariable: boolean;
  /** Lo último que costó un formato, sin IVA. Nulo si no se sabe. */
  readonly precioCentimos: number | null;
  /** Como fracción: 0,1 es el 10 %. */
  readonly ivaDeCompra: number | null;
  /** Si se le compra a este proveedor. */
  readonly esDelProveedor: boolean;
  /** Lo más que ha llegado de una vez, en la unidad de uso, si ya ha llegado tres veces. */
  readonly loMasQueLlega: number | null;
  /** Lo pedido, en formatos, si se está recibiendo un pedido. */
  readonly pedida: number | null;
}

/** Lo que ya contestó una persona sobre cómo escribe este proveedor. */
export interface LoAprendido {
  readonly texto: string;
  readonly unidad: string;
  readonly productoId: string;
  /** Cuánto trae cada unidad del papel, en la unidad en que se guarda. */
  readonly porUnidad: number | null;
}

// ═══ Lo que sale ══════════════════════════════════════════════════════════════

export const DUDAS_DE_LA_LINEA = [
  /** La IA avisa de que no lo ve bien, o no hay cantidad. */
  'no_se_lee',
  /** Cantidad por precio no da el importe del papel. */
  'cuenta',
  /** No hay con qué comprobar la cantidad. */
  'sin_comprobar',
  /** Puede ser tu producto, pero no está claro. */
  'producto',
  /** No se sabe cuánto trae cada caja o cada unidad del papel. */
  'unidad',
  'precio_raro',
  'cantidad_rara',
  'iva',
  'repetida',
  'sin_cargo',
  'devolucion',
  'caducidad',
] as const;
export type DudaDeLaLinea = (typeof DUDAS_DE_LA_LINEA)[number];

export const DUDAS_DEL_PAPEL = [
  'no_es_un_albaran',
  /** Lo leído no suma lo que pone el papel: falta o sobra algo. */
  'suma',
  /** El papel no trae importes: las cantidades no se pueden comprobar. */
  'sin_importes',
  /** Trae importes pero no el total: no se sabe si están todas las líneas. */
  'sin_total',
  'faltan_hojas',
  /** Las hojas son de dos papeles distintos: no se mezclan (0199, apartado 21). */
  'dos_papeles',
  /** No se sabe si los precios llevan el IVA. */
  'iva',
] as const;
export type DudaDelPapel = (typeof DUDAS_DEL_PAPEL)[number];

export interface LineaRevisada {
  readonly texto: string;
  readonly unidad: string;
  readonly productoId: string | null;
  /** Lo que pone el papel, en número. Nulo si no se lee. */
  readonly cantidadDelPapel: number | null;
  /** Cuánto trae cada unidad del papel. Nulo si hay que preguntarlo. */
  readonly porUnidad: number | null;
  /** Lo que podría traer, para ofrecerlo de un toque. */
  readonly puedeTraer: readonly number[];
  /** Cuántos formatos. Nulo si va a peso o si hay que preguntarlo. */
  readonly formatos: number | null;
  /** En la unidad de uso. Nulo si hay que preguntarlo. */
  readonly cantidadDeUso: number | null;
  /** La línea entera, sin IVA. Nulo si no viene o no se sabe. */
  readonly importeCentimos: number | null;
  readonly precioFormatoCentimos: number | null;
  readonly lote: string | null;
  readonly caducaEl: string | null;
  readonly dudas: readonly DudaDeLaLinea[];
  /** Si no es ninguno de tus productos: el nombre que propone la IA, para crearlo. */
  readonly nombrePropuesto: string | null;
  /** Lo que cuesta cada unidad del papel, sin IVA: para el producto nuevo. */
  readonly precioDelPapelCentimos: number | null;
}

export interface PapelRevisado {
  readonly tipo: PapelCopiado['tipo'];
  readonly numero: string | null;
  readonly fecha: string | null;
  readonly proveedor: string | null;
  readonly preciosConIva: boolean | null;
  /** «cuadra» solo si se ha sumado y da lo mismo. */
  readonly suma: 'cuadra' | 'no_cuadra' | 'sin_total';
  /** Lo que falta (o sobra, en negativo) para llegar al papel. */
  readonly diferenciaCentimos: number | null;
  readonly dudas: readonly DudaDelPapel[];
  readonly lineas: readonly LineaRevisada[];
}

// ═══ La cuenta de una línea ═══════════════════════════════════════════════════

function cuantosDecimales(escrito: string, valor: number): number {
  if (Number.isInteger(valor)) return 2;
  return Math.max(2, /[.,](\d+)\D*$/.exec(escrito)?.[1]?.length ?? 2);
}

/** «10» → 0,9 · «10+5» → 0,9 × 0,95. Uno si no hay descuento. Nulo si no se entiende. */
function loQueQuedaTrasElDescuento(escrito: string): number | null {
  if (escrito.trim() === '') return 1;
  let queda = 1;
  for (const trozo of escrito.split('+')) {
    const n = elNumero(trozo);
    if (n === null || Math.abs(n) > 100) return null;
    queda *= 1 - Math.abs(n) / 100;
  }
  return queda;
}

interface Cuenta {
  readonly cantidad: number | null;
  readonly importe: number | null;
  readonly como: 'cuadra' | 'no_cuadra' | 'sin_comprobar';
}

/**
 * Cantidad × precio − descuento = importe. Si una cifra puede ser dos números, vale la
 * pareja que cuadra; si cuadran dos distintas, no está claro y se dice.
 */
function laCuenta(l: LineaCopiada): Cuenta {
  const cantidades = losNumerosDe(l.cantidad);
  const precios = losNumerosDe(l.precio);
  const importes = losNumerosDe(l.importe);
  const queda = loQueQuedaTrasElDescuento(l.descuento);
  // Un «1.250» sin cuenta que lo aclare no se da por bueno: puede ser mil o uno y pico.
  const cantidad = cantidades.length === 1 ? (cantidades[0] ?? null) : null;
  const importe = importes[0] ?? null;

  if (cantidades.length === 0 || importes.length === 0 || precios.length === 0) {
    return { cantidad, importe, como: 'sin_comprobar' };
  }
  if (queda === null) return { cantidad, importe, como: 'no_cuadra' };

  const buenas: { cantidad: number; importe: number; falla: number }[] = [];
  for (const c of cantidades) {
    for (const p of precios) {
      for (const i of importes) {
        // El precio del papel va redondeado: el margen es lo que ese redondeo puede mover.
        const margen = Math.min(
          0.5 * 10 ** -cuantosDecimales(l.precio, p) * Math.abs(c) * queda + 0.011,
          Math.max(0.011, Math.abs(i) * 0.01),
        );
        const falla = Math.abs(c * p * queda - i);
        if (falla <= margen) buenas.push({ cantidad: c, importe: i, falla });
      }
    }
  }
  buenas.sort((a, b) => a.falla - b.falla);
  const buena = buenas[0];
  if (buena === undefined) return { cantidad, importe, como: 'no_cuadra' };
  return {
    cantidad: buena.cantidad,
    importe: buena.importe,
    como: buenas.some((b) => b.cantidad !== buena.cantidad) ? 'no_cuadra' : 'cuadra',
  };
}

// ═══ La suma del papel ════════════════════════════════════════════════════════

interface LaSuma {
  readonly como: PapelRevisado['suma'];
  readonly conIva: boolean | null;
  readonly diferencia: number | null;
}

const sumar = (numeros: readonly number[]): number => numeros.reduce((a, b) => a + b, 0);

/** Si las líneas suman la base (van sin IVA) o el total (lo llevan). En céntimos. */
function queSuma(papel: PapelCopiado, importes: readonly number[], cargos: number): LaSuma {
  const leido = sumar(importes) + cargos;
  const deTodas = (cual: 'base' | 'cuota'): number | null => {
    const numeros = papel.ivas.map((i) => elNumero(i[cual]));
    const llenos = numeros.filter((n): n is number => n !== null);
    return llenos.length === 0 || llenos.length < numeros.length ? null : desdeEuros(sumar(llenos));
  };
  const base = deTodas('base');
  const cuota = deTodas('cuota');
  const escrito = elNumero(papel.suma_del_papel);
  const total = escrito === null ? null : desdeEuros(escrito);

  const dice = papel.precios_con_iva;
  const sinMasDatos = dice === 'si' || papel.tipo === 'tique' ? true : dice === 'no' ? false : null;

  // Cada línea puede ir redondeada: medio céntimo por línea, y nunca más de 5 en total.
  const margen = Math.min(5, 1 + Math.ceil(importes.length / 2));
  const da = (esperado: number | null) => esperado !== null && Math.abs(esperado - leido) <= margen;

  if (da(base)) {
    // En un tique con base y total iguales no hay IVA que quitar; si son distintos, va sin él.
    return { como: 'cuadra', conIva: false, diferencia: 0 };
  }
  if (da(total)) {
    const hayIva = base !== null && cuota !== null && cuota !== 0;
    return { como: 'cuadra', conIva: hayIva ? true : sinMasDatos, diferencia: 0 };
  }
  const contra = [base, total].filter((n): n is number => n !== null);
  if (contra.length === 0) return { como: 'sin_total', conIva: sinMasDatos, diferencia: null };
  // No cuadra: lo que falta, contra lo que tiene más cerca.
  const cerca = contra.reduce((a, b) => (Math.abs(b - leido) < Math.abs(a - leido) ? b : a));
  return {
    como: 'no_cuadra',
    conIva: sinMasDatos ?? (base !== null && cerca === base ? false : null),
    diferencia: cerca - leido,
  };
}

// ═══ El papel entero ══════════════════════════════════════════════════════════

export interface LoQueHaceFalta {
  readonly productos: readonly ProductoParaLeer[];
  readonly aprendido: readonly LoAprendido[];
  /** Cuántas fotos se han mandado. */
  readonly fotos: number;
  /** El día de hoy en el local, AAAA-MM-DD. */
  readonly hoy: string;
}

/** Más de esto sobre lo que más ha llegado nunca de una vez, se pregunta. */
const MUCHO_MAS_DE_LO_NORMAL = 3;

/**
 * Lo copiado por la IA, comprobado y pasado a como se guarda en el almacén. Lo que no está
 * claro sale con su duda, y con el dato vacío si habría que inventarlo.
 */
/**
 * El nombre propuesto, limpio: sin cifras sueltas al final ni más de 60 letras. Si la IA no
 * propone ninguno, se parte del texto del papel. Nulo si no queda nada.
 */
function nombreLimpio(t: string): string | null {
  const limpio = t.replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!/\p{L}{2}/u.test(limpio)) return null;
  return limpio === limpio.toUpperCase()
    ? limpio.charAt(0) + limpio.slice(1).toLowerCase()
    : limpio;
}

export function revisarLoLeido(copiado: PapelCopiado, con: LoQueHaceFalta): PapelRevisado {
  // A veces rellena con filas vacías la hoja que no tiene: no dicen nada, no son líneas.
  const papel = {
    ...copiado,
    lineas: copiado.lineas.filter((l) => `${l.texto}${l.cantidad}${l.importe}`.trim() !== ''),
  };
  const cuentas = papel.lineas.map(laCuenta);
  const hayImportes = cuentas.some((c) => c.importe !== null);
  const cargos = sumar(papel.cargos.map((c) => desdeEuros(elNumero(c.importe) ?? 0)));
  const losImportes = cuentas.map((c): number => desdeEuros(c.importe ?? 0));
  let laSuma = hayImportes ? queSuma(papel, losImportes, cargos) : null;

  // ── Las repetidas: la misma línea en dos fotos que se pisan ────────────────
  const repetidas = new Set<number>();
  if (laSuma !== null && laSuma.como !== 'cuadra') {
    papel.lineas.forEach((l, i) => {
      const antes = papel.lineas.some(
        (o, j) =>
          j < i &&
          comoLoEscribe(o.texto) === comoLoEscribe(l.texto) &&
          o.cantidad.trim() === l.cantidad.trim() &&
          o.importe.trim() === l.importe.trim(),
      );
      if (antes) repetidas.add(i);
    });
    if (repetidas.size > 0) {
      const sinEllas = losImportes.filter((_, i) => !repetidas.has(i));
      laSuma = queSuma(papel, sinEllas, cargos);
    }
  }

  const conIva = laSuma?.conIva ?? null;
  const tiposDelPapel = papel.ivas
    .map((i) => elNumero(i.tipo))
    .filter((t): t is number => t !== null);
  const fecha = laFechaDe(papel.fecha);

  const revisarLinea = (l: LineaCopiada, i: number): LineaRevisada => {
    const cuenta = cuentas[i] ?? laCuenta(l);
    const dudas = new Set<DudaDeLaLinea>();
    if (!l.se_lee) dudas.add('no_se_lee');
    if (repetidas.has(i)) dudas.add('repetida');

    // ── Qué es ───────────────────────────────────────────────────────────────
    const escrito = comoLoEscribe(l.texto);
    const unidad = limpiaLaUnidad(l.unidad);
    const deEste = con.aprendido.filter(
      (a) => a.texto === escrito && con.productos.some((p) => p.id === a.productoId),
    );
    // De otra unidad vale para saber qué producto es, no cuánto trae.
    const sabido = deEste.find((a) => a.unidad === unidad);
    const yaDicho = con.productos.find((p) => p.id === (sabido ?? deEste[0])?.productoId);
    const candidato = yaDicho === undefined ? elCandidato(l, con.productos) : null;
    const producto = yaDicho ?? candidato?.producto ?? null;

    // ── El dinero, sin IVA ───────────────────────────────────────────────────
    const devuelve = (cuenta.cantidad ?? 0) < 0 || (cuenta.importe ?? 0) < 0;
    if (devuelve) dudas.add('devolucion');
    if (cuenta.importe === 0) dudas.add('sin_cargo');
    const importe = (() => {
      if (cuenta.importe === null || cuenta.importe <= 0 || conIva === null) return null;
      const delPapel = desdeEuros(cuenta.importe);
      if (!conIva) return delPapel;
      const tipo =
        elNumero(l.iva) ??
        (tiposDelPapel.length === 1
          ? tiposDelPapel[0]
          : (producto?.ivaDeCompra ?? null) === null
            ? null
            : (producto?.ivaDeCompra ?? 0) * 100);
      const vale =
        tipo !== null &&
        tipo !== undefined &&
        tipo >= 0 &&
        (tiposDelPapel.length === 0 || tiposDelPapel.some((t) => Math.abs(t - tipo) < 0.01));
      if (!vale) {
        dudas.add('iva');
        return null;
      }
      return sinIva(delPapel, tipo / 100);
    })();

    // Sin saber si lleva el IVA, el precio aún sirve para ver si la línea es de otra cosa.
    const paraElPrecio =
      importe ??
      (cuenta.importe === null || cuenta.importe <= 0 ? null : desdeEuros(cuenta.importe));

    // ── Cuánto es, en tu almacén ─────────────────────────────────────────────
    const cantidad = cuenta.cantidad !== null && cuenta.cantidad > 0 ? cuenta.cantidad : null;
    if (cantidad === null && !devuelve) dudas.add('no_se_lee');
    if (cuenta.como === 'no_cuadra') dudas.add('cuenta');

    const trae =
      producto === null
        ? { porUnidad: null, puedeTraer: [] }
        : sabido !== undefined && sabido.porUnidad !== null
          ? { porUnidad: sabido.porUnidad, puedeTraer: [] }
          : cuantoTrae(
              l,
              producto,
              cantidad,
              paraElPrecio === null || cantidad === null ? null : paraElPrecio / cantidad,
            );
    if (producto !== null && cantidad !== null && trae.porUnidad === null) dudas.add('unidad');
    const cantidadDeUso =
      cantidad === null || trae.porUnidad === null
        ? null
        : Number((cantidad * trae.porUnidad).toFixed(4));
    const formatos =
      producto === null || producto.pesoVariable || cantidadDeUso === null
        ? null
        : Number((cantidadDeUso / producto.factor).toFixed(4));
    // Media caja de algo que se cuenta: casi siempre es que la unidad no era esa.
    if (
      producto !== null &&
      formatos !== null &&
      sabido === undefined &&
      aSuBase(producto.unidadDeUso)[0] === 'ud' &&
      !Number.isInteger(formatos)
    ) {
      dudas.add('unidad');
    }

    const comoSePidio = producto !== null && formatos !== null && formatos === producto.pedida;
    if (cuenta.como === 'sin_comprobar' && hayImportes && !comoSePidio) {
      // El tique no repite el precio si es uno: «1 PAN 0,90». Con la suma hecha, vale.
      const unoDelTique = cantidad === 1 && cuenta.importe !== null && laSuma?.como === 'cuadra';
      if (!unoDelTique) dudas.add('sin_comprobar');
    }

    // ── ¿Seguro que es ese producto? ─────────────────────────────────────────
    const elPrecioVa =
      producto !== null &&
      paraElPrecio !== null &&
      cantidadDeUso !== null &&
      cantidadDeUso > 0 &&
      vaDeAcuerdo(paraElPrecio / cantidadDeUso, producto, 1);
    if (candidato !== null) {
      const loSueleTraer = candidato.producto.esDelProveedor || candidato.producto.pedida !== null;
      const seguro =
        candidato.unico &&
        (candidato.igual ||
          (comoEncaja(l.texto, candidato.producto.nombre).todas && elPrecioVa && loSueleTraer));
      if (!seguro) dudas.add('producto');
    }

    // ── Lo raro, aunque cuadre ───────────────────────────────────────────────
    if (
      producto !== null &&
      producto.precioCentimos !== null &&
      paraElPrecio !== null &&
      cantidadDeUso !== null &&
      !elPrecioVa
    ) {
      dudas.add('precio_raro');
    }
    if (
      producto !== null &&
      cantidadDeUso !== null &&
      !comoSePidio &&
      producto.loMasQueLlega !== null &&
      cantidadDeUso > producto.loMasQueLlega * MUCHO_MAS_DE_LO_NORMAL
    ) {
      dudas.add('cantidad_rara');
    }

    const caducaEl = laFechaDe(l.caduca);
    if (l.caduca.trim() !== '' && (caducaEl === null || caducaEl < (fecha ?? con.hoy))) {
      dudas.add('caducidad');
    }

    return {
      texto: l.texto.trim().slice(0, 200),
      unidad,
      productoId: producto?.id ?? null,
      cantidadDelPapel: cantidad,
      porUnidad: trae.porUnidad,
      puedeTraer: trae.puedeTraer,
      formatos,
      cantidadDeUso,
      importeCentimos: importe,
      precioFormatoCentimos:
        producto === null || importe === null || cantidadDeUso === null || cantidadDeUso <= 0
          ? null
          : porCantidad(centimos(importe), producto.factor / cantidadDeUso),
      lote: l.lote.trim() === '' ? null : l.lote.trim().slice(0, 64),
      caducaEl: dudas.has('caducidad') ? null : caducaEl,
      dudas: DUDAS_DE_LA_LINEA.filter((d) => dudas.has(d)),
      nombrePropuesto:
        producto === null ? (nombreLimpio(l.nombre ?? '') ?? nombreLimpio(l.texto)) : null,
      precioDelPapelCentimos:
        importe === null || cantidad === null || cantidad <= 0
          ? null
          : porCantidad(centimos(importe), 1 / cantidad),
    };
  };
  const lineas = papel.lineas.map(revisarLinea);

  const delPapel: DudaDelPapel[] = [];
  if (papel.tipo === 'otro') delPapel.push('no_es_un_albaran');
  if (laSuma?.como === 'no_cuadra') delPapel.push('suma');
  if (laSuma === null && papel.lineas.length > 0) delPapel.push('sin_importes');
  if (laSuma?.como === 'sin_total') delPapel.push('sin_total');
  const hojas = elNumero(papel.hojas);
  if (hojas !== null && hojas > con.fotos && hojas <= 30) delPapel.push('faltan_hojas');
  if ((papel.otro_papel ?? '').trim() !== '') delPapel.push('dos_papeles');
  if (laSuma !== null && conIva === null) delPapel.push('iva');

  const vacio = (t: string) => (t.trim() === '' ? null : t.trim().slice(0, 120));
  return {
    tipo: papel.tipo,
    numero: vacio(papel.numero),
    fecha,
    proveedor: vacio(papel.proveedor),
    preciosConIva: conIva,
    suma: laSuma?.como ?? 'sin_total',
    diferenciaCentimos: laSuma?.como === 'no_cuadra' ? laSuma.diferencia : null,
    dudas: delPapel,
    lineas,
  };
}

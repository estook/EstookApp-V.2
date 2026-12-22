import {
  cantidad,
  centimos,
  comoPrecioPorUnidad,
  comoSeDiceElTipo,
  conIva,
  conSimbolo,
  conUnidad,
  costePorUnidadDeUso,
  type Alergeno,
  type Consumo,
  type EstadoDeExistencias,
  type Zona,
} from '@estook/dominio';

/**
 * Lo que Almacén recibe del servidor, y cómo se enseña (M6).
 *
 * Los tipos son la copia de lo que devuelven `mis_productos`, `un_producto`,
 * `almacen_hoy` y `mis_proveedores`. Están aquí y no en un paquete compartido
 * por la regla de dependencias: **la aplicación no importa del servidor**, habla
 * con él por `@estook/cliente-api`.
 *
 * Ojo con los campos de dinero: llegan **opcionales a propósito**. Un cocinero
 * no recibe ni uno, porque el servidor no se los envía (Auditoría, parte 8), así
 * que aquí `precioCentimos` no es `number | null`, es `number | undefined`. Que
 * el tipo lo diga es lo que evita pintar un «0,00 €» donde lo correcto es no
 * pintar nada.
 */

export interface ProductoEnLista {
  readonly id: string;
  readonly nombre: string;
  readonly categoria: string | null;
  /** Los identificadores, para poder volver a guardar sin borrar lo que hay. */
  readonly categoriaId: string | null;
  readonly proveedorId: string | null;
  readonly formato: string | null;
  readonly unidadDeUso: string;
  readonly factor: number;
  readonly pesoVariable: boolean;
  readonly esEjemplo: boolean;
  readonly activo: boolean;
  readonly proveedor: string | null;
  readonly codigoDeBarras: string | null;
  /** Decide el impuesto de lo que se venda. Nunca se supone. */
  readonly categoriaFiscal: string;
  readonly notas: string | null;

  readonly cantidad: number;
  readonly minimo: number | null;
  readonly estado: EstadoDeExistencias;

  readonly precioCentimos?: number | null;
  readonly costeMilesimas?: number | null;
  readonly costePorUnidad?: string | null;
  readonly valorCentimos?: number | null;
  /** Si el valor sale del precio de hoy, porque lo que hay entró sin coste. */
  readonly valorEsEstimado?: boolean;

  readonly consumo: Consumo;
  readonly diasDeCobertura: number | null;
  readonly seAgotaEn: string | null;
  /** Cuánto pedir: en formatos enteros —nadie compra media caja— y en unidad de uso. */
  readonly sugerencia: {
    readonly formatos: number;
    readonly cuanto: number;
    readonly motivo: string;
  } | null;
  /**
   * El mínimo calculado (M8 · 0078): si lo rehace Estook cada lunes, y cuánto saldría
   * y por qué. Opcionales: una API sin desplegar no los trae.
   */
  readonly minimoCalculado?: boolean;
  readonly minimoQueCalcula?: { readonly minimo: number; readonly porque: string } | null;

  // ── M7, repaso ─────────────────────────────────────────────────────────────
  /** Si tiene algo en el congelador. */
  readonly congelado: boolean;
  /** Cuánto hay congelado, si los lotes lo dicen. Nulo: hay algo y no se sabe cuánto. */
  readonly congeladoCuanto: number | null;
  /** El IVA que se paga al comprarlo: el suyo o el de su categoría. Nulo: sin tipo. */
  readonly ivaDeCompra: number | null;
  readonly ivaDeCompraElegido: boolean;
  /** Lo que trae cada unidad, cuando se cuenta por unidades: 250 (g). */
  readonly contenidoPorUnidad: number | null;
  readonly unidadDelContenido: string | null;
  /** Cuántos meses aguanta congelado: de ahí sale su aviso (repaso del 25-sep, 0049). */
  readonly congeladoAguantaMeses: number;
  /**
   * De dónde es: cocina, sala o limpieza.
   *
   * **El precio de venta no está aquí, y no es un olvido**: un ingrediente no se
   * vende. Lo que se vende es un plato, y su precio vive en la carta (M10); lo
   * que cuesta sale de su escandallo (M9). Poner un precio de venta en el género
   * era inventarse un tercer sitio para un dato que ya tiene el suyo.
   */
  readonly zona: Zona;
  /**
   * El enlace de su miniatura de 160 px (entrega V). Firmado y con caducidad: no
   * se guarda en ningún sitio. Nulo, o que no venga: sin foto, y se pinta la inicial.
   */
  readonly miniatura?: string | null;
}

export interface CategoriaDelLocal {
  readonly id: string;
  readonly nombre: string;
  /**
   * Comida, bebida u otro_articulo (0185, 1 · 3). Nulo o sin llegar (la API de antes): lo que diga su
   * nombre, con `elGrupoDeLaCategoria`.
   */
  readonly grupo?: string | null;
  readonly cuantos: number;
}

export interface ProveedorDelLocal {
  readonly id: string;
  readonly nombre: string;
}

export interface MisProductos {
  readonly productos: readonly ProductoEnLista[];
  readonly categorias: readonly CategoriaDelLocal[];
  readonly proveedores: readonly ProveedorDelLocal[];
  readonly cuantosHay: number;
  /** Los que cumplen lo que se mira, en todas las páginas: el título de la lista. */
  readonly cuantosCumplen: number;
  readonly hayMas: boolean;
  readonly puedeVerPrecios: boolean;
  readonly ejemplos: number;
  /** Cuántos hay en cada zona que esta persona ve (cocina, sala, limpieza). */
  readonly porZona: readonly { readonly zona: string; readonly cuantos: number }[];
  readonly valorTotalCentimos?: number | null;
  /** Si en este local los precios de compra se escriben con IVA. */
  readonly preciosConIva: boolean;
  /** El día que se les quitó el IVA a los precios que ya había. */
  readonly ivaQuitadoEn: string | null;
  /** Dónde está a efectos fiscales: de ahí sale el IVA que se propone al dar de alta. */
  readonly territorio: string;
  /** Lo que hay en las vistas que se esconden vacías (repaso del 9-oct). */
  readonly cuantosEnLasVistas?: {
    readonly sinPrecio: number;
    readonly congelados: number;
    readonly desactivados: number;
  };
}

export interface PrecioEnFicha {
  readonly id: string;
  readonly proveedor: string | null;
  readonly proveedorId: string | null;
  readonly precioCentimos: number;
  readonly costeMilesimas: number;
  readonly costePorUnidad: string;
  readonly formato: string | null;
  readonly desde: string;
  readonly hasta: string | null;
  readonly vigente: boolean;
  readonly origen: string;
  /** Quién lo puso. Nulo si esa persona ya no está. */
  readonly quien: string | null;
}

export interface MovimientoEnFicha {
  readonly id: string;
  readonly tipo: string;
  readonly cantidad: number;
  readonly cantidadDespues: number;
  readonly motivo: string | null;
  readonly fechaOperativa: string;
  readonly ocurrioEn: string;
  readonly quien: string | null;
  readonly lote: string | null;
  readonly costeMilesimas?: number | null;
  /**
   * Lo de anular (3-oct, 0055). Una línea anulada sigue en el libro, tachada; la que
   * la anula también, y las dos dejan de contar. Opcional: una API sin desplegar no lo trae.
   */
  readonly anulado?: boolean;
  readonly esAnulacion?: boolean;
  readonly sePuedeAnular?: boolean;
}

export interface LoteEnFicha {
  readonly id: string;
  readonly codigo: string | null;
  readonly caducaEl: string | null;
  readonly recibidoEl: string;
  readonly diasParaCaducar: number | null;
  /** Cuándo se congeló. Nulo: no está congelado. */
  readonly congeladoEl: string | null;
  /** El día que cumple lo que aguanta congelado y los días que le faltan (0049). */
  readonly cumpleCongeladoEl: string | null;
  readonly diasParaCumplir: number | null;
  /** Cuánto lleva este lote. Nulo: no se sabe. */
  readonly cantidad: number | null;
}

export interface UnProducto {
  readonly producto: ProductoEnLista;
  readonly precios: readonly PrecioEnFicha[];
  readonly movimientos: readonly MovimientoEnFicha[];
  readonly lotes: readonly LoteEnFicha[];
  readonly alergenos: readonly Alergeno[];
  readonly enCuantasFichas: number;
  readonly puedeVerPrecios: boolean;
  /** Si en este local los precios de compra se escriben con IVA. */
  readonly preciosConIva: boolean;
  /** El enlace de su foto de 800 px (entrega V). Nulo: no tiene. */
  readonly foto: string | null;
}

export interface AlmacenHoy {
  readonly atencion: readonly ProductoEnLista[];
  /** Los que están en negativo (0199, 27). Sin llegar: la API de antes los manda en `atencion`. */
  readonly noCuadran?: readonly { readonly id: string; readonly nombre: string }[];
  readonly caducan: readonly {
    readonly loteId: string;
    readonly productoId: string;
    readonly producto: string;
    readonly lote: string | null;
    readonly caducaEl: string;
    readonly dias: number;
    readonly unidadDeUso: string;
    /** Opcionales: una API sin desplegar no los trae. */
    readonly categoria?: string | null;
    readonly miniatura?: string | null;
  }[];
  /** Lo congelado que cumple, o casi, lo que aguanta congelado (0049). */
  readonly congelados: readonly {
    readonly loteId: string;
    readonly productoId: string;
    readonly producto: string;
    readonly congeladoEl: string;
    readonly cumpleEl: string;
    readonly dias: number;
    readonly meses: number;
    readonly cuanto: number | null;
    readonly unidadDeUso: string;
    readonly categoria?: string | null;
    readonly miniatura?: string | null;
  }[];
  readonly sinPrecio: readonly { readonly id: string; readonly nombre: string }[];
  readonly cuantosProductos: number;
  readonly ejemplos: number;
  /** Cuántos hay en cada zona: cocina, sala y limpieza. */
  readonly porZona: readonly { readonly zona: string; readonly cuantos: number }[];
  readonly puedeVerPrecios: boolean;
  readonly valorTotalCentimos?: number | null;
}

export interface ProveedorEnLista {
  readonly id: string;
  readonly nombre: string;
  readonly notas: string | null;
  readonly activo: boolean;
  readonly cuantosProductos: number;
}

export interface MisProveedores {
  readonly proveedores: readonly ProveedorEnLista[];
  readonly puedeVerPrecios: boolean;
}

/** Lo que devuelve el catálogo de referencia de M5, que M6 es el primero en usar. */
export interface ReferenciaDelCatalogo {
  readonly id: string;
  readonly codigo: string;
  readonly nombre: string;
  readonly categoria: string;
  readonly formato: string;
  readonly factor: number;
  readonly unidadDeUso: string;
  readonly categoriaFiscal: string;
  readonly alergenos: readonly Alergeno[];
  readonly comoSale: string;
}

export interface CatalogoDeReferencia {
  readonly productos: readonly ReferenciaDelCatalogo[];
  readonly categorias: readonly { readonly nombre: string; readonly cuantos: number }[];
}

// ── Cómo se enseña cada cosa ─────────────────────────────────────────────────

/**
 * Una cantidad con su unidad: «4,2 kg», «800 g».
 *
 * Lo compone `conUnidad` de `@estook/dominio`, que es su dueño desde M2: quita
 * los ceros que sobran y pone la coma decimal española. Aquí solo se le da forma
 * a la cantidad, que llega del servidor con cuatro decimales.
 */
/**
 * Como se llama cada categoria fiscal en pantalla.
 *
 * **Decide el impuesto que lleva lo que se venda**, asi que se enseña con su
 * nombre y se elige a mano: suponerla es cambiarle el IVA a un producto sin
 * decirlo. La lista cerrada vive en el motor fiscal de M2.
 */
export const NOMBRE_DE_LA_CATEGORIA_FISCAL: Readonly<Record<string, string>> = {
  alimento: 'Alimento',
  alimento_basico: 'Pan y básicos',
  bebida_alcoholica: 'Bebida con alcohol',
  bebida_refrescante: 'Bebida sin alcohol',
  bebida_refrescante_azucarada: 'Bebida azucarada',
  otros: 'Otros',
};

export function conUnidadDeUso(cuanto: number, unidad: string): string {
  return conUnidad(cantidad(cuanto), unidad);
}

/** «La caja», «el saco», «la unidad»: el envase con su artículo, para «50 € la caja». */
export function elEnvase(formato: string | null, unidadDeUso: string): string {
  if (formato === null || formato.trim() === '')
    return LA_UNIDAD[unidadDeUso] ?? `el ${unidadDeUso}`;
  const nombre = formato.trim().toLocaleLowerCase('es');
  // Por los espacios: con `/s+/` se partía por la letra «s» y salía «el garrafa» (20-oct).
  const primera = nombre.split(/\s+/)[0] ?? nombre;
  const femenina =
    FEMENINAS.has(primera) || (primera.endsWith('a') && !MASCULINAS_EN_A.has(primera));
  return `${femenina ? 'la' : 'el'} ${nombre}`;
}

/** «Del kilo», «de la caja de 5 kg»: para «Precio del kilo». */
export function delEnvase(formato: string | null, unidadDeUso: string): string {
  const el = elEnvase(formato, unidadDeUso);
  return el.startsWith('el ') ? `del ${el.slice(3)}` : `de ${el}`;
}

const LA_UNIDAD: Readonly<Record<string, string>> = {
  ud: 'la unidad',
  kg: 'el kilo',
  g: 'el kilo',
  l: 'el litro',
  ml: 'el litro',
};
const FEMENINAS = new Set(['unidad', 'ración', 'racion', 'pieza', 'malla', 'red']);
const MASCULINAS_EN_A = new Set(['día']);

/**
 * **Un precio, dicho una vez y como lo apunta el local** (Richi, 19-oct: «tres precios
 * diferentes no tiene sentido; si compra con IVA, poner el precio con IVA y abajo en
 * pequeño sin IVA»).
 *
 * El precio se guarda sin IVA y por envase. Lo que se enseña:
 *   · `principal`: el del envase **como lo apunta el local** (con IVA si en Ajustes dice
 *     que apunta con IVA), y si el envase trae más de un kilo, litro o unidad, lo que
 *     sale cada uno: «50,00 € la caja de 5 kg · 10,00 €/kg».
 *   · `otro`: la otra cifra, para el que la busque: «Sin IVA, 45,45 €».
 *
 * Lo pagado es lo pagado (0099): sin aprovechamiento en ningún sitio (0150).
 */
export function elPrecioComoLoApuntas(precio: {
  readonly precioCentimos: number;
  readonly formato: string | null;
  readonly factor: number;
  readonly unidadDeUso: string;
  readonly ivaDeCompra: number | null;
  readonly preciosConIva: boolean;
}): { readonly principal: string; readonly otro: string | null } {
  const iva = precio.ivaDeCompra !== null && precio.ivaDeCompra > 0 ? precio.ivaDeCompra : null;
  const sinElImpuesto = centimos(Math.trunc(precio.precioCentimos));
  const conElImpuesto = iva === null ? null : conIva(sinElImpuesto, iva);
  const delantero = precio.preciosConIva && conElImpuesto !== null ? conElImpuesto : sinElImpuesto;
  const envase = `${conSimbolo(delantero)} ${elEnvase(precio.formato, precio.unidadDeUso)}`;
  // Lo que sale cada kilo, litro o unidad, si el envase trae más de uno.
  const porUnidad =
    precio.factor > 0 && precio.factor !== 1 && precio.formato !== null
      ? comoPrecioPorUnidad(
          costePorUnidadDeUso(delantero, { factor: precio.factor }),
          precio.unidadDeUso,
        )
      : null;
  const repite =
    porUnidad !== null && porUnidad.startsWith(conSimbolo(delantero).replace(/s?€$/, ''));
  const principal = porUnidad === null || repite ? envase : `${envase} · ${porUnidad}`;
  if (iva === null || conElImpuesto === null) return { principal, otro: null };
  return {
    principal,
    otro:
      delantero === conElImpuesto
        ? `Sin IVA, ${conSimbolo(sinElImpuesto)}`
        : `Con IVA (${comoSeDiceElTipo(iva)}), ${conSimbolo(conElImpuesto)}`,
  };
}

/** Un importe en céntimos, o una raya cuando no se puede ver. */
export function comoDinero(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '—';
  return conSimbolo(centimos(Math.trunc(valor)));
}

/**
 * «Se agota el viernes a las 20:30», que es la frase del Manifiesto.
 *
 * ── Por qué recibe los días y no los cuenta ──────────────────────────────────
 *
 * Porque contarlos aquí obligaría a mirar el reloj del navegador, y **la fecha
 * la decide el servidor** (regla 10). No es una formalidad: el navegador de una
 * tablet puede estar en otra zona horaria, y a las dos de la mañana de un sábado
 * «hoy» no significa lo mismo para el reloj que para la jornada de un bar que
 * cierra a las cinco.
 *
 * Así que el servidor manda el instante y los días de cobertura, y aquí solo se
 * escribe la frase. Lo cazó la regla de lint de M0, que prohíbe `new Date()` en
 * el navegador, y tenía razón.
 */
export function cuandoSeAgota(iso: string | null, diasDeCobertura: number | null): string | null {
  if (iso === null) return null;
  // Cero días es que ya no queda: eso es «agotado», que lo dice su etiqueta, no
  // «se agota hoy a las 14:30» (Richi, 3-oct).
  if (diasDeCobertura !== null && diasDeCobertura <= 0) return null;

  const cuando = new Date(iso);
  const hora = cuando.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const dias = diasDeCobertura === null ? 0 : Math.floor(diasDeCobertura);

  if (dias <= 0) return `hoy a las ${hora}`;
  if (dias === 1) return `mañana a las ${hora}`;
  if (dias < 7) {
    const dia = cuando.toLocaleDateString('es-ES', { weekday: 'long' });
    return `el ${dia} a las ${hora}`;
  }

  return `el ${cuando.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}`;
}

/** El tono de la etiqueta de estado. Color **y** palabra, nunca solo color (B8). */
export const TONO_DEL_ESTADO: Readonly<
  Record<EstadoDeExistencias, 'bien' | 'atencion' | 'mal' | 'neutro'>
> = {
  negativo: 'mal',
  agotado: 'mal',
  bajo_minimo: 'atencion',
  bien: 'bien',
  sin_minimo: 'neutro',
};

/** Cómo se llama cada tipo de movimiento en pantalla. Sin jerga (principio 14). */
export const COMO_SE_LLAMA_EL_MOVIMIENTO: Readonly<Record<string, string>> = {
  entrada: 'Ha entrado',
  salida: 'Ha salido',
  ajuste: 'Ajuste de cámara',
  merma: 'Merma',
  venta: 'Vendido',
  consumo: 'Vendido en Estook TPV',
  recuento: 'Inventario',
  // Una vez, el 19-oct (0076): lo que había, a lo pagado hoy. No mueve cantidad.
  revalorado: 'Revalorado a lo pagado',
};

// ── El libro de movimientos, entero ──────────────────────────────────────────

/**
 * Una linea del libro, como llega de `mis_movimientos`.
 *
 * Es hermana de `MovimientoEnFicha`, y no la misma: la de la ficha ya sabe de
 * que producto es —lo dice la pantalla de alrededor— y esta no, porque el libro
 * mezcla los de todos. Traer el nombre del producto en cada linea es lo que hace
 * que la pantalla sirva para cuadrar sin abrir nada.
 */
export interface MovimientoDelLibro {
  readonly id: string;
  readonly tipo: string;
  readonly producto: string;
  readonly productoId: string;
  readonly unidadDeUso: string;
  readonly cantidad: number;
  readonly cantidadDespues: number;
  readonly motivo: string | null;
  readonly fechaOperativa: string;
  readonly ocurrioEn: string;
  readonly quien: string | null;
  readonly lote: string | null;
  readonly esEjemplo: boolean;
  readonly costeMilesimas?: number | null;
  /**
   * Lo de anular (3-oct, 0055). Una línea anulada sigue en el libro, tachada; la que
   * la anula también, y las dos dejan de contar. Opcional: una API sin desplegar no lo trae.
   */
  readonly anulado?: boolean;
  readonly esAnulacion?: boolean;
  readonly sePuedeAnular?: boolean;
  /** El cobro de Estook TPV que lo restó o lo devolvió (M20 · 1, 0149): se juntan por él. */
  readonly cobro?: string;
  /** Lo que valía, en céntimos, al coste de ese momento. Solo a quien ve dinero. */
  readonly valorCentimos?: number;
  /** Opcionales: una API sin desplegar no los trae (0203). */
  readonly categoria?: string | null;
  readonly miniatura?: string | null;
  readonly motivoDeMerma?: string;
}

export interface MisMovimientos {
  readonly movimientos: readonly MovimientoDelLibro[];
  readonly hayMas: boolean;
  readonly puedeVerPrecios: boolean;
  /** La fecha de hoy **en el local**, para poder escribir «hoy» sin mirar el reloj. */
  readonly hoy: string;
  /** Si la API entiende `sin_ventas` (0203). */
  readonly sabeApartarLasVentas?: true;
}

/** Lo que han restado las ventas, por producto (`ventas_del_almacen`, 0203). */
export interface VentasDelAlmacen {
  readonly desde: string;
  readonly hasta: string;
  readonly hoy: string;
  readonly puedeVerPrecios: boolean;
  /** Cuántos platos se cobraron, cada uno una vez aunque lleve varios productos. */
  readonly platos: number;
  readonly productos: readonly ProductoQueSeHaIdo[];
}

export interface ProductoQueSeHaIdo {
  readonly id: string;
  readonly nombre: string;
  readonly categoria: string | null;
  readonly miniatura: string | null;
  readonly unidadDeUso: string;
  readonly cantidad: number;
  readonly vendidos: number;
  readonly valorCentimos?: number | null;
  readonly platos: readonly {
    readonly platoId: string | null;
    readonly nombre: string;
    readonly miniatura: string | null;
    readonly cantidad: number;
    readonly vendidos: number;
  }[];
}

/**
 * Como se escribe una fecha operativa en pantalla: «hoy», «ayer» o el dia.
 *
 * Recibe la fecha del servidor y **la de hoy tambien del servidor**, por la misma
 * razon que `cuandoSeAgota`: aqui no se mira el reloj del navegador (regla 10).
 */
export function comoSeLeeElDia(fecha: string, hoy: string): string {
  if (fecha === hoy) return 'Hoy';

  const dia = new Date(`${fecha}T12:00:00Z`);
  const elDeHoy = new Date(`${hoy}T12:00:00Z`);
  // `trunc` y no `round`: la regla 9 prohibe redondear fuera de los motores de
  // dominio, y aqui no hace falta redondear nada. Las dos fechas se fijan al
  // mediodia a proposito —asi ningun cambio de hora mueve la cuenta— y la
  // diferencia sale exacta en dias.
  const diferencia = Math.trunc((elDeHoy.getTime() - dia.getTime()) / 86_400_000);

  if (diferencia === 1) return 'Ayer';
  if (diferencia > 1 && diferencia < 7) {
    return dia.toLocaleDateString('es-ES', { weekday: 'long' });
  }
  return dia.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
}

// ── La merma (M6½) ───────────────────────────────────────────────────────────

/**
 * Lo que devuelven `merma_de_hoy` y `mis_mermas`.
 *
 * Ojo con el dinero, como siempre: **llega opcional**. Un cocinero apunta mermas
 * y no ve lo que valen, porque el servidor no se lo envía.
 */
export interface DiaDeMerma {
  readonly fecha: string;
  readonly cuantas: number;
  readonly valorCentimos?: number | null;
}

export interface MermaDeHoy {
  readonly jornada: string;
  readonly deHoy: {
    readonly cuantas: number;
    readonly valorCentimos?: number | null;
    readonly loPeor: { readonly producto: string; readonly valorCentimos?: number | null } | null;
  };
  readonly dias: readonly DiaDeMerma[];
  readonly mediaCentimos?: number | null;
  readonly puedeVerPrecios: boolean;
  readonly puedeApuntar: boolean;
}

export interface LineaDeMerma {
  readonly id: string;
  readonly productoId: string;
  readonly producto: string;
  readonly unidadDeUso: string;
  readonly cuanto: number;
  readonly motivo: string;
  readonly partida: string;
  readonly detalle: string | null;
  readonly fechaOperativa: string;
  readonly ocurrioEn: string;
  readonly quien: string | null;
  readonly categoria: string | null;
  readonly valorCentimos?: number | null;
  /** La foto de lo que se tiró, si se hizo (M8 · 0079): un enlace que caduca. */
  readonly foto?: string | null;
  /** La foto del producto, en miniatura (0084). */
  readonly miniatura?: string | null;
}

export interface TotalPorPartida {
  readonly partida: string;
  readonly cuantas: number;
  readonly valorCentimos?: number | null;
}

export interface MisMermas {
  readonly mermas: readonly LineaDeMerma[];
  readonly hayMas: boolean;
  readonly desde: string;
  readonly hasta: string;
  readonly jornada: string;
  readonly porPartida: readonly TotalPorPartida[];
  readonly porMotivo: readonly {
    readonly motivo: string;
    readonly cuantas: number;
    readonly valorCentimos?: number | null;
  }[];
  readonly porProducto: readonly {
    readonly productoId: string;
    readonly producto: string;
    readonly cuantas: number;
    readonly valorCentimos?: number | null;
  }[];
  readonly cuantasEnTotal: number;
  readonly valorTotalCentimos?: number | null;
  readonly puedeVerPrecios: boolean;
  readonly puedeApuntar: boolean;
}

/** «12 de septiembre», para una fecha operativa suelta. */
export function comoSeLeeLaFecha(fecha: string): string {
  return new Date(`${fecha}T12:00:00Z`).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
  });
}

/** «Congelado el 3 oct · aguanta hasta el 3 ene»: lo que se dice de un lote congelado. */
export function comoEstaCongelado(el: string, aguantaHasta: string | null): string {
  return aguantaHasta === null
    ? `Congelado el ${comoSeLeeLaFecha(el)}`
    : `Congelado el ${comoSeLeeLaFecha(el)} · aguanta hasta el ${comoSeLeeLaFecha(aguantaHasta)}`;
}

/** Lo justo para elegir qué se ha ido: sin un precio. Es de `productos_para_merma`. */
export interface ProductoParaMerma {
  readonly id: string;
  readonly nombre: string;
  readonly unidadDeUso: string;
  readonly cantidad: number;
  /** Su foto en miniatura al buscar (0084). */
  readonly miniatura?: string | null;
}

export interface ProductosParaMerma {
  readonly productos: readonly ProductoParaMerma[];
}

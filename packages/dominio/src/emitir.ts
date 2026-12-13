import { centimos, enEuros, entreFactor, porFraccion } from './dinero.ts';
import { desglosar } from './fiscal/desglose.ts';
import type { DeUnMenu } from './fiscal/iva-de-cada-linea.ts';
import type { Regimen } from './fiscal/vocabulario.ts';
import type { FechaOperativa } from './tiempo.ts';

/**
 * **Emitir un documento fiscal** (T6 · 2 · 1, decisión 0136; Anexo 4.4 a 4.11).
 *
 * Lo que no depende de la red ni de la base: el número, lo que se le manda a Verifacti, cómo
 * está un documento según lo que se le ha ido añadiendo y lo que dice Hacienda en llano. El
 * motor (`servidor/facturacion/emitir.ts`) lo usa, y la pantalla también: no pueden decir
 * cosas distintas.
 *
 * Los campos de Verifacti salen de su especificación OpenAPI (`verifactu.min.yaml`, leída
 * entera el 6-nov-2026): **ninguno se inventa** (Plan, regla 7).
 */

/** Los que hace T6 · 2. R2 y R3 no se programan (Anexo 4.5). */
export type TipoDeDocumento = 'F2' | 'F1' | 'F3' | 'R1' | 'R4' | 'R5';

/** Lo que es cada uno, dicho en una palabra para la lista. */
export const NOMBRE_DEL_DOCUMENTO: Readonly<Record<TipoDeDocumento, string>> = {
  F2: 'Ticket',
  F1: 'Factura',
  F3: 'Factura de un ticket',
  R1: 'Devolución',
  R4: 'Corrección de datos',
  R5: 'Devolución',
};

/**
 * **El límite de la factura simplificada: 3.000 €, IVA incluido**, para hostelería y lo que
 * se consume en el acto (RD 1619/2012, art. 4.2.e; Anexo 4.6). Por encima, factura completa.
 */
export const LIMITE_DEL_TICKET = centimos(300_000);

/** Hacienda admite doce líneas de desglose como mucho (Verifacti, `lineas.maxItems`). */
export const LINEAS_DE_DESGLOSE = 12;

/** Lo que tarda Verifacti en contestar antes de dar el envío por perdido y preguntar. */
export const ESPERA_DE_VERIFACTI_MS = 8_000;

/** Un registro que lleva más de esto «Pendiente» se pregunta solo (Anexo 4.10, prueba 17). */
export const PENDIENTE_DEMASIADO_MS = 60 * 60 * 1000;

/** Lo que espera el trabajo antes de terminar un documento que se quedó a medias (4.9, paso 7). */
export const A_MEDIAS_DESDE_MS = 2 * 60 * 1000;

/** Pasado esto sin saber nada de Hacienda, se dice arriba de la lista: lo normal es un minuto. */
export const TARDA_DEMASIADO_MS = 24 * 60 * 60 * 1000;

// ── El número ─────────────────────────────────────────────────────────────────────

/** El número, con seis cifras: 37 → «000037». Hacienda lo recibe como texto. */
export function numeroEnTexto(numero: number): string {
  if (!Number.isInteger(numero) || numero < 1) throw new Error(`«${numero}» no es un número.`);
  return String(numero).padStart(6, '0');
}

/** Cómo se lee entero, y cómo lo ve Hacienda: la serie y el número juntos. */
export function elNumeroEntero(serie: string, numero: number): string {
  return `${serie}${numeroEnTexto(numero)}`;
}

// ── Lo que se vende ───────────────────────────────────────────────────────────────

/** Una línea del documento: lo que se vendió, con el impuesto dentro, como en la carta. */
export interface LineaVendida {
  readonly nombre: string;
  readonly cantidad: number;
  /** Lo que se cobra por todas, en céntimos y con el impuesto dentro. */
  readonly importe: number;
  readonly regimen: Regimen;
  /** En fracción: 0,10 es el 10 %. */
  readonly tipo: number;
  /**
   * **El precio de carta, si llevó descuento** (0173): `importe` ya es lo que paga el cliente (lo que
   * va a Hacienda); este, lo que sale en el papel antes de la línea «Descuento».
   */
  readonly sinDescuento?: number | undefined;
  /**
   * **La letra de su tipo** (0185, 1 · 2): solo en los tickets con más de un tipo (lo de llevar). Se
   * guarda con el documento, así una copia sale con la misma.
   */
  readonly letra?: string | undefined;
  /** **La parte de un menú repartido para llevar** (0185, 1 · 2): el menú va arriba en el papel. */
  readonly menu?: DeUnMenu | undefined;
}

/** Una línea de desglose, por impuesto y tipo: lo que va a Hacienda (Anexo 4.9). */
export interface LineaDeDesglose {
  readonly regimen: Regimen;
  readonly tipo: number;
  readonly base: number;
  readonly cuota: number;
  readonly total: number;
}

export interface ElDesglose {
  readonly lineas: readonly LineaDeDesglose[];
  readonly base: number;
  readonly cuota: number;
  readonly total: number;
}

/**
 * El desglose de lo vendido: **una línea por impuesto y tipo**, no por plato, con el
 * impuesto calculado sobre el total de cada grupo y la suma cuadrando al céntimo con lo que
 * paga el cliente (el motor fiscal de M2, `desglosar`).
 */
export function elDesglose(lineas: readonly LineaVendida[]): ElDesglose {
  const d = desglosar(
    lineas.map((l) => ({ importe: centimos(l.importe), regimen: l.regimen, tipo: l.tipo })),
    'impuesto_incluido',
  );
  return {
    lineas: d.grupos.map((g) => ({
      regimen: g.regimen,
      tipo: g.tipo,
      base: g.base,
      cuota: g.cuota,
      total: g.total,
    })),
    base: d.base,
    cuota: d.cuota,
    total: d.total,
  };
}

export type PorQueNoSeEmite =
  'sin_lineas' | 'demasiadas_lineas' | 'pasa_del_limite' | 'otro_impuesto';

/**
 * Lo que se mira antes de numerar (Anexo 4.9, paso 2): que haya algo, que el desglose quepa
 * en doce líneas, que un ticket no pase de 3.000 € y que **cada línea lleve el impuesto del
 * local** (un local canario emite con IGIC y no con IVA, y al revés: prueba 22).
 */
export function porQueNoSeEmite(
  tipo: TipoDeDocumento,
  lineas: readonly LineaVendida[],
  regimenDelLocal: Regimen,
): PorQueNoSeEmite | null {
  if (lineas.length === 0) return 'sin_lineas';
  if (lineas.some((l) => l.regimen !== regimenDelLocal)) return 'otro_impuesto';
  const d = elDesglose(lineas);
  if (d.lineas.length > LINEAS_DE_DESGLOSE) return 'demasiadas_lineas';
  if ((tipo === 'F2' || tipo === 'R5') && Math.abs(d.total) > LIMITE_DEL_TICKET) {
    return 'pasa_del_limite';
  }
  return null;
}

export const POR_QUE_NO_SE_EMITE: Readonly<Record<PorQueNoSeEmite, string>> = {
  sin_lineas: 'No hay nada que cobrar.',
  demasiadas_lineas: 'Lleva más de doce tipos de impuesto distintos: Hacienda no lo admite.',
  pasa_del_limite:
    'Pasa de 3.000 €: hay que hacer una factura completa, con los datos del cliente.',
  otro_impuesto: 'Lleva un impuesto que no es el del local (IVA en Canarias, o IGIC fuera).',
};

// ── Lo que se le manda a Verifacti ────────────────────────────────────────────────

/** «2026-11-06» → «06-11-2026», que es como lo quiere Verifacti. */
export function fechaParaVerifacti(fecha: FechaOperativa): string {
  const [ano, mes, dia] = fecha.split('-');
  return `${dia ?? ''}-${mes ?? ''}-${ano ?? ''}`;
}

/** Céntimos → «12.34» o «-5.00»: punto decimal y dos decimales, siempre en euros (4.9). */
export function importeParaVerifacti(importe: number): string {
  const signo = importe < 0 ? '-' : '';
  // Céntimos enteros (regla 9): no hay nada que redondear.
  const absoluto = Math.abs(centimos(importe));
  return `${signo}${String(Math.floor(absoluto / 100))}.${String(absoluto % 100).padStart(2, '0')}`;
}

/** 0,10 → «10»; 0,075 → «7.5». */
export function tipoParaVerifacti(tipo: number): string {
  return String(Number((tipo * 100).toFixed(2)));
}

/** El impuesto, como lo cuenta Hacienda: 01 IVA, 02 IPSI, 03 IGIC. */
export const CLAVE_DEL_IMPUESTO: Readonly<Record<Regimen, string>> = {
  iva: '01',
  ipsi: '02',
  igic: '03',
};

/** Quién recibe una factura (RD 1619/2012, art. 6.1; lo investigado, A18). */
export type ClaseDeCliente = 'empresa' | 'particular' | 'de_fuera';

/** El destinatario, congelado en el documento: lo que sale impreso. */
export interface ElDestinatario {
  readonly clase: ClaseDeCliente;
  readonly nombre: string;
  /** El NIF, el número de IVA o el pasaporte, sin espacios y en mayúsculas. */
  readonly identificador: string;
  /** De fuera: 02, su IVA en el censo europeo; 03, su pasaporte (Verifacti, `id_otro`). */
  readonly id_tipo: '02' | '03' | null;
  readonly codigo_pais: string | null;
  /** No va a Verifacti, que no tiene ese campo: va en el papel, como pide el art. 6.1.e. */
  readonly domicilio: string;
}

/** Un ticket que sustituye una factura F3, con la fecha con la que Verifacti lo registró. */
export interface DocumentoSustituido {
  readonly serie: string;
  readonly numero: number;
  readonly fechaExpedicion: FechaOperativa;
}

/**
 * **Lo que rectifica una rectificativa** (Anexo 4.5; Verifacti, `tipo_rectificativa`). Una devolución
 * va por diferencias (`I`): lo devuelto, en negativo. Corregir los datos, por sustitución (`S`): el
 * documento entero otra vez, más lo que había antes, que Verifacti solo admite con `S`.
 */
export interface LoQueRectifica {
  readonly tipo: 'I' | 'S';
  readonly facturas: readonly DocumentoSustituido[];
  readonly importe?: { readonly base: number; readonly cuota: number } | undefined;
}

/** Lo que guarda el documento de sí mismo al prepararse: no cambia nunca más. */
export interface DocumentoParaEmitir {
  readonly tipo: TipoDeDocumento;
  /** «T-IKA-2026-». */
  readonly serie: string;
  readonly numero: number;
  /** La fecha de la operación, en la del local. */
  readonly fechaOperacion: FechaOperativa;
  readonly descripcion: string;
  readonly desglose: ElDesglose;
  /** F1 y F3 lo llevan; un ticket, nunca (Verifacti, `destinatario_no_aplica`). */
  readonly destinatario?: ElDestinatario | null | undefined;
  /** Los tickets que sustituye una F3. */
  readonly sustituidas?: readonly DocumentoSustituido[] | undefined;
  /** Lo que rectifica una R1, R4 o R5. */
  readonly rectifica?: LoQueRectifica | undefined;
}

export interface CuerpoParaVerifacti {
  readonly serie: string;
  readonly numero: string;
  readonly fecha_expedicion: string;
  readonly fecha_operacion?: string;
  readonly tipo_factura: TipoDeDocumento;
  readonly descripcion: string;
  readonly lineas: readonly {
    readonly base_imponible: string;
    readonly tipo_impositivo: string;
    readonly cuota_repercutida: string;
    readonly impuesto?: string;
  }[];
  readonly importe_total: string;
  readonly incidencia?: 'S';
  readonly nombre?: string;
  readonly nif?: string;
  readonly id_otro?: {
    readonly codigo_pais: string;
    readonly id_type: '02' | '03';
    readonly id: string;
  };
  readonly facturas_sustituidas?: readonly {
    readonly serie: string;
    readonly numero: string;
    readonly fecha_expedicion: string;
  }[];
  readonly tipo_rectificativa?: 'I' | 'S';
  readonly facturas_rectificadas?: readonly {
    readonly serie: string;
    readonly numero: string;
    readonly fecha_expedicion: string;
  }[];
  readonly importe_rectificativa?: {
    readonly base_rectificada: string;
    readonly cuota_rectificada: string;
  };
}

/**
 * **El cuerpo de `POST /verifactu/create`**: un ticket (F2) sin destinatario; una factura (F1 y
 * F3) con su nombre y su NIF, o su `id_otro` si es de fuera; y una F3 con los tickets que sustituye.
 *
 * La fecha de expedición **es la del día en que se manda** (Verifacti: «debe ser la fecha
 * actual»), y la de la operación solo va si es otra: un documento que se manda al día
 * siguiente, al volver la conexión, lleva las dos y la incidencia (Anexo 4.11). El IVA es el
 * impuesto de fábrica, así que solo se dice cuando es otro.
 */
export function elCuerpoParaVerifacti(
  doc: DocumentoParaEmitir,
  envio: { readonly fechaExpedicion: FechaOperativa; readonly incidencia: boolean },
): CuerpoParaVerifacti {
  return {
    serie: doc.serie,
    numero: numeroEnTexto(doc.numero),
    fecha_expedicion: fechaParaVerifacti(envio.fechaExpedicion),
    ...(doc.fechaOperacion === envio.fechaExpedicion
      ? {}
      : { fecha_operacion: fechaParaVerifacti(doc.fechaOperacion) }),
    tipo_factura: doc.tipo,
    descripcion: doc.descripcion.slice(0, 500),
    lineas: doc.desglose.lineas.map((l) => ({
      ...(l.regimen === 'iva' ? {} : { impuesto: CLAVE_DEL_IMPUESTO[l.regimen] }),
      base_imponible: importeParaVerifacti(l.base),
      tipo_impositivo: tipoParaVerifacti(l.tipo),
      cuota_repercutida: importeParaVerifacti(l.cuota),
    })),
    importe_total: importeParaVerifacti(doc.desglose.total),
    ...(envio.incidencia ? { incidencia: 'S' as const } : {}),
    ...elDestinatarioParaVerifacti(doc.destinatario ?? null),
    ...(doc.sustituidas === undefined || doc.sustituidas.length === 0
      ? {}
      : {
          facturas_sustituidas: doc.sustituidas.map((t) => ({
            serie: t.serie,
            numero: numeroEnTexto(t.numero),
            fecha_expedicion: fechaParaVerifacti(t.fechaExpedicion),
          })),
        }),
    ...(doc.rectifica === undefined
      ? {}
      : {
          tipo_rectificativa: doc.rectifica.tipo,
          facturas_rectificadas: doc.rectifica.facturas.map((t) => ({
            serie: t.serie,
            numero: numeroEnTexto(t.numero),
            fecha_expedicion: fechaParaVerifacti(t.fechaExpedicion),
          })),
          // Verifacti lo exige con `S` y lo rechaza con `I`.
          ...(doc.rectifica.tipo === 'S' && doc.rectifica.importe !== undefined
            ? {
                importe_rectificativa: {
                  base_rectificada: importeParaVerifacti(doc.rectifica.importe.base),
                  cuota_rectificada: importeParaVerifacti(doc.rectifica.importe.cuota),
                },
              }
            : {}),
        }),
  };
}

function elDestinatarioParaVerifacti(d: ElDestinatario | null): Partial<CuerpoParaVerifacti> {
  if (d === null) return {};
  if (d.clase === 'de_fuera' && d.id_tipo !== null && d.codigo_pais !== null) {
    return {
      nombre: d.nombre,
      id_otro: { codigo_pais: d.codigo_pais, id_type: d.id_tipo, id: d.identificador },
    };
  }
  return { nombre: d.nombre, nif: d.identificador };
}

// ── Cómo está ─────────────────────────────────────────────────────────────────────

/**
 * Lo que se le va añadiendo a un documento, que **nunca cambia** (Anexo 7.6): cada envío y cada
 * estado que llega de Hacienda, con su hora. De ahí sale cómo está; no se guarda en ningún sitio.
 */
export type ApunteDelDocumento =
  | {
      readonly que: 'envio';
      readonly en: string;
      /** Lo que pasó con la llamada (4.9, paso 6). */
      readonly resultado: 'aceptado' | 'rechazado_por_datos' | 'en_curso' | 'sin_respuesta';
    }
  | {
      readonly que: 'registro';
      readonly en: string;
      /** El estado de Verifacti, tal cual: «Pendiente», «Correcto»… */
      readonly estado: string;
    };

export type EstadoDelDocumento =
  /** Numerado, sin mandar todavía. */
  | 'preparado'
  /** Mandado, sin respuesta: el trabajo lo termina. */
  | 'enviando'
  /** Verifacti lo aceptó y lo tiene en su cola: el QR ya vale. */
  | 'pendiente'
  | 'correcto'
  | 'aceptado_con_errores'
  /** Hacienda lo rechazó: **su número queda usado** y se corrige con otro documento. */
  | 'rechazado'
  /** Verifacti no lo aceptó por los datos: no llegó a Hacienda. */
  | 'rechazado_por_datos'
  /** Anulado ante Hacienda (T6 · 2 · 2). */
  | 'anulado'
  /** Sin envío (T6 · 3, 0158): la caja del local ya lo ha firmado. Está emitido y vale. */
  | 'firmado';

const DE_VERIFACTI: Readonly<Record<string, EstadoDelDocumento>> = {
  pendiente: 'pendiente',
  correcto: 'correcto',
  'aceptado con errores': 'aceptado_con_errores',
  incorrecto: 'rechazado',
  'no registrado': 'rechazado',
  'factura inexistente': 'rechazado',
  anulado: 'anulado',
  // Hacienda tenía ya ese número con esa fecha: es este mismo (4.10), no se hace nada.
  duplicado: 'correcto',
  // Un fallo de Hacienda que Verifacti reintenta solo.
  'error servidor aeat': 'pendiente',
  // Sin envío (0158): lo apunta la base al llegar la firma de la caja. No es de Verifacti.
  firmado: 'firmado',
};

const DEL_DUPLICADO: Readonly<Record<string, string>> = {
  correcto: 'Correcto',
  correcta: 'Correcto',
  aceptadoconerrores: 'Aceptado con errores',
  aceptadaconerrores: 'Aceptado con errores',
  anulado: 'Anulado',
  anulada: 'Anulado',
  incorrecto: 'Incorrecto',
};

/**
 * **«Duplicado» dice que Hacienda ya tiene ese número, y `estado_registro_duplicado` cómo lo tiene**
 * (su especificación). Sin mirarlo, uno anulado o con errores se daría por correcto (0140). Un valor
 * que no se conoce se queda en «Duplicado»: Verifacti no da una lista cerrada.
 */
export function elEstadoConSuDuplicado(estado: string, duplicado: string | null): string {
  if (estado.trim().toLowerCase() !== 'duplicado' || duplicado === null) return estado;
  return DEL_DUPLICADO[duplicado.replace(/\s+/g, '').toLowerCase()] ?? estado;
}

/** Un estado de Verifacti, al nuestro. Uno que no se conoce, «pendiente»: se volverá a mirar. */
export function elEstadoDeVerifacti(estado: string): EstadoDelDocumento {
  return DE_VERIFACTI[estado.trim().toLowerCase()] ?? 'pendiente';
}

/** Cómo está un documento, por lo último que se le añadió (Anexo 7.6). */
export function elEstadoDelDocumento(apuntes: readonly ApunteDelDocumento[]): EstadoDelDocumento {
  const ordenados = [...apuntes].sort((a, b) => a.en.localeCompare(b.en));
  let estado: EstadoDelDocumento = 'preparado';
  for (const a of ordenados) {
    if (a.que === 'registro') {
      estado = elEstadoDeVerifacti(a.estado);
      continue;
    }
    // Un envío no deshace lo que ya sabe Hacienda: llega antes que sus registros.
    if (a.resultado === 'aceptado') {
      if (estado === 'preparado' || estado === 'enviando') estado = 'pendiente';
    } else if (a.resultado === 'rechazado_por_datos') {
      estado = 'rechazado_por_datos';
    } else if (estado === 'preparado') {
      estado = 'enviando';
    }
  }
  return estado;
}

/** Si al documento todavía le queda algo que hacer por su cuenta. */
export function faltaAlgo(estado: EstadoDelDocumento): boolean {
  return estado === 'preparado' || estado === 'enviando' || estado === 'pendiente';
}

/** Si lo que pasa con él es para que alguien haga algo (arriba de la lista, 4.10). */
export function hayQueHacerAlgo(estado: EstadoDelDocumento): boolean {
  return (
    estado === 'rechazado' || estado === 'aceptado_con_errores' || estado === 'rechazado_por_datos'
  );
}

/**
 * **Si se le puede dar a alguien** (0138): lo que Hacienda no tiene no se reimprime ni se manda por
 * correo, porque su QR no llevaría a ningún sitio. Se puede seguir mirando y descargando.
 */
export function sePuedeEntregar(estado: EstadoDelDocumento | 'fuera_sii'): boolean {
  return estado !== 'rechazado' && estado !== 'rechazado_por_datos' && estado !== 'anulado';
}

/** La chapa de la lista, como en la maqueta aprobada (0125). */
export const LA_CHAPA: Readonly<
  Record<
    EstadoDelDocumento,
    { readonly texto: string; readonly tono: 'bien' | 'info' | 'mal' | 'atencion' }
  >
> = {
  preparado: { texto: 'Enviando', tono: 'info' },
  enviando: { texto: 'Enviando', tono: 'info' },
  pendiente: { texto: 'En Hacienda', tono: 'info' },
  correcto: { texto: 'Correcto', tono: 'bien' },
  aceptado_con_errores: { texto: 'Aceptado con errores', tono: 'atencion' },
  rechazado: { texto: 'Rechazado', tono: 'mal' },
  rechazado_por_datos: { texto: 'No se ha emitido', tono: 'mal' },
  anulado: { texto: 'Anulado', tono: 'atencion' },
  firmado: { texto: 'Firmado', tono: 'bien' },
};

/**
 * **La chapa con la forma de facturar** (0158): sin envío, lo que aún no ha firmado la caja no se
 * está «enviando» a nadie, está **esperando a la caja** (maqueta de T6 · 3, apartado 4).
 */
export function laChapaSegunComoFactura(
  estado: EstadoDelDocumento,
  modalidad: 'verifactu' | 'fuera_sii' | 'sin_envio',
): (typeof LA_CHAPA)[EstadoDelDocumento] {
  if (modalidad === 'sin_envio' && (estado === 'preparado' || estado === 'enviando')) {
    return { texto: 'Esperando a la caja', tono: 'info' };
  }
  return LA_CHAPA[estado];
}

// ── Lo que dice Hacienda, en llano ────────────────────────────────────────────────

export interface LoQueDiceEnLlano {
  /** Qué ha pasado, en una frase. */
  readonly que: string;
  /** Qué hacer, en otra. */
  readonly hacer: string;
}

/**
 * Lo que dice Hacienda (o Verifacti), traducido a lo que significa y a qué hacer (Anexo
 * 4.10). **El original no se toca nunca**: todo se corrige con otro documento, y el número
 * de un documento rechazado queda usado.
 */
export function loQueDiceEnLlano(
  estado: EstadoDelDocumento,
  mensaje: string | null,
): LoQueDiceEnLlano | null {
  const dice = mensaje === null || mensaje.trim() === '' ? '' : ` Dice: «${mensaje.trim()}».`;
  switch (estado) {
    case 'rechazado':
      return {
        que: `Hacienda lo ha rechazado.${dice}`,
        hacer: 'Hay que corregirlo con otro documento. Este no se borra: su número queda usado.',
      };
    case 'aceptado_con_errores':
      return {
        que: `Hacienda lo ha aceptado, pero señala un error.${dice}`,
        hacer: 'Mira el dato que dice y corrígelo con otro documento si hace falta.',
      };
    case 'rechazado_por_datos':
      return {
        que: `Verifacti no lo ha mandado a Hacienda por los datos.${dice}`,
        hacer:
          'No ha llegado a Hacienda. Corrige el dato que dice y vuelve a hacerlo; su número queda usado.',
      };
    default:
      return null;
  }
}

/** Lo que lleva más de un día sin que Hacienda diga nada: no hay que hacer nada, pero se dice. */
export const LO_QUE_TARDA: LoQueDiceEnLlano = {
  que: 'Hacienda lleva más de un día sin contestar a este documento.',
  hacer: 'Estook sigue preguntando solo. Si mañana sigue igual, escríbenos y lo miramos.',
};

// ── La factura ────────────────────────────────────────────────────────────────────

/**
 * **Lo que lleva cada línea de una factura completa** (RD 1619/2012, art. 6.1.f, g): el precio
 * unitario sin impuesto, el tipo y su base. Lo vendido viene con el impuesto dentro, como la carta.
 *
 * **Las bases de las líneas suman la base del desglose**, que es la que va a Hacienda (0138): el
 * impuesto se calcula sobre el total de cada grupo, y sacar la base línea a línea puede diferir en
 * algún céntimo. Una factura no puede enseñar dos sumas distintas: lo que sobra va a su línea mayor.
 */
export interface LineaDeLaFactura {
  readonly nombre: string;
  readonly cantidad: number;
  /** «31,82», en euros. Con más decimales solo si hacen falta para no falsear el precio. */
  readonly precioSinImpuesto: string;
  /** «10 %». */
  readonly tipo: string;
  /** La base de la línea, en céntimos. */
  readonly base: number;
}

export function lineasDeLaFactura(lineas: readonly LineaVendida[]): LineaDeLaFactura[] {
  const bases = lineas.map((l): number => entreFactor(centimos(l.importe), 1 + l.tipo));
  if (lineas.length > 0) {
    for (const grupo of elDesglose(lineas).lineas) {
      const suyas = lineas.flatMap((l, i) =>
        l.regimen === grupo.regimen && l.tipo === grupo.tipo ? [i] : [],
      );
      const sobra = grupo.base - suyas.reduce((s, i) => s + (bases[i] ?? 0), 0);
      const mayor = suyas.reduce(
        (m, i) => (Math.abs(bases[i] ?? 0) > Math.abs(bases[m] ?? 0) ? i : m),
        suyas[0] ?? 0,
      );
      bases[mayor] = (bases[mayor] ?? 0) + sobra;
    }
  }
  return lineas.map((l, i) => {
    const base = bases[i] ?? 0;
    const unidad = base / 100 / l.cantidad;
    const conDos = unidad.toFixed(2);
    const exacto = Math.abs(Number(conDos) * l.cantidad * 100 - base) < 0.5;
    return {
      // El plato de un menú repartido (0185, 1 · 2) dice de qué menú es: la factura no lleva letras.
      nombre: l.menu === undefined ? l.nombre : `${l.menu.nombre} · ${l.nombre}`,
      cantidad: l.cantidad,
      precioSinImpuesto: (exacto ? conDos : unidad.toFixed(4)).replace('.', ','),
      tipo: `${String(Number((l.tipo * 100).toFixed(2))).replace('.', ',')} %`,
      base,
    };
  });
}

/**
 * La factura de varios tickets no lleva letras ni menús repartidos (0185, 1 · 2): cada plato de un
 * menú lleva el nombre del menú delante y se junta con los iguales.
 */
function sinLetraNiMenu({ letra: _, menu, ...l }: LineaVendida): LineaVendida {
  return menu === undefined ? l : { ...l, nombre: `${menu.nombre} · ${l.nombre}` };
}

/**
 * **Juntar lo de varios tickets**: los platos iguales, al mismo precio y tipo, en una sola línea,
 * para que un mes de comidas quepa en una página. El total no cambia.
 */
export function juntarLasLineas(lineas: readonly LineaVendida[]): LineaVendida[] {
  const juntas = new Map<string, LineaVendida>();
  for (const l of lineas.map(sinLetraNiMenu)) {
    const clave = `${l.nombre}|${String(l.importe / l.cantidad)}|${l.regimen}|${String(l.tipo)}`;
    const ya = juntas.get(clave);
    juntas.set(
      clave,
      ya === undefined
        ? l
        : { ...ya, cantidad: ya.cantidad + l.cantidad, importe: ya.importe + l.importe },
    );
  }
  return [...juntas.values()];
}

/**
 * **El plazo de una factura a una empresa o un profesional**: antes del día 16 del mes siguiente
 * al de la operación (RD 1619/2012, art. 11; lo investigado, A21). Nulo si no hay que avisar: un
 * particular, o una operación de este mismo mes.
 */
export function elPlazoDeLaFactura(
  fechaOperacion: FechaOperativa,
  hoy: FechaOperativa,
  clase: ClaseDeCliente,
): { readonly hasta: FechaOperativa; readonly pasado: boolean } | null {
  if (clase === 'particular') return null;
  if (fechaOperacion.slice(0, 7) === hoy.slice(0, 7)) return null;
  const [ano = 0, mes = 1] = fechaOperacion.split('-').map(Number);
  const siguiente = mes === 12 ? { a: ano + 1, m: 1 } : { a: ano, m: mes + 1 };
  const hasta =
    `${String(siguiente.a)}-${String(siguiente.m).padStart(2, '0')}-15` as FechaOperativa;
  return { hasta, pasado: hoy > hasta };
}

export type PorQueNoSeCanjea =
  | 'ya_tiene_factura'
  | 'no_es_un_ticket'
  | 'sin_registrar'
  | 'no_vale'
  | 'tiene_devolucion'
  | 'se_esta_anulando';

/** Si un documento se puede juntar en una factura (Anexo 5.3, prueba 11), y por qué no. */
export function porQueNoSeCanjea(
  tipo: TipoDeDocumento,
  estado: EstadoDelDocumento | 'fuera_sii',
  tieneFactura: boolean,
  /** Con una devolución, el importe ya no sería el suyo (Anexo 5.3). */
  tieneDevolucion = false,
  anulando = false,
): PorQueNoSeCanjea | null {
  if (tipo !== 'F2') return 'no_es_un_ticket';
  if (tieneFactura) return 'ya_tiene_factura';
  if (tieneDevolucion) return 'tiene_devolucion';
  if (anulando) return 'se_esta_anulando';
  if (estado === 'preparado' || estado === 'enviando') return 'sin_registrar';
  if (estado === 'rechazado' || estado === 'rechazado_por_datos' || estado === 'anulado') {
    return 'no_vale';
  }
  return null;
}

export const POR_QUE_NO_SE_CANJEA: Readonly<Record<PorQueNoSeCanjea, string>> = {
  ya_tiene_factura: 'ya tiene factura',
  no_es_un_ticket: 'no es un ticket',
  sin_registrar: 'todavía se está enviando',
  no_vale: 'Hacienda no lo tiene',
  tiene_devolucion: 'tiene una devolución',
  se_esta_anulando: 'se está anulando',
};

// ── Devolver (Anexo 5.4; maqueta de T6 · 2 · 2, 5) ───────────────────────────────

export type MotivoDeDevolucion = 'mal_hecho' | 'de_mas' | 'no_lo_quiso' | 'otro';

export const MOTIVO_DE_DEVOLUCION: Readonly<Record<MotivoDeDevolucion, string>> = {
  mal_hecho: 'Mal hecho',
  de_mas: 'Se cobró de más',
  no_lo_quiso: 'No lo quiso',
  otro: 'Otro',
};

/** Lo que una devolución saca de una línea. Con cantidad 0 si solo es dinero («se cobró de más»). */
export interface LoDevueltoDeUnaLinea {
  readonly linea: number;
  readonly cantidad: number;
  readonly importe: number;
}

/** Lo que queda de una línea, después de lo que ya se ha devuelto. */
export interface LoQueQuedaDeUnaLinea extends LineaVendida {
  readonly indice: number;
}

export function loQueQuedaDeCadaLinea(
  lineas: readonly LineaVendida[],
  devuelto: readonly LoDevueltoDeUnaLinea[],
): LoQueQuedaDeUnaLinea[] {
  return lineas.map((l, indice) => {
    const suyo = devuelto.filter((d) => d.linea === indice);
    return {
      ...l,
      indice,
      cantidad: l.cantidad - suyo.reduce((s, d) => s + d.cantidad, 0),
      importe: l.importe - suyo.reduce((s, d) => s + d.importe, 0),
    };
  });
}

/**
 * **Lo que vale una parte de lo que queda**: una de dos raciones. Se reparte sobre lo que queda y
 * no sobre el precio de una: si lo último se devuelve entero, sale exacto y no sobra ningún céntimo.
 */
export function loQueValeUnaParte(queda: LoQueQuedaDeUnaLinea, cantidad: number): number {
  if (cantidad >= queda.cantidad) return queda.importe;
  return porFraccion(centimos(queda.importe), cantidad / queda.cantidad);
}

export type LoQueSePideDevolver =
  | { readonly que: 'todo' }
  | {
      readonly que: 'partes';
      readonly partes: readonly { readonly linea: number; readonly cantidad: number }[];
    }
  | { readonly que: 'de_mas'; readonly linea: number; readonly importe: number };

export type LaDevolucion =
  | {
      /** Las líneas de la rectificativa: lo devuelto, en negativo. */
      readonly lineas: readonly LineaVendida[];
      readonly apuntes: readonly LoDevueltoDeUnaLinea[];
      /** Lo que se le devuelve, en positivo. */
      readonly total: number;
    }
  | { readonly porque: string };

/**
 * **Qué lleva una devolución**, sin base ni red: la pantalla enseña lo mismo que emite la API. Lo
 * vuelve a mirar la base con el candado del documento, porque otro aparato pudo devolver a la vez.
 *
 * Las líneas en negativo de una factura (su señal ya descontada) solo salen con «Todo»: devolver una
 * parte no devuelve la señal, y lo que se devuelve no pasa nunca de lo que queda del documento.
 */
export function laDevolucion(
  queda: readonly LoQueQuedaDeUnaLinea[],
  pedida: LoQueSePideDevolver,
): LaDevolucion {
  const delTodo = queda.reduce((s, l) => s + l.importe, 0);
  const apuntes: LoDevueltoDeUnaLinea[] = [];
  const lineas: LineaVendida[] = [];
  const sacar = (l: LoQueQuedaDeUnaLinea, cantidad: number, importe: number, nombre = l.nombre) => {
    apuntes.push({ linea: l.indice, cantidad, importe });
    lineas.push({
      // La parte de un menú repartido (0185, 1 · 2) dice de qué menú es: sola no se sabe.
      nombre: l.menu === undefined ? nombre : `${l.menu.nombre} · ${nombre}`,
      cantidad: Math.max(cantidad, 1),
      importe: -importe,
      regimen: l.regimen,
      tipo: l.tipo,
      ...(l.letra === undefined ? {} : { letra: l.letra }),
    });
  };
  if (pedida.que === 'todo') {
    for (const l of queda) if (l.importe !== 0) sacar(l, l.cantidad, l.importe);
  } else if (pedida.que === 'de_mas') {
    const l = queda[pedida.linea];
    if (l === undefined || l.importe <= 0) return { porque: 'De esa línea no queda nada.' };
    if (!Number.isInteger(pedida.importe) || pedida.importe < 1) {
      return { porque: 'Di cuánto se cobró de más.' };
    }
    if (pedida.importe > l.importe) {
      return { porque: 'Es más de lo que queda por devolver de esa línea.' };
    }
    sacar(l, 0, pedida.importe, `${l.nombre} (se cobró de más)`);
  } else {
    for (const p of pedida.partes) {
      const l = queda[p.linea];
      if (l === undefined || l.importe <= 0 || l.cantidad <= 0) {
        return { porque: 'De esa línea no queda nada.' };
      }
      if (!Number.isInteger(p.cantidad) || p.cantidad < 1 || p.cantidad > l.cantidad) {
        return { porque: 'Es más de lo que queda por devolver de esa línea.' };
      }
      sacar(l, p.cantidad, loQueValeUnaParte(l, p.cantidad));
    }
  }
  const total = apuntes.reduce((s, a) => s + a.importe, 0);
  if (apuntes.length === 0 || total <= 0) return { porque: 'No hay nada que devolver.' };
  if (total > delTodo) {
    return { porque: 'Es más de lo que queda de este documento: ya descontó una señal.' };
  }
  // Con las letras del ticket solo si lo devuelto lleva más de un tipo, como el ticket (0185, 1 · 2).
  const conLetras = new Set(lineas.map((l) => l.tipo)).size > 1;
  return {
    lineas: conLetras ? lineas : lineas.map(({ letra: _, ...l }) => l),
    apuntes,
    total,
  };
}

/** Lo que queda de un documento, como líneas: lo que recoge una corrección de sus datos. */
export function lasLineasQueQuedan(queda: readonly LoQueQuedaDeUnaLinea[]): LineaVendida[] {
  return queda
    .filter((l) => l.importe !== 0)
    .map(({ nombre, cantidad, importe, regimen, tipo, letra, menu }) => ({
      nombre,
      cantidad: Math.max(cantidad, 1),
      importe,
      regimen,
      tipo,
      // Corregir los datos rehace el mismo ticket: con sus letras y su menú (0185, 1 · 2).
      ...(letra === undefined ? {} : { letra }),
      ...(menu === undefined ? {} : { menu }),
    }));
}

// ── Anular (Anexo 4.5) ────────────────────────────────────────────────────────────

/** Lo que queda de una anulación: `no_salio` deja el documento como estaba, que sigue valiendo. */
export type ComoQuedaLaAnulacion = 'sigue' | 'anulada' | 'no_salio';

const DE_LA_ANULACION: Readonly<Record<string, ComoQuedaLaAnulacion>> = {
  anulado: 'anulada',
  correcto: 'anulada',
  pendiente: 'sigue',
  'error servidor aeat': 'sigue',
  incorrecto: 'no_salio',
  'no registrado': 'no_salio',
  'factura inexistente': 'no_salio',
  duplicado: 'no_salio',
  'aceptado con errores': 'no_salio',
};

/**
 * **Lo que dice Hacienda de un registro de anulación**, que es otro que el de su alta (su uuid, su
 * estado). Lo que no se conoce, `sigue`: se vuelve a preguntar, como con el alta (0138).
 */
export function comoQuedaLaAnulacion(estado: string): ComoQuedaLaAnulacion {
  return DE_LA_ANULACION[estado.trim().toLowerCase()] ?? 'sigue';
}

// ── La señal (Ley del IVA, art. 75.Dos; lo investigado, A22) ──────────────────────

/** Lo que resta la final por cada señal: **en su mismo tipo de impuesto**, con lo que le queda. */
export function lasLineasDeLaSenal(queda: readonly LoQueQuedaDeUnaLinea[]): LineaVendida[] {
  return queda
    .filter((l) => l.importe !== 0)
    .map(({ importe, regimen, tipo }) => ({
      nombre: 'Señal ya facturada',
      cantidad: 1,
      importe: -importe,
      regimen,
      tipo,
    }));
}

/**
 * **Si la señal es mayor que la comida**, por cada tipo de impuesto: Estook lo dice antes de emitir
 * (maqueta de T6 · 2 · 2, 4), y nunca sale una factura con un tipo en negativo. Nulo si cabe.
 */
export function porQueNoCabeLaSenal(lineas: readonly LineaVendida[]): string | null {
  const porTipo = new Map<number, number>();
  for (const l of lineas) porTipo.set(l.tipo, (porTipo.get(l.tipo) ?? 0) + l.importe);
  for (const [tipo, suma] of porTipo) {
    if (suma < 0) {
      const texto = String(Number((tipo * 100).toFixed(2))).replace('.', ',');
      return `La señal es mayor que lo que se factura al ${texto} %: añade la comida antes.`;
    }
  }
  return null;
}

// ── Para la pantalla ──────────────────────────────────────────────────────────────

/** «12,30 €», con el signo de menos de verdad si es negativo. */
export function importeDelDocumento(importe: number): string {
  const texto = `${enEuros(centimos(Math.abs(importe)))} €`;
  return importe < 0 ? `−${texto}` : texto;
}

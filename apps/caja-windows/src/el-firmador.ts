import {
  ElFicheroNoVale,
  abrirElFichero,
  diasQueLeQuedan,
  laPreguntaOcsp,
  leerCertificado,
  leerLaRespuestaOcsp,
  loQueNoCuadra,
  type LoQueNoCuadra,
} from '@estook/certificado';
import {
  antesDelSiguiente,
  deBase64,
  aBase64,
  elRegistroDeAlta,
  elRegistroDeAnulacion,
  elQrSinEnvio,
  elRegistroDeEvento,
  elTicketDeLaCaja,
  fechaHoraConHuso,
  firmarRegistro,
  importeParaVerifacti,
  laHoraDesviadaEnTexto,
  laHoraQueVale,
  laSerieSinInternet,
  leerRegistro,
  tocaElResumen,
  TIPOS_DE_EVENTO,
  type ClaveDeFirma,
  type CodigoDeEvento,
  type DatosDelEvento,
  type DocumentoParaEmitir,
  type ElFirmante,
  type ElImpuestoDelLocal,
  type ElSistemaInformatico,
  type ElTicketDeLaCaja,
  type FechaOperativa,
  type LineaDelTicket,
  type LineaVendida,
  type RegistroNombrado,
  type TipoDeEvento,
} from '@estook/dominio';

/**
 * **El firmador de la caja** (T6 · 3, decisión 0158): la caja para Windows es la que firma los
 * registros de «sin envío» de su local, con el certificado del restaurante.
 *
 *   · **El certificado se queda aquí**: se abre una vez con su contraseña (que no se guarda) y su
 *     clave se guarda en el disco de la caja cifrada con la cuenta de Windows (DPAPI). Nunca sube.
 *   · **Firma en orden** lo que Estook le dice que espera (altas y anulaciones), encadenado a lo
 *     anterior; **primero lo guarda en su disco** y luego manda la copia. El registro no existe
 *     hasta que está firmado (aclaraciones de la AEAT, punto 5).
 *   · **Antes de cada uno mira el anterior** (Orden HAC/1177/2024, art. 7.i) y **la hora** contra la
 *     de Estook (art. 7.f): lo que no cuadra se apunta como evento, sin parar.
 *   · **Lleva el registro de eventos** (art. 9): empieza y acaba «sin envío», la comprobación al
 *     arrancar, las anomalías, un resumen cada 6 horas y al apagarse, y las exportaciones.
 *   · **Contesta a Hacienda** si pide los registros (art. 18), con el certificado, y **descarga** un
 *     periodo entero (art. 8.2).
 *   · **Sin internet, firma el ticket en el momento** (0159): lo numera en su serie («T-LUR-C-2027-»),
 *     lo encadena detrás de lo último que firmó y lo sube con su documento al volver. Lo que firma
 *     con internet y lo de sin internet van **uno detrás de otro**, nunca a la vez: es una cadena.
 *
 * Lo que toca el disco, la red y la hora llega de fuera (`ManosDelFirmador`), para probarlo entero.
 * Todo lo fiscal es el motor de `@estook/dominio`, el mismo que usará Estook TPV para Android.
 */

// ── Lo que habla con Estook ───────────────────────────────────────────────────────

interface PorFirmar {
  readonly clase: 'alta' | 'anulacion';
  readonly documentoId: string;
  readonly anulacionId: string | null;
  readonly documento: DocumentoParaEmitir;
  readonly numSerie: string;
  readonly fechaDelAlta: string | null;
}

export interface LoQueTieneQueHacer {
  readonly activa: boolean;
  readonly empresa: {
    readonly nif: string;
    readonly nombre: string;
    readonly entorno: 'pruebas' | 'real';
    readonly zonaHoraria: string;
  } | null;
  readonly productor: { readonly nombre: string; readonly nif: string } | null;
  readonly sistema: { readonly nombre: string; readonly id: string; readonly version: string };
  readonly multiplesOT: boolean;
  readonly caja: { readonly numeroInstalacion: string } | null;
  /**
   * **Para firmar sin internet** (0159): el prefijo de los tickets del local y el último número de
   * cada serie de la caja que ya tiene Estook. Una API de antes no lo dice: sin él, justificante.
   */
  readonly sinInternet?: {
    readonly prefijo: string;
    readonly ultimos: Readonly<Record<string, number>>;
  } | null;
  readonly porFirmar: readonly PorFirmar[];
  readonly peticiones: readonly {
    readonly id: string;
    readonly clase: 'requerimiento' | 'descarga';
    readonly referencia: string | null;
    readonly desde: string;
    readonly hasta: string;
  }[];
  readonly horaDeEstook: string;
}

type Respuesta<T> =
  | { readonly ok: true; readonly datos: T }
  | { readonly ok: false; readonly error: { readonly codigo: string } };

export interface ManosDelFirmador {
  /** A Estook con la llave de la caja ya puesta. */
  readonly ejecutar: <T>(nombre: string, entrada: Record<string, unknown>) => Promise<Respuesta<T>>;
  /** Pregunta OCSP por POST; devuelve la respuesta en bruto. */
  readonly ocsp: (direccion: string, pregunta: Uint8Array) => Promise<Uint8Array>;
  /** Descarga un fichero pequeño (el certificado del emisor, si no venía). */
  readonly descargar: (direccion: string) => Promise<Uint8Array>;
  /** Manda un SOAP a Hacienda con el certificado (TLS mutuo) y devuelve lo que contesta. */
  readonly aHacienda: (
    direccion: string,
    soap: string,
    clavePkcs8: Uint8Array,
    certificado: Uint8Array,
  ) => Promise<string>;
  readonly guardar: (texto: string) => void;
  readonly leer: () => string | null;
  readonly ahora: () => number;
}

// ── Lo que guarda en su disco ─────────────────────────────────────────────────────

interface ElCertificadoGuardado {
  readonly pkcs8: string;
  readonly der: string;
  readonly cadena: readonly string[];
  readonly nif: string;
  readonly nombre: string;
  readonly emisor: string;
  readonly numeroDeSerie: string;
  readonly desde: string;
  readonly hasta: string;
  readonly ocsp: string | null;
  readonly certificadoDelEmisor: string | null;
}

interface ElUltimo {
  readonly orden: number;
  readonly huella: string;
  readonly numSerie: string;
  readonly fechaExpedicion: string;
  readonly generadoEn: string;
  readonly xml: string;
}

/** Lo que sube con un ticket firmado sin internet: Estook aún no tiene su documento. */
interface ElDocumentoSinInternet {
  readonly justificante: string;
  readonly documento: DocumentoParaEmitir;
  readonly lineas: readonly LineaVendida[];
  readonly donde: string | null;
}

interface UnaFirmaPorSubir {
  /** Nulo si se firmó sin internet: el documento sube con ella (`sinInternet`). */
  readonly documentoId: string | null;
  readonly anulacionId: string | null;
  readonly clase: 'alta' | 'anulacion';
  readonly orden: number;
  readonly xml: string;
  readonly huella: string;
  readonly huellaAnterior: string | null;
  readonly generadoEn: string;
  readonly sinInternet?: ElDocumentoSinInternet;
}

interface UnEventoPorSubir {
  readonly orden: number;
  readonly tipo: CodigoDeEvento;
  readonly xml: string;
  readonly huella: string;
  readonly huellaAnterior: string | null;
  readonly generadoEn: string;
  readonly resumen: string;
}

interface LoQueLlevaDesdeElResumen {
  readonly tipos: Readonly<Record<string, number>>;
  readonly altas: number;
  readonly anulaciones: number;
  readonly cuotas: number;
  readonly importes: number;
  readonly primero: RegistroNombrado | null;
  readonly ultimo: RegistroNombrado | null;
}

interface LoGuardado {
  readonly certificado: ElCertificadoGuardado | null;
  readonly instalacion: string | null;
  readonly cadena: ElUltimo | null;
  readonly eventos: {
    readonly orden: number;
    readonly tipo: CodigoDeEvento;
    readonly huella: string;
    readonly generadoEn: string;
  } | null;
  readonly firmasPorSubir: readonly UnaFirmaPorSubir[];
  readonly eventosPorSubir: readonly UnEventoPorSubir[];
  readonly ultimoResumen: string | null;
  readonly activa: boolean;
  readonly revocacion: { readonly estado: string; readonly en: string } | null;
  readonly desdeElResumen: LoQueLlevaDesdeElResumen;
  /** Lo último que se supo de la empresa: para firmar el resumen al apagar sin red. */
  readonly ultimoContexto: Contexto | null;
  /** El prefijo de los tickets del local, para la serie de sin internet (0159). */
  readonly prefijo: string | null;
  /** El último número de cada serie de sin internet: lo firmado aquí y lo que dice Estook. */
  readonly numeros: Readonly<Record<string, number>>;
}

interface Contexto {
  readonly sistema: ElSistemaInformatico;
  readonly obligado: { readonly nif: string; readonly nombre: string };
  readonly zonaHoraria: string;
  readonly entorno: 'pruebas' | 'real';
}

const NADA_DESDE_EL_RESUMEN: LoQueLlevaDesdeElResumen = {
  tipos: {},
  altas: 0,
  anulaciones: 0,
  cuotas: 0,
  importes: 0,
  primero: null,
  ultimo: null,
};

const VACIO: LoGuardado = {
  certificado: null,
  instalacion: null,
  cadena: null,
  eventos: null,
  firmasPorSubir: [],
  eventosPorSubir: [],
  ultimoResumen: null,
  activa: false,
  revocacion: null,
  desdeElResumen: NADA_DESDE_EL_RESUMEN,
  ultimoContexto: null,
  prefijo: null,
  numeros: {},
};

/** Lo que se le enseña a quien pone el certificado (apartado 2 de la maqueta). */
export type ResultadoDePonerlo =
  | {
      readonly ok: true;
      readonly datos: {
        readonly numeroInstalacion: string;
        readonly nif: string;
        readonly nombre: string;
        readonly emisor: string;
        readonly numeroDeSerie: string;
        readonly desde: string;
        readonly hasta: string;
      };
      readonly revocacion: 'bueno' | 'sin_preguntar';
    }
  | {
      readonly ok: false;
      readonly porque: 'contrasena' | 'no_se_lee' | 'no_vale' | 'revocado';
      readonly problemas: readonly LoQueNoCuadra[];
    };

export interface ComoVaElFirmador {
  readonly conCertificado: boolean;
  readonly nombre: string | null;
  readonly emisor: string | null;
  readonly hasta: string | null;
  readonly diasQueQuedan: number | null;
  readonly caducado: boolean;
  readonly revocacion: { readonly estado: string; readonly en: string } | null;
  readonly instalacion: string | null;
  readonly activa: boolean;
  readonly porSubir: number;
  readonly firmados: number;
  /** Si sin internet sale el ticket firmado (0159); si no, el justificante. */
  readonly firmaSinInternet: boolean;
}

/** Lo que necesita la caja para firmar un cobro sin internet (0159). */
export interface CobroParaFirmar {
  readonly justificante: string;
  readonly lineas: readonly LineaDelTicket[];
  readonly totalCentimos: number;
  readonly impuesto: ElImpuestoDelLocal;
  readonly donde: string | null;
}

/** El ticket firmado sin internet, para su papel. */
export interface TicketFirmadoSinInternet {
  readonly ticket: ElTicketDeLaCaja;
  /** «T-LUR-C-2027-000012». */
  readonly numero: string;
  readonly qr: string;
}

/** Lo que va a la cadena: un alta o una anulación, con su documento si es de sin internet. */
type LoQueSeFirma =
  | {
      readonly clase: 'alta';
      readonly documento: DocumentoParaEmitir;
      readonly documentoId: string | null;
      readonly sinInternet?: ElDocumentoSinInternet;
    }
  | {
      readonly clase: 'anulacion';
      readonly documentoId: string;
      readonly anulacionId: string | null;
      readonly numSerie: string;
      readonly fechaDelAlta: string;
    };

const PRUEBAS_DE_HACIENDA =
  'https://prewww1.aeat.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/RequerimientoSOAP';
const HACIENDA =
  'https://www1.agenciatributaria.gob.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/RequerimientoSOAP';
/** La AEAT admite hasta mil registros en cada envío (SuministroLR.xsd). */
const POR_ENVIO = 1000;
/** Se pregunta si el certificado está revocado una vez al día. */
const REVOCACION_CADA_MS = 24 * 60 * 60 * 1000;

/** «20261130180500»: cuándo se instaló, como recomienda la AEAT (punto 4). */
export function unNumeroDeInstalacion(instante: Date, zonaHoraria: string): string {
  return fechaHoraConHuso(instante, zonaHoraria).slice(0, 19).replace(/\D/g, '');
}

export class ElFirmador {
  private guardado: LoGuardado;
  private clave: ClaveDeFirma | null = null;
  private trabajando: Promise<void> | null = null;
  private desfaseConEstookMs: number | null = null;
  private arrancoEn: number;
  /** Lo que toca las cadenas va de uno en uno: con internet y sin él, nunca a la vez. */
  private candado: Promise<unknown> = Promise.resolve();

  constructor(private readonly manos: ManosDelFirmador) {
    this.guardado = this.leerLoGuardado();
    this.arrancoEn = manos.ahora();
  }

  private leerLoGuardado(): LoGuardado {
    try {
      const texto = this.manos.leer();
      if (texto === null) return VACIO;
      return { ...VACIO, ...(JSON.parse(texto) as Partial<LoGuardado>) };
    } catch {
      return VACIO;
    }
  }

  private guardar(): void {
    this.manos.guardar(JSON.stringify(this.guardado));
  }

  private cambiar(c: Partial<LoGuardado>): void {
    this.guardado = { ...this.guardado, ...c };
    this.guardar();
  }

  /**
   * **Uno detrás de otro**: firmar y apuntar eventos lee lo último de la cadena, escribe y guarda.
   * Si un cobro sin internet llegara mientras se firma lo de Estook, los dos se engancharían al
   * mismo anterior. Dentro no se espera a la red: solo cálculo y el disco.
   */
  private enOrden<T>(hacer: () => Promise<T>): Promise<T> {
    const r = this.candado.then(hacer, hacer);
    this.candado = r.catch(() => undefined);
    return r;
  }

  // ── El certificado ──────────────────────────────────────────────────────────────

  /**
   * **Poner el certificado** (apartado 2 de la maqueta): se abre con su contraseña, se mira de quién
   * es, si es cualificado, si está en vigor y, preguntando al emisor, si está revocado. Si vale, la
   * clave se guarda cifrada en el disco; la contraseña no se guarda. Lo demás (decirlo a Estook) lo
   * hace la pantalla, con la sesión de quien lleva la facturación.
   */
  async ponerElCertificado(
    fichero: Uint8Array,
    contrasena: string,
    nifDeLaEmpresa: string,
    zonaHoraria: string,
  ): Promise<ResultadoDePonerlo> {
    let abierto;
    try {
      abierto = abrirElFichero(fichero, contrasena);
    } catch (e) {
      const porque =
        e instanceof ElFicheroNoVale && e.porque === 'contrasena' ? 'contrasena' : 'no_se_lee';
      return { ok: false, porque, problemas: [] };
    }
    const ahora = new Date(this.manos.ahora());
    const problemas = loQueNoCuadra(abierto.certificado, { nifDeLaEmpresa, ahora });
    if (problemas.length > 0) return { ok: false, porque: 'no_vale', problemas };

    const c = abierto.certificado;
    const revocacion = await this.preguntarLaRevocacion(
      c.der,
      abierto.cadena,
      c.ocsp,
      c.certificadoDelEmisor,
    );
    if (revocacion?.estado === 'revocado') return { ok: false, porque: 'revocado', problemas: [] };

    // Otra instalación solo si no la había: el número no se repite y la cadena sigue.
    const instalacion = this.guardado.instalacion ?? unNumeroDeInstalacion(ahora, zonaHoraria);
    this.clave = null;
    this.cambiar({
      instalacion,
      certificado: {
        pkcs8: aBase64(abierto.clavePkcs8),
        der: aBase64(c.der),
        cadena: abierto.cadena.map((d) => aBase64(d)),
        nif: c.nifDeLaEntidad ?? c.nifDeLaPersona ?? nifDeLaEmpresa,
        nombre: c.nombre,
        emisor: c.emisor,
        numeroDeSerie: c.numeroDeSerie,
        desde: c.desde.toISOString(),
        hasta: c.hasta.toISOString(),
        ocsp: c.ocsp,
        certificadoDelEmisor: c.certificadoDelEmisor,
      },
      revocacion:
        revocacion === null ? null : { estado: revocacion.estado, en: ahora.toISOString() },
    });
    return {
      ok: true,
      datos: {
        numeroInstalacion: instalacion,
        nif: c.nifDeLaEntidad ?? c.nifDeLaPersona ?? nifDeLaEmpresa,
        nombre: c.nombre,
        emisor: c.emisor,
        numeroDeSerie: c.numeroDeSerie,
        desde: c.desde.toISOString(),
        hasta: c.hasta.toISOString(),
      },
      revocacion: revocacion?.estado === 'bueno' ? 'bueno' : 'sin_preguntar',
    };
  }

  /** Pregunta al emisor por OCSP. Nulo si no se ha podido (sin internet, sin dirección). */
  private async preguntarLaRevocacion(
    der: Uint8Array,
    cadena: readonly Uint8Array[],
    ocsp: string | null,
    dondeEstaElEmisor: string | null,
  ): Promise<{ readonly estado: string } | null> {
    if (ocsp === null) return null;
    try {
      const leido = leerCertificado(der);
      let emisor = cadena.find((e) => {
        try {
          return leerCertificado(e).nombreDelEmisor !== '' && esElEmisor(leido.emisor, e);
        } catch {
          return false;
        }
      });
      if (emisor === undefined && dondeEstaElEmisor !== null) {
        emisor = await this.manos.descargar(dondeEstaElEmisor);
      }
      if (emisor === undefined) return null;
      const respuesta = await this.manos.ocsp(ocsp, laPreguntaOcsp(der, emisor));
      const dice = leerLaRespuestaOcsp(respuesta, {
        certificado: der,
        emisor,
        ahora: new Date(this.manos.ahora()),
      });
      return { estado: dice.estado };
    } catch {
      return null;
    }
  }

  comoVa(): ComoVaElFirmador {
    const c = this.guardado.certificado;
    const ahora = new Date(this.manos.ahora());
    const hasta = c === null ? null : new Date(c.hasta);
    return {
      conCertificado: c !== null,
      nombre: c?.nombre ?? null,
      emisor: c?.emisor ?? null,
      hasta: c?.hasta ?? null,
      diasQueQuedan: c === null ? null : diasQueLeQuedan(leerCertificado(deBase64(c.der)), ahora),
      caducado: hasta !== null && hasta.getTime() <= ahora.getTime(),
      revocacion: this.guardado.revocacion,
      instalacion: this.guardado.instalacion,
      activa: this.guardado.activa,
      porSubir: this.guardado.firmasPorSubir.length + this.guardado.eventosPorSubir.length,
      firmados: this.guardado.cadena?.orden ?? 0,
      firmaSinInternet: this.sePuedeFirmarSinInternet(ahora),
    };
  }

  /** Sin internet sale el ticket firmado si sin envío iba en marcha y el certificado vale. */
  private sePuedeFirmarSinInternet(ahora: Date): boolean {
    return (
      this.guardado.activa &&
      this.guardado.ultimoContexto !== null &&
      this.guardado.instalacion !== null &&
      this.guardado.prefijo !== null &&
      this.puedeFirmar(ahora)
    );
  }

  /** El certificado vale ahora: en vigor y no revocado la última vez que se preguntó. */
  private puedeFirmar(ahora: Date): boolean {
    const c = this.guardado.certificado;
    if (c === null) return false;
    if (this.guardado.revocacion?.estado === 'revocado') return false;
    return Date.parse(c.desde) <= ahora.getTime() && Date.parse(c.hasta) > ahora.getTime();
  }

  private async elFirmante(): Promise<ElFirmante> {
    const c = this.guardado.certificado;
    if (c === null) throw new Error('Sin certificado.');
    this.clave ??= await crypto.subtle.importKey(
      'pkcs8',
      deBase64(c.pkcs8),
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    return {
      clave: this.clave,
      certificado: deBase64(c.der),
      cadena: c.cadena.map((d) => deBase64(d)),
      emisor: c.emisor,
      numeroDeSerie: c.numeroDeSerie,
    };
  }

  // ── El trabajo de cada vuelta ───────────────────────────────────────────────────

  /** Una vuelta: pregunta a Estook qué hay y lo hace. Nunca dos a la vez. */
  trabajar(): Promise<void> {
    this.trabajando ??= this.unaVuelta().finally(() => {
      this.trabajando = null;
    });
    return this.trabajando;
  }

  private async unaVuelta(): Promise<void> {
    if (this.guardado.certificado === null) return;
    await this.subirLoPendiente();
    const llegado = await this.manos.ejecutar<LoQueTieneQueHacer>(
      'lo_que_tiene_que_hacer_la_caja',
      {},
    );
    if (!llegado.ok) return;
    const lo = llegado.datos;
    if (lo.empresa === null || lo.productor === null || this.guardado.instalacion === null) return;
    const contexto: Contexto = {
      sistema: {
        nombreRazon: lo.productor.nombre,
        nif: lo.productor.nif,
        nombreSistema: lo.sistema.nombre,
        id: lo.sistema.id,
        version: lo.sistema.version,
        numeroInstalacion: this.guardado.instalacion,
        multiplesOT: lo.multiplesOT,
      },
      obligado: { nif: lo.empresa.nif, nombre: lo.empresa.nombre },
      zonaHoraria: lo.empresa.zonaHoraria,
      entorno: lo.empresa.entorno,
    };
    this.cambiar({ ultimoContexto: contexto });
    // La serie de sin internet: el último número de cada una, lo de aquí o lo de Estook, el mayor.
    if (lo.sinInternet !== undefined) {
      const numeros: Record<string, number> = { ...this.guardado.numeros };
      for (const [serie, n] of Object.entries(lo.sinInternet?.ultimos ?? {})) {
        numeros[serie] = Math.max(numeros[serie] ?? 0, n);
      }
      this.cambiar({ prefijo: lo.sinInternet?.prefijo ?? null, numeros });
    }

    // La hora: la de Estook manda si la del ordenador se aparta más de un minuto (art. 7.f).
    const antes = this.desfaseConEstookMs;
    this.desfaseConEstookMs = this.manos.ahora() - Date.parse(lo.horaDeEstook);
    const hora = laHoraQueVale({
      delOrdenador: new Date(this.manos.ahora()),
      desfaseConEstookMs: this.desfaseConEstookMs,
    });
    if (hora.desviadaMs !== null && (antes === null || Math.abs(antes) <= 60_000)) {
      await this.apuntarElEvento(
        contexto,
        'otro',
        { que: 'ninguno' },
        laHoraDesviadaEnTexto(hora.desviadaMs),
      );
    }

    // Empieza y acaba «sin envío» (art. 9.1.a y b).
    if (lo.activa && !this.guardado.activa) {
      await this.apuntarElEvento(contexto, 'empieza_sin_envio', { que: 'ninguno' });
      this.cambiar({ activa: true });
    } else if (!lo.activa && this.guardado.activa) {
      await this.apuntarElEvento(contexto, 'acaba_sin_envio', { que: 'ninguno' });
      this.cambiar({ activa: false });
    }

    if (this.puedeFirmar(this.laHora())) {
      for (const p of lo.porFirmar) {
        await this.enOrden(() =>
          this.firmarEnLaCadena(
            contexto,
            p.clase === 'alta'
              ? { clase: 'alta', documento: p.documento, documentoId: p.documentoId }
              : {
                  clase: 'anulacion',
                  documentoId: p.documentoId,
                  anulacionId: p.anulacionId,
                  numSerie: p.numSerie,
                  fechaDelAlta: p.fechaDelAlta ?? '',
                },
          ),
        );
        if (!(await this.subirLoPendiente())) break;
      }
    }

    if (
      tocaElResumen({
        ultimoResumen:
          this.guardado.ultimoResumen === null ? null : new Date(this.guardado.ultimoResumen),
        arrancoEn: new Date(this.arrancoEn),
        ahora: this.laHora(),
      })
    ) {
      await this.elResumen(contexto);
    }

    for (const p of lo.peticiones) await this.atender(contexto, p);
    await this.mirarLaRevocacionSiToca();
    await this.subirLoPendiente();
  }

  /** La hora que vale ahora: la del ordenador, corregida si se aparta más de un minuto. */
  private laHora(): Date {
    return laHoraQueVale({
      delOrdenador: new Date(this.manos.ahora()),
      desfaseConEstookMs: this.desfaseConEstookMs,
    }).ahora;
  }

  /**
   * **Un cobro sin internet, firmado en el momento** (0159): el siguiente número de la serie de la
   * caja, su registro encadenado detrás de lo último, firmado y guardado en el disco **antes** de
   * imprimir. Nulo si no se puede (sin envío no iba en marcha, el certificado no vale, Estook aún no
   * le ha dicho su serie, o el cobro no se puede emitir tal cual): entonces sale el justificante.
   */
  firmarSinInternet(cobro: CobroParaFirmar): Promise<TicketFirmadoSinInternet | null> {
    return this.enOrden(async () => {
      const contexto = this.guardado.ultimoContexto;
      const prefijo = this.guardado.prefijo;
      const ahora = this.laHora();
      if (contexto === null || prefijo === null || !this.sePuedeFirmarSinInternet(ahora)) {
        return null;
      }
      const fecha = fechaHoraConHuso(ahora, contexto.zonaHoraria).slice(0, 10) as FechaOperativa;
      const serie = laSerieSinInternet(prefijo, fecha);
      const numero = (this.guardado.numeros[serie] ?? 0) + 1;
      const ticket = elTicketDeLaCaja({
        lineas: cobro.lineas,
        totalCentimos: cobro.totalCentimos,
        impuesto: cobro.impuesto,
        serie,
        numero,
        fecha,
      });
      if (ticket === null) return null;
      // El número se apunta en el mismo guardado del disco que lo firmado: nunca uno sin el otro.
      const firmado = await this.firmarEnLaCadena(
        contexto,
        {
          clase: 'alta',
          documento: ticket.documento,
          documentoId: null,
          sinInternet: {
            justificante: cobro.justificante,
            documento: ticket.documento,
            lineas: ticket.lineas,
            donde: cobro.donde,
          },
        },
        { numeros: { ...this.guardado.numeros, [serie]: numero } },
      );
      const leido = leerRegistro(firmado.xml);
      return {
        ticket,
        numero: leido.numSerie,
        qr: elQrSinEnvio({
          entorno: contexto.entorno,
          nif: leido.nif,
          numSerie: leido.numSerie,
          fechaExpedicion: leido.fechaExpedicion,
          importeTotal: leido.importeTotal,
        }),
      };
    });
  }

  /**
   * **Firma uno en la cadena**: mira el anterior, escribe, firma y lo guarda en el disco. Subirlo va
   * aparte, fuera del candado. Siempre dentro de `enOrden`.
   */
  private async firmarEnLaCadena(
    contexto: Contexto,
    p: LoQueSeFirma,
    /** Lo que se guarda a la vez que lo firmado (el número de sin internet). */
    conLoFirmado: Partial<LoGuardado> = {},
  ): Promise<UnaFirmaPorSubir> {
    const ahora = this.laHora();
    const anomalia = await antesDelSiguiente(this.guardado.cadena?.xml ?? null, ahora);
    if (anomalia !== null) {
      await this.apuntarYa(contexto, 'anomalia_en_registros', {
        que: 'anomalia_en_registros',
        tipo: anomalia.tipo,
        detalle: anomalia.detalle,
        registro: anomalia.registro,
      });
    }
    const generadoEn = fechaHoraConHuso(ahora, contexto.zonaHoraria);
    const anterior =
      this.guardado.cadena === null
        ? null
        : {
            nif: contexto.obligado.nif,
            numSerie: this.guardado.cadena.numSerie,
            fechaExpedicion: this.guardado.cadena.fechaExpedicion,
            huella: this.guardado.cadena.huella,
          };
    const escrito =
      p.clase === 'alta'
        ? await elRegistroDeAlta({
            emisor: contexto.obligado,
            documento: p.documento,
            fechaExpedicion: generadoEn.slice(0, 10) as FechaOperativa,
            anterior,
            sistema: contexto.sistema,
            generadoEn,
          })
        : await elRegistroDeAnulacion({
            emisor: contexto.obligado,
            numSerie: p.numSerie,
            fechaExpedicion: p.fechaDelAlta,
            anterior,
            sistema: contexto.sistema,
            generadoEn,
          });
    const orden = (this.guardado.cadena?.orden ?? 0) + 1;
    const xml = await firmarRegistro(escrito.xml, {
      firmante: await this.elFirmante(),
      cuando: generadoEn,
      id: `estook-${this.guardado.instalacion ?? 'caja'}-${String(orden)}`,
    });
    const porSubir: UnaFirmaPorSubir = {
      documentoId: p.documentoId,
      anulacionId: p.clase === 'anulacion' ? p.anulacionId : null,
      clase: p.clase,
      orden,
      xml,
      huella: escrito.huella,
      huellaAnterior: anterior?.huella ?? null,
      generadoEn,
      ...(p.clase === 'alta' && p.sinInternet !== undefined ? { sinInternet: p.sinInternet } : {}),
    };
    // Primero en el disco: si se va la luz o internet, ya está firmado y sube después.
    const r = this.guardado.desdeElResumen;
    const nombrado = {
      nif: contexto.obligado.nif,
      numSerie: escrito.numSerie,
      fechaExpedicion: escrito.fechaExpedicion,
      huella: escrito.huella,
    };
    const leido = leerRegistro(xml);
    this.cambiar({
      ...conLoFirmado,
      cadena: {
        orden,
        huella: escrito.huella,
        numSerie: escrito.numSerie,
        fechaExpedicion: escrito.fechaExpedicion,
        generadoEn,
        xml,
      },
      firmasPorSubir: [...this.guardado.firmasPorSubir, porSubir],
      desdeElResumen: {
        ...r,
        altas: r.altas + (p.clase === 'alta' ? 1 : 0),
        anulaciones: r.anulaciones + (p.clase === 'anulacion' ? 1 : 0),
        cuotas: r.cuotas + (p.clase === 'alta' ? centimos(leido.cuotaTotal) : 0),
        importes: r.importes + (p.clase === 'alta' ? centimos(leido.importeTotal) : 0),
        primero: r.primero ?? nombrado,
        ultimo: nombrado,
      },
    });
    return porSubir;
  }

  /** Sube lo firmado y los eventos que esperan, en orden. Para en el primero que no entra. */
  private async subirLoPendiente(): Promise<boolean> {
    for (const f of this.guardado.firmasPorSubir) {
      const firma = {
        orden: f.orden,
        xml: f.xml,
        huella: f.huella,
        huellaAnterior: f.huellaAnterior,
        generadoEn: f.generadoEn,
      };
      // Lo firmado sin internet sube con su documento: Estook lo guarda con el número de la caja.
      const r =
        f.sinInternet !== undefined
          ? await this.manos.ejecutar<{ guardado: boolean }>('guardar_lo_firmado_sin_internet', {
              ...firma,
              justificante: f.sinInternet.justificante,
              serie: f.sinInternet.documento.serie,
              numero: f.sinInternet.documento.numero,
              fecha: f.sinInternet.documento.fechaOperacion,
              lineas: f.sinInternet.lineas,
              donde: f.sinInternet.donde,
            })
          : f.documentoId === null
            ? null
            : await this.manos.ejecutar<{ guardado: boolean }>('guardar_lo_firmado', {
                ...firma,
                documentoId: f.documentoId,
                ...(f.anulacionId === null ? {} : { anulacionId: f.anulacionId }),
                clase: f.clase,
              });
      if (r === null || !r.ok) return false;
      this.cambiar({
        firmasPorSubir: this.guardado.firmasPorSubir.filter((x) => x.orden !== f.orden),
      });
    }
    if (this.guardado.eventosPorSubir.length > 0) {
      const r = await this.manos.ejecutar<{ guardados: number }>('guardar_los_eventos', {
        eventos: this.guardado.eventosPorSubir.slice(0, 50),
      });
      if (r.ok) {
        const subidos = new Set(this.guardado.eventosPorSubir.slice(0, 50).map((e) => e.orden));
        this.cambiar({
          eventosPorSubir: this.guardado.eventosPorSubir.filter((e) => !subidos.has(e.orden)),
        });
      }
    }
    return true;
  }

  // ── Los eventos ─────────────────────────────────────────────────────────────────

  /** Apunta un evento, en orden con todo lo que toca las cadenas. */
  private apuntarElEvento(
    contexto: Contexto,
    tipo: TipoDeEvento,
    datos: DatosDelEvento,
    otros?: string,
  ): Promise<void> {
    return this.enOrden(() => this.apuntarYa(contexto, tipo, datos, otros));
  }

  /** Apunta un evento ya dentro de `enOrden`. */
  private async apuntarYa(
    contexto: Contexto,
    tipo: TipoDeEvento,
    datos: DatosDelEvento,
    otros?: string,
  ): Promise<void> {
    if (this.guardado.certificado === null) return;
    const generadoEn = fechaHoraConHuso(this.laHora(), contexto.zonaHoraria);
    const anterior = this.guardado.eventos;
    const evento = await elRegistroDeEvento({
      sistema: contexto.sistema,
      obligado: contexto.obligado,
      tipo,
      datos,
      otros,
      anterior:
        anterior === null
          ? null
          : { tipo: anterior.tipo, generadoEn: anterior.generadoEn, huella: anterior.huella },
      generadoEn,
    });
    const orden = (anterior?.orden ?? 0) + 1;
    const xml = await firmarRegistro(evento.xml, {
      firmante: await this.elFirmante(),
      cuando: generadoEn,
      id: `estook-evento-${this.guardado.instalacion ?? 'caja'}-${String(orden)}`,
    });
    const r = this.guardado.desdeElResumen;
    this.cambiar({
      eventos: { orden, tipo: evento.codigo, huella: evento.huella, generadoEn },
      eventosPorSubir: [
        ...this.guardado.eventosPorSubir,
        {
          orden,
          tipo: evento.codigo,
          xml,
          huella: evento.huella,
          huellaAnterior: anterior?.huella ?? null,
          generadoEn,
          resumen: elResumenEnTexto(tipo, datos, otros),
        },
      ],
      desdeElResumen:
        tipo === 'resumen'
          ? NADA_DESDE_EL_RESUMEN
          : { ...r, tipos: { ...r.tipos, [evento.codigo]: (r.tipos[evento.codigo] ?? 0) + 1 } },
      ...(tipo === 'resumen' ? { ultimoResumen: new Date(this.manos.ahora()).toISOString() } : {}),
    });
  }

  private async elResumen(contexto: Contexto): Promise<void> {
    const r = this.guardado.desdeElResumen;
    await this.apuntarElEvento(contexto, 'resumen', {
      que: 'resumen',
      cuantosPorTipo: Object.entries(r.tipos).map(([tipo, cuantos]) => ({
        tipo: tipo as CodigoDeEvento,
        cuantos,
      })),
      primero: r.primero,
      ultimo: r.ultimo,
      altas: r.altas,
      sumaCuotas: importeParaVerifacti(r.cuotas),
      sumaImportes: importeParaVerifacti(r.importes),
      anulaciones: r.anulaciones,
    });
  }

  /**
   * **Al arrancar** se comprueba lo último firmado (que su huella sale igual y su hora no va por
   * delante) y se apunta la comprobación (evento 03); lo que no cuadra, como anomalía (04).
   */
  async alArrancar(): Promise<void> {
    const contexto = this.guardado.ultimoContexto;
    if (contexto === null || this.guardado.certificado === null) return;
    const anomalia = await antesDelSiguiente(this.guardado.cadena?.xml ?? null, this.laHora());
    const cuantos = this.guardado.cadena === null ? 0 : 1;
    await this.apuntarElEvento(contexto, 'busca_anomalias_en_registros', {
      que: 'busqueda_en_registros',
      huellas: cuantos,
      firmas: 0,
      cadena: cuantos,
      fechas: cuantos,
    });
    if (anomalia !== null) {
      await this.apuntarElEvento(contexto, 'anomalia_en_registros', {
        que: 'anomalia_en_registros',
        tipo: anomalia.tipo,
        detalle: anomalia.detalle,
        registro: anomalia.registro,
      });
    }
  }

  /** **Antes de apagarse**, el resumen (art. 9.2). Sube cuando haya red. */
  async alApagar(): Promise<void> {
    const contexto = this.guardado.ultimoContexto;
    if (contexto === null || this.guardado.certificado === null) return;
    await this.elResumen(contexto);
    await this.subirLoPendiente().catch(() => false);
  }

  private async mirarLaRevocacionSiToca(): Promise<void> {
    const c = this.guardado.certificado;
    if (c === null) return;
    const ultima = this.guardado.revocacion === null ? 0 : Date.parse(this.guardado.revocacion.en);
    if (this.manos.ahora() - ultima < REVOCACION_CADA_MS) return;
    const dice = await this.preguntarLaRevocacion(
      deBase64(c.der),
      c.cadena.map((d) => deBase64(d)),
      c.ocsp,
      c.certificadoDelEmisor,
    );
    if (dice === null) return;
    this.cambiar({
      revocacion: { estado: dice.estado, en: new Date(this.manos.ahora()).toISOString() },
    });
    await this.manos.ejecutar('apuntar_la_revocacion', {
      estado:
        dice.estado === 'bueno' || dice.estado === 'revocado' || dice.estado === 'desconocido'
          ? dice.estado
          : 'no_vale',
    });
  }

  // ── Lo que pide Estook: contestar a Hacienda o descargar ───────────────────────

  private async atender(
    contexto: Contexto,
    p: LoQueTieneQueHacer['peticiones'][number],
  ): Promise<void> {
    const firmas = await this.manos.ejecutar<{ firmas: readonly { clase: string; xml: string }[] }>(
      'las_firmas_del_periodo',
      { desde: p.desde, hasta: p.hasta },
    );
    if (!firmas.ok) return;
    const registros = firmas.datos.firmas;
    if (p.clase === 'descarga') {
      const contenido = laDescarga(
        registros.map((f) => f.xml),
        p.desde,
        p.hasta,
      );
      if (registros.length > 0) {
        const primero = leerRegistro(registros[0]?.xml ?? '');
        const ultimo = leerRegistro(registros[registros.length - 1]?.xml ?? '');
        const altas = registros.filter((f) => f.clase === 'alta').map((f) => leerRegistro(f.xml));
        await this.apuntarElEvento(contexto, 'exporta_registros', {
          que: 'exportacion',
          desde: `${p.desde}T00:00:00${fechaHoraConHuso(new Date(`${p.desde}T12:00:00Z`), contexto.zonaHoraria).slice(19)}`,
          hasta: `${p.hasta}T23:59:59${fechaHoraConHuso(new Date(`${p.hasta}T12:00:00Z`), contexto.zonaHoraria).slice(19)}`,
          primero: {
            nif: primero.nif,
            numSerie: primero.numSerie,
            fechaExpedicion: primero.fechaExpedicion,
            huella: primero.huella,
          },
          ultimo: {
            nif: ultimo.nif,
            numSerie: ultimo.numSerie,
            fechaExpedicion: ultimo.fechaExpedicion,
            huella: ultimo.huella,
          },
          altas: altas.length,
          sumaCuotas: importeParaVerifacti(altas.reduce((s, a) => s + centimos(a.cuotaTotal), 0)),
          sumaImportes: importeParaVerifacti(
            altas.reduce((s, a) => s + centimos(a.importeTotal), 0),
          ),
          anulaciones: registros.length - altas.length,
        });
      }
      await this.manos.ejecutar('contestar_a_la_peticion', {
        peticionId: p.id,
        resultado: 'descargado',
        registros: registros.length,
        contenido,
      });
      return;
    }
    // El requerimiento: tal cual se firmaron, de mil en mil, con «FinRequerimiento» en el último.
    const c = this.guardado.certificado;
    if (c === null || p.referencia === null) return;
    let mandados = 0;
    let rechazado: string | null = null;
    let respuestas = '';
    const tandas = Math.max(1, Math.ceil(registros.length / POR_ENVIO));
    try {
      for (let i = 0; i < tandas; i += 1) {
        const tanda = registros.slice(i * POR_ENVIO, (i + 1) * POR_ENVIO);
        const soap = elSoapDelRequerimiento({
          obligado: contexto.obligado,
          referencia: p.referencia,
          fin: i === tandas - 1,
          registros: tanda.map((f) => f.xml),
        });
        const respuesta = await this.manos.aHacienda(
          contexto.entorno === 'real' ? HACIENDA : PRUEBAS_DE_HACIENDA,
          soap,
          deBase64(c.pkcs8),
          deBase64(c.der),
        );
        respuestas += respuesta;
        const estado = /<(?:\w+:)?EstadoEnvio>([^<]*)</.exec(respuesta)?.[1] ?? '';
        if (estado === 'Correcto' || estado === 'ParcialmenteCorrecto') mandados += tanda.length;
        else
          rechazado =
            estado === ''
              ? 'Hacienda no ha contestado como se esperaba.'
              : `Hacienda dice: ${estado}`;
      }
    } catch (e) {
      await this.manos.ejecutar('contestar_a_la_peticion', {
        peticionId: p.id,
        resultado: 'fallo',
        registros: mandados,
        mensaje:
          e instanceof Error ? e.message.slice(0, 900) : 'No se ha podido llegar a Hacienda.',
      });
      return;
    }
    await this.manos.ejecutar('contestar_a_la_peticion', {
      peticionId: p.id,
      resultado: rechazado === null ? 'mandado' : 'rechazado',
      registros: mandados,
      contenido: respuestas.slice(0, 19_000_000),
      ...(rechazado === null ? {} : { mensaje: rechazado }),
    });
  }
}

// ── Ayudas ──────────────────────────────────────────────────────────────────────────

/** «17.10» → 1710. Los importes de los registros van siempre con punto y dos decimales. */
function centimos(texto: string): number {
  const m = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(texto.trim());
  if (m === null) return 0;
  const euros = Number(m[2] ?? '0');
  const cent = Number((m[3] ?? '0').padEnd(2, '0'));
  return (m[1] === '-' ? -1 : 1) * (euros * 100 + cent);
}

/** Si un certificado es el emisor de otro, por su nombre como RFC 4514. */
function esElEmisor(nombreDelEmisor: string, candidato: Uint8Array): boolean {
  try {
    const c = leerCertificado(candidato);
    // El titular del candidato, escrito igual que el emisor del certificado.
    return c.nombre !== '' && nombreDelEmisor.includes(`CN=${c.nombre}`);
  } catch {
    return false;
  }
}

const NOMBRES: Readonly<Record<TipoDeEvento, string>> = {
  empieza_sin_envio: 'Empieza «Sin envío»',
  acaba_sin_envio: 'Acaba «Sin envío»',
  busca_anomalias_en_registros: 'Cadena comprobada al arrancar',
  anomalia_en_registros: 'Algo raro en los tickets',
  busca_anomalias_en_eventos: 'Eventos comprobados',
  anomalia_en_eventos: 'Algo raro en los eventos',
  restaura_copia: 'Copia restaurada',
  exporta_registros: 'Tickets descargados',
  exporta_eventos: 'Eventos descargados',
  resumen: 'Resumen',
  otro: 'Otro evento',
};

/** La línea corta de la lista de Estook: «38 tickets · sin nada raro». */
function elResumenEnTexto(tipo: TipoDeEvento, datos: DatosDelEvento, otros?: string): string {
  if (otros !== undefined && otros !== '') return otros.slice(0, 200);
  switch (datos.que) {
    case 'resumen': {
      const raros = datos.cuantosPorTipo
        .filter(
          (t) =>
            t.tipo === TIPOS_DE_EVENTO.anomalia_en_registros ||
            t.tipo === TIPOS_DE_EVENTO.anomalia_en_eventos,
        )
        .reduce((s, t) => s + t.cuantos, 0);
      const tickets = datos.altas === 1 ? '1 ticket' : `${String(datos.altas)} tickets`;
      return `${tickets} · ${raros === 0 ? 'sin nada raro' : `${String(raros)} cosas raras`}`;
    }
    case 'busqueda_en_registros':
      return 'Cadena comprobada';
    case 'anomalia_en_registros':
      return datos.detalle.slice(0, 200);
    case 'exportacion':
      return `${String(datos.altas + datos.anulaciones)} registros descargados`;
    case 'ninguno':
      return NOMBRES[tipo];
  }
}

const ESPACIO_LR =
  'https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroLR.xsd';
const ESPACIO_INFO =
  'https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroInformacion.xsd';

function escapar(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * **El SOAP de un requerimiento** (documento de la AEAT «Remisión voluntaria y bajo requerimiento»
 * v1.0.3, apartado de requerimiento): la cabecera con la referencia de la carta y, en el último
 * envío, «FinRequerimiento = S»; y cada registro **tal cual se firmó** (aclaraciones, punto 18).
 */
export function elSoapDelRequerimiento(d: {
  readonly obligado: { readonly nif: string; readonly nombre: string };
  readonly referencia: string;
  readonly fin: boolean;
  readonly registros: readonly string[];
}): string {
  return (
    `<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:sum="${ESPACIO_LR}" xmlns:sum1="${ESPACIO_INFO}">` +
    '<soapenv:Header/><soapenv:Body><sum:RegFactuSistemaFacturacion><sum:Cabecera>' +
    `<sum1:ObligadoEmision><sum1:NombreRazon>${escapar(d.obligado.nombre)}</sum1:NombreRazon><sum1:NIF>${escapar(d.obligado.nif)}</sum1:NIF></sum1:ObligadoEmision>` +
    `<sum1:RemisionRequerimiento><sum1:RefRequerimiento>${escapar(d.referencia)}</sum1:RefRequerimiento>` +
    (d.fin ? '<sum1:FinRequerimiento>S</sum1:FinRequerimiento>' : '') +
    '</sum1:RemisionRequerimiento></sum:Cabecera>' +
    d.registros.map((r) => `<sum:RegistroFactura>${r}</sum:RegistroFactura>`).join('') +
    '</sum:RegFactuSistemaFacturacion></soapenv:Body></soapenv:Envelope>'
  );
}

/** **La descarga de un periodo** (art. 8.2): los registros tal cual, en un XML legible. */
export function laDescarga(registros: readonly string[], desde: string, hasta: string): string {
  return (
    '<?xml version="1.0" encoding="UTF-8"?>' +
    `<RegistrosDeFacturacion desde="${escapar(desde)}" hasta="${escapar(hasta)}" cuantos="${String(registros.length)}">` +
    registros.join('') +
    '</RegistrosDeFacturacion>'
  );
}

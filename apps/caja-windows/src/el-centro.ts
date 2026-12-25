import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { networkInterfaces } from 'node:os';
import {
  LO_DEL_CENTRO_DURA_MS,
  PUERTO_DEL_CENTRO,
  abreElCajon,
  abrirElCajonEnPapel,
  abrirElSobre,
  cerrarElSobre,
  deQuienEsElPin,
  deQuienEsElSobre,
  elJustificanteSinInternet,
  elTicketDeLaCajaEnPapel,
  esDireccionDelLocal,
  esLoCobradoSinInternet,
  esLoDejadoSinInternet,
  esLoQueSePasaPorLaCaja,
  laClaveConLaCaja,
  laComandaEnPapel,
  laComandaPorLaCaja,
  type ElImpuestoDelLocal,
  type EstadoDelFichajeEnLaCaja,
  type LaEmpresaEnElPapel,
  type LoCobradoSinInternet,
  type LoDejadoSinInternet,
  type LoQueTieneLaCaja,
  type LosPinDelCentro,
  type PapelCompuesto,
  type PersonaDelCentro,
} from '@estook/dominio';
import type { ComoSalio } from '@estook/impresion';
import type { CobroParaFirmar, TicketFirmadoSinInternet } from './el-firmador.ts';
import type { ImpresoraParaMandar } from './los-caminos.ts';

/**
 * **La caja de centro** (T5 · 2 · 2, decisión 0123; Anexo 3.6 y 6.4): sin internet, los
 * comanderos y la pantalla de cocina le hablan a la caja por el wifi del local, y ella imprime
 * lo de la cocina y lo reparte. Como el centro de Toast, pero con la caja que el local ya tiene.
 *
 *   · **Escucha siempre** en el wifi del local, en el mismo puerto, y **solo contesta a los
 *     aparatos de su local**: cada mensaje llega en un sobre cerrado con la clave de ese aparato
 *     (`centro-cifrado.ts`), y lo que no se abre no se mira.
 *   · **Con internet no hace nada**: los aparatos van a Estook como siempre. Solo le hablan
 *     cuando no llegan a Estook.
 *   · **No decide nada de la sala**: lo que le llega ya viene armado del comandero. Lo guarda en
 *     su disco, lo imprime si la cocina o la barra van en papel, y se lo da a la pantalla de
 *     cocina. Subirlo a Estook lo hace cada comandero al volver internet, con su clave: una vez.
 *   · Lo que no sale en la impresora se vuelve a intentar cada poco, sin parar nada.
 *   · **Comprueba el PIN de cualquiera del local** (T5 · 2 · 2 · 2, 0124): con internet guarda
 *     las huellas de los PIN (las de Estook, nunca un PIN), y sin él dice de quién es un PIN a
 *     un comandero que quiere entrar, y deja fichar en la propia caja. Diez fallos seguidos
 *     desde un aparato lo paran cinco minutos, como en Estook.
 *   · **Lleva el libro de lo cobrado sin internet** (M20C · 2, 0157): cada cobro, de la propia caja
 *     o de un comandero, se guarda en su disco y sale su justificante por la impresora de la caja.
 *     **Una mesa no se cobra dos veces**: si otro aparato ya la cobró sin internet, lo dice. Con
 *     esto, «Cómo va» y el cierre saben todo lo cobrado. Subirlo lo hace cada aparato, con su clave.
 *   · **En «sin envío», el ticket de verdad** (T6 · 3, 0159): si la caja firma y su certificado vale,
 *     en vez del justificante sale el ticket, numerado y firmado aquí en el momento. Lo sube el
 *     firmador al volver internet; el cobro lo sigue subiendo cada aparato.
 */

export interface LoQueSabeElCentro {
  readonly caja: string;
  readonly aparatos: readonly string[];
  readonly cocinaSaleEn: 'pantalla' | 'papel' | 'las_dos';
  readonly barraSaleEn: 'pantalla' | 'papel' | 'las_dos';
  readonly impresoras: readonly ImpresoraDelCentro[];
  /** Para el justificante sin internet (0157). Una API de antes no lo dice: sin él, no se cobra. */
  readonly elJustificante?: {
    readonly empresa: LaEmpresaEnElPapel;
    readonly impuesto: ElImpuestoDelLocal | null;
    readonly pruebas: boolean;
  } | null;
}

/**
 * Una impresora para cuando falte internet: dónde está, qué imprime y, desde la 1.10.0 (0179), por dónde
 * va, cómo se le habla y si tiene el cajón. Una API de antes no lo dice: es de la red, como siempre.
 */
export interface ImpresoraDelCentro extends ImpresoraParaMandar {
  readonly imprime: readonly string[];
  readonly tieneCajon?: boolean;
}

/** Lo que el centro le pide al programa: imprimir, guardar en el disco y la hora. */
export interface ManosDelCentro {
  readonly imprimir: (impresora: ImpresoraDelCentro, papel: PapelCompuesto) => Promise<ComoSalio>;
  readonly guardar: (texto: string) => void;
  readonly leer: () => string | null;
  readonly ahora: () => number;
  /**
   * **Firmar el ticket sin internet** (0159), si la caja firma en «sin envío». Nulo si no puede: sale
   * el justificante. Sin esta mano (una caja que no firma), siempre justificante.
   */
  readonly firmarSinInternet?: (cobro: CobroParaFirmar) => Promise<TicketFirmadoSinInternet | null>;
}

interface PorImprimir {
  readonly id: string;
  /** `caja`: el justificante de un cobro sin internet (0157), por la impresora de la caja. */
  readonly sitio: 'cocina' | 'barra' | 'caja';
  readonly intentos: number;
}

/** **Un cobro hecho sin internet**, como lo guarda la caja (0157). */
export interface UnCobroEnLaCaja {
  readonly lo: LoCobradoSinInternet;
  /** El aparato que lo cobró: es él quien lo sube. */
  readonly terminalId: string;
  readonly llegoEn: string;
  readonly impreso: boolean;
  /** El ticket que firmó la caja en el momento (0159). Sin él, se dio un justificante. */
  readonly ticket?: TicketFirmadoSinInternet;
}

/** **El efectivo que un comandero dejó para la caja sin internet** (0157). */
export interface UnDejadoEnLaCaja {
  readonly lo: LoDejadoSinInternet;
  readonly terminalId: string;
  readonly llegoEn: string;
  /** El cobro de la caja que lo cobró. */
  readonly cobradoCon: string | null;
}

interface LoGuardado {
  readonly huella: string | null;
  readonly sabe: LoQueSabeElCentro | null;
  readonly llegado: readonly LoQueTieneLaCaja[];
  readonly porImprimir: readonly PorImprimir[];
  /** Quién es cada persona del local, con la huella de su PIN (0124). */
  readonly personas: LosPinDelCentro | null;
  /** Lo cobrado sin internet, de todos los aparatos (0157). */
  readonly cobros: readonly UnCobroEnLaCaja[];
  readonly dejados: readonly UnDejadoEnLaCaja[];
  /** La caja abierta en esta caja, como la dijo su pantalla: en ella van los cobros de los comanderos. */
  readonly turno: string | null;
}

/** Lo cobrado sin internet se guarda unos días: lo que importa es hasta que sube. */
const LO_COBRADO_SE_GUARDA_MS = 7 * 24 * 60 * 60 * 1000;
/** Un justificante que no sale se reintenta unos minutos: luego se reimprime desde la caja. */
const INTENTOS_DEL_JUSTIFICANTE = 30;

/** Por qué la caja no apunta un cobro hecho sin internet. */
export type PorQueNoSeCobra = 'sin_facturacion' | 'ya_cobrada' | 'no_vale';

export type QueSeFicha = 'entrada' | 'pausa' | 'vuelta' | 'salida';

/** Lo que pasa a ser cada uno al fichar, y desde qué estado se puede. */
const AL_FICHAR: Readonly<
  Record<
    QueSeFicha,
    {
      readonly desde: readonly EstadoDelFichajeEnLaCaja[];
      readonly queda: EstadoDelFichajeEnLaCaja;
    }
  >
> = {
  entrada: { desde: ['fuera'], queda: 'dentro' },
  pausa: { desde: ['dentro'], queda: 'en_pausa' },
  vuelta: { desde: ['en_pausa'], queda: 'dentro' },
  salida: { desde: ['dentro', 'en_pausa'], queda: 'fuera' },
};

const esQueSeFicha = (v: unknown): v is QueSeFicha =>
  v === 'entrada' || v === 'pausa' || v === 'vuelta' || v === 'salida';

export interface ComoEstaElCentro {
  readonly escucha: boolean;
  readonly direcciones: readonly string[];
  /** Por qué no escucha, dicho para quien lo lee. */
  readonly porque: string | null;
  readonly porImprimir: number;
  /** Escucha solo en el propio PC (0124): aún no se ha avisado de lo que preguntará Windows. */
  readonly soloPorDentro: boolean;
}

/** Solo en el propio PC: Windows no pregunta nada, y la pantalla de la caja ya le habla. */
export const SOLO_POR_DENTRO = '127.0.0.1';

/** Lo que se lee de un aparato, como mucho: una mesa grande con notas cabe de sobra. */
const CUERPO_COMO_MUCHO = 256 * 1024;
const REINTENTAR_CADA_MS = 10_000;
/** Un papel que no sale en un servicio entero se deja: ya lo habrán resuelto a mano. */
const INTENTOS_COMO_MUCHO = 360;
const NUMEROS_QUE_SE_RECUERDAN = 5000;
/** Como en Estook (0068): diez PIN fallados seguidos en un aparato lo paran cinco minutos. */
const FALLOS_COMO_MUCHO = 10;
const PARADO_MS = 5 * 60 * 1000;
/** Y los de un día, aunque entre medias se acierte (0221): lo mismo que cuenta Estook. */
const UN_DIA_MS = 24 * 60 * 60 * 1000;
function laEspera(delDia: number): number {
  if (delDia > 150) return 60_000;
  return delDia > 50 ? 10_000 : 0;
}

/** Las direcciones de este PC en la red del local, con el puerto del centro. */
export function lasDireccionesDelCentro(puerto = PUERTO_DEL_CENTRO): string[] {
  const direcciones: string[] = [];
  for (const lista of Object.values(networkInterfaces())) {
    for (const red of lista ?? []) {
      if (red.family !== 'IPv4' || red.internal) continue;
      const direccion = `${red.address}:${String(puerto)}`;
      if (esDireccionDelLocal(direccion)) direcciones.push(direccion);
    }
  }
  return direcciones.slice(0, 4);
}

export class ElCentro {
  private servidor: Server | null = null;
  private porque: string | null = null;
  private guardado: LoGuardado;
  private readonly claves = new Map<string, string>();
  private readonly numeros = new Set<string>();
  private reloj: ReturnType<typeof setInterval> | null = null;
  private imprimiendo = false;
  private host: string | null = null;
  private empezando: Promise<void> | null = null;
  private readonly fallos = new Map<
    string,
    {
      readonly veces: number;
      readonly hasta: number;
      readonly delDia: number;
      readonly desde: number;
    }
  >();
  /** Cobrar y dejar, de uno en uno: firmar espera, y una mesa no se cobra dos veces a la vez. */
  private cobrando: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly origenes: readonly string[],
    private readonly version: string,
    private readonly manos: ManosDelCentro,
  ) {
    this.guardado = this.leerLoGuardado();
  }

  /** Con internet, la caja dice quién es y qué sabe: se guarda para cuando falte. */
  saber(huella: string, sabe: LoQueSabeElCentro): void {
    if (huella !== this.guardado.huella) this.claves.clear();
    this.guardado = { ...this.guardado, huella, sabe };
    this.guardar();
  }

  /**
   * Con internet, quién es cada persona del local: se guarda para comprobar sus PIN cuando
   * falte (0124). Lo que dice Estook manda sobre lo fichado aquí sin internet, que ya subió.
   */
  saberLasPersonas(personas: LosPinDelCentro): void {
    this.guardado = { ...this.guardado, personas };
    this.guardar();
  }

  /**
   * **Ya no es la caja de centro, o nadie lo ha permitido** (0211): los PIN del equipo no se quedan en
   * su disco. Lo demás sigue: cobra e imprime sin internet como siempre.
   */
  olvidarLasPersonas(): void {
    if (this.guardado.personas === null) return;
    this.guardado = { ...this.guardado, personas: null };
    this.guardar();
  }

  /** Si ya sabe quién es cada uno: sin eso, sin internet no comprueba ningún PIN. */
  conoceLasPersonas(): boolean {
    return (this.guardado.personas?.personas.length ?? 0) > 0;
  }

  /** Al desvincular la caja: nada del local se queda en el disco. */
  olvidar(): void {
    this.claves.clear();
    this.fallos.clear();
    this.guardado = {
      huella: null,
      sabe: null,
      llegado: [],
      porImprimir: [],
      personas: null,
      cobros: [],
      dejados: [],
      turno: null,
    };
    this.guardar();
  }

  /** Lo cobrado y lo dejado sin internet que aún se guarda (0157). */
  loCobrado(): {
    readonly cobros: readonly UnCobroEnLaCaja[];
    readonly dejados: readonly UnDejadoEnLaCaja[];
  } {
    const desde = this.manos.ahora() - LO_COBRADO_SE_GUARDA_MS;
    return {
      cobros: this.guardado.cobros.filter((c) => Date.parse(c.llegoEn) >= desde),
      dejados: this.guardado.dejados.filter((d) => Date.parse(d.llegoEn) >= desde),
    };
  }

  /**
   * Empezar a escuchar. **Dos a la vez son una** (0124): al arrancar lo piden el programa y la
   * pantalla casi juntos, y el segundo daría «puerto ocupado» por el primero.
   */
  empezar(puerto = PUERTO_DEL_CENTRO, host = '0.0.0.0'): Promise<void> {
    this.empezando ??= this.escuchar(puerto, host).finally(() => {
      this.empezando = null;
    });
    return this.empezando;
  }

  private async escuchar(puerto: number, host: string): Promise<void> {
    if (this.servidor !== null) return;
    const servidor = createServer((peticion, respuesta) => {
      void this.atender(peticion, respuesta);
    });
    const escucha = await new Promise<boolean>((resolver) => {
      servidor.once('error', (fallo: NodeJS.ErrnoException) => {
        this.porque =
          fallo.code === 'EADDRINUSE'
            ? 'Otro programa usa el puerto de la caja. Cierra la otra caja abierta en este PC.'
            : 'Windows no deja a la caja escuchar en el wifi.';
        resolver(false);
      });
      servidor.listen(puerto, host, () => {
        this.porque = null;
        resolver(true);
      });
    });
    if (!escucha) return;
    this.servidor = servidor;
    this.host = host;
    if (this.reloj === null) {
      this.reloj = setInterval(() => {
        void this.imprimirLoQueFalta();
      }, REINTENTAR_CADA_MS);
    }
  }

  parar(): void {
    if (this.reloj !== null) clearInterval(this.reloj);
    this.reloj = null;
    this.servidor?.close();
    this.servidor = null;
    this.host = null;
  }

  /**
   * **De escuchar solo por dentro a escuchar en la red del local** (0124): la pantalla ya dijo
   * qué contestar a Windows, y es ahora cuando Windows pregunta. En el mismo puerto.
   */
  async abrirALaRed(host = '0.0.0.0'): Promise<void> {
    if (this.host !== SOLO_POR_DENTRO) return;
    const puerto = this.elPuerto() ?? PUERTO_DEL_CENTRO;
    this.parar();
    await this.empezar(puerto, host);
    // Si la red no la deja, sigue al menos por dentro: su propia pantalla le habla.
    if (this.servidor === null) await this.empezar(puerto, SOLO_POR_DENTRO);
  }

  /** El puerto en el que escucha de verdad (en las pruebas, uno libre). */
  elPuerto(): number | null {
    const donde = this.servidor?.address();
    return typeof donde === 'object' && donde !== null ? donde.port : null;
  }

  comoEsta(): ComoEstaElCentro {
    const soloPorDentro = this.servidor !== null && this.host === SOLO_POR_DENTRO;
    return {
      escucha: this.servidor !== null,
      // Solo por dentro no se dice dónde está: desde fuera no llegaría nadie.
      direcciones:
        this.servidor === null || soloPorDentro
          ? []
          : lasDireccionesDelCentro(this.elPuerto() ?? undefined),
      porque: this.porque,
      porImprimir: this.guardado.porImprimir.length,
      soloPorDentro,
    };
  }

  /** Lo llegado sin internet que aún vale (un servicio largo). */
  loLlegado(): readonly LoQueTieneLaCaja[] {
    const desde = this.manos.ahora() - LO_DEL_CENTRO_DURA_MS;
    return this.guardado.llegado.filter((l) => Date.parse(l.llegoEn) >= desde);
  }

  // ── La red ─────────────────────────────────────────────────────────────────

  private cabeceras(peticion: IncomingMessage): Record<string, string> {
    const origen = peticion.headers.origin ?? '';
    return this.origenes.includes(origen)
      ? {
          'access-control-allow-origin': origen,
          'access-control-allow-methods': 'GET, POST, OPTIONS',
          'access-control-allow-headers': 'content-type',
          // Lo que pedía Chrome antes del permiso de red local; no estorba.
          'access-control-allow-private-network': 'true',
          'access-control-max-age': '600',
          vary: 'Origin',
        }
      : {};
  }

  private contestar(
    peticion: IncomingMessage,
    respuesta: ServerResponse,
    estado: number,
    cuerpo: string,
    tipo = 'application/json; charset=utf-8',
  ): void {
    respuesta.writeHead(estado, {
      ...this.cabeceras(peticion),
      'content-type': tipo,
      'cache-control': 'no-store',
    });
    respuesta.end(cuerpo);
  }

  private async atender(peticion: IncomingMessage, respuesta: ServerResponse): Promise<void> {
    try {
      const ruta = (peticion.url ?? '/').split('?')[0];
      if (peticion.method === 'OPTIONS') {
        respuesta.writeHead(204, this.cabeceras(peticion));
        respuesta.end();
        return;
      }
      // «¿Estás ahí?»: sin nada del local, para saber si se llega y para el permiso de Chrome.
      if (peticion.method === 'GET' && ruta === '/hola') {
        this.contestar(
          peticion,
          respuesta,
          200,
          JSON.stringify({
            estook: 'caja',
            version: this.version,
            lista: this.guardado.sabe !== null,
          }),
        );
        return;
      }
      if (peticion.method !== 'POST' || ruta !== '/') {
        this.contestar(peticion, respuesta, 404, '{}');
        return;
      }
      const texto = await leerElCuerpo(peticion);
      if (texto === null) {
        this.contestar(peticion, respuesta, 413, '{}');
        return;
      }
      const contestacion = await this.abrirYHacer(texto);
      if (contestacion === null) {
        this.contestar(peticion, respuesta, 401, '{}');
        return;
      }
      this.contestar(peticion, respuesta, 200, contestacion, 'text/plain; charset=utf-8');
    } catch {
      if (!respuesta.headersSent) this.contestar(peticion, respuesta, 500, '{}');
      else respuesta.end();
    }
  }

  /** Abre el sobre de un aparato del local, hace lo que pide y le contesta en otro sobre. */
  private async abrirYHacer(texto: string): Promise<string | null> {
    const { huella, sabe } = this.guardado;
    const terminalId = deQuienEsElSobre(texto);
    if (huella === null || sabe === null || terminalId === null) return null;
    if (terminalId !== sabe.caja && !sabe.aparatos.includes(terminalId)) return null;
    let clave = this.claves.get(terminalId);
    if (clave === undefined) {
      clave = await laClaveConLaCaja(huella, terminalId);
      this.claves.set(terminalId, clave);
    }
    const abierto = await abrirElSobre(clave, texto);
    if (abierto === null || this.numeros.has(abierto.numero)) return null;
    this.recordarElNumero(abierto.numero);
    const hecho = await this.hacer(abierto.cuerpo, terminalId, terminalId === sabe.caja);
    return cerrarElSobre(clave, terminalId, hecho);
  }

  private recordarElNumero(numero: string): void {
    this.numeros.add(numero);
    if (this.numeros.size > NUMEROS_QUE_SE_RECUERDAN) {
      const primero = this.numeros.values().next().value;
      if (primero !== undefined) this.numeros.delete(primero);
    }
  }

  private async hacer(cuerpo: unknown, terminalId: string, esLaCaja: boolean): Promise<unknown> {
    const pide =
      typeof cuerpo === 'object' && cuerpo !== null ? (cuerpo as Record<string, unknown>) : {};
    if (pide['que'] === 'hola') return { ok: true };
    if (pide['que'] === 'la_cocina') return { ok: true, llegado: this.loLlegado() };
    if (pide['que'] === 'pasar' && esLoQueSePasaPorLaCaja(pide['lo'])) {
      return { ok: true, ...(await this.recibir(pide['lo'])) };
    }
    if (pide['que'] === 'pin' && typeof pide['pin'] === 'string') {
      return this.quienEs(pide['pin'], terminalId);
    }
    // ── Lo cobrado sin internet (0157) ──
    if (pide['que'] === 'cobrar') {
      const lo = pide['lo'];
      return esLoCobradoSinInternet(lo)
        ? this.deUnoEnUno(() => this.cobrar(lo, terminalId, esLaCaja))
        : { ok: false, porque: 'no_vale' };
    }
    if (pide['que'] === 'dejar') {
      const lo = pide['lo'];
      return esLoDejadoSinInternet(lo)
        ? this.deUnoEnUno(() => Promise.resolve(this.dejar(lo, terminalId)))
        : { ok: false, porque: 'no_vale' };
    }
    if (pide['que'] === 'lo_cobrado') return { ok: true, ...this.loCobrado() };
    if (pide['que'] === 'mi_caja' && esLaCaja) {
      const turno = typeof pide['turno'] === 'string' ? pide['turno'] : null;
      if (turno !== this.guardado.turno) {
        this.guardado = { ...this.guardado, turno };
        this.guardar();
      }
      return { ok: true };
    }
    if (pide['que'] === 'reimprimir' && esLaCaja && typeof pide['id'] === 'string') {
      return this.reimprimir(pide['id']);
    }
    // Sin internet, abrir el cajón (al abrir la caja o sin venta): la orden va a su impresora.
    if (pide['que'] === 'abrir_cajon' && esLaCaja)
      return { ok: true, abierto: await this.abrirElCajon() };
    // **Se ficha en la caja** (0115): un comandero no ficha, tampoco por aquí.
    if (
      pide['que'] === 'fichar' &&
      esLaCaja &&
      typeof pide['pin'] === 'string' &&
      esQueSeFicha(pide['accion'])
    ) {
      return this.fichar(pide['pin'], pide['accion'], terminalId);
    }
    return { ok: false };
  }

  // ── El PIN de cualquiera ───────────────────────────────────────────────────

  /** De quién es el PIN, contando los fallos de ese aparato; o por qué no se puede decir. */
  private async laPersonaDelPin(
    pin: string,
    terminalId: string,
  ): Promise<{ readonly persona: PersonaDelCentro } | { readonly porque: string }> {
    const ahora = this.manos.ahora();
    const fallos = this.fallos.get(terminalId);
    if (fallos !== undefined && fallos.hasta > ahora) return { porque: 'aparato_parado' };
    const personas = this.guardado.personas?.personas ?? [];
    if (personas.length === 0) return { porque: 'sin_personas' };
    const persona = await deQuienEsElPin(pin, personas);
    if (persona === null) {
      const veces = (fallos?.veces ?? 0) + 1;
      const parado = veces >= FALLOS_COMO_MUCHO;
      const deHoy = fallos !== undefined && ahora - fallos.desde < UN_DIA_MS;
      const delDia = deHoy ? fallos.delDia + 1 : 1;
      this.fallos.set(terminalId, {
        veces: parado ? 0 : veces,
        hasta: ahora + (parado ? PARADO_MS : laEspera(delDia)),
        delDia,
        desde: deHoy ? fallos.desde : ahora,
      });
      return { porque: 'pin_desconocido' };
    }
    // Acertar borra los seguidos, no los del día.
    if (fallos !== undefined) this.fallos.set(terminalId, { ...fallos, veces: 0, hasta: 0 });
    if (persona.paradoHasta !== null && Date.parse(persona.paradoHasta) > ahora) {
      return { porque: 'demasiados_intentos' };
    }
    return { persona };
  }

  /** Lo que el aparato necesita para dejar entrar (o fichar) a esa persona sin internet. */
  private loDeLaPersona(persona: PersonaDelCentro) {
    const personas = this.guardado.personas?.personas ?? [];
    return {
      persona: { id: persona.id, nombre: persona.nombre, iniciales: persona.iniciales },
      permisos: persona.permisos,
      fichaje: persona.fichaje,
      desde: persona.desde,
      pausasEnUso: this.guardado.personas?.pausasEnUso ?? false,
      // A quién se le pueden pasar las mesas: quien toma nota y está fichado.
      companeros: personas
        .filter(
          (p) =>
            p.id !== persona.id &&
            p.fichaje !== 'fuera' &&
            p.permisos['accion.tomar_nota'] === 'ver_y_editar',
        )
        .map((p) => ({ id: p.id, nombre: p.nombre })),
    };
  }

  private async quienEs(pin: string, terminalId: string): Promise<unknown> {
    const dicho = await this.laPersonaDelPin(pin, terminalId);
    if ('porque' in dicho) return { ok: false, porque: dicho.porque };
    return { ok: true, ...this.loDeLaPersona(dicho.persona) };
  }

  /**
   * **Fichar sin internet en la caja**, con el PIN que comprueba ella. Lo apunta en lo que sabe
   * de esa persona (así entra en un comandero) y la caja lo sube al volver con el PIN cifrado:
   * lo que valga lo dice Estook entonces.
   */
  private async fichar(pin: string, accion: QueSeFicha, terminalId: string): Promise<unknown> {
    const dicho = await this.laPersonaDelPin(pin, terminalId);
    if ('porque' in dicho) return { ok: false, porque: dicho.porque };
    const { persona } = dicho;
    // Como en Estook: ficha quien tiene en su puesto el permiso de fichar en este local.
    if (persona.permisos['accion.fichar'] !== 'ver_y_editar')
      return { ok: false, porque: 'sin_permiso' };
    const regla = AL_FICHAR[accion];
    const sinPausas = accion === 'pausa' && this.guardado.personas?.pausasEnUso !== true;
    if (!regla.desde.includes(persona.fichaje) || sinPausas) {
      return { ok: false, porque: 'no_toca', ...this.loDeLaPersona(persona) };
    }
    const desde = regla.queda === 'fuera' ? null : new Date(this.manos.ahora()).toISOString();
    const fichada: PersonaDelCentro = { ...persona, fichaje: regla.queda, desde };
    const lista = this.guardado.personas;
    if (lista !== null) {
      this.guardado = {
        ...this.guardado,
        personas: {
          ...lista,
          personas: lista.personas.map((p) => (p.id === persona.id ? fichada : p)),
        },
      };
      this.guardar();
    }
    return { ok: true, ...this.loDeLaPersona(fichada) };
  }

  // ── Lo cobrado sin internet (0157) ─────────────────────────────────────────

  private deUnoEnUno<T>(hacer: () => Promise<T>): Promise<T> {
    const r = this.cobrando.then(hacer, hacer);
    this.cobrando = r.catch(() => undefined);
    return r;
  }

  /** Lo que se le contesta al aparato: el papel va también, por si la impresora no responde. */
  private loQueSeContesta(cobro: UnCobroEnLaCaja, repetido: boolean, impreso: boolean): unknown {
    return {
      ok: true,
      repetido,
      impreso,
      turnoId: cobro.lo.turnoId,
      papel: this.elPapelDelJustificante(cobro, false, false),
      // «T-LUR-C-2027-000012» si salió el ticket firmado (0159); nulo si un justificante.
      ticket: cobro.ticket?.numero ?? null,
    };
  }

  /**
   * **Un cobro sin internet**: se guarda en el disco antes de contestar y sale su justificante. Si la
   * mesa ya la cobró otro aparato sin internet, no: lo dice, y nadie cobra dos veces. Repetido (el
   * aparato reintenta si no le llega la respuesta), no hace nada otra vez.
   */
  private async cobrar(
    lo: LoCobradoSinInternet,
    terminalId: string,
    esLaCaja: boolean,
  ): Promise<unknown> {
    const ya = this.guardado.cobros.find((c) => c.lo.id === lo.id);
    if (ya !== undefined) return this.loQueSeContesta(ya, true, ya.impreso);
    const datos = this.guardado.sabe?.elJustificante ?? null;
    if (datos === null) return { ok: false, porque: 'sin_facturacion' };
    const otro = this.guardado.cobros.find(
      (c) => c.lo.cuentaId === lo.cuentaId && c.lo.liberada && c.lo.id !== lo.id,
    );
    const pendiente =
      lo.pendienteId === null
        ? undefined
        : this.guardado.dejados.find((d) => d.lo.id === lo.pendienteId);
    if (otro !== undefined || (pendiente !== undefined && pendiente.cobradoCon !== null)) {
      const quien = otro?.lo ?? null;
      return {
        ok: false,
        porque: 'ya_cobrada',
        ...(quien === null ? {} : { por: quien.quien.nombre, en: quien.aparato }),
      };
    }
    if (this.guardado.cobros.some((c) => c.lo.justificante === lo.justificante)) {
      return { ok: false, porque: 'no_vale' };
    }
    const conTurno: LoCobradoSinInternet =
      lo.turnoId === null ? { ...lo, turnoId: this.guardado.turno } : lo;
    // **En «sin envío», el ticket firmado aquí y ahora** (0159). El firmador lo deja en su disco
    // antes de contestar; si no puede (o algo falla), justificante, como siempre.
    const ticket =
      this.manos.firmarSinInternet === undefined || datos.impuesto === null
        ? null
        : await this.manos
            .firmarSinInternet({
              justificante: lo.justificante,
              lineas: lo.lineas,
              totalCentimos: lo.totalCentimos,
              impuesto: datos.impuesto,
              donde: elDonde(lo),
            })
            .catch(() => null);
    const cobro: UnCobroEnLaCaja = {
      lo: conTurno,
      terminalId,
      llegoEn: new Date(this.manos.ahora()).toISOString(),
      impreso: false,
      ...(ticket === null ? {} : { ticket }),
    };
    this.guardado = {
      ...this.guardado,
      cobros: [...this.loCobrado().cobros, cobro],
      dejados: this.guardado.dejados.map((d) =>
        d.lo.id === lo.pendienteId ? { ...d, cobradoCon: lo.id } : d,
      ),
    };
    this.guardar();
    const impreso = await this.imprimirElJustificante(cobro, esLaCaja, false);
    if (!impreso) {
      this.guardado = {
        ...this.guardado,
        porImprimir: [...this.guardado.porImprimir, { id: lo.id, sitio: 'caja', intentos: 1 }],
      };
      this.guardar();
    }
    return this.loQueSeContesta(cobro, false, impreso);
  }

  /** El efectivo que deja un comandero: se cobra en la caja, con su PIN, también sin internet. */
  private dejar(lo: LoDejadoSinInternet, terminalId: string): unknown {
    if (this.guardado.dejados.some((d) => d.lo.id === lo.id)) return { ok: true, repetido: true };
    const yaCobrada = this.guardado.cobros.some(
      (c) => c.lo.cuentaId === lo.cuentaId && c.lo.liberada,
    );
    if (yaCobrada) return { ok: false, porque: 'ya_cobrada' };
    const dejado: UnDejadoEnLaCaja = {
      lo,
      terminalId,
      llegoEn: new Date(this.manos.ahora()).toISOString(),
      cobradoCon: null,
    };
    this.guardado = { ...this.guardado, dejados: [...this.loCobrado().dejados, dejado] };
    this.guardar();
    return { ok: true, repetido: false };
  }

  /**
   * El cajón va enchufado a una impresora de la caja, o suelto (0179): se abre con su orden (Anexo 10.6).
   * El que dice que tiene el cajón; si la API es de antes, la que imprime la caja.
   */
  private async abrirElCajon(): Promise<boolean> {
    const impresoras = this.guardado.sabe?.impresoras ?? [];
    const impresora =
      impresoras.find((i) => i.tieneCajon === true) ??
      impresoras.find((i) => i.tieneCajon === undefined && i.imprime.includes('caja'));
    if (impresora === undefined) return false;
    const salio = await this.manos
      .imprimir(impresora, abrirElCajonEnPapel())
      .catch((): ComoSalio => ({ salio: false, porque: 'No responde' }));
    return salio.salio;
  }

  /** Reimprimir sale igual, con «COPIA»: no crea nada. */
  private async reimprimir(id: string): Promise<unknown> {
    const cobro = this.guardado.cobros.find((c) => c.lo.id === id);
    if (cobro === undefined) return { ok: false, porque: 'no_vale' };
    return { ok: true, impreso: await this.imprimirElJustificante(cobro, false, true) };
  }

  /**
   * El papel de un cobro, con lo que la caja sabe del local: **el ticket firmado** si lo hubo (0159)
   * o el justificante. Nulo sin esos datos. Con efectivo cobrado en la propia caja, abre el cajón.
   */
  private elPapelDelJustificante(
    cobro: UnCobroEnLaCaja,
    conCajon: boolean,
    copia: boolean,
  ): PapelCompuesto | null {
    const datos = this.guardado.sabe?.elJustificante ?? null;
    if (datos === null) return null;
    if (cobro.ticket !== undefined) {
      return elTicketDeLaCajaEnPapel({
        empresa: datos.empresa,
        ticket: cobro.ticket.ticket,
        cuando: cobro.lo.cuando,
        donde: elDonde(cobro.lo),
        qr: cobro.ticket.qr,
        pruebas: datos.pruebas,
        copia,
        consumido: cobro.lo.consumido,
        abreElCajon: conCajon && cobro.lo.pagos.some((p) => abreElCajon(p.forma)),
      });
    }
    return elJustificanteSinInternet(cobro.lo, {
      empresa: datos.empresa,
      impuesto: datos.impuesto,
      pruebas: datos.pruebas,
      abreElCajon: conCajon && cobro.lo.pagos.some((p) => abreElCajon(p.forma)),
      copia,
    });
  }

  private async imprimirElJustificante(
    cobro: UnCobroEnLaCaja,
    conCajon: boolean,
    copia: boolean,
  ): Promise<boolean> {
    const impresora = this.guardado.sabe?.impresoras.find((i) => i.imprime.includes('caja'));
    const papel = this.elPapelDelJustificante(cobro, conCajon, copia);
    if (papel === null || impresora === undefined) return false;
    const salio = await this.manos
      .imprimir(impresora, papel)
      .catch((): ComoSalio => ({ salio: false, porque: 'No responde' }));
    if (salio.salio && !copia) {
      this.guardado = {
        ...this.guardado,
        cobros: this.guardado.cobros.map((c) =>
          c.lo.id === cobro.lo.id ? { ...c, impreso: true } : c,
        ),
      };
      this.guardar();
    }
    return salio.salio;
  }

  // ── Lo que llega ───────────────────────────────────────────────────────────

  /**
   * Lo que manda un comandero. Repetido no hace nada dos veces (el comandero reintenta si no le
   * llega la respuesta): se reconoce por su clave.
   */
  private async recibir(
    lo: Parameters<typeof laComandaPorLaCaja>[0],
  ): Promise<{ readonly enPapel: number; readonly repetido: boolean }> {
    if (this.guardado.llegado.some((l) => l.id === lo.id)) return { enPapel: 0, repetido: true };
    const llegado: LoQueTieneLaCaja = {
      ...lo,
      llegoEn: new Date(this.manos.ahora()).toISOString(),
    };
    const sitios = (['cocina', 'barra'] as const).filter(
      (s) => this.saleEnPapel(s) && laComandaPorLaCaja(lo, s) !== null,
    );
    const desde = this.manos.ahora() - LO_DEL_CENTRO_DURA_MS;
    this.guardado = {
      ...this.guardado,
      llegado: [...this.guardado.llegado.filter((l) => Date.parse(l.llegoEn) >= desde), llegado],
      porImprimir: [
        ...this.guardado.porImprimir,
        ...sitios.map((sitio) => ({ id: lo.id, sitio, intentos: 0 })),
      ],
    };
    this.guardar();
    await this.imprimirLoQueFalta();
    return { enPapel: sitios.length, repetido: false };
  }

  private saleEnPapel(sitio: 'cocina' | 'barra'): boolean {
    const sabe = this.guardado.sabe;
    if (sabe === null) return false;
    return (sitio === 'cocina' ? sabe.cocinaSaleEn : sabe.barraSaleEn) !== 'pantalla';
  }

  /** En orden, uno detrás de otro; lo que no sale se queda para la vuelta siguiente. */
  private async imprimirLoQueFalta(): Promise<void> {
    if (this.imprimiendo || this.guardado.porImprimir.length === 0) return;
    this.imprimiendo = true;
    try {
      const quedan: PorImprimir[] = [];
      for (const falta of this.guardado.porImprimir) {
        // El justificante de un cobro sin internet (0157): unos minutos, por si se cambia el papel.
        if (falta.sitio === 'caja') {
          const cobro = this.guardado.cobros.find((c) => c.lo.id === falta.id);
          if (cobro === undefined || cobro.impreso) continue;
          const salio = await this.imprimirElJustificante(cobro, false, false);
          if (!salio && falta.intentos + 1 < INTENTOS_DEL_JUSTIFICANTE) {
            quedan.push({ ...falta, intentos: falta.intentos + 1 });
          }
          continue;
        }
        const lo = this.guardado.llegado.find((l) => l.id === falta.id);
        const comanda = lo === undefined ? null : laComandaPorLaCaja(lo, falta.sitio);
        const impresora = this.guardado.sabe?.impresoras.find((i) =>
          i.imprime.includes(falta.sitio),
        );
        if (comanda === null || impresora === undefined) continue;
        const salio = await this.manos
          .imprimir(impresora, laComandaEnPapel(comanda))
          .catch((): ComoSalio => ({ salio: false, porque: 'No responde' }));
        if (!salio.salio && falta.intentos + 1 < INTENTOS_COMO_MUCHO) {
          quedan.push({ ...falta, intentos: falta.intentos + 1 });
        }
      }
      this.guardado = { ...this.guardado, porImprimir: quedan };
      this.guardar();
    } finally {
      this.imprimiendo = false;
    }
  }

  // ── El disco ───────────────────────────────────────────────────────────────

  private leerLoGuardado(): LoGuardado {
    const vacio: LoGuardado = {
      huella: null,
      sabe: null,
      llegado: [],
      porImprimir: [],
      personas: null,
      cobros: [],
      dejados: [],
      turno: null,
    };
    try {
      const texto = this.manos.leer();
      if (texto === null) return vacio;
      const leido = JSON.parse(texto) as Partial<LoGuardado>;
      return {
        huella: typeof leido.huella === 'string' ? leido.huella : null,
        sabe: leido.sabe ?? null,
        llegado: Array.isArray(leido.llegado) ? leido.llegado : [],
        porImprimir: Array.isArray(leido.porImprimir) ? leido.porImprimir : [],
        personas: Array.isArray(leido.personas?.personas) ? leido.personas : null,
        cobros: Array.isArray(leido.cobros) ? leido.cobros : [],
        dejados: Array.isArray(leido.dejados) ? leido.dejados : [],
        turno: typeof leido.turno === 'string' ? leido.turno : null,
      };
    } catch {
      return vacio;
    }
  }

  private guardar(): void {
    try {
      this.manos.guardar(JSON.stringify(this.guardado));
    } catch {
      // Sin disco, sigue en la memoria hasta cerrar el programa.
    }
  }
}

/** «Mesa 9 · Saioa», como en el ticket y el justificante. */
function elDonde(lo: LoCobradoSinInternet): string {
  return lo.camarero === null ? lo.titulo : `${lo.titulo} · ${lo.camarero}`;
}

function leerElCuerpo(peticion: IncomingMessage): Promise<string | null> {
  return new Promise((resolver, rechazar) => {
    const trozos: Buffer[] = [];
    let largo = 0;
    peticion.on('data', (trozo: Buffer) => {
      largo += trozo.length;
      if (largo > CUERPO_COMO_MUCHO) {
        resolver(null);
        peticion.destroy();
        return;
      }
      trozos.push(trozo);
    });
    peticion.on('end', () => {
      resolver(Buffer.concat(trozos).toString('utf8'));
    });
    peticion.on('error', rechazar);
  });
}

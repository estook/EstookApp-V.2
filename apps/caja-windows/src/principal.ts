import {
  closeSync,
  existsSync,
  fsyncSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  writeSync,
} from 'node:fs';
import { request } from 'node:https';
import { join } from 'node:path';
import {
  BrowserWindow,
  Menu,
  app,
  ipcMain,
  safeStorage,
  shell,
  type IpcMainEvent,
  type IpcMainInvokeEvent,
} from 'electron';
import electronUpdater from 'electron-updater';
import { crearCliente } from '@estook/cliente-api';
import { escucharAlSegundo, type Escucha } from '@estook/cliente-api/al-segundo';
import {
  CAMINOS_EN_WINDOWS,
  IDIOMAS_DE_LA_IMPRESORA,
  TABLAS_DE_LETRAS,
  VERSION_DEL_PAPEL_CON_PEGATINA,
  elIdiomaPorElNombre,
  esPapelCompuesto,
  laHuellaDeLaLlave,
  leerElComo,
  type CaminoDeLaImpresora,
  type IdiomaDeLaImpresora,
  type TablaDeLetras,
} from '@estook/dominio';
import type {
  ComoSalio,
  ImpresoraDirecta,
  ImpresoraEncontrada,
  LoQueNecesitaLaCaja,
} from '@estook/impresion';
import {
  comoEstaLaImpresora,
  contesta,
  mandarALaImpresora,
  preguntarUnByte,
  suNombre,
} from './la-impresora.ts';
import { ElAyudante } from './el-ayudante.ts';
import { LosCaminos, type ImpresoraParaMandar } from './los-caminos.ts';
import { dondeEstaLaMac, elHost, laColaDelUsb, laTablaArp } from './huella.ts';
import { laQueYaEsta, loQueHayEnWindows } from './buscar-en-windows.ts';
import {
  elNombreDeSuWeb,
  buscarEnDosPasadas,
  lasQueContestan,
  lasRedesDelPc,
  losNombres,
} from './buscar.ts';
import {
  LaColaEnMarcha,
  type ImpresoraDeLaCaja,
  type ImpresoraDeLaCola,
  type LaColaQueDaLaApi,
  type LoQueSeApunta,
} from './la-cola.ts';
import { ElCentro, SOLO_POR_DENTRO } from './el-centro.ts';
import { ElFirmador } from './el-firmador.ts';
import { ElLogoDeLaCaja, pedirConLaVersionDelLogo } from './el-logo.ts';
import { abrirEnWindows, mirarLoQueDiceWindows } from './windows.ts';
import {
  ESQUEMA_DE_LA_CAJA,
  esLaIdaAGoogle,
  laVueltaDeGoogleEn,
  type VueltaDeGoogleALaCaja,
} from './google.ts';
import type { LosPinDelCentro } from '@estook/dominio';
import type { LoQueDiceWindows } from '@estook/impresion';

/**
 * **La caja para Windows** (T5 · 1, decisión 0119): Estook TPV tal cual, en una ventana, y lo que
 * un navegador no puede hacer —hablar con las impresoras de la red del local— en este proceso.
 *
 *   · la ventana carga **la misma Estook TPV** que la web (`estook.com/tpv/`): no hay pantallas
 *     de Windows, y se actualiza al fusionar, como siempre
 *   · la web no toca nada del sistema: solo el puente (`puente.ts`), y solo desde su dirección
 *   · con la llave de la caja, **imprime su cola** también con la caja bloqueada
 *   · se actualiza solo, y lo nuevo **se pone al cerrar el programa**, nunca en mitad del servicio
 *   · **hace de centro sin internet** (T5 · 2 · 2, 0123): los comanderos y la pantalla de cocina
 *     le hablan por el wifi del local, y ella imprime y reparte (`el-centro.ts`); y comprueba
 *     el PIN de cualquiera y deja fichar (T5 · 2 · 2 · 2, 0124)
 *   · **mira lo que dice Windows** (0124): si la red del local es pública y si el cortafuegos la
 *     deja escuchar, para decirlo en Aparatos con los pasos (`windows.ts`)
 */

const LA_WEB = process.env['ESTOOK_TPV'] ?? 'https://estook.com/tpv/';
/** Cada cuánto se recogen los PIN del local y lo fichado (0124). */
const LAS_PERSONAS_CADA_MS = 2 * 60_000;
const WINDOWS_CADA_MS = 5 * 60_000;
const SU_ORIGEN = new URL(LA_WEB).origin;

let ventana: BrowserWindow | null = null;
let cola: LaColaEnMarcha | null = null;
let escucha: Escucha | null = null;
let conLaLlave: string | null = null;
/** Lo que la cola sabe de sus impresoras: para decir cuáles ya están dadas de alta. */
let lasSuyas: readonly ImpresoraDeLaCaja[] = [];
/**
 * Lo que se encontró en la última búsqueda (0179): solo a eso, y a las suyas, se le habla directo
 * desde Ajustes. La web no manda bytes a donde quiera.
 */
let lasVistas = new Set<string>();
/** Cuándo se buscó por última vez cada una que no respondía: no más de una vez cada 2 minutos. */
const buscadaEn = new Map<string, number>();
const BUSCARLA_CADA_MS = 2 * 60_000;
/** El cajón de esta caja: lo último que dijo su sensor (mientras la cola imprime no se pregunta). */
let elCajonDijo: 'abierto' | 'cerrado' | null = null;
/** La versión nueva ya descargada (0172 §4), lista para ponerse. */
let laVersionNueva: string | null = null;

/** **El ayudante** (0179): al lado del programa, en «resources»; al probar, en «dist». */
function elCaminoDelAyudante(): string | null {
  const camino = app.isPackaged
    ? join(process.resourcesPath, 'estook-ayudante.exe')
    : join(__dirname, 'estook-ayudante.exe');
  return process.platform === 'win32' && existsSync(camino) ? camino : null;
}
let ayudante: ElAyudante | null = null;

/** **Cada impresora por su camino** (0179): la red, Windows, el puerto serie u OPOS. */
const caminos = new LosCaminos({
  get ayudante() {
    return ayudante;
  },
  mandarPorLaRed: (direccion, bytes) => mandarALaImpresora(direccion, bytes),
  papelPorLaRed: (direccion) => comoEstaLaImpresora(direccion),
  contestaEnLaRed: (direccion) => contesta(direccion),
  unBytePorLaRed: (direccion, pregunta) => preguntarUnByte(direccion, pregunta),
  get logo() {
    return elLogo?.elDeAhora(laHuella) ?? null;
  },
});
/** El logo del ticket (0280), desde que arranca el programa. */
let elLogo: ElLogoDeLaCaja | null = null;
let centro: ElCentro | null = null;
let laHuella: string | null = null;
/** Lo que dijo Windows la última vez, y cuándo (0124). */
let loDeWindows: { readonly dice: LoQueDiceWindows; readonly en: number } | null = null;
let mirandoWindows: Promise<LoQueDiceWindows> | null = null;
let relojDeLasPersonas: ReturnType<typeof setInterval> | null = null;
/** El firmador de «sin envío» (T6 · 3, 0158) y con qué habla con Estook ahora. */
let firmador: ElFirmador | null = null;
let conEstook: ReturnType<typeof crearCliente> | null = null;
let relojDelFirmador: ReturnType<typeof setInterval> | null = null;
/** Cada cuánto mira la caja si hay algo que firmar, además de cuando Estook avisa al segundo. */
const EL_FIRMADOR_CADA_MS = 20_000;

/** Lo que dice Windows; si se miró hace poco, lo de entonces (tarda un par de segundos). */
function loQueDiceWindows(hace = 20_000): Promise<LoQueDiceWindows> {
  if (loDeWindows !== null && Date.now() - loDeWindows.en < hace) {
    return Promise.resolve(loDeWindows.dice);
  }
  mirandoWindows ??= mirarLoQueDiceWindows(process.execPath)
    .then((dice) => {
      loDeWindows = { dice, en: Date.now() };
      return dice;
    })
    .finally(() => {
      mirandoWindows = null;
    });
  return mirandoWindows;
}

/**
 * **Empezar a escuchar** (0124): si Windows aún no ha preguntado por la caja, solo por dentro,
 * hasta que la pantalla diga qué contestar (`escucharEnLaRed`). Si ya preguntó, en la red.
 */
async function empezarElCentro(): Promise<void> {
  if (centro === null) return;
  const dice = await loQueDiceWindows();
  await centro.empezar(
    undefined,
    dice.cortafuegos === 'sin_preguntar' ? SOLO_POR_DENTRO : undefined,
  );
}

/**
 * **Lo del centro, en el disco**, cifrado con la cuenta de Windows (DPAPI) cuando se puede: los
 * aparatos del local y lo llegado sin internet, para seguir si se cierra el programa sin red.
 */
function elFicheroDelCentro(): string {
  return join(app.getPath('userData'), 'centro.dat');
}

/**
 * **Lo que espera a subir**, de la pantalla de esta caja (M20C · 2, 0157): lo cobrado sin internet no
 * se queda en el almacén del navegador, que Windows puede vaciar, sino aquí, en el disco.
 */
function elFicheroDeLoPorSubir(): string {
  return join(app.getPath('userData'), 'por-subir.dat');
}

/**
 * **Escribir sin que un apagón lo deje a medias** (0157): a un fichero aparte, que se fuerza al disco
 * (`fsync`) y luego ocupa el sitio del de antes de una vez. Si se va la luz, queda el de antes o el
 * nuevo, nunca medio. Cifrado con la cuenta de Windows (DPAPI) cuando se puede.
 */
function escribirEnElDisco(fichero: string, texto: string): void {
  const cifrado = safeStorage.isEncryptionAvailable();
  const datos = cifrado ? safeStorage.encryptString(texto) : Buffer.from(texto, 'utf8');
  const contenido = Buffer.concat([Buffer.from(cifrado ? 'C' : 'T'), datos]);
  const aparte = `${fichero}.nuevo`;
  const descriptor = openSync(aparte, 'w');
  try {
    writeSync(descriptor, contenido);
    fsyncSync(descriptor);
  } finally {
    closeSync(descriptor);
  }
  renameSync(aparte, fichero);
}

function leerDelDisco(fichero: string): string | null {
  if (!existsSync(fichero)) return null;
  const leido = readFileSync(fichero);
  const datos = leido.subarray(1);
  return leido[0] === 'C'.charCodeAt(0) ? safeStorage.decryptString(datos) : datos.toString('utf8');
}

/** El logo del ticket, para que salga también sin internet (0280). */
function elFicheroDelLogo(): string {
  return join(app.getPath('userData'), 'logo-del-ticket.dat');
}

/** **Lo del firmador, en el disco** (0158): la clave del certificado, cifrada con la cuenta de Windows. */
function elFicheroDelFirmador(): string {
  return join(app.getPath('userData'), 'firmador.dat');
}

/** De DER a PEM, para el TLS con el certificado al hablar con Hacienda. */
function aPem(der: Uint8Array, etiqueta: string): string {
  const b64 = Buffer.from(der).toString('base64').replace(/.{64}/g, '$&\n');
  return `-----BEGIN ${etiqueta}-----\n${b64}\n-----END ${etiqueta}-----\n`;
}

/**
 * **A Hacienda, con el certificado** (requerimiento, art. 18): SOAP por HTTPS con TLS mutuo. La clave
 * solo vive en memoria mientras dura la llamada.
 */
function aHacienda(
  direccion: string,
  soap: string,
  clave: Uint8Array,
  certificado: Uint8Array,
): Promise<string> {
  return new Promise((resolver, fallar) => {
    const peticion = request(
      direccion,
      {
        method: 'POST',
        key: aPem(clave, 'PRIVATE KEY'),
        cert: aPem(certificado, 'CERTIFICATE'),
        headers: { 'content-type': 'text/xml; charset=utf-8', soapaction: '' },
        timeout: 120_000,
      },
      (respuesta) => {
        const trozos: Buffer[] = [];
        respuesta.on('data', (t: Buffer) => trozos.push(t));
        respuesta.on('end', () => {
          resolver(Buffer.concat(trozos).toString('utf8'));
        });
      },
    );
    peticion.on('timeout', () => {
      peticion.destroy(new Error('Hacienda no contesta.'));
    });
    peticion.on('error', fallar);
    peticion.end(soap);
  });
}

async function enBytes(respuesta: Response): Promise<Uint8Array> {
  if (!respuesta.ok) throw new Error(`Contesta ${String(respuesta.status)}`);
  return new Uint8Array(await respuesta.arrayBuffer());
}

function crearElFirmador(): ElFirmador {
  return new ElFirmador({
    ejecutar: async (nombre, entrada) => {
      if (conEstook === null || conLaLlave === null) {
        return { ok: false, error: { codigo: 'sin_red' } };
      }
      const r = await conEstook.ejecutar<never>(nombre, { llave: conLaLlave, ...entrada });
      return r.ok ? { ok: true, datos: r.datos } : { ok: false, error: { codigo: r.error.codigo } };
    },
    ocsp: async (direccion, pregunta) =>
      enBytes(
        await fetch(direccion, {
          method: 'POST',
          headers: { 'content-type': 'application/ocsp-request' },
          body: Buffer.from(pregunta),
          signal: AbortSignal.timeout(15_000),
        }),
      ),
    descargar: async (direccion) =>
      enBytes(await fetch(direccion, { signal: AbortSignal.timeout(15_000) })),
    aHacienda,
    guardar: (texto) => {
      escribirEnElDisco(elFicheroDelFirmador(), texto);
    },
    leer: () => leerDelDisco(elFicheroDelFirmador()),
    ahora: () => Date.now(),
  });
}

function guardarElCentro(texto: string): void {
  escribirEnElDisco(elFicheroDelCentro(), texto);
}

function leerElCentro(): string | null {
  return leerDelDisco(elFicheroDelCentro());
}

/** Solo la web de Estook TPV habla con el programa; un enlace que se abra no. */
function esDeEstook(evento: IpcMainEvent | IpcMainInvokeEvent): boolean {
  try {
    return new URL(evento.senderFrame?.url ?? '').origin === SU_ORIGEN;
  } catch {
    return false;
  }
}

function conectar(datos: LoQueNecesitaLaCaja): void {
  if (datos.llave === conLaLlave && cola !== null) {
    cola.despertar();
    return;
  }
  desconectar();
  conLaLlave = datos.llave;
  void laHuellaDeLaLlave(datos.llave).then((huella) => {
    if (conLaLlave === datos.llave) laHuella = huella;
  });
  void empezarElCentro();
  const cliente = crearCliente({ base: datos.api, token: () => null });
  conEstook = cliente;
  // **El firmador** (0158): con la llave, mira cada poco si hay algo que firmar.
  void firmador?.trabajar().catch(() => undefined);
  relojDelFirmador = setInterval(() => {
    void firmador?.trabajar().catch(() => undefined);
  }, EL_FIRMADOR_CADA_MS);
  // **Los PIN del local** (0124): con internet, cada poco, para comprobarlos cuando falte. La
  // API solo los da a la caja de centro que ha permitido un encargado (0211): a otra le contesta que
  // no, y la que lo fue borra los que tuviera. Sin internet no contesta, y no se borra nada.
  const recogerLasPersonas = async () => {
    const respuesta = await cliente.ejecutar<LosPinDelCentro>('los_pin_del_centro', {
      llave: datos.llave,
    });
    if (conLaLlave !== datos.llave) return;
    if (respuesta.ok) centro?.saberLasPersonas(respuesta.datos);
    else if (respuesta.error.codigo === 'sin_permiso') centro?.olvidarLasPersonas();
  };
  void recogerLasPersonas();
  relojDeLasPersonas = setInterval(() => {
    void recogerLasPersonas();
  }, LAS_PERSONAS_CADA_MS);
  cola = new LaColaEnMarcha(
    {
      leerLaCola: async () => {
        // Desde la 1.20.0 (0280) dice qué logo tiene, para que solo baje el nuevo.
        const respuesta = await pedirConLaVersionDelLogo(
          (logo) =>
            cliente.ejecutar<LaColaQueDaLaApi>('la_cola_de_la_caja', {
              llave: datos.llave,
              // Desde la 1.3.0 (T6 · 2 · 1, 0136) sabe imprimir el papel con el QR tributario.
              papeles: VERSION_DEL_PAPEL_CON_PEGATINA,
              ...logo,
            }),
          elLogo?.laVersion(laHuella) ?? null,
        );
        if (!respuesta.ok) {
          // No es una caja, o la desvincularon: no hay nada que imprimir aquí.
          if (
            respuesta.error.codigo === 'sin_permiso' ||
            respuesta.error.codigo === 'aparato_retirado'
          ) {
            desconectar();
            centro?.olvidar();
          }
          throw new Error(respuesta.error.codigo);
        }
        // Antes de imprimir esta vuelta: si acaba de cambiar, el primer ticket ya sale con el suyo.
        if (laHuella !== null) elLogo?.saber(laHuella, respuesta.datos.logo);
        return respuesta.datos;
      },
      apuntar: async (lo: LoQueSeApunta) => {
        const respuesta = await cliente.ejecutar('apuntar_lo_impreso', {
          llave: datos.llave,
          ...lo,
        });
        // Lo que ya salió no se imprime otra vez (0216): se apunta en la vuelta siguiente.
        if (!respuesta.ok) throw new Error(respuesta.error.codigo);
      },
      mandar: (impresora, papel) => caminos.mandar(impresora, papel),
      comoEsta: (impresora) => caminos.comoEsta(impresora),
      volverAEncontrar,
      // Se le dice a la API, que la apunta y avisa en Ajustes: «Se ha vuelto a encontrar sola».
      apuntarLaDireccion: async (id, direccion) => {
        await cliente.ejecutar('apuntar_la_direccion_nueva', {
          llave: datos.llave,
          impresora_id: id,
          direccion,
        });
      },
    },
    60_000,
    (vuelta) => {
      lasSuyas = vuelta.impresoras;
      // Con internet, lo que el centro necesitará cuando falte: se guarda en el disco.
      const sabe = vuelta.elCentro;
      if (sabe !== undefined && laHuella !== null) centro?.saber(laHuella, sabe);
      // El toque al segundo, con el tema que dio la API: así se entera al momento.
      if (escucha === null && vuelta.temaAlSegundo !== null) {
        escucha = escucharAlSegundo(
          datos.supabase,
          vuelta.temaAlSegundo,
          (canal) => {
            if (canal.startsWith('impresion:') || canal.startsWith('servicio:')) {
              cola?.despertar();
              void firmador?.trabajar().catch(() => undefined);
            }
          },
          () => undefined,
        );
      }
    },
  );
  cola.empezar();
}

function desconectar(): void {
  if (relojDeLasPersonas !== null) clearInterval(relojDeLasPersonas);
  relojDeLasPersonas = null;
  if (relojDelFirmador !== null) clearInterval(relojDelFirmador);
  relojDelFirmador = null;
  conEstook = null;
  cola?.parar();
  escucha?.parar();
  cola = null;
  escucha = null;
  conLaLlave = null;
  lasSuyas = [];
}

/**
 * **Buscar impresoras** (0179): en la red del local y en Windows (sus colas, las USB sin controlador,
 * los puertos serie y Bluetooth, los cajones OPOS), a la vez.
 */
async function buscarImpresoras(): Promise<ImpresoraEncontrada[]> {
  const [enLaRed, enWindows] = await Promise.all([buscarEnLaRed(), buscarEnWindows()]);
  const todas = [...enLaRed, ...enWindows];
  lasVistas = new Set(todas.map((e) => `${e.camino ?? 'red'}|${e.direccion}`));
  return todas;
}

async function buscarEnLaRed(): Promise<ImpresoraEncontrada[]> {
  const encontradas = await buscarEnDosPasadas(lasRedesDelPc());
  // A lo que el local no ha elegido no se le manda nada: el 9100 de una de oficina imprime.
  const deLaRed = lasSuyas.filter((s) => (s.camino ?? 'red') === 'red');
  const conNombre = await losNombres(encontradas, new Set(deLaRed.map((s) => s.direccion)), {
    porEscPos: (direccion) => suNombre(direccion),
    porSuWeb: (host) => elNombreDeSuWeb(host),
  });
  // Recién llamadas a la puerta, Windows sabe su MAC: su huella, por si el router la cambia.
  const arp = await laTablaArp();
  return conNombre.map(({ direccion, modelo }) => {
    const mac = arp.get(elHost(direccion));
    const huella = mac === undefined ? {} : { mac };
    const supuesto = elIdiomaPorElNombre(modelo ?? '');
    return {
      direccion,
      modelo,
      camino: 'red' as const,
      clase: 'impresora' as const,
      idioma: supuesto.idioma,
      conocida: modelo !== null && supuesto.conocida,
      impacto: supuesto.impacto,
      huella,
      yaDadaDeAlta: laQueYaEsta(lasSuyas, 'red', direccion, huella),
    };
  });
}

async function buscarEnWindows(): Promise<ImpresoraEncontrada[]> {
  if (ayudante === null) return [];
  const { colas, puertosUsb } = await ayudante.impresoras();
  const puertos = await ayudante.puertos();
  const opos = await ayudante.cajonesOpos();
  return loQueHayEnWindows(colas, puertosUsb, puertos, opos, lasSuyas);
}

/**
 * **Volver a encontrar la que no responde** (0179), por su huella: en la red, la IP que tiene ahora su
 * MAC; por USB, la cola del puerto con su fabricante, modelo y número de serie. Como mucho, una vez
 * cada 2 minutos por impresora: buscar en la red tarda unos segundos.
 */
async function volverAEncontrar(impresora: ImpresoraDeLaCola): Promise<string | null> {
  const huella = impresora.como?.huella;
  if (huella === undefined) return null;
  const antes = buscadaEn.get(impresora.id) ?? 0;
  if (Date.now() - antes < BUSCARLA_CADA_MS) return null;
  buscadaEn.set(impresora.id, Date.now());
  const camino = impresora.camino ?? 'red';
  if (camino === 'red' && huella.mac !== undefined) {
    const contestan = await buscarEnDosPasadas(lasRedesDelPc());
    return dondeEstaLaMac(huella.mac, await laTablaArp(), contestan);
  }
  if ((camino === 'usb' || camino === 'windows') && huella.usb !== undefined && ayudante !== null) {
    const { colas, puertosUsb } = await ayudante.impresoras();
    return laColaDelUsb(huella.usb, colas, puertosUsb);
  }
  return null;
}

/** Lo que la web pide para una impresora directa, comprobado: nulo si no vale. */
function laDirecta(v: unknown): ImpresoraDirecta | null {
  if (v === null || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const camino = o['camino'];
  const direccion = o['direccion'];
  const ancho = o['anchoMm'];
  if (!(CAMINOS_EN_WINDOWS as readonly unknown[]).includes(camino)) return null;
  if (typeof direccion !== 'string' || direccion.length < 2 || direccion.length > 120) return null;
  if (typeof ancho !== 'number') return null;
  return { camino: camino as CaminoDeLaImpresora, direccion, anchoMm: ancho };
}

/** **Solo a lo que se acaba de encontrar, o a las suyas**: la web no manda bytes a donde quiera. */
async function sePuedeHablarle(impresora: ImpresoraDirecta): Promise<boolean> {
  if (impresora.camino === 'red') {
    const contestan = await lasQueContestan([elHost(impresora.direccion)]);
    return contestan.includes(impresora.direccion);
  }
  return (
    lasVistas.has(`${impresora.camino}|${impresora.direccion}`) ||
    lasSuyas.some((s) => s.camino === impresora.camino && s.direccion === impresora.direccion)
  );
}

/** **El cajón de esta caja**: el cajón suelto, si lo hay; si no, la impresora con el cajón. */
function elCajonDeLaCaja(): ImpresoraParaMandar | null {
  return (
    lasSuyas.find((s) => s.clase === 'cajon') ?? lasSuyas.find((s) => s.tieneCajon === true) ?? null
  );
}

/** **Lo que queda por imprimir o subir** (0172 §4): con algo, no se actualiza. Nulo si nada. */
function loQueQueda(): string | null {
  if (cola?.ocupada() === true || (cola?.comoVa().porSalir ?? 0) > 0) {
    return 'Queda algo por imprimir';
  }
  if ((centro?.comoEsta().porImprimir ?? 0) > 0) return 'Queda algo por imprimir';
  if (leerDelDisco(elFicheroDeLoPorSubir()) !== null) return 'Queda algo por subir';
  if ((firmador?.comoVa().porSubir ?? 0) > 0) return 'Queda algo por subir';
  return null;
}

function crearLaVentana(): void {
  ventana = new BrowserWindow({
    width: 1366,
    height: 768,
    minWidth: 1024,
    minHeight: 640,
    backgroundColor: '#0f1719',
    title: 'Estook TPV',
    autoHideMenuBar: true,
    icon: join(__dirname, '..', 'recursos', 'icono.png'),
    webPreferences: {
      preload: join(__dirname, 'puente.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  ventana.maximize();
  // Fuera de Estook TPV no se navega dentro de la caja: un enlace de fuera se abre en el navegador.
  ventana.webContents.on('will-navigate', (evento, direccion) => {
    if (new URL(direccion).origin !== SU_ORIGEN) {
      evento.preventDefault();
      if (direccion.startsWith('https://')) void shell.openExternal(direccion);
    }
  });
  ventana.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  void ventana.loadURL(LA_WEB);
  ventana.on('closed', () => {
    ventana = null;
  });
}

/**
 * **La vuelta de Google** (0171): Windows abre `estook-tpv://google?…` y llega aquí, al abrir el
 * programa o en `second-instance`. Se le pasa a la ventana; si aún no escucha, se guarda para cuando
 * pregunte (`caja:la-vuelta-que-espera`), una vez.
 */
let vueltaQueEspera: VueltaDeGoogleALaCaja | null = null;

function llegaLaVueltaDeGoogle(argumentos: readonly string[]): void {
  const vuelta = laVueltaDeGoogleEn(argumentos);
  if (vuelta === null) return;
  if (ventana === null || ventana.webContents.isLoading()) {
    vueltaQueEspera = vuelta;
    return;
  }
  ventana.webContents.send('caja:vuelta-de-google', vuelta);
}

/** Que Windows le dé a la caja los enlaces `estook-tpv://` (también lo apunta el instalador). */
function apuntarElEsquema(): void {
  if (process.defaultApp && process.argv[1] !== undefined) {
    // Arrancada con `electron .`, para probar: se apunta con su camino.
    app.setAsDefaultProtocolClient(ESQUEMA_DE_LA_CAJA, process.execPath, [process.argv[1]]);
  } else {
    app.setAsDefaultProtocolClient(ESQUEMA_DE_LA_CAJA);
  }
}

// Una sola caja por PC: abrirla otra vez trae la que ya está delante.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_evento, argumentos) => {
    llegaLaVueltaDeGoogle(argumentos);
    if (ventana === null) return;
    if (ventana.isMinimized()) ventana.restore();
    ventana.focus();
  });
  // Si el programa se abrió con la vuelta (estaba cerrado), se guarda para la ventana.
  vueltaQueEspera = laVueltaDeGoogleEn(process.argv);

  app
    .whenReady()
    .then(() => {
      Menu.setApplicationMenu(null);

      apuntarElEsquema();
      // **Entrar con Google** (0171): solo una ida a Google preparada por la caja, en el navegador.
      ipcMain.handle('caja:ir-a-google', async (evento, direccion: unknown) => {
        if (!esDeEstook(evento) || typeof direccion !== 'string' || !esLaIdaAGoogle(direccion)) {
          return false;
        }
        try {
          await shell.openExternal(direccion);
          return true;
        } catch {
          return false;
        }
      });
      ipcMain.handle('caja:la-vuelta-que-espera', (evento) => {
        if (!esDeEstook(evento)) return null;
        const vuelta = vueltaQueEspera;
        vueltaQueEspera = null;
        return vuelta;
      });

      ipcMain.on('caja:version', (evento) => {
        evento.returnValue = esDeEstook(evento) ? app.getVersion() : null;
      });
      ipcMain.on('caja:conectar', (evento, datos: LoQueNecesitaLaCaja) => {
        if (
          esDeEstook(evento) &&
          typeof datos.llave === 'string' &&
          typeof datos.api === 'string'
        ) {
          conectar(datos);
        }
      });
      ipcMain.on('caja:desconectar', (evento) => {
        if (esDeEstook(evento)) {
          desconectar();
          centro?.olvidar();
        }
      });
      // **Lo que espera a subir, en el disco** (0157): síncrono, para que al decir «cobrado» ya esté
      // escrito. Vacío, se borra el fichero.
      ipcMain.on('caja:leer-por-subir', (evento) => {
        try {
          evento.returnValue = esDeEstook(evento) ? leerDelDisco(elFicheroDeLoPorSubir()) : null;
        } catch {
          evento.returnValue = null;
        }
      });
      ipcMain.on('caja:guardar-por-subir', (evento, texto: unknown) => {
        if (!esDeEstook(evento) || (typeof texto !== 'string' && texto !== null)) {
          evento.returnValue = false;
          return;
        }
        try {
          if (texto === null) rmSync(elFicheroDeLoPorSubir(), { force: true });
          else escribirEnElDisco(elFicheroDeLoPorSubir(), texto);
          evento.returnValue = true;
        } catch {
          evento.returnValue = false;
        }
      });
      // **El certificado de «sin envío»** (0158): se abre aquí y su clave no sale de la caja.
      ipcMain.handle(
        'caja:poner-el-certificado',
        async (evento, fichero: unknown, contrasena: unknown, nif: unknown, zona: unknown) => {
          if (
            !esDeEstook(evento) ||
            firmador === null ||
            !(fichero instanceof Uint8Array) ||
            typeof contrasena !== 'string' ||
            typeof nif !== 'string' ||
            typeof zona !== 'string'
          ) {
            return { ok: false, porque: 'no_se_lee', problemas: [] };
          }
          return firmador.ponerElCertificado(fichero, contrasena, nif, zona);
        },
      );
      ipcMain.handle('caja:como-va-el-firmador', (evento) =>
        esDeEstook(evento) && firmador !== null ? firmador.comoVa() : null,
      );
      ipcMain.handle('caja:el-centro', async (evento) =>
        esDeEstook(evento) && centro !== null
          ? { ...centro.comoEsta(), windows: await loQueDiceWindows() }
          : { escucha: false, direcciones: [], porque: null, porImprimir: 0 },
      );
      // **Los avisos de Windows** (0124): la pantalla ya dijo qué contestar; ahora pregunta.
      ipcMain.handle('caja:escuchar-en-la-red', async (evento) => {
        if (!esDeEstook(evento) || centro === null) return;
        await centro.abrirALaRed();
        // Lo que contestó se ve en un rato: se vuelve a mirar sin esperar a lo de siempre.
        for (const espera of [10_000, 30_000, 90_000]) {
          setTimeout(() => {
            void loQueDiceWindows(0);
          }, espera);
        }
      });
      ipcMain.handle('caja:abrir-en-windows', async (evento, que: unknown) => {
        if (!esDeEstook(evento) || (que !== 'cortafuegos' && que !== 'red')) return;
        const dice = await loQueDiceWindows();
        abrirEnWindows(que, dice.red?.por ?? null, (direccion) => shell.openExternal(direccion));
      });
      ipcMain.handle('caja:buscar', async (evento) =>
        esDeEstook(evento) ? buscarImpresoras() : [],
      );
      ipcMain.handle(
        'caja:imprimir-directo',
        async (evento, direccion: unknown, anchoMm: unknown, papel: unknown) => {
          if (!esDeEstook(evento) || typeof direccion !== 'string' || !esPapelCompuesto(papel)) {
            return { salio: false, porque: 'No se puede' };
          }
          // Solo a una que acaba de contestar en la red: la web no manda bytes a donde quiera.
          const encontradas = await lasQueContestan([elHost(direccion)]);
          if (!encontradas.includes(direccion)) return { salio: false, porque: 'No responde' };
          return caminos.mandar(
            { direccion, anchoMm: typeof anchoMm === 'number' ? anchoMm : 80 },
            papel,
          );
        },
      );
      // ── Desde la 1.10.0 (0179): impresoras de todas las marcas, el cajón y la versión nueva ──
      ipcMain.handle(
        'caja:imprimir-con',
        async (evento, impresora: unknown, como: unknown, papel: unknown): Promise<ComoSalio> => {
          const directa = laDirecta(impresora);
          if (!esDeEstook(evento) || directa === null || !esPapelCompuesto(papel)) {
            return { salio: false, porque: 'No se puede' };
          }
          if (!(await sePuedeHablarle(directa))) return { salio: false, porque: 'No responde' };
          return caminos.mandar({ ...directa, como: leerElComo(como) }, papel);
        },
      );
      ipcMain.handle(
        'caja:probar-las-letras',
        async (evento, impresora: unknown, idioma: unknown, tabla: unknown): Promise<ComoSalio> => {
          const directa = laDirecta(impresora);
          if (
            !esDeEstook(evento) ||
            directa === null ||
            !(IDIOMAS_DE_LA_IMPRESORA as readonly unknown[]).includes(idioma) ||
            !(TABLAS_DE_LETRAS as readonly unknown[]).includes(tabla)
          ) {
            return { salio: false, porque: 'No se puede' };
          }
          if (!(await sePuedeHablarle(directa))) return { salio: false, porque: 'No responde' };
          return caminos.probarLasLetras(
            directa,
            idioma as IdiomaDeLaImpresora,
            tabla as TablaDeLetras,
          );
        },
      );
      ipcMain.handle('caja:leer-el-sensor', async (evento, impresora: unknown, como: unknown) => {
        const directa = laDirecta(impresora);
        if (!esDeEstook(evento) || directa === null || !(await sePuedeHablarle(directa))) {
          return null;
        }
        return caminos.elSensor({ ...directa, como: leerElComo(como) });
      });
      ipcMain.handle(
        'caja:preparar-sin-controlador',
        async (evento, puerto: unknown, nombre: unknown) => {
          if (
            !esDeEstook(evento) ||
            ayudante === null ||
            typeof puerto !== 'string' ||
            typeof nombre !== 'string' ||
            !lasVistas.has(`usb|${puerto}`)
          ) {
            return { porque: 'No se puede' };
          }
          const hecho = await ayudante.prepararUsb(puerto, nombre);
          if ('cola' in hecho) lasVistas.add(`usb|${hecho.cola}`);
          return hecho;
        },
      );
      ipcMain.handle('caja:como-esta-el-cajon', async (evento) => {
        if (!esDeEstook(evento)) return { estado: null };
        const cajon = elCajonDeLaCaja();
        if (cajon === null) return { estado: null };
        // Mientras la cola imprime, a la impresora no se le pregunta: lo último que dijo.
        if (cola?.ocupada() !== true) elCajonDijo = await caminos.elCajon(cajon);
        return { estado: elCajonDijo };
      });
      ipcMain.handle('caja:la-version-nueva', (evento) =>
        esDeEstook(evento) ? laVersionNueva : null,
      );
      ipcMain.handle('caja:actualizar-ahora', (evento) => {
        if (!esDeEstook(evento) || laVersionNueva === null) {
          return { ok: false, porque: 'No hay versión nueva' };
        }
        const queda = loQueQueda();
        if (queda !== null) return { ok: false, porque: queda };
        // Se cierra, se pone sin preguntar y se vuelve a abrir sola.
        setTimeout(() => {
          electronUpdater.autoUpdater.quitAndInstall(true, true);
        }, 300);
        return { ok: true };
      });
      ipcMain.handle('caja:como-va', async (evento) => {
        const va = cola?.comoVa() ?? { conectada: false, porSalir: 0 };
        if (!esDeEstook(evento)) return { conectada: false, porSalir: 0, porCable: null };
        const red = (await loQueDiceWindows()).red;
        return { ...va, porCable: red === null ? null : red.por === 'cable' };
      });
      ipcMain.handle('caja:arranca-con-windows', (evento) =>
        esDeEstook(evento) ? app.getLoginItemSettings().openAtLogin : false,
      );
      ipcMain.handle('caja:poner-arranca-con-windows', (evento, si: unknown) => {
        if (esDeEstook(evento) && typeof si === 'boolean')
          app.setLoginItemSettings({ openAtLogin: si });
      });

      // **El centro** (0123): escucha desde que la caja sabe de qué local es, aunque sea sin red.
      centro = new ElCentro([SU_ORIGEN], app.getVersion(), {
        imprimir: (impresora, papel) => caminos.mandar(impresora, papel),
        guardar: guardarElCentro,
        leer: leerElCentro,
        ahora: () => Date.now(),
        // En «sin envío», sin internet sale el ticket firmado aquí (0159); si no puede, justificante.
        firmarSinInternet: (cobro) =>
          firmador === null ? Promise.resolve(null) : firmador.firmarSinInternet(cobro),
      });
      if (centro.loLlegado().length > 0 || leerElCentro() !== null) void empezarElCentro();
      firmador = crearElFirmador();
      elLogo = new ElLogoDeLaCaja({
        leer: () => leerDelDisco(elFicheroDelLogo()),
        guardar: (texto) => {
          escribirEnElDisco(elFicheroDelLogo(), texto);
        },
      });
      void firmador.alArrancar().catch(() => undefined);
      // Lo que dice Windows cambia poco: se mira cada pocos minutos, sin parar nada.
      setInterval(() => {
        void loQueDiceWindows(0);
      }, WINDOWS_CADA_MS);

      crearLaVentana();

      // **El ayudante** (0179): se arranca la primera vez que hace falta.
      const suCamino = elCaminoDelAyudante();
      if (suCamino !== null) ayudante = new ElAyudante(suCamino);

      // **Las actualizaciones**: se descargan solas y se ponen al cerrar el programa (Anexo 10.12).
      // Desde la 1.10.0 (0172 §4), además, la pantalla avisa y se puede poner ya, si nada espera.
      const { autoUpdater } = electronUpdater;
      autoUpdater.autoInstallOnAppQuit = true;
      autoUpdater.on('update-downloaded', (info: { readonly version: string }) => {
        laVersionNueva = info.version;
      });
      const mirar = () => {
        void autoUpdater.checkForUpdates().catch(() => undefined);
      };
      if (app.isPackaged) {
        mirar();
        setInterval(mirar, 6 * 60 * 60_000);
      }
    })
    .catch(() => {
      app.quit();
    });

  // **Antes de apagarse, el resumen de eventos** (Orden HAC/1177/2024, art. 9.2): se espera un momento
  // a que quede firmado y guardado en el disco; sube con la red cuando la haya.
  let resumenHecho = false;
  app.on('before-quit', (evento) => {
    if (resumenHecho || firmador === null) return;
    evento.preventDefault();
    resumenHecho = true;
    const espera = new Promise((resolver) => setTimeout(resolver, 5_000));
    void Promise.race([firmador.alApagar().catch(() => undefined), espera]).finally(() => {
      app.quit();
    });
  });

  app.on('window-all-closed', () => {
    desconectar();
    centro?.parar();
    ayudante?.parar();
    app.quit();
  });
}

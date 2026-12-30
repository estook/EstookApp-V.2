import { Fragment, useEffect, useState, type ReactNode } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  DESCUENTOS_DE_UN_TOQUE,
  NOMBRE_DE_LA_FORMA_DE_PAGO,
  POR_QUE_NO_VA_EL_DESCUENTO,
  abreElCajon,
  comoSeDiceElDescuento,
  cuantoSeDescuenta,
  elCambio,
  porQueNoVaElDescuento,
  laParte,
  lasPartesIguales,
  unJustificanteNuevo,
  type Descuento,
  type FormaDePago,
  type LoDejadoSinInternet,
  type PapelCompuesto,
  type UnPago,
} from '@estook/dominio';
import { Cargando, ErrorEnCristiano, PapelEnPantalla } from '@estook/ui';
import {
  IconoCerrar,
  IconoCobrar,
  IconoCuenta,
  IconoDesplegar,
  IconoDinero,
  IconoDocumento,
  IconoEtiqueta,
  IconoJuntar,
  IconoMovil,
  IconoPlegar,
  type Icono,
} from '@estook/iconos';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLaCola } from '../ganchos/usarLaSala.ts';
import { DONDE_SE_DESCARGA, laCajaParaWindows } from '../datos/laCajaParaWindows.ts';
import {
  anadirALaCola,
  ponerElTicket,
  ponerElTurno,
  quitarDeLaCola,
} from '../sinInternet/laCola.ts';
import {
  dichoSinInternet,
  estamosSinInternet,
  loQueFalla,
  segunLoQueFalla,
} from '../sinInternet/laConexion.ts';
import {
  cobrarPorLaCaja,
  dejarPorLaCaja,
  elPinPorLaCaja,
  hayCaja,
  llegamosALaCaja,
  reimprimirPorLaCaja,
  vaConDatos,
  type LoQueDiceAlCobrar,
} from '../sinInternet/laCaja.ts';
import {
  armarElCobro,
  cuandoEnElPapel,
  dondeSeCobraSinInternet,
  laMesaConLoGuardado,
  lasLineasDelCobro,
  loConsumidoDelCobro,
  type DondeSeCobraSinInternet,
} from '../sinInternet/cobrarSinInternet.ts';
import { euros, eurosConSimbolo } from '../logica/texto.ts';
import { loPagadoDeLaMesa, loQueFaltaDelPlato, seCobra } from '../logica/loPagado.ts';
import {
  laCocinaLoTieneAun,
  loQueQuedaPorServirEnLaMesa,
  quedaAlgoPorServir,
} from '../logica/loQueQuedaPorServir.ts';
import { Pagado } from '../mesa/Pagado.tsx';
import { irA } from '../navegar.ts';
import type { CobroPendienteEnLaMesa, LaMesa, PlatoDeLaCuenta } from '../datos/tipos.ts';
import { AbrirCaja, ErrorDeLaCaja } from './AbrirCaja.tsx';
import { deEurosACentimos, enLaCasilla } from './dinero.ts';
import { idNuevo, usarLaCaja, usarRecargarLaCaja } from '../ganchos/usarLaCaja.ts';
import type { Cobrado, CobroDejadoEnLaCaja } from './tipos.ts';
import { LaVentanaDeCobrar } from './LaVentanaDeCobrar.tsx';
import { apuntarQuienAbrioElCajon, mirarElCajonYa } from '../ganchos/usarElCajon.ts';
import { CobrarElPendiente } from './CobrarElPendiente.tsx';
import {
  BotonDeCobrar,
  BotonSecundario,
  CasillaDeEuros,
  ConCuantoPaga,
  DebajoDelBoton,
  ElCambioEnGrande,
  ElPinDeQuienCobra,
  ElTotalDelCobro,
  ElVisto,
  EnElDatafono,
  SIN_DECIR,
  enCorto,
  esDelPin,
  lasCuentasDelEfectivo,
  type LoQueDaElCliente,
} from './LasPiezasDelCobro.tsx';

/** Una caja abierta del local, como la dice una API de antes de la 0199. */
interface UnaCajaAbierta {
  readonly turnoId: string;
  readonly nombre: string;
}

type Forma = FormaDePago | 'dividir';
type ComoSeDivide = 'iguales' | 'platos' | 'importe' | 'mixto';

/** **Cobrado sin internet** (0157): lo que se enseña al acabar. */
interface CobradoSinInternet {
  readonly cobroId: string;
  readonly justificante: string;
  readonly importe: number;
  readonly cambio: number;
  readonly propina: number;
  readonly liberada: boolean;
  readonly queda: number;
  readonly impreso: boolean;
  readonly papel: PapelCompuesto | null;
  /** El ticket que firmó la caja en «sin envío» (0159); nulo si se dio el justificante. */
  readonly ticket: string | null;
}

/** Por qué la caja no apunta un cobro sin internet, dicho para quien cobra. */
function porQueNoSeCobroSinInternet(
  dice: Exclude<LoQueDiceAlCobrar, { ok: true }>,
  enLaCaja: boolean,
) {
  switch (dice.porque) {
    case 'ya_cobrada':
      return dichoSinInternet(
        `Esta cuenta ya la cobró${dice.por === undefined ? ' otro aparato' : ` ${dice.por}`} sin internet${dice.en === undefined ? '' : `, en ${dice.en}`}.`,
        'No la cobres otra vez: mírala en la caja.',
      );
    case 'sin_facturacion':
      return dichoSinInternet(
        'La caja aún no tiene los datos del justificante.',
        'Los aprende en cuanto tiene internet una vez con esta versión: hasta entonces, cobra con internet.',
      );
    case 'no_llega':
      return enLaCaja
        ? dichoSinInternet(
            'La caja no contesta por dentro.',
            'Cierra la caja para Windows y ábrela otra vez: lo cobrado no se pierde.',
          )
        : dichoSinInternet(
            'Este móvil no llega a la caja ahora.',
            'Acércate al wifi del local y vuelve a darle, o cóbralo en la caja.',
          );
    default:
      return dichoSinInternet('La caja no ha podido apuntar el cobro.', 'Vuelve a darle.');
  }
}

/**
 * Lo que cubre un cobro: lo que queda, una parte igual, unos platos (o unas unidades de ellos) o un
 * importe a cuenta (0167).
 */
type LoQueSeCobra =
  | { readonly que: 'toda' }
  | { readonly que: 'parte'; readonly parte: number; readonly de: number }
  | {
      readonly que: 'platos';
      readonly lineas: readonly string[];
      /** Las unidades de los platos que no se pagan enteros: 1 de «4 Cañas» (0167). */
      readonly cantidades?: Readonly<Record<string, number>>;
    }
  | { readonly que: 'importe' };

/** Lo que cubre un cobro, como lo dice lo que espera en la caja. */
function loQueCubreLo(lo: LoQueSeCobra) {
  return {
    que: lo.que,
    lineas: lo.que === 'platos' ? lo.lineas : [],
    parte: lo.que === 'parte' ? lo.parte : null,
    de: lo.que === 'parte' ? lo.de : null,
  };
}

/** Lo que se cobra sin internet: la cuenta, una parte o platos enteros (la caja no sabe más). */
function vaSinInternet(lo: LoQueSeCobra): lo is Exclude<LoQueSeCobra, { readonly que: 'importe' }> {
  return lo.que !== 'importe' && !(lo.que === 'platos' && lo.cantidades !== undefined);
}

/**
 * **Lo que se cobra en efectivo ahora** (0260): la cuenta, una parte, unos platos o lo que falta de un
 * pago mixto. Todos pasan por lo mismo: con cuánto paga, el cambio y, en la caja, el PIN.
 */
interface LoEnEfectivo {
  readonly lo: LoQueSeCobra;
  /** Lo que salda el cobro entero, con lo que se paga de otra forma. */
  readonly importe: number;
  /** Lo que se paga en efectivo de eso. */
  readonly enEfectivo: number;
  /** Lo demás que se paga a la vez: la tarjeta de un mixto, los cheques. */
  readonly otros: readonly UnPago[];
  /** «Parte 2», «Lo marcado»; sin nada, la cuenta. */
  readonly que?: string;
}

/** Con cuánto paga y lo que deja, como viaja a la caja (0260). Vacío si no se dijo. */
interface LoQueSeEntrega {
  readonly entregado?: number;
  readonly propina?: number;
}

/** Lo que un camarero le lleva a la caja: lo que acaba de dejar, o lo que ya esperaba allí. */
type LoQueSeLleva = LoQueSeEntrega &
  Partial<Pick<CobroPendienteEnLaMesa, 'por' | 'esMio'>> &
  Pick<CobroPendienteEnLaMesa, 'id' | 'que' | 'lineas' | 'parte' | 'de' | 'importe' | 'enEfectivo'>;

/** Un cobro que abre el cajón, esperando el PIN de quien cobra. */
interface LoQueEsperaElPin {
  readonly lo: LoQueSeCobra;
  readonly importe: number;
  readonly pagos: readonly UnPago[];
  readonly propina: number;
}

/**
 * **El PIN sirve para la cuenta que se está cobrando** (0260): al dividirla, quien cobra lo teclea en la
 * primera parte en efectivo y no en cada una. Se olvida al cerrar la ventana o a los dos minutos de no
 * cobrar nada, por si la deja abierta.
 */
const EL_PIN_SE_OLVIDA_MS = 2 * 60_000;

const NO_VA_SIN_INTERNET = dichoSinInternet(
  'Sin internet no se cobra un importe ni unas unidades sueltas.',
  'Cóbralo entero, a partes iguales o por platos enteros, o espera a que vuelva internet.',
);

/** Una caja para Windows de antes de la 1.9.0 no guarda el efectivo dejado con descuento (0173). */
const DEJADO_CON_DESCUENTO_EN_UNA_CAJA_DE_ANTES = dichoSinInternet(
  'La caja no ha guardado el efectivo con descuento: necesita la versión 1.9.0.',
  'Actualiza la caja para Windows, o quita el descuento y déjalo para la caja.',
);

/**
 * **Cobrar: una sola ventana** (0260; la maqueta del 30-dic), venga de donde venga, que **empieza por lo
 * que ya se sabe**: si un camarero trae el efectivo, lo que trae y el cambio; si ya se dijo cómo paga (la
 * venta rápida), esa forma; y si no, «¿Cómo paga?».
 *
 * (Anexo 10.5; maqueta del 9-nov, tramo 2) El total en grande; **efectivo** con billetes
 * de un toque y el cambio a la vista; **tarjeta** en el datáfono de siempre; **Bizum y cheque** si el
 * local los enciende; y **dividir**: a partes iguales, por platos, o efectivo y tarjeta. Cada cobro, su
 * ticket, que sale solo; con efectivo o cheque, el cajón se abre. **Sin caja abierta no se cobra**: se
 * abre ahí mismo.
 *
 * **En la mesa, con el comandero** (0145; Richi, 10-nov): tarjeta (el datáfono de siempre), Bizum y
 * cheque se cobran aquí mismo. **El efectivo se deja para la caja**, a nombre de quien lo deja: allí
 * sale «Cobro pendiente · Mesa 4» y se cobra con un PIN, que es donde está el cajón. Dividido igual:
 * lo que es de tarjeta se cobra ya, y el efectivo va a la caja en el mismo ticket.
 */
export function Cobrar({
  mesa: laMesaLeida,
  sinMandarAqui,
  pendientes: losPendientes = [],
  elQueSeAbre,
  alVolver,
  alAcabar,
  formaDeEntrada = null,
  textoDeAcabar = 'Listo · la mesa queda libre',
  textoSiSigue = 'Listo',
  alDejarloEnLaCaja,
  alPedirLaCuenta,
  laQueSeAbre,
}: {
  readonly mesa: LaMesa | undefined;
  /** Lo pedido en esta tablet que no ha salido de ella: hay que mandarlo antes. */
  readonly sinMandarAqui: number;
  /** El efectivo de esta mesa que espera en la caja (0145). */
  readonly pendientes?: readonly CobroPendienteEnLaMesa[];
  /** Con qué efectivo pendiente se empieza (el «Cobrar» de «Ahora»). Sin él, el de la cuenta entera. */
  readonly elQueSeAbre?: string | null;
  readonly alVolver: () => void;
  /** La mesa ha quedado libre. */
  readonly alAcabar: () => void;
  /**
   * **Con qué se empieza** (la venta rápida, 0148): el método tocado, y se va derecho a él. Nulo: no se
   * sabe, y se pregunta «¿Cómo paga?».
   */
  readonly formaDeEntrada?: Forma | null;
  /** El botón del final cuando todo está cobrado: en la venta rápida no hay mesa que quede libre. */
  readonly textoDeAcabar?: string;
  /**
   * **El botón del final si sigue abierta, ya pagada** (0186): la venta rápida o un pedido para llevar
   * con la cocina aún haciéndolo. No está entregado: el texto no lo dice.
   */
  readonly textoSiSigue?: string;
  /**
   * **El efectivo, dejado para la caja** desde el comandero (la Ampliación, 0153, fallo 3): en la
   * venta rápida ya está hecha, no queda a medias. Sin esto, «Listo» vuelve como siempre.
   */
  readonly alDejarloEnLaCaja?: () => void;
  /**
   * **La cuenta para el cliente, sin salir del cobro** (0169; Richi, 7-dic: «no sale la cuenta, ni al
   * cobrar»): la imprime, en papel siempre (0170). Devuelve lo que decir aquí («sale por la impresora
   * Barra», o que no hay impresora y dónde se añade). Sin esto (la venta rápida), no sale.
   */
  readonly alPedirLaCuenta?: () => Promise<{
    readonly dice: string;
    readonly bien: boolean;
  }>;
  /**
   * **La venta rápida que se está abriendo** (0205): la ventana sale al momento, con lo ticado, y la
   * cuenta se abre por detrás. Al cobrar se espera a tenerla: da su número, o nulo si no se pudo (y
   * entonces quien la abría ya dice por qué).
   */
  readonly laQueSeAbre?: () => Promise<string | null>;
}) {
  const { cliente, yo, aparato, seSubeCon } = usarSesion();
  const [laCuentaDice, setLaCuentaDice] = useState<{
    readonly dice: string;
    readonly bien: boolean;
  } | null>(null);
  const caja = usarLaCaja();
  const recargar = usarRecargarLaCaja();
  // **La mesa con lo pedido y lo cobrado sin internet** (0157): se cobra lo que queda de verdad.
  const cola = usarLaCola();
  const mesa = laMesaLeida === undefined ? undefined : laMesaConLoGuardado(laMesaLeida, cola);
  const [hechoSinInternet, setHechoSinInternet] = useState<CobradoSinInternet | null>(null);
  const [noSeCobra, setNoSeCobra] = useState<DondeSeCobraSinInternet | null>(null);
  const [reimpreso, setReimpreso] = useState<string | null>(null);
  const [forma, setForma] = useState<Forma | null>(formaDeEntrada);
  /** Lo que trae un camarero y se está cobrando: se queda aunque la sala se refresque al cobrarlo. */
  const [elQueTrae, setElQueTrae] = useState<CobroPendienteEnLaMesa | null>(null);
  /** El que se acaba de cobrar: fuera, aunque la sala aún no se haya vuelto a leer. */
  const [cobradoYa, setCobradoYa] = useState<string | null>(null);
  const pendientes = losPendientes.filter((p) => p.id !== cobradoYa);
  /** «Más opciones» desde lo que trae un camarero: la ventana entera, con lo suyo sin cobrar aún. */
  const [deOtraForma, setDeOtraForma] = useState(false);
  /** Lo que se está cobrando en efectivo, si no es la cuenta entera. */
  const [elEfectivo, setElEfectivo] = useState<LoEnEfectivo | null>(null);
  const [esperaElPin, setEsperaElPin] = useState<LoQueEsperaElPin | null>(null);
  const [suPin, setSuPin] = useState<{ readonly pin: string; readonly hasta: number } | null>(null);
  const [divide, setDivide] = useState<ComoSeDivide>('iguales');
  const [partes, setPartes] = useState(2);
  /** Con cuánto paga, y la propina del cambio (0140, 0260). */
  const [loQueDa, setLoQueDa] = useState<LoQueDaElCliente>(SIN_DECIR);
  const [enEfectivo, setEnEfectivo] = useState('20,00');
  const [enCheques, setEnCheques] = useState('');
  const [restoCon, setRestoCon] = useState<'efectivo' | 'tarjeta' | null>(null);
  const [marcadas, setMarcadas] = useState<ReadonlySet<string>>(new Set());
  /** Por platos, cuántas unidades paga de cada uno (0167); sin decirlo, las que faltan. */
  const [cuantas, setCuantas] = useState<ReadonlyMap<string, number>>(new Map());
  /** «Un importe» (0167): lo que paga a cuenta, escrito. */
  const [aCuenta, setACuenta] = useState('');
  /** «Liberar mesa después del cobro» (0167): sin tocarla, como esté en los ajustes. */
  const [liberar, setLiberar] = useState<boolean | null>(null);
  /** **El descuento** (0173): 5, 10, 20 % u otro; nulo, sin descuento. */
  const [descuento, setDescuento] = useState<Descuento | null>(null);
  /** La cuenta, plegada bajo la cifra (la maqueta no la enseña); por platos, siempre abierta. */
  const [verLaCuenta, setVerLaCuenta] = useState(false);
  const [cobroId, setCobroId] = useState(idNuevo);
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);
  const [hecho, setHecho] = useState<Cobrado | null>(null);
  /**
   * **La parte cobrada, sin salir de Dividir** (Richi, 6-dic: «que no te saque de la cuenta y te
   * deje cobrar uno a uno»). Una parte o unos platos que no son los últimos se confirman aquí
   * mismo, en verde, con su ticket; la pantalla del ✓ sale con el último cobro o si hay cambio.
   */
  const [parteCobrada, setParteCobrada] = useState<Cobrado | null>(null);
  // Los tickets de cada parte, para decirlos todos al acabar (Richi, 6-dic).
  const [losTickets, setLosTickets] = useState<readonly string[]>([]);
  /** El efectivo dejado para la caja, con lo que se le lleva y el cambio que toca (0260). */
  const [dejado, setDejado] = useState<LoQueSeLleva | null>(null);
  /** En el móvil, lo que esperaba en la caja y al final paga con tarjeta. */
  const [alFinalConTarjeta, setAlFinalConTarjeta] = useState(false);
  const [abriendoLaCaja, setAbriendoLaCaja] = useState(false);

  // El PIN se olvida solo si la ventana se queda abierta.
  useEffect(() => {
    if (suPin === null) return undefined;
    const reloj = setTimeout(
      () => {
        setSuPin(null);
      },
      Math.max(0, suPin.hasta - Date.now()),
    );
    return () => {
      clearTimeout(reloj);
    };
  }, [suPin]);

  if (mesa === undefined || caja.isLoading || caja.data === undefined) {
    return caja.error === null ? <Cargando que="la cuenta" /> : <ErrorDeLaCaja />;
  }
  const c = caja.data;
  /** **Sin cajón** (el comandero): se cobra lo que no es efectivo; el efectivo va a la caja. */
  const enLaMesa = c.cajon === null;

  // ── Antes de cobrar ──────────────────────────────────────────────────────────────
  if (!enLaMesa && (c.abierta === null || abriendoLaCaja)) {
    return (
      <Marco titulo={mesa.titulo} alVolver={alVolver} ancha={abriendoLaCaja}>
        {!abriendoLaCaja ? (
          <div className="flex flex-col items-start gap-e4">
            <p className="text-pantalla font-bold">Abre la caja para cobrar</p>
            <p className="text-texto-suave">
              Pedir y mandar a cocina siguen igual. Se abre aquí mismo, con lo que quedó en el cajón
              al cerrar.
            </p>
            <button
              type="button"
              onClick={() => {
                setAbriendoLaCaja(true);
              }}
              className="min-h-toque-cocina rounded-[16px] boton-efectivo px-e6 letra-[17px] font-bold"
            >
              Abrir caja
            </button>
          </div>
        ) : (
          <AbrirCaja
            alAbrir={() => {
              setAbriendoLaCaja(false);
            }}
            alVolver={() => {
              setAbriendoLaCaja(false);
            }}
          />
        )}
      </Marco>
    );
  }
  // **En sala, cobrar no manda nada** (Richi, 6-dic): se cobra lo mandado, y lo que está sin mandar en
  // este aparato se queda para después. En la barra y para llevar, como siempre (la venta rápida
  // manda y cobra a la vez). Con una API de antes, que cobra la cuenta entera, como antes.
  if (sinMandarAqui > 0 && (mesa.tipo !== 'mesa' || mesa.cobrado?.ronda === undefined)) {
    return (
      <Marco titulo={mesa.titulo} alVolver={alVolver}>
        <p className="text-pantalla font-bold">Hay algo sin mandar en este aparato</p>
        <p className="text-texto-suave">
          Mándalo o quítalo antes de cobrar: lo que no está en la cuenta no se cobra.
        </p>
      </Marco>
    );
  }

  // ── Lo que hay que cobrar ────────────────────────────────────────────────────────
  // **En sala, lo mandado** (0167): lo que no ha salido del aparato no se ha servido y no se cobra.
  // Con una API de antes, la cuenta entera, como siempre.
  const loPagado = loPagadoDeLaMesa(mesa);
  const nueva = loPagado.conLaApiNueva;
  const esMesa = mesa.tipo === 'mesa';
  /**
   * **Pagada y fuera de la mesa** (0186): la venta rápida o lo de llevar, cobrados con la cocina aún
   * haciéndolo. La cuenta sigue abierta para verla hasta entregarla, pero el cobro ha acabado.
   */
  const yaEsta = (h: { readonly liberada: boolean; readonly queda: number }) =>
    h.liberada || (!esMesa && h.queda <= 0);
  const dondeSigue =
    mesa.tipo === 'para_llevar' ? '«En curso» de Para llevar' : '«Ahora» de la sala';
  const total = nueva ? loPagado.consumido : mesa.totalCentimos;
  const cobrado = mesa.cobrado ?? { importe: 0, lineas: [], partes: null };
  const queda = total - cobrado.importe;
  const pagadas = new Set(cobrado.lineas);
  const vivas = mesa.platos.filter((p) =>
    nueva ? seCobra(mesa.tipo, p, loPagado.unidades) : p.estado !== 'quitado',
  );
  const deArriba = vivas.filter((p) => p.parteDe === null);
  const deUnMenu = (p: PlatoDeLaCuenta) => vivas.filter((h) => h.parteDe === p.id);
  const importeDe = (p: PlatoDeLaCuenta) =>
    [p, ...deUnMenu(p)].reduce((s, l) => s + l.precioCentimos * l.cantidad, 0);
  const esUnMenu = (p: PlatoDeLaCuenta) => deUnMenu(p).length > 0 || p.menuId !== null;
  const falta = (p: PlatoDeLaCuenta) => loQueFaltaDelPlato(p, loPagado.unidades);
  const aPartes = cobrado.partes;
  const yaPorPlatos = cobrado.lineas.length > 0;
  /**
   * **Lo que ya paga alguien en efectivo y va de camino a la caja** (0260): una parte, unos platos o un
   * importe. La cuenta sigue dividiéndose igual, y a los demás se les cobra sin esperar.
   */
  const deCamino = pendientes.filter((p) => p.que !== 'toda');
  const suParte = (parte: number) => deCamino.find((p) => p.parte === parte) ?? null;
  const deQuienEsElPlato = (id: string) => deCamino.find((p) => p.lineas.includes(id)) ?? null;
  const de = aPartes?.de ?? deCamino.find((p) => p.de !== null)?.de ?? partes;
  const partesPuestas = aPartes !== null || deCamino.some((p) => p.de !== null);
  const sinRed = estamosSinInternet();

  // **Cómo va la ronda** (0167): empezada a partes, sigue a partes; por platos, por platos (o un
  // importe); con un importe a cuenta, con importes. Una API de antes no dice la ronda.
  const loCobradoDiceComo =
    cobrado.ronda?.como ?? (aPartes !== null ? 'partes' : yaPorPlatos ? 'platos' : 'sin_empezar');
  const loQueEsperaDiceComo = deCamino[0]?.que ?? null;
  const comoVaLaRonda =
    loCobradoDiceComo !== 'sin_empezar' || loQueEsperaDiceComo === null
      ? loCobradoDiceComo
      : loQueEsperaDiceComo === 'parte'
        ? 'partes'
        : loQueEsperaDiceComo;
  const forzado: ComoSeDivide | null =
    comoVaLaRonda === 'partes'
      ? 'iguales'
      : comoVaLaRonda === 'platos'
        ? 'platos'
        : comoVaLaRonda === 'importe'
          ? 'importe'
          : null;
  const formaVista: Forma | null = forzado !== null ? 'dividir' : forma;
  const divideVisto: ComoSeDivide =
    forzado === 'platos' && divide === 'importe' && nueva ? 'importe' : (forzado ?? divide);
  // **El descuento** (0173; Richi, 9-dic): con los descuentos encendidos y cobrando lo que queda de
  // una vez. Al dividir no sale (cada parte es un ticket). `queda` es lo de la carta, que el cobro
  // salda; `aPagar`, lo que paga el cliente.
  const conDescuentos =
    c.ajustes.conDescuentos === true && formaVista !== 'dividir' && forzado === null;
  const descuentoPuesto =
    conDescuentos && descuento !== null && porQueNoVaElDescuento(queda, descuento) === null
      ? descuento
      : null;
  const quita = descuentoPuesto === null ? 0 : cuantoSeDescuenta(queda, descuentoPuesto);
  const aPagar = queda - quita;
  // Las partes son de lo de esta ronda: lo de antes ya está pagado.
  const baseDeLasPartes = cobrado.ronda === undefined ? total : queda + cobrado.ronda.importe;

  /** Las unidades que paga de un plato marcado: las que diga, o las que faltan. */
  const lasQuePaga = (p: PlatoDeLaCuenta) =>
    esUnMenu(p) ? falta(p) : Math.min(falta(p), cuantas.get(p.id) ?? falta(p));
  const marcado = deArriba
    .filter((p) => marcadas.has(p.id))
    .reduce((s, p) => s + (esUnMenu(p) ? importeDe(p) : p.precioCentimos * lasQuePaga(p)), 0);
  const lasCantidades = Object.fromEntries(
    deArriba
      .filter((p) => marcadas.has(p.id) && !esUnMenu(p) && lasQuePaga(p) < falta(p))
      .map((p) => [p.id, lasQuePaga(p)]),
  );
  const sinLoDeCamino = Math.max(0, queda - deCamino.reduce((s, p) => s + p.importe, 0));
  const aCuentaEnCentimos = Math.min(sinLoDeCamino, deEurosACentimos(aCuenta) ?? 0);

  // **«Liberar mesa después del cobro»** (0167): en una mesa y con una API que la entiende,
  // **desmarcada de fábrica** (Richi, 7-dic: «mejor confundirse y no liberarla», 0170). Con algo sin
  // mandar, la mesa no se libera: lo que espera en el aparato se perdería. **Con algo por servir**
  // tampoco (0170: un pase sin marchar, la cocina a medias, una bebida sin llevar): pagan y siguen
  // comiendo, y se libera después con «Liberar», que pregunta.
  const conLaCasilla = esMesa && nueva;
  const hayAlgoSinMandar = sinMandarAqui > 0 || loPagado.sinMandar > 0;
  const quedaPorServir =
    esMesa && quedaAlgoPorServir(loQueQuedaPorServirEnLaMesa(mesa, sinMandarAqui));
  const hayAlgoPendiente = hayAlgoSinMandar || quedaPorServir;
  const liberarAhora = !hayAlgoPendiente && (liberar ?? c.ajustes.liberarAlCobrar ?? false);
  // **Cobrar y mantener la mesa** (0171; Richi, 8-dic): con comida por servir se dice al cobrar, debajo del
  // botón (que ahora dice el cambio, 0260); liberarla es una decisión aparte («Liberar», que pregunta).
  const sigueAbierta = conLaCasilla && quedaPorServir && (
    <p className="text-center letra-[13px] font-semibold text-texto-tenue">
      Aún hay platos por servir: la mesa sigue abierta.
    </p>
  );

  /** Dónde se cobra sin internet, con lo que sabe este aparato ahora. */
  function dondeSinInternet(): DondeSeCobraSinInternet {
    return dondeSeCobraSinInternet({
      enElPrograma: laCajaParaWindows() !== null,
      conCajon: !enLaMesa,
      hayCaja: hayCaja(),
      llega: llegamosALaCaja(),
    });
  }

  /**
   * **Cobrar sin internet** (M20C · 2, 0157): la caja lo guarda en su disco y sale el justificante,
   * con su código y su QR. El cobro se guarda antes en este aparato: si la caja no lo apunta, se
   * quita, y si se cae entre medias, sube igual al volver (Hacienda lo tiene; no se pierde la venta).
   */
  async function cobrarSinInternet(
    lo: LoQueSeCobra,
    importe: number,
    pagos: readonly UnPago[],
    turnoId: string | undefined,
    dePropina: number,
    pin: string | undefined,
  ): Promise<ErrorDeLaApi | null> {
    if (mesa === undefined) return null;
    if (!vaSinInternet(lo)) {
      setEsperaElPin(null);
      setFallo(NO_VA_SIN_INTERNET);
      return null;
    }
    const donde = dondeSinInternet();
    if (donde !== 'en_la_caja' && donde !== 'por_la_caja') {
      setEsperaElPin(null);
      setNoSeCobra(donde);
      return null;
    }
    let quien = { id: yo.personaId, nombre: yo.nombre };
    if (pin !== undefined) {
      // Sin internet, el PIN lo comprueba la caja (0124) y el cobro sube a su nombre (0157).
      const dice = await elPinPorLaCaja(pin);
      if (!dice.ok || dice.permisos['accion.cobrar'] !== 'ver_y_editar') {
        return dichoSinInternet(
          dice.ok ? 'Ese PIN no puede cobrar.' : 'La caja no reconoce ese PIN.',
          'Prueba otra vez con el PIN de quien cobra.',
        );
      }
      quien = { id: dice.persona.id, nombre: dice.persona.nombre };
    }
    setOcupado(true);
    setFallo(null);
    const justificante = unJustificanteNuevo();
    const conDescuentoAqui = elDescuentoDe(lo, importe);
    const armado = armarElCobro({
      cobroId,
      justificante,
      mesa,
      lo,
      importe,
      pagos,
      propina: dePropina,
      propinaAlBote: c.ajustes.propinasEnElCajon !== true,
      turnoId: turnoId ?? null,
      pendienteId: null,
      entregado: null,
      ahora: new Date(Date.now()),
      aparato: aparato.nombre,
      quien,
      enEuros: eurosConSimbolo,
      ...(conLaCasilla ? { liberar: liberarAhora } : {}),
      // El descuento (0173), repartido en las líneas como en Estook.
      ...(conDescuentoAqui === null ? {} : { descuento: conDescuentoAqui }),
    });
    anadirALaCola({
      id: cobroId,
      nombre: 'cobrar',
      entrada:
        quien.id === yo.personaId ? armado.entrada : { ...armado.entrada, hecho_por: quien.id },
      hechoEn: Date.now(),
      quien,
      con: seSubeCon,
      que: armado.que,
      cuentaId: mesa.cuentaId,
      cobro: armado.cobro,
    });
    const dice = await cobrarPorLaCaja(armado.lo);
    setOcupado(false);
    if (!dice.ok) {
      quitarDeLaCola(cobroId);
      setEsperaElPin(null);
      setFallo(porQueNoSeCobroSinInternet(dice, donde === 'en_la_caja'));
      if (dice.porque !== 'no_llega') setCobroId(idNuevo());
      return null;
    }
    // En la mesa, la caja dice en qué caja va: la que tiene abierta.
    if (enLaMesa && turnoId === undefined && dice.turnoId !== null) {
      ponerElTurno(cobroId, dice.turnoId);
    }
    // En «sin envío» la caja firmó el ticket (0159): el cobro sube unido a él.
    if (dice.ticket !== null) ponerElTicket(cobroId, dice.ticket);
    setCuantas(new Map());
    setHechoSinInternet({
      cobroId,
      justificante,
      importe: importe - (conDescuentoAqui?.quita ?? 0),
      cambio: elCambio(pagos) - dePropina,
      propina: dePropina,
      liberada: armado.cobro.liberada,
      queda: queda - importe,
      impreso: dice.impreso,
      papel: dice.papel,
      ticket: dice.ticket,
    });
    empezarDeNuevo();
    setDescuento(null);
    setCobroId(idNuevo());
    setMarcadas(new Set());
    return null;
  }

  /** Cobrado: el siguiente empieza sin lo de este (con cuánto pagaba, la propina, el PIN pedido). */
  function empezarDeNuevo() {
    setLoQueDa(SIN_DECIR);
    setElEfectivo(null);
    setEsperaElPin(null);
  }

  /** El descuento de un cobro de una vez (0173), calculado: lo quitado, cómo se dice y el puesto. */
  function elDescuentoDe(
    lo: LoQueSeCobra,
    importe: number,
  ): { readonly quita: number; readonly como: string; readonly dicho: Descuento } | null {
    if (lo.que !== 'toda' || descuentoPuesto === null) return null;
    return {
      quita: cuantoSeDescuenta(importe, descuentoPuesto),
      como: comoSeDiceElDescuento(descuentoPuesto),
      dicho: descuentoPuesto,
    };
  }

  /**
   * **El efectivo, para la caja, sin internet** (0157): el comandero lo deja a través de la caja de
   * centro, y en la caja sale para cobrarlo, también sin internet.
   */
  async function dejarSinInternet(
    lo: LoQueSeCobra,
    importe: number,
    yaPagado: readonly {
      readonly forma: 'tarjeta' | 'bizum' | 'cheque';
      readonly importe: number;
    }[],
    conCuanto: LoQueSeEntrega,
  ) {
    if (mesa === undefined) return;
    if (!vaSinInternet(lo)) {
      setFallo(NO_VA_SIN_INTERNET);
      return;
    }
    const donde = dondeSinInternet();
    if (donde !== 'por_la_caja') {
      setNoSeCobra(donde);
      return;
    }
    setOcupado(true);
    setFallo(null);
    const ahora = new Date(Date.now());
    // Con descuento (0173): la caja cobra lo de la carta menos el descuento y lo ya pagado.
    const conDescuentoAqui = elDescuentoDe(lo, importe);
    const enEfectivo =
      importe - (conDescuentoAqui?.quita ?? 0) - yaPagado.reduce((s, p) => s + p.importe, 0);
    const lineas = lasLineasDelCobro(mesa, lo, importe);
    const consumido = loConsumidoDelCobro(mesa, lineas);
    const dejado: LoDejadoSinInternet = {
      id: cobroId,
      cuentaId: mesa.cuentaId,
      titulo: mesa.titulo,
      camarero: mesa.camarero,
      lineas,
      ...(consumido === null ? {} : { consumido }),
      ...conCuanto,
      totalCentimos: importe,
      enEfectivo,
      yaPagado,
      que: lo.que,
      lineasIds: lo.que === 'platos' ? lo.lineas : [],
      parte: lo.que === 'parte' ? lo.parte : null,
      de: lo.que === 'parte' ? lo.de : null,
      // Lo pagado con la cocina aún haciéndolo sigue abierto (0186), como lo deja la API.
      liberada:
        queda - importe <= 0 &&
        (!conLaCasilla || liberarAhora) &&
        (esMesa || !laCocinaLoTieneAun(loQueQuedaPorServirEnLaMesa(mesa, sinMandarAqui))),
      cuando: cuandoEnElPapel(ahora),
      dejadoEn: ahora.toISOString(),
      aparato: aparato.nombre,
      quien: { id: yo.personaId, nombre: yo.nombre },
      ...(conDescuentoAqui === null
        ? {}
        : { descuento: { centimos: conDescuentoAqui.quita, como: conDescuentoAqui.como } }),
    };
    anadirALaCola({
      id: cobroId,
      nombre: 'dejar_el_cobro_en_la_caja',
      entrada: {
        pendiente_id: cobroId,
        cuenta_id: mesa.cuentaId,
        que: lo.que,
        ...(lo.que === 'parte' ? { parte: lo.parte, de: lo.de } : {}),
        ...(lo.que === 'platos' ? { lineas: lo.lineas } : {}),
        importe,
        ...(yaPagado.length > 0 ? { ya_pagado: yaPagado } : {}),
        ...(conLaCasilla ? { liberar: liberarAhora } : {}),
        ...(conDescuentoAqui === null ? {} : { descuento: conDescuentoAqui.dicho }),
        ...conCuanto,
      },
      hechoEn: Date.now(),
      quien: { id: yo.personaId, nombre: yo.nombre },
      con: seSubeCon,
      que: `${mesa.titulo} · ${eurosConSimbolo(enEfectivo)} en efectivo, para la caja`,
      cuentaId: mesa.cuentaId,
    });
    const dice = await dejarPorLaCaja(dejado);
    setOcupado(false);
    if (!dice.ok) {
      quitarDeLaCola(cobroId);
      if (conDescuentoAqui !== null && dice.porque !== 'ya_cobrada' && dice.porque !== 'no_llega') {
        setFallo(DEJADO_CON_DESCUENTO_EN_UNA_CAJA_DE_ANTES);
        setCobroId(idNuevo());
        return;
      }
      setFallo(
        porQueNoSeCobroSinInternet(
          {
            ok: false,
            porque:
              dice.porque === 'ya_cobrada' || dice.porque === 'no_llega' ? dice.porque : 'no_vale',
          },
          false,
        ),
      );
      if (dice.porque !== 'no_llega') setCobroId(idNuevo());
      return;
    }
    setDejado({ ...loQueCubreLo(lo), id: cobroId, importe, enEfectivo, ...conCuanto });
    empezarDeNuevo();
    setDescuento(null);
    setCobroId(idNuevo());
    setMarcadas(new Set());
  }

  async function cobrar(
    lo: LoQueSeCobra,
    importe: number,
    pagos: readonly UnPago[],
    dePropina = 0,
    pin?: string,
    turnoId?: string,
  ): Promise<ErrorDeLaApi | null> {
    let cuentaId = mesa?.cuentaId;
    if (laQueSeAbre !== undefined) {
      setOcupado(true);
      const suya = await laQueSeAbre();
      setOcupado(false);
      if (suya === null) return null;
      cuentaId = suya;
    }
    // Con una API de antes no se manda con cuánto paga: no lo entiende (0260).
    const daEnLaMesa = pagos.find((p) => p.forma === 'efectivo')?.entregado ?? null;
    const conCuanto: LoQueSeEntrega =
      c.unSoloCobro !== true || daEnLaMesa === null
        ? {}
        : { entregado: daEnLaMesa, ...(dePropina > 0 ? { propina: dePropina } : {}) };
    const elEfectivoALaCaja = enLaMesa && pagos.some((p) => p.forma === 'efectivo');
    const loDeLaMesa = pagos
      .filter((p) => p.forma !== 'efectivo')
      .map((p) => ({ forma: p.forma as 'tarjeta' | 'bizum' | 'cheque', importe: p.importe }));
    // **Sin internet** (0157): con justificante, a través de la caja.
    if (estamosSinInternet()) {
      if (!elEfectivoALaCaja) {
        return cobrarSinInternet(lo, importe, pagos, turnoId, dePropina, pin);
      }
      await dejarSinInternet(lo, importe, loDeLaMesa, conCuanto);
      return null;
    }
    setOcupado(true);
    setFallo(null);
    // **La cuenta entera esperaba en la caja y al final se cobra de otra forma** (0260): se quita sola, sin
    // tener que ir a buscarla. En la caja, cobrarla entera ya la resuelve el servidor.
    if (enLaMesa || lo.que !== 'toda') {
      const no = await quitarLaDeLaCuentaEntera();
      if (no !== null) {
        setOcupado(false);
        setEsperaElPin(null);
        setFallo(no);
        return null;
      }
    }
    const queCubre = {
      cuenta_id: cuentaId,
      que: lo.que,
      ...(lo.que === 'parte' ? { parte: lo.parte, de: lo.de } : {}),
      ...(lo.que === 'platos' ? { lineas: lo.lineas } : {}),
      ...(lo.que === 'platos' && lo.cantidades !== undefined ? { cantidades: lo.cantidades } : {}),
      importe,
      // La casilla (0167): solo en una mesa y con una API que la entiende.
      ...(conLaCasilla ? { liberar: liberarAhora } : {}),
      // El descuento (0173): solo al cobrar lo que queda de una vez.
      ...(lo.que === 'toda' && descuentoPuesto !== null ? { descuento: descuentoPuesto } : {}),
    };
    // **En la mesa, el efectivo va a la caja** (0145): lo demás que se paga a la vez (la tarjeta de un
    // pago mixto, los cheques) ya se ha cobrado aquí, y va en el mismo ticket.
    if (enLaMesa && pagos.some((p) => p.forma === 'efectivo')) {
      const dejar = await cliente.ejecutar<CobroDejadoEnLaCaja>('dejar_el_cobro_en_la_caja', {
        pendiente_id: cobroId,
        ...queCubre,
        ya_pagado: pagos
          .filter((p) => p.forma !== 'efectivo')
          .map((p) => ({ forma: p.forma, importe: p.importe })),
        ...conCuanto,
      });
      setOcupado(false);
      if (dejar.ok) {
        setDejado({
          ...loQueCubreLo(lo),
          id: dejar.datos.pendienteId,
          importe,
          enEfectivo: dejar.datos.enEfectivo,
          ...conCuanto,
        });
        empezarDeNuevo();
        setDescuento(null);
        setCobroId(idNuevo());
        setMarcadas(new Set());
        await recargar();
      } else if (dejar.error.codigo === 'sin_conexion') {
        // Se cortó justo ahora: el mismo, sin internet, con la misma clave.
        await dejarSinInternet(lo, importe, loDeLaMesa, conCuanto);
      } else {
        setCobroId(idNuevo());
        setFallo(dejar.error);
      }
      return null;
    }
    const elMismo = { claveDeIdempotencia: crypto.randomUUID() as string };
    const pedirlo = () =>
      cliente.ejecutar<Cobrado>(
        'cobrar',
        {
          cobro_id: cobroId,
          ...queCubre,
          pagos,
          ...(enLaMesa && turnoId !== undefined ? { turno_id: turnoId } : {}),
          ...(dePropina > 0 ? { propina: dePropina } : {}),
          ...(pin === undefined ? {} : { pin }),
        },
        elMismo,
      );
    let respuesta = await pedirlo();
    // **No contestó a tiempo** (0199): casi siempre ya está cobrado y lo que tarda es lo de después (el
    // envío del ticket). Se pregunta otra vez con la misma clave antes de seguir sin internet: la caja
    // que firma sus tickets (0159) haría otro.
    if (!respuesta.ok && respuesta.error.codigo === 'sin_conexion' && navigator.onLine) {
      respuesta = await pedirlo();
    }
    setOcupado(false);
    if (respuesta.ok) {
      // El aviso del cajón abierto dice quién lo abrió (0179).
      if (respuesta.datos.cajonAbierto) {
        apuntarQuienAbrioElCajon(respuesta.datos.cobradoPorNombre ?? yo.nombre);
        mirarElCajonYa();
      }
      setSuPin(pin === undefined ? null : { pin, hasta: Date.now() + EL_PIN_SE_OLVIDA_MS });
      empezarDeNuevo();
      setDescuento(null);
      const sigueDividiendo =
        lo.que !== 'toda' &&
        !respuesta.datos.liberada &&
        respuesta.datos.queda > 0 &&
        respuesta.datos.cambio === 0;
      if (lo.que !== 'toda') setLosTickets((antes) => [...antes, respuesta.datos.numero]);
      if (sigueDividiendo) setParteCobrada(respuesta.datos);
      else {
        setParteCobrada(null);
        setHecho(respuesta.datos);
      }
      setCobroId(idNuevo());
      setMarcadas(new Set());
      setCuantas(new Map());
      setACuenta('');
      await recargar();
      return null;
    }
    // **«¿En qué caja va?» ya no se pregunta** (0199): la elige Estook. Una API de antes aún contesta
    // con las cajas abiertas: se cobra en la primera, con el mismo id, sin parar a nadie.
    const cajas = respuesta.error.detalle?.['cajas'];
    const primera = Array.isArray(cajas) ? (cajas as UnaCajaAbierta[])[0] : undefined;
    if (enLaMesa && turnoId === undefined && primera !== undefined) {
      return cobrar(lo, importe, pagos, dePropina, pin, primera.turnoId);
    }
    // **Se cortó justo ahora** (0157): el mismo cobro, sin internet y con la misma clave. Si llegó a
    // Estook, al subir no cobra dos veces y el código del justificante se une a su ticket.
    if (respuesta.error.codigo === 'sin_conexion') {
      return cobrarSinInternet(lo, importe, pagos, turnoId, dePropina, pin);
    }
    setCobroId(idNuevo());
    if (pin !== undefined && esDelPin(respuesta.error)) {
      setSuPin(null);
      return respuesta.error;
    }
    setEsperaElPin(null);
    setFallo(respuesta.error);
    return null;
  }

  /**
   * **Cobrar, con el PIN si se abre el cajón** (0260; Richi, 30-dic: «se abre la caja y la mesa la puede
   * cobrar otro»). Con efectivo o cheques en la caja se teclea siempre; al dividir la misma cuenta, una vez.
   * Con tarjeta o Bizum no se abre nada, y no se pide.
   */
  function pagar(
    lo: LoQueSeCobra,
    importe: number,
    pagos: readonly UnPago[],
    dePropina = 0,
  ): Promise<ErrorDeLaApi | null> {
    const seAbre = !enLaMesa && pagos.some((p) => abreElCajon(p.forma));
    // Sin internet y sin poder cobrar aquí, primero se dice dónde: no se pide un PIN para nada.
    const donde = estamosSinInternet() ? dondeSinInternet() : 'en_la_caja';
    if (!seAbre || (donde !== 'en_la_caja' && donde !== 'por_la_caja')) {
      return cobrar(lo, importe, pagos, dePropina);
    }
    if (suPin !== null) {
      return cobrar(lo, importe, pagos, dePropina, suPin.pin).then((error) => {
        if (error !== null) setEsperaElPin({ lo, importe, pagos, propina: dePropina });
        return null;
      });
    }
    setFallo(null);
    setEsperaElPin({ lo, importe, pagos, propina: dePropina });
    return Promise.resolve(null);
  }

  /**
   * Quita de la caja la cuenta entera que esperaba, si se paga de otra forma. Contesta el fallo, si lo hay.
   * Lo de una sola persona (su parte, sus platos) no se quita nunca solo: es su dinero, y va de camino.
   */
  async function quitarLaDeLaCuentaEntera(): Promise<ErrorDeLaApi | null> {
    const pisados = pendientes.filter((p) => p.que === 'toda');
    const conTarjetaYa = pisados.find((p) => p.yaPagado.length > 0);
    if (conTarjetaYa !== undefined) {
      return {
        codigo: 'faltan_datos',
        quePasa: `De esta cuenta ya se cobraron ${eurosConSimbolo(
          conTarjetaYa.yaPagado.reduce((s, p) => s + p.importe, 0),
        )} en la mesa, y faltan ${eurosConSimbolo(conTarjetaYa.enEfectivo)}.`,
        queSePuedeHacer: 'Cobra primero lo que falta: va en el mismo ticket.',
        boton: null,
      };
    }
    for (const p of pisados) {
      const r = await cliente.ejecutar('quitar_el_cobro_pendiente', { pendiente_id: p.id });
      if (!r.ok && r.error.codigo !== 'ya_hecho') return r.error;
    }
    return null;
  }

  /** Lo que esperaba en la caja, pagado al final con tarjeta: el mismo cobro lo resuelve (0260). */
  async function cobrarConTarjetaLoQueEspera(p: LoQueSeLleva) {
    setOcupado(true);
    setFallo(null);
    const r = await cliente.ejecutar<Cobrado>('cobrar', {
      cobro_id: cobroId,
      cuenta_id: mesa?.cuentaId,
      que: p.que,
      ...(p.que === 'platos' ? { lineas: p.lineas } : {}),
      ...(p.parte === null ? {} : { parte: p.parte, de: p.de }),
      importe: p.importe,
      pendiente_id: p.id,
      en_vez_de_efectivo: 'tarjeta',
    });
    setOcupado(false);
    if (!r.ok) {
      setCobroId(idNuevo());
      setFallo(r.error);
      return;
    }
    setAlFinalConTarjeta(false);
    setDejado(null);
    setHecho(r.datos);
    setCobroId(idNuevo());
    await recargar();
  }

  async function quitarElPendiente(pendiente: CobroPendienteEnLaMesa) {
    setFallo(null);
    const r = await cliente.ejecutar('quitar_el_cobro_pendiente', { pendiente_id: pendiente.id });
    if (r.ok) await recargar();
    else setFallo(r.error);
  }

  // ── Sin internet, aquí no se cobra (0157): se dice dónde ─────────────────────────
  if (noSeCobra !== null) {
    return (
      <Marco
        titulo={mesa.titulo}
        alVolver={() => {
          setNoSeCobra(null);
        }}
      >
        <SinInternetNoSeCobra donde={noSeCobra} />
      </Marco>
    );
  }

  // ── Cobrado sin internet (0157) ──────────────────────────────────────────────────
  if (hechoSinInternet !== null) {
    const h = hechoSinInternet;
    return (
      <Marco titulo={mesa.titulo} alVolver={yaEsta(h) ? alAcabar : alVolver}>
        <div className="flex max-w-[40rem] flex-col items-start gap-e4">
          <span
            aria-hidden
            className="flex size-16 items-center justify-center rounded-redondo boton-efectivo text-cifra-media"
          >
            ✓
          </span>
          <h2 className="text-pantalla font-bold">
            Cobrado {eurosConSimbolo(h.importe)} sin internet
          </h2>
          {h.cambio > 0 && (
            <div className="flex w-full items-center justify-between rounded-[16px] bg-bien-suave p-e4 text-bien">
              <span className="text-seccion font-bold">Cambio</span>
              <span className="text-cifra font-bold tabular-nums">{eurosConSimbolo(h.cambio)}</span>
            </div>
          )}
          {h.propina > 0 && (
            <p className="rounded-[16px] bg-atencion-suave p-e3 font-bold text-atencion">
              {eurosConSimbolo(h.propina)} de propina,{' '}
              {c.ajustes.propinasEnElCajon === true ? 'en el cajón' : 'al bote'}.
            </p>
          )}
          {h.impreso ? (
            h.ticket !== null ? (
              <p className="text-texto-suave">
                El ticket <b className="tabular-nums text-texto">{h.ticket}</b> sale por la
                impresora de la caja, firmado. Sube a Estook cuando vuelva internet.
              </p>
            ) : (
              <p className="text-texto-suave">
                El justificante <b className="tabular-nums text-texto">{h.justificante}</b> sale por
                la impresora de la caja. El ticket se emite solo cuando vuelva internet.
              </p>
            )
          ) : (
            <div className="flex w-full flex-col gap-e3 rounded-[16px] border-2 border-atencion bg-atencion-suave p-e4">
              <p className="font-bold text-atencion">
                {h.ticket !== null
                  ? 'La impresora de la caja no ha respondido. Enséñale el ticket al cliente: ya está firmado, con su QR.'
                  : segunLoQueFalla(
                      'La impresora de la caja no ha respondido. Enséñale el justificante al cliente: con su QR recoge el ticket en el móvil cuando vuelva internet.',
                    )}
              </p>
              {h.papel !== null ? (
                <PapelEnPantalla papel={h.papel} />
              ) : (
                <p className="text-cifra font-bold tabular-nums">{h.ticket ?? h.justificante}</p>
              )}
              {!enLaMesa && (
                <button
                  type="button"
                  onClick={() => {
                    setReimpreso(null);
                    void reimprimirPorLaCaja(h.cobroId).then((salio) => {
                      setReimpreso(
                        salio ? 'Ha salido, marcado COPIA.' : 'Sigue sin responder la impresora.',
                      );
                    });
                  }}
                  className="min-h-toque self-start rounded-redondo relieve-fuerte px-e4 font-bold"
                >
                  Imprimirlo otra vez
                </button>
              )}
              {reimpreso !== null && <p className="font-bold">{reimpreso}</p>}
            </div>
          )}
          {yaEsta(h) ? (
            !h.liberada && <SigueHastaEntregarlo donde={dondeSigue} />
          ) : (
            <LoQueQueda queda={h.queda} />
          )}
          <p className="text-secundario text-texto-tenue">
            Hacer una factura, devolver o cambiar la forma de pago, cuando vuelva internet: van a
            Hacienda y a Estook.
          </p>
          <button
            type="button"
            onClick={() => {
              setHechoSinInternet(null);
              setReimpreso(null);
              if (yaEsta(h)) alAcabar();
              else if (h.queda <= 0) alVolver();
            }}
            className="min-h-toque-cocina w-full rounded-[16px] boton-naranja-grande letra-[17px] font-bold"
          >
            {h.liberada
              ? textoDeAcabar
              : yaEsta(h)
                ? textoSiSigue
                : h.queda <= 0
                  ? 'Volver a la mesa'
                  : 'Seguir cobrando'}
          </button>
        </div>
      </Marco>
    );
  }

  // ── Cobrado ──────────────────────────────────────────────────────────────────────
  if (hecho !== null) {
    return (
      <Marco titulo={mesa.titulo} alVolver={yaEsta(hecho) ? alAcabar : alVolver}>
        <ElVisto
          titulo={
            hecho.queda > 0
              ? 'Cobrado'
              : `${mesa.titulo} · ${mesa.tipo === 'para_llevar' ? 'cobrado' : 'cobrada'}`
          }
        >
          {hecho.cambio > 0 && <ElCambioEnGrande cambio={hecho.cambio} />}
          {(hecho.descuento ?? 0) > 0 && (
            <p className="inline-flex items-center gap-2 font-bold text-bien">
              <IconoEtiqueta size={16} aria-hidden />
              Con {eurosConSimbolo(hecho.descuento ?? 0)} de descuento
            </p>
          )}
          {(hecho.propina ?? 0) > 0 && (
            <p className="w-full rounded-[16px] bg-atencion-suave p-e3 font-bold text-atencion">
              {eurosConSimbolo(hecho.propina ?? 0)} de propina,{' '}
              {hecho.propinaAlBote === false ? 'en el cajón' : 'al bote'}.
            </p>
          )}
          {hecho.liberada && losTickets.length > 1 ? (
            // **La mesa, cobrada a partes: todos sus tickets** (Richi, 6-dic). Cada parte es su
            // ticket, con «Mesa 3 · parte 1 de 3».
            <p className="font-semibold text-texto-suave">
              {hecho.cajonAbierto ? 'El cajón está abierto. ' : ''}Cobrada en {losTickets.length}{' '}
              partes: los tickets{' '}
              {losTickets.map((numero, i) => (
                <Fragment key={numero}>
                  {i === 0 ? '' : i === losTickets.length - 1 ? ' y ' : ', '}
                  <b className="whitespace-nowrap tabular-nums text-texto">{numero}</b>
                </Fragment>
              ))}{' '}
              salen solos.
            </p>
          ) : (
            <p className="font-semibold text-texto-suave">
              {hecho.cajonAbierto ? 'El cajón está abierto y el ticket' : 'El ticket'}{' '}
              <b className="whitespace-nowrap tabular-nums text-texto">{hecho.numero}</b> sale solo.
            </p>
          )}
        </ElVisto>
        {yaEsta(hecho) ? (
          !hecho.liberada && <SigueHastaEntregarlo donde={dondeSigue} />
        ) : (
          <LoQueQueda queda={hecho.queda} />
        )}
        <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-[1fr_2fr]">
          <button
            type="button"
            onClick={() => {
              irA('facturas');
            }}
            className="min-h-[60px] rounded-[18px] relieve-fuerte font-bold max-sm:order-2"
          >
            Factura
          </button>
          <button
            type="button"
            onClick={() => {
              setHecho(null);
              if (yaEsta(hecho)) alAcabar();
              else if (hecho.queda <= 0) alVolver();
            }}
            className="min-h-[60px] rounded-[18px] boton-naranja-grande letra-[17px] font-extrabold"
          >
            {hecho.liberada
              ? textoDeAcabar
              : yaEsta(hecho)
                ? textoSiSigue
                : hecho.queda <= 0
                  ? 'Volver a la mesa'
                  : 'Seguir cobrando'}
          </button>
        </div>
      </Marco>
    );
  }

  // ── Lo que trae un camarero, en la caja (0145, 0260) ─────────────────────────────
  // Se va derecho a cobrarlo: no se vuelve a preguntar cómo paga. Si la cuenta ha cambiado desde que lo
  // dejó (pidieron otra caña), su importe ya no vale y se cobra la de ahora.
  const elQueQueda = pendientes.find((p) => p.importe === queda) ?? null;
  const elQueToca = pendientes.find((p) => p.id === elQueSeAbre) ?? elQueQueda;
  const sinEmpezar =
    forma === null && elEfectivo === null && esperaElPin === null && !ocupado && !deOtraForma;
  if (!enLaMesa && elQueTrae === null && elQueToca !== null && sinEmpezar) setElQueTrae(elQueToca);
  const cobrandoElDe = elQueTrae ?? (!enLaMesa && sinEmpezar ? elQueToca : null);
  if (cobrandoElDe !== null) {
    return (
      <CobrarElPendiente
        pendiente={cobrandoElDe}
        cuentaId={mesa.cuentaId}
        titulo={mesa.titulo}
        conPin
        alVolver={alVolver}
        alAcabar={(loHecho) => {
          setCobradoYa(cobrandoElDe.id);
          setElQueTrae(null);
          // Una parte de varias: se sigue con las demás. La cuenta entera, se acabó.
          if (loHecho.queda <= 0) alAcabar();
        }}
        alMasOpciones={() => {
          setElQueTrae(null);
          setDeOtraForma(true);
        }}
      />
    );
  }

  // ── Lo que se lleva a la caja, en el móvil ───────────────────────────────────────
  const loQueSeLleva: LoQueSeLleva | null =
    dejado ?? (enLaMesa && !deOtraForma ? elQueQueda : null);
  if (loQueSeLleva !== null && alFinalConTarjeta) {
    return (
      <Marco
        titulo={mesa.titulo}
        alVolver={() => {
          setAlFinalConTarjeta(false);
        }}
      >
        <ElTotalDelCobro importe={loQueSeLleva.enEfectivo} forma="tarjeta" />
        {fallo !== null && <ErrorEnCristiano error={fallo} />}
        <EnElDatafono>Pásala por el datáfono</EnElDatafono>
        <BotonDeCobrar
          ocupado={ocupado}
          apagado={false}
          texto="Cobrado con tarjeta"
          alTocar={() => void cobrarConTarjetaLoQueEspera(loQueSeLleva)}
        />
        <DebajoDelBoton>
          <BotonSecundario
            icono={IconoDinero}
            ocupado={ocupado}
            alTocar={() => {
              setAlFinalConTarjeta(false);
            }}
          >
            Paga en efectivo
          </BotonSecundario>
        </DebajoDelBoton>
      </Marco>
    );
  }
  if (loQueSeLleva !== null) {
    const acabar = () => {
      setDejado(null);
      (alDejarloEnLaCaja ?? alVolver)();
    };
    // **La caja ya lo ha cobrado** mientras el móvil lo enseñaba: lo que queda es llevar el cambio.
    const cobradaYa = dejado !== null && (queda <= 0 || !mesa.abierta);
    const { entregado } = loQueSeLleva;
    // El que dejó otro camarero lo lleva él, no quien lo mira.
    const quienLoLleva =
      dejado === null && loQueSeLleva.esMio !== true && loQueSeLleva.por !== undefined
        ? `${loQueSeLleva.por} lleva`
        : 'Lleva';
    const cambio =
      entregado === undefined
        ? null
        : entregado - loQueSeLleva.enEfectivo - (loQueSeLleva.propina ?? 0);
    return (
      <Marco titulo={mesa.titulo} alVolver={acabar}>
        <ElVisto
          titulo={
            cobradaYa
              ? `${mesa.titulo} · cobrada`
              : `${quienLoLleva} ${enCorto(entregado ?? loQueSeLleva.enEfectivo)} a la caja`
          }
        >
          {cambio !== null && cambio > 0 && <ElCambioEnGrande cambio={cambio} />}
          {(loQueSeLleva.propina ?? 0) > 0 && (
            <p className="w-full rounded-[16px] bg-atencion-suave p-e3 font-bold text-atencion">
              {eurosConSimbolo(loQueSeLleva.propina ?? 0)} de propina.
            </p>
          )}
          <p className="font-semibold text-texto-suave">
            {cobradaYa
              ? 'Llévalo a la mesa con el ticket.'
              : cambio === null
                ? `En la caja ya sale «${mesa.titulo}».`
                : `En la caja ya sale «${mesa.titulo}», ${cambio > 0 ? 'con su cambio' : 'sin cambio que dar'}.`}
          </p>
        </ElVisto>
        {fallo !== null && <ErrorEnCristiano error={fallo} />}
        <BotonDeCobrar texto="Listo" ocupado={false} apagado={false} alTocar={acabar} />
        {!cobradaYa && c.unSoloCobro === true && !estamosSinInternet() && (
          <DebajoDelBoton>
            <BotonSecundario
              icono={IconoCobrar}
              ocupado={ocupado}
              alTocar={() => {
                setFallo(null);
                setAlFinalConTarjeta(true);
              }}
            >
              Al final paga con tarjeta
            </BotonSecundario>
            {dejado === null && (
              <BotonSecundario
                ocupado={ocupado}
                alTocar={() => {
                  setFallo(null);
                  setDeOtraForma(true);
                }}
              >
                Más opciones
              </BotonSecundario>
            )}
          </DebajoDelBoton>
        )}
      </Marco>
    );
  }

  // ── Cobrar ───────────────────────────────────────────────────────────────────────
  const formas: readonly Forma[] = [...c.formas, 'dividir'];
  // En el comandero, la tarjeta primero: el efectivo se deja para la caja (la maqueta).
  const formasEnOrden: readonly Forma[] = enLaMesa
    ? [...formas.filter((f) => f === 'tarjeta'), ...formas.filter((f) => f !== 'tarjeta')]
    : formas;
  const porPlatos = formaVista === 'dividir' && divideVisto === 'platos';
  const cheques = Math.min(aPagar, deEurosACentimos(enCheques) ?? 0);
  const efectivoMixto = Math.max(0, Math.min(queda, deEurosACentimos(enEfectivo) ?? 0));

  // ── El PIN de quien cobra ────────────────────────────────────────────────────────
  if (esperaElPin !== null) {
    const { lo, importe, pagos, propina } = esperaElPin;
    const enElCajon = pagos.filter((p) => abreElCajon(p.forma));
    const cierra = () => {
      setEsperaElPin(null);
    };
    return (
      <Marco titulo={mesa.titulo} alVolver={cierra}>
        <ElPinDeQuienCobra
          que={enElCajon
            .map(
              (p) => `${eurosConSimbolo(p.importe)} en ${LO_QUE_VA_AL_CAJON[p.forma] ?? p.forma}`,
            )
            .join(' y ')}
          cambio={elCambio(pagos) - propina}
          ocupado={ocupado}
          alTeclear={(pin) => cobrar(lo, importe, pagos, propina, pin)}
          alVolver={cierra}
        />
      </Marco>
    );
  }

  // ── En efectivo: con cuánto paga y el cambio ─────────────────────────────────────
  const delEfectivo: LoEnEfectivo | null =
    elEfectivo ??
    (formaVista === 'efectivo'
      ? { lo: { que: 'toda' }, importe: queda, enEfectivo: aPagar, otros: [] }
      : null);
  /** Cambia de forma sin perder la ventana: «Paga con tarjeta», «Más opciones». */
  const cambiarA = (nueva: Forma | null) => {
    setForma(nueva);
    setElEfectivo(null);
    setLoQueDa(SIN_DECIR);
    setFallo(null);
  };
  /** Cobra una parte, unos platos o un importe: en efectivo, con cuánto paga y el cambio; si no, ya. */
  const pagarCon = (f: FormaDePago, lo: LoQueSeCobra, importe: number, que: string) => {
    if (f !== 'efectivo') {
      void pagar(lo, importe, [{ forma: f, importe }]);
      return;
    }
    setLoQueDa(SIN_DECIR);
    setFallo(null);
    setElEfectivo({ lo, importe, enEfectivo: importe, otros: [], que });
  };
  const masOpciones = forzado === null && (
    <BotonSecundario
      ocupado={ocupado}
      alTocar={() => {
        cambiarA(null);
      }}
    >
      Más opciones
    </BotonSecundario>
  );
  if (delEfectivo !== null) {
    const { lo, importe, enEfectivo: suEfectivo, otros, que } = delEfectivo;
    const cuentas = lasCuentasDelEfectivo(loQueDa, suEfectivo);
    // En el móvil no obliga a decirlo: se lleva a la caja y allí se pregunta.
    const daAhora = cuentas.entregado ?? (enLaMesa ? null : suEfectivo);
    return (
      <Marco
        titulo={mesa.titulo}
        alVolver={
          elEfectivo === null
            ? alVolver
            : () => {
                cambiarA(forma);
              }
        }
      >
        <section className="flex flex-col gap-4" aria-label="Cobrar">
          <ElTotalDelCobro importe={suEfectivo} forma="efectivo">
            <LoDebajoDelTotal>
              {que ??
                (otros.length > 0
                  ? `Y ${otros
                      .map(
                        (p) =>
                          `${eurosConSimbolo(p.importe)} con ${NOMBRE_DE_LA_FORMA_DE_PAGO[p.forma].toLowerCase()}`,
                      )
                      .join(' y ')}, en el mismo ticket`
                  : quita > 0 && descuentoPuesto !== null
                    ? `Con un descuento de ${comoSeDiceElDescuento(descuentoPuesto)}`
                    : null)}
            </LoDebajoDelTotal>
          </ElTotalDelCobro>
          {fallo !== null && <ErrorEnCristiano error={fallo} />}
          <ConCuantoPaga
            aCobrar={suEfectivo}
            lo={loQueDa}
            alCajon={c.ajustes.propinasEnElCajon === true}
            alCambiar={setLoQueDa}
          />
          <BotonDeCobrar
            ocupado={ocupado}
            apagado={
              suEfectivo <= 0 || cuentas.sobra < 0 || (!enLaMesa && cuentas.entregado === null)
            }
            texto={
              enLaMesa
                ? 'Llevar a la caja'
                : cuentas.cambio > 0
                  ? `Cobrar y dar ${eurosConSimbolo(cuentas.cambio)}`
                  : `Cobrar ${eurosConSimbolo(suEfectivo)}`
            }
            alTocar={() =>
              void pagar(
                lo,
                importe,
                [...otros, { forma: 'efectivo', importe: suEfectivo, entregado: daAhora }],
                cuentas.propina,
              )
            }
          />
          <DebajoDelBoton>
            {elEfectivo === null ? (
              <>
                <BotonSecundario
                  icono={IconoCobrar}
                  ocupado={ocupado}
                  alTocar={() => {
                    cambiarA('tarjeta');
                  }}
                >
                  Paga con tarjeta
                </BotonSecundario>
                {masOpciones}
              </>
            ) : (
              <BotonSecundario
                ocupado={ocupado}
                alTocar={() => {
                  cambiarA(forma);
                }}
              >
                Volver a la cuenta
              </BotonSecundario>
            )}
          </DebajoDelBoton>
          {lo.que === 'toda' && sigueAbierta}
        </section>
      </Marco>
    );
  }

  // ── Con tarjeta o Bizum ──────────────────────────────────────────────────────────
  if (formaVista === 'tarjeta' || formaVista === 'bizum') {
    return (
      <Marco titulo={mesa.titulo} alVolver={alVolver}>
        <section className="flex flex-col gap-4" aria-label="Cobrar">
          <ElTotalDelCobro importe={aPagar} forma={formaVista}>
            <LoDebajoDelTotal>
              {quita > 0 && descuentoPuesto !== null
                ? `Con un descuento de ${comoSeDiceElDescuento(descuentoPuesto)}`
                : null}
            </LoDebajoDelTotal>
          </ElTotalDelCobro>
          {fallo !== null && <ErrorEnCristiano error={fallo} />}
          <EnElDatafono>
            {formaVista === 'tarjeta'
              ? 'Pásala por el datáfono'
              : 'Que te enseñe el Bizum enviado al móvil del local'}
          </EnElDatafono>
          <BotonDeCobrar
            ocupado={ocupado}
            apagado={aPagar <= 0}
            texto={formaVista === 'tarjeta' ? 'Cobrado con tarjeta' : 'Recibido por Bizum'}
            alTocar={() =>
              void pagar({ que: 'toda' }, queda, [{ forma: formaVista, importe: aPagar }])
            }
          />
          <DebajoDelBoton>
            <BotonSecundario
              icono={IconoDinero}
              ocupado={ocupado}
              alTocar={() => {
                cambiarA('efectivo');
              }}
            >
              Paga en efectivo
            </BotonSecundario>
            {masOpciones}
          </DebajoDelBoton>
          {sigueAbierta}
        </section>
      </Marco>
    );
  }

  // ── ¿Cómo paga? ──────────────────────────────────────────────────────────────────
  return (
    <Marco titulo={mesa.titulo} alVolver={alVolver}>
      {pendientes.map((p) => (
        <div
          key={p.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-bien-suave py-[10px] pl-4 pr-[10px]"
        >
          <span className="font-extrabold leading-[1.25] text-bien">
            {p.por} trae {enCorto(p.entregado ?? p.enEfectivo)}
            <small className="block letra-[13px] font-semibold text-texto-suave">
              {p.parte === null ? 'Efectivo' : `Parte ${String(p.parte)}`} ·{' '}
              <span className="tabular-nums">{eurosConSimbolo(p.enEfectivo)}</span>
            </small>
          </span>
          {enLaMesa ? (
            <button
              type="button"
              onClick={() => void quitarElPendiente(p)}
              className="min-h-[48px] rounded-[14px] relieve-fuerte px-4 font-bold"
            >
              Quitar
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setElQueTrae(p);
              }}
              className="min-h-[48px] rounded-[14px] boton-efectivo px-4 font-bold"
            >
              Cobrarlo
            </button>
          )}
        </div>
      ))}
      <section className="flex flex-col gap-4" aria-label="Cobrar">
        <div>
          <ElTotalDelCobro importe={aPagar} forma={formaVista === 'cheque' ? 'cheque' : null}>
            <LoDebajoDelTotal>
              {cobrado.importe > 0
                ? `IVA incluido · consumido ${eurosConSimbolo(total)}, pagado ${eurosConSimbolo(cobrado.importe)}`
                : 'IVA incluido'}
            </LoDebajoDelTotal>
          </ElTotalDelCobro>
          {conDescuentos && queda > 1 && (
            <ElDescuento
              queda={queda}
              puesto={descuentoPuesto}
              quita={quita}
              alPoner={(d) => {
                setDescuento(d);
                setLoQueDa(SIN_DECIR);
                setFallo(null);
              }}
            />
          )}
        </div>

        {/* En sala, lo que no se ha mandado no entra (0167): se dice, no se manda. */}
        {esMesa && nueva && hayAlgoSinMandar && (
          <p className="rounded-[14px] bg-atencion-suave px-e4 py-e3 letra-[14px] font-semibold text-atencion">
            {sinMandarAqui + loPagado.sinMandar === 1
              ? '1 sin mandar: no entra en este cobro.'
              : `${String(sinMandarAqui + loPagado.sinMandar)} sin mandar: no entran en este cobro.`}{' '}
            Mándalo desde la mesa y se cobra después.
          </p>
        )}

        {fallo !== null && <ErrorEnCristiano error={fallo} />}

        {formaVista === null && (
          <div>
            <p className="mb-2 letra-[15px] font-extrabold">¿Cómo paga?</p>
            <div
              className="grid grid-cols-2 gap-[9px] [&>*:last-child:nth-child(odd)]:col-span-2"
              role="group"
              aria-label="Cómo paga"
            >
              {formasEnOrden.map((f) => {
                const como = COMO_SE_VE_LA_FORMA[f];
                const Dibujo = como.icono;
                return (
                  <button
                    key={f}
                    type="button"
                    disabled={ocupado}
                    onClick={() => {
                      cambiarA(f);
                    }}
                    className={`flex min-h-[88px] flex-col items-center justify-center gap-[6px] rounded-[18px] letra-[16px] font-extrabold leading-tight disabled:opacity-50 ${como.clase}`}
                  >
                    <Dibujo size={26} aria-hidden />
                    {como.nombre}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* La cuenta: plegada; por platos, abierta, y se tocan los que paga. */}
        {(formaVista === null || porPlatos) && (
          <div className="relieve flex flex-col rounded-[16px]" aria-label="La cuenta" role="group">
            {!porPlatos && (
              <button
                type="button"
                aria-expanded={verLaCuenta}
                onClick={() => {
                  setVerLaCuenta((v) => !v);
                }}
                className="flex min-h-[48px] items-center justify-between gap-3 px-4 text-left letra-[14px] font-bold"
              >
                <span>
                  La cuenta · {deArriba.length} {deArriba.length === 1 ? 'plato' : 'platos'}
                </span>
                <span className="flex items-center gap-2 text-texto-suave">
                  <span className="tabular-nums">{eurosConSimbolo(total)}</span>
                  {verLaCuenta ? <IconoPlegar size={18} /> : <IconoDesplegar size={18} />}
                </span>
              </button>
            )}
            {(porPlatos || verLaCuenta) && (
              <div className={`flex flex-col gap-1 px-2 pb-2 ${porPlatos ? 'pt-3' : ''}`}>
                {porPlatos && (
                  <span className="px-2 pb-1 letra-[13px] font-bold text-texto-tenue">
                    Toca lo que paga
                  </span>
                )}
                {deArriba.map((p) => {
                  // **Lo pagado, atenuado y en dorado** (0167): entero, «Pagado»; unas unidades,
                  // «1 de 4 pagadas», y lo que falta se sigue pudiendo pagar.
                  const yaPagadas = loPagado.unidades.get(p.id) ?? 0;
                  const pagada = pagadas.has(p.id) || (nueva && falta(p) === 0);
                  const aMedias = !pagada && yaPagadas > 0;
                  const suyo = pagada ? null : deQuienEsElPlato(p.id);
                  const tocable = porPlatos && !pagada && suyo === null;
                  const marcada = marcadas.has(p.id);
                  const conUnidades = marcada && !esUnMenu(p) && falta(p) > 1 && nueva && !sinRed;
                  const linea = (
                    <>
                      <span className="w-8 shrink-0 font-bold text-texto-tenue">{p.cantidad}×</span>
                      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="min-w-0">{p.nombre}</span>
                        {pagada && <Pagado />}
                        {suyo !== null && <DeCaminoALaCaja />}
                        {aMedias && <Pagado pagadas={yaPagadas} de={p.cantidad} />}
                      </span>
                      <span className="font-bold tabular-nums">
                        {/* Marcado con unas unidades, lo que paga: «1 de 4» son 2,50. */}
                        {euros(
                          marcada && !esUnMenu(p) ? p.precioCentimos * lasQuePaga(p) : importeDe(p),
                        )}
                      </span>
                    </>
                  );
                  if (!tocable) {
                    return (
                      <div
                        key={p.id}
                        className={`flex min-h-[40px] items-center gap-e2 px-e2 ${pagada ? 'opacity-55' : ''}`}
                      >
                        {linea}
                      </div>
                    );
                  }
                  return (
                    <div
                      key={p.id}
                      className={`flex flex-col rounded-[12px] ${marcada ? 'elegido-naranja' : ''}`}
                    >
                      <button
                        type="button"
                        aria-pressed={marcada}
                        onClick={() => {
                          setMarcadas((antes) => {
                            const nuevo = new Set(antes);
                            if (nuevo.has(p.id)) nuevo.delete(p.id);
                            else nuevo.add(p.id);
                            return nuevo;
                          });
                        }}
                        className="flex min-h-toque items-center gap-e2 px-e2 text-left"
                      >
                        {linea}
                      </button>
                      {conUnidades && (
                        // **Unas unidades** (0167): «de 4 Cañas, paga 1». Sin tocarlo, las que faltan.
                        <div className="flex items-center justify-between gap-e2 px-e2 pb-2">
                          <span className="letra-[13px] font-bold">
                            Paga {lasQuePaga(p)} de {falta(p)}
                            {yaPagadas > 0 ? ' que faltan' : ''}
                          </span>
                          <span className="flex items-center gap-2">
                            <BotonDeUnidades
                              etiqueta={`Una ${p.nombre} menos`}
                              disabled={lasQuePaga(p) <= 1}
                              alTocar={() => {
                                setCuantas((antes) =>
                                  new Map(antes).set(p.id, Math.max(1, lasQuePaga(p) - 1)),
                                );
                              }}
                            >
                              −
                            </BotonDeUnidades>
                            <BotonDeUnidades
                              etiqueta={`Una ${p.nombre} más`}
                              disabled={lasQuePaga(p) >= falta(p)}
                              alTocar={() => {
                                setCuantas((antes) =>
                                  new Map(antes).set(p.id, Math.min(falta(p), lasQuePaga(p) + 1)),
                                );
                              }}
                            >
                              +
                            </BotonDeUnidades>
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
                <div className="mt-1 flex items-baseline justify-between border-t border-[var(--linea-vidrio)] px-e2 pt-2">
                  <span className="font-bold">
                    Total <small className="font-semibold text-texto-tenue">· IVA incluido</small>
                  </span>
                  <span className="letra-[20px] font-extrabold tabular-nums">
                    {eurosConSimbolo(total)}
                  </span>
                </div>
                {cobrado.importe > 0 && (
                  <>
                    <div className="flex items-baseline justify-between px-e2 text-texto-suave">
                      <span>Pagado</span>
                      <span className="tabular-nums">−{eurosConSimbolo(cobrado.importe)}</span>
                    </div>
                    <div className="flex items-baseline justify-between px-e2">
                      <span className="font-bold">Pendiente</span>
                      <span className="font-extrabold tabular-nums">{eurosConSimbolo(queda)}</span>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {formaVista === null && alPedirLaCuenta !== undefined && queda > 0 && (
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                setLaCuentaDice(null);
                void alPedirLaCuenta().then(setLaCuentaDice);
              }}
              className="relieve flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] px-4 letra-[14px] font-bold"
            >
              <IconoCuenta size={18} aria-hidden />
              Imprimir la cuenta
            </button>
            {laCuentaDice !== null && (
              <p
                role="status"
                className={[
                  'px-1 letra-[13px] font-semibold',
                  laCuentaDice.bien ? 'text-bien' : 'text-mal',
                ].join(' ')}
              >
                {laCuentaDice.dice}
              </p>
            )}
          </div>
        )}

        {conLaCasilla && (formaVista === null || formaVista === 'dividir') && (
          // **«Liberar mesa después del cobro»** (0167): desmarcada de fábrica (0170; se cambia en
          // Ajustes · Caja). Sin marcar, la mesa pagada sigue abierta con su cuenta. Con algo sin
          // mandar o por servir nunca se libera, esté como esté.
          <label
            className={`flex min-h-toque items-center gap-e3 rounded-[14px] relieve px-e4 py-e2 ${
              hayAlgoPendiente ? 'opacity-60' : ''
            }`}
          >
            <input
              type="checkbox"
              checked={liberarAhora}
              disabled={hayAlgoPendiente}
              onChange={(e) => {
                setLiberar(e.currentTarget.checked);
              }}
              className="size-6 shrink-0 accent-naranja"
            />
            <span className="flex flex-col">
              <span className="letra-[15px] font-bold">Liberar mesa después del cobro</span>
              <span className="letra-[12.5px] font-semibold text-texto-tenue">
                {hayAlgoSinMandar
                  ? 'Hay algo sin mandar: la mesa sigue abierta.'
                  : quedaPorServir
                    ? 'Aún hay platos por servir: la mesa sigue abierta.'
                    : liberarAhora
                      ? 'Cuando esté todo pagado, la mesa queda libre.'
                      : 'Pagada, sigue abierta con su cuenta: pueden pedir más.'}
              </span>
            </span>
          </label>
        )}

        {formaVista === 'cheque' && (
          <>
            <CasillaDeEuros etiqueta="En cheques" valor={enCheques} alCambiar={setEnCheques} />
            {cheques > 0 && cheques < aPagar && (
              <div className="flex flex-wrap items-center justify-between gap-e2 rounded-[16px] relieve p-e3">
                <span className="font-bold">
                  El resto, {eurosConSimbolo(aPagar - cheques)}, con
                </span>
                <span className="flex gap-e2">
                  {(['efectivo', 'tarjeta'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      aria-pressed={restoCon === f}
                      onClick={() => {
                        setRestoCon(f);
                      }}
                      className={`min-h-toque rounded-redondo px-e4 font-bold ${
                        restoCon === f ? 'elegido-naranja' : 'relieve-fuerte'
                      }`}
                    >
                      {NOMBRE_DE_LA_FORMA_DE_PAGO[f]}
                    </button>
                  ))}
                </span>
              </div>
            )}
            <BotonDeCobrar
              ocupado={ocupado}
              apagado={cheques <= 0 || (cheques < aPagar && restoCon === null)}
              texto={
                cheques < aPagar && restoCon === 'efectivo'
                  ? `Faltan ${eurosConSimbolo(aPagar - cheques)} en efectivo`
                  : `Cobrar ${eurosConSimbolo(aPagar)}`
              }
              alTocar={() => {
                const conCheques = { forma: 'cheque' as const, importe: cheques };
                if (cheques < aPagar && restoCon === 'efectivo') {
                  // El resto en efectivo, como cualquier efectivo: con cuánto paga y su cambio.
                  setLoQueDa(SIN_DECIR);
                  setFallo(null);
                  setElEfectivo({
                    lo: { que: 'toda' },
                    importe: queda,
                    enEfectivo: aPagar - cheques,
                    otros: [conCheques],
                  });
                  return;
                }
                void pagar({ que: 'toda' }, queda, [
                  conCheques,
                  ...(cheques < aPagar
                    ? [{ forma: 'tarjeta' as const, importe: aPagar - cheques }]
                    : []),
                ]);
              }}
            />
            <p className="text-secundario text-texto-tenue">
              Los cheques no dan cambio. Van al cajón y al cerrar se cuentan aparte.
            </p>
            <DebajoDelBoton>{masOpciones}</DebajoDelBoton>
          </>
        )}

        {formaVista === 'dividir' && (
          <>
            {parteCobrada !== null && (
              <ParteCobrada
                cobrado={parteCobrada}
                alVerLaFactura={() => {
                  irA('facturas');
                }}
              />
            )}
            {/* Las tres maneras en una fila, del mismo ancho (el repaso del 6-dic: en el móvil se
                partían en dos filas desiguales). */}
            <div
              className={`grid gap-e2 ${nueva ? 'grid-cols-2 md:grid-cols-4' : 'grid-cols-3'}`}
              role="group"
              aria-label="Cómo se divide"
            >
              {(
                [
                  ['iguales', 'A partes iguales'],
                  ['platos', 'Por platos'],
                  // **Un importe a cuenta** (0167): «paga 20 €». Con una API de antes, no.
                  ...(nueva ? ([['importe', 'Un importe']] as const) : []),
                  ['mixto', 'Efectivo y tarjeta'],
                ] as const
              ).map(([d, nombre]) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={divideVisto === d}
                  disabled={
                    forzado !== null && forzado !== d && !(forzado === 'platos' && d === 'importe')
                  }
                  onClick={() => {
                    setDivide(d);
                  }}
                  className={`min-h-12 rounded-[14px] px-e2 text-center letra-[13.5px] font-bold leading-tight disabled:opacity-40 md:letra-[14.5px] ${
                    divideVisto === d ? 'elegido-naranja' : 'relieve-fuerte'
                  }`}
                >
                  {nombre}
                </button>
              ))}
            </div>

            {divideVisto === 'iguales' && (
              <>
                <div className="flex items-center justify-between gap-e3">
                  <span className="font-bold text-texto-suave">Entre</span>
                  <span className="flex items-center gap-e2">
                    <button
                      type="button"
                      aria-label="Una parte menos"
                      disabled={partesPuestas || de <= 2}
                      onClick={() => {
                        setPartes((p) => Math.max(2, p - 1));
                      }}
                      className="size-11 rounded-[13px] relieve-fuerte text-seccion font-bold disabled:opacity-40"
                    >
                      −
                    </button>
                    <b className="min-w-[2ch] text-center text-cifra-larga tabular-nums">{de}</b>
                    <button
                      type="button"
                      aria-label="Una parte más"
                      disabled={partesPuestas || de >= 20}
                      onClick={() => {
                        setPartes((p) => Math.min(20, p + 1));
                      }}
                      className="size-11 rounded-[13px] relieve-fuerte text-seccion font-bold disabled:opacity-40"
                    >
                      +
                    </button>
                  </span>
                </div>
                <ul className="flex flex-col gap-e2">
                  {lasPartesIguales(baseDeLasPartes, de).map((_, i) => {
                    const parte = i + 1;
                    const pagada = aPartes?.pagadas.includes(parte) === true;
                    const suya = pagada ? null : suParte(parte);
                    const ultima = (aPartes?.pagadas.length ?? 0) === de - 1 && !pagada;
                    // Las partes, de lo de esta ronda (0167): lo pagado antes no se reparte.
                    const importe = ultima
                      ? queda
                      : Math.min(queda, laParte(baseDeLasPartes, parte, de));
                    return (
                      <li
                        key={parte}
                        // La parte arriba y sus botones debajo, en una rejilla que se reparte el
                        // ancho (Richi, 6-dic: en el móvil, Efectivo · caja, Tarjeta, Bizum y
                        // Cheque se salían de la caja). Con dos formas van en una fila; con
                        // cuatro, en dos de dos en el móvil y en una en la caja.
                        className={`flex flex-col gap-e2 rounded-[16px] relieve p-e3 ${pagada ? 'opacity-60' : ''}`}
                      >
                        <span className="flex items-center justify-between gap-e2">
                          <span className="font-bold">Parte {parte}</span>
                          {pagada ? (
                            <span className="rounded-redondo bg-bien-suave px-e3 py-e1 font-bold text-bien">
                              ✓ Cobrada · {eurosConSimbolo(importe)}
                            </span>
                          ) : suya !== null ? (
                            <DeCaminoALaCaja>{eurosConSimbolo(suya.enEfectivo)}</DeCaminoALaCaja>
                          ) : (
                            <b className="letra-[17px] tabular-nums">{eurosConSimbolo(importe)}</b>
                          )}
                        </span>
                        {!pagada && suya === null && (
                          <span className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7.25rem),1fr))] gap-e2">
                            {c.formas.map((f) => (
                              <button
                                key={f}
                                type="button"
                                disabled={ocupado}
                                onClick={() => {
                                  pagarCon(
                                    f,
                                    { que: 'parte', parte, de },
                                    importe,
                                    `Parte ${String(parte)} de ${String(de)}`,
                                  );
                                }}
                                className="min-h-12 rounded-[13px] relieve-fuerte px-e2 letra-[14px] font-bold leading-tight disabled:opacity-40"
                              >
                                {enLaMesa && f === 'efectivo'
                                  ? 'Efectivo · caja'
                                  : NOMBRE_DE_LA_FORMA_DE_PAGO[f]}
                              </button>
                            ))}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <p className="text-secundario text-texto-tenue">
                  Cada parte, su ticket.{' '}
                  {conLaCasilla && !liberarAhora
                    ? 'Con la última, la mesa queda pagada y sigue abierta.'
                    : 'La mesa queda libre con la última.'}{' '}
                  Los céntimos que sobran, a las primeras.
                </p>
              </>
            )}

            {divideVisto === 'platos' && (
              <>
                <div className="flex items-center justify-between rounded-[16px] relieve p-e3">
                  <span className="text-texto-suave">Marcado</span>
                  <b className="tabular-nums">{eurosConSimbolo(marcado)}</b>
                </div>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7.25rem),1fr))] gap-e2">
                  {c.formas.map((f) => (
                    <button
                      key={f}
                      type="button"
                      disabled={ocupado || marcado === 0}
                      onClick={() => {
                        pagarCon(
                          f,
                          {
                            que: 'platos',
                            lineas: deArriba.filter((p) => marcadas.has(p.id)).map((p) => p.id),
                            ...(Object.keys(lasCantidades).length > 0
                              ? { cantidades: lasCantidades }
                              : {}),
                          },
                          marcado,
                          'Los platos marcados',
                        );
                      }}
                      // El nombre arriba y el importe debajo: «Efectivo · caja 34,90 €» en una
                      // línea no cabía en el móvil.
                      className="flex min-h-toque-cocina flex-col items-center justify-center gap-[2px] rounded-[14px] relieve-fuerte px-e2 py-e1 font-bold leading-tight disabled:opacity-40"
                    >
                      <span className="letra-[14px]">
                        {enLaMesa && f === 'efectivo'
                          ? 'Efectivo · caja'
                          : NOMBRE_DE_LA_FORMA_DE_PAGO[f]}
                      </span>
                      <span className="letra-[13px] tabular-nums text-texto-suave">
                        {eurosConSimbolo(marcado)}
                      </span>
                    </button>
                  ))}
                </div>
                <p className="text-secundario text-texto-tenue">
                  Toca los platos de la cuenta.
                  {nueva && !sinRed ? ' De uno con varias unidades, elige cuántas paga.' : ''} Cada
                  cobro, su ticket con lo que paga esa persona.
                </p>
              </>
            )}

            {divideVisto === 'importe' && (
              // **Un importe a cuenta** (0167): «yo pongo 20 €». Su ticket es «a cuenta» de la mesa;
              // con todo lo que falta, «el resto». Hacienda lo tiene al pagarse (art. 75 de la LIVA).
              <>
                <CasillaDeEuros etiqueta="Paga" valor={aCuenta} alCambiar={setACuenta} />
                <div className="grid grid-cols-2 gap-e2">
                  {[500, 1000, 2000]
                    .filter((v) => v < sinLoDeCamino)
                    .map((v) => (
                      <button
                        key={v}
                        type="button"
                        aria-pressed={aCuentaEnCentimos === v}
                        onClick={() => {
                          setACuenta(enLaCasilla(v));
                        }}
                        className={`min-h-toque-cocina rounded-[14px] font-bold ${
                          aCuentaEnCentimos === v ? 'elegido-naranja' : 'relieve-fuerte'
                        }`}
                      >
                        {v / 100} €
                      </button>
                    ))}
                  <button
                    type="button"
                    aria-pressed={aCuentaEnCentimos === sinLoDeCamino && sinLoDeCamino > 0}
                    onClick={() => {
                      setACuenta(enLaCasilla(sinLoDeCamino));
                    }}
                    className={`min-h-toque-cocina rounded-[14px] font-bold ${
                      aCuentaEnCentimos === sinLoDeCamino && sinLoDeCamino > 0
                        ? 'elegido-naranja'
                        : 'relieve-fuerte'
                    }`}
                  >
                    Todo · {eurosConSimbolo(sinLoDeCamino)}
                  </button>
                </div>
                {sinRed ? (
                  <ErrorEnCristiano error={NO_VA_SIN_INTERNET} />
                ) : (
                  <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7.25rem),1fr))] gap-e2">
                    {c.formas.map((f) => (
                      <button
                        key={f}
                        type="button"
                        disabled={ocupado || aCuentaEnCentimos <= 0}
                        onClick={() => {
                          pagarCon(f, { que: 'importe' }, aCuentaEnCentimos, 'A cuenta');
                        }}
                        className="flex min-h-toque-cocina flex-col items-center justify-center gap-[2px] rounded-[14px] relieve-fuerte px-e2 py-e1 font-bold leading-tight disabled:opacity-40"
                      >
                        <span className="letra-[14px]">
                          {enLaMesa && f === 'efectivo'
                            ? 'Efectivo · caja'
                            : NOMBRE_DE_LA_FORMA_DE_PAGO[f]}
                        </span>
                        <span className="letra-[13px] tabular-nums text-texto-suave">
                          {eurosConSimbolo(aCuentaEnCentimos)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                <p className="text-secundario text-texto-tenue">
                  Cada importe, su ticket «a cuenta» de la mesa; el último, «el resto». Lo pagado ya
                  no se vuelve a cobrar.
                </p>
              </>
            )}

            {divideVisto === 'mixto' && (
              <>
                <CasillaDeEuros
                  etiqueta="En efectivo"
                  valor={enEfectivo}
                  alCambiar={setEnEfectivo}
                />
                <div className="grid grid-cols-4 gap-e2">
                  {[1000, 2000, 3000, 4000].map((v) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={efectivoMixto === v}
                      disabled={v >= queda}
                      onClick={() => {
                        setEnEfectivo(enLaCasilla(v));
                      }}
                      className={`min-h-toque-cocina rounded-[14px] font-bold disabled:opacity-40 ${
                        efectivoMixto === v ? 'elegido-naranja' : 'relieve-fuerte'
                      }`}
                    >
                      {v / 100} €
                    </button>
                  ))}
                </div>
                <div className="flex flex-col gap-e1 rounded-[16px] relieve p-e3">
                  <div className="flex justify-between">
                    <span className="text-texto-suave">Efectivo</span>
                    <b className="tabular-nums">{eurosConSimbolo(efectivoMixto)}</b>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-texto-suave">Con tarjeta, el resto</span>
                    <b className="tabular-nums">{eurosConSimbolo(queda - efectivoMixto)}</b>
                  </div>
                </div>
                <BotonDeCobrar
                  ocupado={ocupado}
                  apagado={efectivoMixto <= 0 || efectivoMixto >= queda}
                  texto={`Tarjeta cobrada · faltan ${eurosConSimbolo(efectivoMixto)} en efectivo`}
                  alTocar={() => {
                    setLoQueDa(SIN_DECIR);
                    setFallo(null);
                    setElEfectivo({
                      lo: { que: 'toda' },
                      importe: queda,
                      enEfectivo: efectivoMixto,
                      otros: [{ forma: 'tarjeta', importe: queda - efectivoMixto }],
                    });
                  }}
                />
              </>
            )}
            {forzado === null && <DebajoDelBoton>{masOpciones}</DebajoDelBoton>}
          </>
        )}
      </section>
    </Marco>
  );
}

/** **Ya ha pagado en efectivo** y su dinero va a la caja: a esa persona no se le cobra otra vez (0260). */
function DeCaminoALaCaja({ children }: { readonly children?: ReactNode }) {
  return (
    <span className="rounded-redondo bg-atencion-suave px-e3 py-e1 letra-[13px] font-bold whitespace-nowrap text-atencion">
      Va a la caja
      {children !== undefined && <span className="tabular-nums"> · {children}</span>}
    </span>
  );
}

/** Lo que va al cajón, como se dice con su importe: «20,20 € en efectivo». */
const LO_QUE_VA_AL_CAJON: Readonly<Partial<Record<FormaDePago, string>>> = {
  efectivo: 'efectivo',
  cheque: 'cheques',
};

/** La línea pequeña de debajo de la cifra; sin nada que decir, no sale. */
function LoDebajoDelTotal({ children }: { readonly children: string | null }) {
  if (children === null) return null;
  return (
    <p className="mt-[8px] letra-[13px] font-semibold text-texto-tenue md:letra-[14px]">
      {children}
    </p>
  );
}

/**
 * **Sin internet, aquí no se cobra** (maqueta del 29-nov, pestaña 5): el comandero que no llega a la
 * caja dice dónde cobrar; la web lo dice y ofrece la caja para Windows. Lo pedido no se pierde.
 */
function SinInternetNoSeCobra({ donde }: { readonly donde: DondeSeCobraSinInternet }) {
  if (donde === 'web') {
    return (
      <div className="flex max-w-[34rem] flex-col items-start gap-e4">
        <h2 className="text-pantalla font-bold">
          {loQueFalla() === 'estook'
            ? 'Estook no responde: en la web, ahora no se cobra'
            : 'En la web, sin internet no se cobra'}
        </h2>
        <p className="text-texto-suave">
          Con la caja para Windows, sí: guarda lo cobrado en el ordenador y lo sube cuando vuelve.
          Un navegador puede borrar lo que guarda, y lo cobrado no se puede perder.
        </p>
        <a
          href={DONDE_SE_DESCARGA}
          className="min-h-toque-cocina rounded-[16px] boton-naranja-grande px-e6 py-e3 letra-[17px] font-bold"
        >
          Descargar la caja para Windows
        </a>
      </div>
    );
  }
  if (donde === 'no_llega') {
    return (
      <div className="flex max-w-[34rem] flex-col items-start gap-e4">
        <h2 className="text-pantalla font-bold">Para cobrar, en la caja</h2>
        <p className="text-texto-suave">
          {vaConDatos()
            ? 'Este móvil no llega a ella: va con datos móviles, no con el wifi del local.'
            : 'Este móvil no llega a ella ahora. Conéctalo al wifi del local o cóbralo en la caja.'}{' '}
          Lo apuntado sigue guardado aquí.
        </p>
      </div>
    );
  }
  return (
    <div className="flex max-w-[34rem] flex-col items-start gap-e4">
      <h2 className="text-pantalla font-bold">
        {segunLoQueFalla('Sin internet no se puede cobrar aquí')}
      </h2>
      <p className="text-texto-suave">
        Para cobrar sin internet, el local necesita la caja para Windows encendida: guarda lo
        cobrado y lo sube al volver. Lo apuntado sigue guardado en este aparato.
      </p>
    </div>
  );
}

/**
 * **Lo que queda tras un cobro que no libera** (0167): o falta dinero, o la mesa está pagada y sigue
 * abierta (la casilla sin marcar): pueden pedir más, y se libera desde la mesa.
 */
function BotonDeUnidades({
  etiqueta,
  disabled,
  alTocar,
  children,
}: {
  readonly etiqueta: string;
  readonly disabled: boolean;
  readonly alTocar: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      disabled={disabled}
      onClick={alTocar}
      className="flex size-[44px] items-center justify-center rounded-redondo relieve-fuerte letra-[22px] font-bold disabled:opacity-40"
    >
      {children}
    </button>
  );
}

/**
 * **«Aplicar descuento»** (0173; Richi, 9-dic: «elige un buen sitio que no ocupe mucho y en pequeño, la
 * página de cobros tiene demasiadas opciones»). Plegado, una línea pequeña bajo la cifra; al tocarla,
 * una fila: 5 %, 10 %, 20 % y Otro (un % o unos euros). Puesto, «Descuento 10 % · −3,50 €» con su ✕, y
 * la cifra de arriba ya es lo que paga el cliente.
 */
function ElDescuento({
  queda,
  puesto,
  quita,
  alPoner,
}: {
  readonly queda: number;
  readonly puesto: Descuento | null;
  readonly quita: number;
  readonly alPoner: (descuento: Descuento | null) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [otro, setOtro] = useState<'porcentaje' | 'importe' | null>(null);
  const [escrito, setEscrito] = useState('');
  const [noVa, setNoVa] = useState<string | null>(null);

  if (puesto !== null) {
    return (
      <div className="mt-2 inline-flex items-center gap-2 rounded-redondo bg-bien-suave py-[2px] pl-3 pr-[2px] letra-[13.5px] font-bold text-bien">
        <IconoEtiqueta size={15} aria-hidden />
        <span>
          {/* Con un %, cuál y cuánto es; con euros, la cifra una vez (sin repetirla). */}
          {puesto.tipo === 'porcentaje'
            ? `Descuento ${comoSeDiceElDescuento(puesto)} · `
            : 'Descuento · '}
          <span className="tabular-nums">−{eurosConSimbolo(quita)}</span>
        </span>
        <button
          type="button"
          aria-label="Quitar el descuento"
          onClick={() => {
            alPoner(null);
            setAbierto(false);
            setOtro(null);
            setEscrito('');
          }}
          className="grid size-9 place-items-center rounded-redondo"
        >
          <IconoCerrar size={15} />
        </button>
      </div>
    );
  }

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => {
          setAbierto(true);
        }}
        className="mt-1 inline-flex min-h-[36px] items-center gap-[6px] letra-[13.5px] font-bold text-naranja"
      >
        <IconoEtiqueta size={15} aria-hidden />
        Aplicar descuento
      </button>
    );
  }

  function poner(d: Descuento) {
    const no = porQueNoVaElDescuento(queda, d);
    if (no !== null) {
      setNoVa(POR_QUE_NO_VA_EL_DESCUENTO[no]);
      return;
    }
    setNoVa(null);
    alPoner(d);
  }

  const chip = 'min-h-[38px] rounded-redondo px-3 letra-[13.5px] font-bold tabular-nums';
  return (
    <div className="mt-2 flex flex-col gap-2" role="group" aria-label="Aplicar descuento">
      <div className="flex flex-wrap items-center gap-2">
        {DESCUENTOS_DE_UN_TOQUE.map((valor) => (
          <button
            key={valor}
            type="button"
            disabled={porQueNoVaElDescuento(queda, { tipo: 'porcentaje', valor }) !== null}
            onClick={() => {
              poner({ tipo: 'porcentaje', valor });
            }}
            className={`${chip} relieve-fuerte disabled:opacity-40`}
          >
            {valor} %
          </button>
        ))}
        <button
          type="button"
          aria-pressed={otro !== null}
          onClick={() => {
            setOtro(otro === null ? 'porcentaje' : null);
            setEscrito('');
            setNoVa(null);
          }}
          className={`${chip} ${otro !== null ? 'elegido-naranja' : 'relieve-fuerte'}`}
        >
          Otro
        </button>
        <button
          type="button"
          aria-label="Cerrar sin descuento"
          onClick={() => {
            setAbierto(false);
            setOtro(null);
            setNoVa(null);
          }}
          className="grid size-[38px] place-items-center rounded-redondo text-texto-tenue"
        >
          <IconoCerrar size={15} />
        </button>
      </div>
      {otro !== null && (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (otro === 'porcentaje') {
              const valor = /^\d{1,2}$/.test(escrito.trim()) ? Number(escrito.trim()) : 0;
              poner({ tipo: 'porcentaje', valor });
            } else {
              poner({ tipo: 'importe', centimos: deEurosACentimos(escrito) ?? 0 });
            }
          }}
        >
          <input
            autoFocus
            inputMode="decimal"
            aria-label={otro === 'porcentaje' ? 'Descuento en %' : 'Descuento en euros'}
            value={escrito}
            onChange={(e) => {
              setEscrito(e.currentTarget.value);
              setNoVa(null);
            }}
            className="h-[38px] w-[88px] rounded-[12px] border border-borde bg-fondo px-3 text-right letra-[15px] font-bold tabular-nums"
          />
          <span className="inline-flex rounded-redondo border border-borde p-[2px]" role="group">
            {(
              [
                ['porcentaje', '%'],
                ['importe', '€'],
              ] as const
            ).map(([valor, signo]) => (
              <button
                key={valor}
                type="button"
                aria-pressed={otro === valor}
                onClick={() => {
                  setOtro(valor);
                  setNoVa(null);
                }}
                className={`min-h-[32px] min-w-[38px] rounded-redondo letra-[14px] font-bold ${
                  otro === valor ? 'elegido-naranja' : ''
                }`}
              >
                {signo}
              </button>
            ))}
          </span>
          <button type="submit" className={`${chip} boton-naranja-grande`}>
            Aplicar
          </button>
        </form>
      )}
      {noVa !== null && (
        <p role="alert" className="letra-[13px] font-semibold text-mal">
          {noVa}
        </p>
      )}
    </div>
  );
}

function LoQueQueda({ queda }: { readonly queda: number }) {
  if (queda > 0) {
    return (
      <p className="rounded-[16px] bg-info-suave p-e3 font-bold text-info">
        Queda por cobrar {eurosConSimbolo(queda)}.
      </p>
    );
  }
  return (
    <div className="flex w-full items-center gap-e3 rounded-[16px] bg-superficie-elevada p-e3 relieve">
      <Pagado grande />
      <p className="text-texto-suave">
        <b className="text-texto">Mesa pagada · sigue abierta.</b> Si piden algo más, se cobra
        aparte. Cuando se vayan, «Liberar mesa» en la mesa: no sale ningún ticket.
      </p>
    </div>
  );
}

/** **Pagado y en cocina** (0186): dónde se sigue hasta entregarlo. */
function SigueHastaEntregarlo({ donde }: { readonly donde: string }) {
  return (
    <div className="flex w-full items-center gap-e3 rounded-[16px] bg-superficie-elevada p-e3 relieve">
      <Pagado grande />
      <p className="text-texto-suave">
        <b className="text-texto">Pagado · en cocina.</b> Sigue en {donde} hasta entregarlo.
      </p>
    </div>
  );
}

/**
 * **Una parte cobrada**, arriba de Dividir: el ✓, el ticket, la propina y lo que queda. Se queda a
 * la vista hasta el siguiente cobro, para que quien cobra sepa que ha ido bien sin salir.
 */
function ParteCobrada({
  cobrado,
  alVerLaFactura,
}: {
  readonly cobrado: Cobrado;
  readonly alVerLaFactura: () => void;
}) {
  return (
    <div
      role="status"
      className="flex items-center gap-e3 rounded-[16px] bg-bien-suave py-e2 pl-e3 pr-e2 text-bien"
    >
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-redondo boton-efectivo letra-[17px] font-extrabold"
      >
        ✓
      </span>
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <b className="letra-[15px]">
          Cobrado · ticket <span className="whitespace-nowrap tabular-nums">{cobrado.numero}</span>
        </b>
        <span className="letra-[13px] font-semibold text-texto-suave">
          {(cobrado.propina ?? 0) > 0
            ? `${eurosConSimbolo(cobrado.propina ?? 0)} de propina · `
            : ''}
          Queda {eurosConSimbolo(cobrado.queda)}
          {cobrado.cajonAbierto ? ' · el cajón se ha abierto' : ''}
        </span>
      </span>
      <button
        type="button"
        onClick={alVerLaFactura}
        className="h-10 shrink-0 rounded-[12px] px-e3 letra-[13.5px] font-bold text-texto hover:bg-[var(--relieve-fuerte)]"
      >
        Factura
      </button>
    </div>
  );
}

function Marco({
  titulo,
  alVolver,
  ancha = false,
  children,
}: {
  readonly titulo: string;
  readonly alVolver: () => void;
  readonly ancha?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <LaVentanaDeCobrar titulo={titulo} alVolver={alVolver} ancha={ancha}>
      {children}
    </LaVentanaDeCobrar>
  );
}

/** Cómo se ve cada forma de cobrar: su nombre, su dibujo y su color (la maqueta del 30-dic). */
const COMO_SE_VE_LA_FORMA: Readonly<
  Record<Forma, { readonly nombre: string; readonly icono: Icono; readonly clase: string }>
> = {
  efectivo: { nombre: 'Efectivo', icono: IconoDinero, clase: 'boton-efectivo' },
  tarjeta: { nombre: 'Tarjeta', icono: IconoCobrar, clase: 'boton-tarjeta' },
  bizum: { nombre: 'Bizum', icono: IconoMovil, clase: 'boton-bizum' },
  cheque: {
    nombre: NOMBRE_DE_LA_FORMA_DE_PAGO.cheque,
    icono: IconoDocumento,
    clase: 'relieve-fuerte',
  },
  dividir: { nombre: 'Dividir', icono: IconoJuntar, clase: 'relieve-fuerte' },
};

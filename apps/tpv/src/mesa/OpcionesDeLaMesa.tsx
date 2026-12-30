import { Fragment, useCallback, useEffect, useState, type ReactNode } from 'react';
import { ALERGENOS, enSuOrden, NOMBRE_CORTO_DEL_ALERGENO } from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { puedeEditar } from '@estook/permisos';
import {
  IconoAtencion,
  IconoCambiarDeMesa,
  IconoCobrar,
  IconoLibre,
  IconoEquipo,
  IconoCuaderno,
  IconoCuenta,
  IconoAdelante,
  IconoAnadir,
  IconoBien,
  IconoCerrar,
  IconoImprimir,
  IconoJuntar,
  IconoLeido as IconoServido,
  IconoMas,
  IconoMover,
  IconoPases,
  IconoPersona,
  IconoPrisa,
  IconoReintentar,
  type Icono,
} from '@estook/iconos';
import { Boton, CAJA, Cargando, Envoltorio, ErrorEnCristiano, Hoja } from '@estook/ui';
import { loQueDiceElTicket, loQueDiceLaCuenta, type LaCuentaPedida } from './laCuentaEnPapel.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { losGruposParaServir } from '../logica/loServido.ts';
import {
  usarAcciones,
  usarAlSegundo,
  usarDejarLibre,
  usarLaCarta,
  usarLaMesa,
  usarLasImpresoras,
} from '../ganchos/usarLaSala.ts';
import { losDeLaMesa } from '../envios/losEnvios.ts';
import { loQueDiceAlEnviar, loQueDiceAlMarchar } from '../envios/loQueDice.ts';
import { loQueVaDeCamino } from '../envios/loQueSeVe.ts';
import { usarCuandoAcabe, usarLosEnvios, usarMandarPorDetras } from '../ganchos/usarLosEnvios.ts';
import { laCola } from '../sinInternet/laCola.ts';
import { laHoraDeAhora, laMarchaParaLaCaja } from '../sinInternet/paraLaCaja.ts';
import type { CuentaEnElPlano, ElPlano } from '../datos/tipos.ts';
import { elPase, losDelFinal, losGruposDeLaCuenta } from '../logica/laCuenta.ts';
import { losPasesQueSeEligen } from '../logica/losPases.ts';
import { comensales, cuantoLlevan, euros, eurosConSimbolo, losNombres } from '../logica/texto.ts';
import { Pagado } from './Pagado.tsx';
import { irAlPlano, irALaMesa } from '../navegar.ts';
import { guardarBorrador, leerBorrador, type LineaNueva } from '../logica/comanda.ts';
import { comoLineasNuevas, loQueSeRepite, loUltimoPedido } from '../logica/repetirPedido.ts';
import { LaCuenta } from './LaCuenta.tsx';
import { LoServido } from './LoServido.tsx';
import { LiberarLaMesa } from './LiberarLaMesa.tsx';
import { AnularLaMesa } from './AnularLaMesa.tsx';
import { SE_FUERON_SIN_PAGAR } from '../logica/loHecho.ts';
import { LA_COCINA_NO_HA_ACABADO, LaListaDeLaCocina } from '../llevar/LaCocinaNoHaAcabado.tsx';
import { loQueLaCocinaNoHaTachado } from '../llevar/logica.ts';
import { Cobrar } from '../caja/Cobrar.tsx';
import { BotonSecundario, enCorto } from '../caja/LasPiezasDelCobro.tsx';
import { CargandoOFallo } from '../inicio/CargandoOFallo.tsx';
import { ElPedidoRapido } from './ElPedidoRapido.tsx';

/**
 * **La mesa, al tocarla** (0106, «MesaAcciones»; rehecha en la pausa del 5-nov, 0131).
 *
 * Antes salía una lista de trece opciones y los platos no se veían: para ver la cuenta había
 * que abrir la mesa y luego «Ver la cuenta». Ahora, en una hoja **del alto de lo que lleva**:
 *
 *   · **los platos**, con cómo va cada uno (la misma cuenta que dentro de la mesa), y el total
 *   · abajo, **los botones de siempre**: Pedir, Servido (si la sala marca lo servido, 0132),
 *     Cuenta (imprimirla) y Cobrar (desde R3 · 1, 0144)
 *   · arriba, **tres iconos**: mover (cambiar de mesa, juntar, pasar a otro camarero), la nota
 *     para cocina y **«···»** con lo que se usa menos, lo que borra al final y en rojo
 *
 * Dentro de la mesa se abre igual, desde sus tres iconos, por el paso que toque.
 *
 * **«Cuenta», siempre que haya algo que cobrar** (0169; Richi, 7-dic: «pon el botón visible y ya
 * está»): con impresora para la cuenta, la imprime la caja para Windows, desde cualquier aparato
 * (T5 · 1, 0119); sin ella, **la enseña en la pantalla**, la misma que saldría en papel, para que el
 * cliente la vea, con «Cobrar» debajo. En los dos casos la mesa pasa a «Cobro». **Reimprimir la
 * comanda**, si hay impresora para ella. **Alergias** (T4 · 2, 0117): los catorce, de un toque; al
 * pedir lo que lleva alguno, la sala avisa, y en cocina sale en rojo.
 */

/** Por dónde se entra: la mesa entera (desde el plano), o uno de sus tres iconos. */
export type PasoDeLaMesa =
  | 'mesa'
  | 'mover'
  | 'mas'
  | 'cambiar'
  | 'juntar'
  | 'pasar'
  | 'nota'
  | 'personas'
  | 'alergias'
  | 'liberar'
  | 'servido'
  | 'cobrar'
  | 'entregar';

/** De qué menú sale cada paso, para «Volver». */
const VUELVE_A: Readonly<Partial<Record<PasoDeLaMesa, PasoDeLaMesa>>> = {
  cambiar: 'mover',
  juntar: 'mover',
  pasar: 'mover',
  personas: 'mas',
  alergias: 'mas',
  liberar: 'mas',
};

/**
 * **La ventana de la mesa, que no se va al cobrar** (R3 · 1, 0144). Una mesa cobrada entera queda
 * libre y deja el plano, y con ella se iba la ventana: el cambio que hay que dar desaparecía antes
 * de tocar «Listo». Mientras se cobra, la ventana se queda con la cuenta como estaba; fuera del
 * cobro sigue como siempre: si otro aparato libera la mesa, se cierra sola.
 */
export function LaVentanaDeLaMesa({
  cuenta,
  alCambiarElCobro,
  ...lo
}: Omit<Parameters<typeof OpcionesDeLaMesa>[0], 'cuenta' | 'alCobrar'> & {
  readonly cuenta: CuentaEnElPlano | undefined;
  /**
   * Dentro de la mesa, para que la mesa no se vaya mientras se cobra (la auditoría del TPV,
   * 6-dic): al cobrar lo último, la mesa se cerraba y tapaba el ✓ con «ya no está abierta».
   */
  readonly alCambiarElCobro?: (cobrando: boolean) => void;
}) {
  const [ultima, setUltima] = useState(cuenta);
  const [cobrando, setCobrando] = useState(false);
  if (cuenta !== undefined && cuenta !== ultima) setUltima(cuenta);
  // Fija entre pintados: `OpcionesDeLaMesa` la llama en un efecto que depende de ella.
  const alCobrar = useCallback(
    (si: boolean) => {
      setCobrando(si);
      alCambiarElCobro?.(si);
    },
    [alCambiarElCobro],
  );
  const laDeAhora = cuenta ?? (cobrando ? ultima : undefined);
  if (laDeAhora === undefined) return null;
  return <OpcionesDeLaMesa cuenta={laDeAhora} alCobrar={alCobrar} {...lo} />;
}

export function OpcionesDeLaMesa({
  cuenta,
  plano,
  alCerrar,
  alAbrir,
  alCobrar,
  empiezaEn = 'mesa',
  sinMandarAqui = 0,
  enLinea = false,
  alRepetir,
  conMoverYNota: moverYNotaDentro = false,
  elQueSeCobra = null,
  paraAnular = false,
}: {
  readonly cuenta: CuentaEnElPlano;
  readonly plano: ElPlano;
  readonly alCerrar: () => void;
  /** «Pedir»: solo desde el plano; dentro de la mesa ya se está. */
  readonly alAbrir?: () => void;
  /** Si se está cobrando: quien la abre la mantiene aunque la mesa quede libre (0144). */
  readonly alCobrar?: (cobrando: boolean) => void;
  /** Por dónde se abre: desde el plano, la mesa entera; desde dentro, el icono tocado. */
  readonly empiezaEn?: PasoDeLaMesa;
  /** Lo pedido en esta tablet que aún no ha salido de ella (`comanda.ts`). */
  readonly sinMandarAqui?: number;
  /** En la columna de la derecha del PC, en vez de en una hoja (0148). */
  readonly enLinea?: boolean;
  /**
   * «Repetir pedido» desde dentro de la mesa (0148): lo repetido entra en lo que se está pidiendo.
   * Desde el plano no hace falta: se guarda en lo que se pide de esa mesa y se entra en ella.
   */
  readonly alRepetir?: (lineas: readonly LineaNueva[]) => void;
  /**
   * **Mover y la nota, dentro de «···»** (el rediseño de cristal, 0162, entrega 2 · 2): en el móvil,
   * la cabecera de la mesa solo lleva volver, el título, buscar y «···», como en la maqueta.
   */
  readonly conMoverYNota?: boolean;
  /** Con `empiezaEn: 'cobrar'`, el efectivo que trae un camarero y se va a cobrar (0260). */
  readonly elQueSeCobra?: string | null;
  /** Se abre para anularla (un pedido que se quedó sin cerrar otro día, 0260). */
  readonly paraAnular?: boolean;
}) {
  // Una venta rápida no es una mesa (0260): sus tres iconos van dentro de «Más opciones».
  const esBarra = cuenta.tipo === 'barra';
  const conMoverYNota = moverYNotaDentro || esBarra;
  const { porPases, notaParaCocina } = cuenta;
  const { yo, aparato } = usarSesion();
  /** El efectivo de esta mesa que espera en la caja (0145), y el que se va a cobrar. */
  const pendientes = cuenta.pendientes ?? [];
  const [aCobrar, setACobrar] = useState<string | null>(elQueSeCobra);
  const conCajon = aparato.cajon !== null;
  const cobra = puedeEditar(yo.permisos, 'accion.cobrar');
  const ejecutar = usarAcciones();
  const dejarLibre = usarDejarLibre();
  const [paso, setPaso] = useState<PasoDeLaMesa>(empiezaEn);
  const cobrando = paso === 'cobrar';
  useEffect(() => {
    alCobrar?.(cobrando);
    return () => {
      alCobrar?.(false);
    };
  }, [cobrando, alCobrar]);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);
  const [haciendo, setHaciendo] = useState(false);
  const [texto, setTexto] = useState('');
  /** Anulando la mesa, en su ventana (0199, 27), con el motivo ya puesto si se fueron sin pagar. */
  const [anulando, setAnulando] = useState<string | null>(paraAnular ? '' : null);
  const alergias = cuenta.alergias ?? [];
  const [marcadas, setMarcadas] = useState<readonly string[]>(alergias);
  // Guardarlas en la ficha de su cliente: solo con su sí (son datos de salud; Richi, 26-nov).
  const [enSuFicha, setEnSuFicha] = useState(false);
  const deSuReserva = cuenta.cliente ?? null;
  const esJefe = puedeEditar(yo.permisos, 'accion.quitar_de_cocina');
  const impresoras = usarLasImpresoras(usarAlSegundo());
  const [impreso, setImpreso] = useState<string | null>(null);

  async function hacer(nombre: string, entrada: unknown, despues: () => void = alCerrar) {
    setHaciendo(true);
    setFallo(null);
    const hecho = await ejecutar(nombre, entrada);
    setHaciendo(false);
    if (hecho.ok) despues();
    else setFallo(hecho.error);
  }

  /** Lo que deja la mesa libre (liberar, anular): al plano en cuanto se sabe, sin esperar a releerlo. */
  async function hacerYDejarLibre(nombre: string, entrada: unknown) {
    setHaciendo(true);
    setFallo(null);
    const hecho = await ejecutar(nombre, entrada, undefined, undefined, 'nada');
    if (!hecho.ok) {
      setHaciendo(false);
      setFallo(hecho.error);
      return;
    }
    await dejarLibre(cuenta.cuentaId);
    setHaciendo(false);
    alCerrar();
    irAlPlano();
  }

  /**
   * **La venta rápida pagada se entrega, no se libera** (Richi, 14-dic, 0187): sin marcar las bebidas
   * una a una. Si la cocina tiene algo sin tachar, el servidor lo dice y se pregunta con la lista.
   */
  const esLaRapida = cuenta.tipo === 'barra' || cuenta.tipo === 'para_llevar';
  const [sinTachar, setSinTachar] = useState<readonly string[]>([]);
  async function entregarLa(confirmado: boolean) {
    setHaciendo(true);
    setFallo(null);
    const hecho = await ejecutar(
      'entregar_el_pedido',
      {
        cuenta_id: cuenta.cuentaId,
        ...(confirmado ? { aunque_la_cocina_no_haya_acabado: true } : {}),
      },
      undefined,
      undefined,
      'nada',
    );
    if (hecho.ok) await dejarLibre(cuenta.cuentaId);
    setHaciendo(false);
    if (hecho.ok) {
      alCerrar();
      irAlPlano();
      return;
    }
    const faltan = confirmado ? null : loQueLaCocinaNoHaTachado(hecho.error);
    if (faltan !== null) {
      setSinTachar(faltan);
      setPaso('entregar');
    } else setFallo(hecho.error);
  }

  const libres = plano.zonas.flatMap((z) =>
    z.mesas.filter((m) => m.cuenta === null).map((m) => ({ ...m, zona: z.nombre })),
  );
  const otras = [
    ...plano.zonas.flatMap((z) => z.mesas.flatMap((m) => (m.cuenta === null ? [] : [m.cuenta]))),
    ...plano.sinMesa,
  ].filter((c) => c.cuentaId !== cuenta.cuentaId);
  const toca = cuenta.loSiguiente.que === 'marchar' ? cuenta.loSiguiente.pase : null;
  // Los platos de la mesa: los mismos que dentro de ella (y, desde dentro, ya leídos).
  const mesa = usarLaMesa(cuenta.cuentaId, usarAlSegundo());
  const carta = usarLaCarta();
  const grupos = losGruposDeLaCuenta(mesa.data, [], losDelFinal(carta.data));
  // **Lo que va de camino a la cocina** (0215): se ve aquí, y cobrar lo espera.
  const envios = losDeLaMesa(cuenta.cuentaId, usarLosEnvios());
  const deCamino = loQueVaDeCamino(envios, mesa.data);
  const { vaPorDetras, marchar: marcharPorDetras } = usarMandarPorDetras();
  usarCuandoAcabe(cuenta.cuentaId, (envio, como) => {
    if (envio.que === 'marchar' && como.como !== 'no_llego') {
      setImpreso(loQueDiceAlMarchar(envio.pase ?? 1, como));
    }
  });

  /** Marchar no hace esperar (0215); sin internet se guarda, como dentro de la mesa. */
  async function marchar(pase: number) {
    setImpreso(null);
    setFallo(null);
    if (vaPorDetras(cuenta.cuentaId)) {
      marcharPorDetras(cuenta.cuentaId, cuenta.titulo, pase);
      return;
    }
    setHaciendo(true);
    const leida = mesa.data;
    const hecho = await ejecutar<{ pase: number; guardado?: true; porLaCaja?: true }>(
      'marchar',
      { cuenta_id: cuenta.cuentaId, pase },
      undefined,
      {
        que: `${cuenta.titulo} · marchar ${elPase(pase)}`,
        cuentaId: cuenta.cuentaId,
        respuesta: { pase, guardado: true },
        ...(leida === undefined
          ? {}
          : {
              paraLaCaja: (clave: string) =>
                laMarchaParaLaCaja(clave, leida, pase, laCola(), {
                  hora: laHoraDeAhora(),
                  aparato: aparato.nombre,
                }),
            }),
      },
    );
    setHaciendo(false);
    if (!hecho.ok) setFallo(hecho.error);
    else {
      setImpreso(
        loQueDiceAlMarchar(
          pase,
          hecho.datos.guardado === true
            ? { como: 'guardado', porLaCaja: hecho.datos.porLaCaja === true }
            : { como: 'llego', datos: null },
        ),
      );
    }
  }
  const repetible = loUltimoPedido(mesa.data?.platos ?? []);

  /**
   * «Volver»: de una opción, a su menú; de un menú o de la nota, a la mesa si se entró por
   * ella (desde el plano), o se cierra si se entró por su icono (desde dentro de la mesa).
   */
  const volver = () => {
    setFallo(null);
    setTexto('');
    const menu =
      VUELVE_A[paso] ??
      (conMoverYNota && (paso === 'mover' || paso === 'nota') ? 'mas' : undefined);
    if (menu !== undefined) setPaso(menu);
    else if (empiezaEn === 'mesa') setPaso('mesa');
    else alCerrar();
  };

  /**
   * **«Cuenta»**, siempre (0169), y **en papel** (0170; Richi, 7-dic): por la impresora de este aparato
   * o la de la caja. Sin ninguna, lo dice y dónde se añade. Lo decide la API.
   */
  async function pedirLaCuenta(): Promise<{ dice: string; bien: boolean }> {
    setImpreso(null);
    setHaciendo(true);
    setFallo(null);
    const hecho = await ejecutar<LaCuentaPedida>(
      'imprimir_la_cuenta',
      {
        cuenta_id: cuenta.cuentaId,
      },
      undefined,
      undefined,
      [],
    );
    setHaciendo(false);
    if (!hecho.ok) {
      setFallo(hecho.error);
      return { dice: hecho.error.quePasa, bien: false };
    }
    const dice = loQueDiceLaCuenta(hecho.datos);
    if ('fallo' in dice) {
      setFallo(dice.fallo);
      return { dice: `${dice.fallo.quePasa} ${dice.fallo.queSePuedeHacer}`, bien: false };
    }
    setImpreso(dice.dice);
    return dice;
  }

  /** **El ticket de una mesa ya pagada**, otra vez (0214). */
  async function sacarElTicket() {
    setImpreso(null);
    setHaciendo(true);
    setFallo(null);
    const hecho = await ejecutar<{ tickets: number }>(
      'imprimir_el_ticket_de_la_mesa',
      {
        cuenta_id: cuenta.cuentaId,
      },
      undefined,
      undefined,
      [],
    );
    setHaciendo(false);
    if (hecho.ok) setImpreso(loQueDiceElTicket(hecho.datos.tickets));
    else setFallo(hecho.error);
  }

  const iconos = (
    <>
      <BotonRedondo
        etiqueta="Mover la mesa: cambiar, juntar o pasar"
        icono={IconoMover}
        onClick={() => {
          setPaso('mover');
        }}
      />
      <BotonRedondo
        etiqueta={
          notaParaCocina === null ? 'Nota para cocina' : `Nota para cocina: ${notaParaCocina}`
        }
        icono={IconoCuaderno}
        puesto={notaParaCocina !== null}
        onClick={() => {
          setTexto(notaParaCocina ?? '');
          setPaso('nota');
        }}
      />
      <BotonRedondo
        etiqueta="Más opciones de la mesa"
        icono={IconoMas}
        onClick={() => {
          setPaso('mas');
        }}
      />
    </>
  );

  const marcanServido = plano.marcanServido === true;
  // **El efectivo que espera en la caja** (0145, 0260): en la caja, quién lo trae y «Cobrar 20,20 € en
  // efectivo», con el PIN de quien cobra, sea quien sea; en el comandero, quién lo lleva, y tocarlo
  // enseña el cambio que toca y deja pagarlo al final con tarjeta.
  const loPendiente = pendientes.map((p) =>
    conCajon && cobra ? (
      <button
        key={p.id}
        type="button"
        onClick={() => {
          setACobrar(p.id);
          setPaso('cobrar');
        }}
        className="flex min-h-toque-cocina flex-wrap items-center justify-center gap-x-e3 rounded-grande boton-efectivo px-e4 py-e2 text-center font-extrabold"
      >
        <span className="whitespace-nowrap">
          Cobrar <span className="tabular-nums">{eurosConSimbolo(p.enEfectivo)}</span> en efectivo
        </span>
        <small className="font-semibold opacity-90">
          {p.por} trae {enCorto(p.entregado ?? p.enEfectivo)}
        </small>
      </button>
    ) : (
      <button
        key={p.id}
        type="button"
        disabled={!cobra}
        onClick={() => {
          setPaso('cobrar');
        }}
        className="flex min-h-toque-cocina items-center justify-between gap-e3 rounded-grande bg-bien-suave px-e4 py-e2 text-left font-bold text-bien"
      >
        <span>
          {p.esMio === true ? 'Lleva' : `${p.por} lleva`} {enCorto(p.entregado ?? p.enEfectivo)} a
          la caja
        </span>
        {cobra && <IconoAdelante size={18} aria-hidden className="shrink-0" />}
      </button>
    ),
  );
  const conAlgo = cuenta.comoVa !== 'sin_pedir' && cuenta.totalCentimos > 0;
  // Lo que queda por cobrar (0167): en sala, lo mandado; con una API de antes, el total.
  const loQueQueda = cuenta.pendienteCentimos ?? cuenta.totalCentimos;
  // Con todo ya de camino a la caja, un solo botón de cobrar: el de ese efectivo (0260).
  const yaVaALaCaja = pendientes.reduce((s, p) => s + p.importe, 0) >= loQueQueda;
  const pagada = cuenta.pagada === true && cuenta.loSiguiente.que !== 'mandar';
  const porServir =
    marcanServido &&
    mesa.data !== undefined &&
    losGruposParaServir(mesa.data).some((g) => g.platos.some((p) => p.como === 'por_servir'));
  const botones = [
    alAbrir === undefined ? null : (
      <BotonDeLaMesa
        key="pedir"
        icono={IconoAnadir}
        texto="Pedir"
        tono="naranja"
        onClick={alAbrir}
      />
    ),
    // **Servido** (0132): lo que el camarero lleva a la mesa, si el local lo deja.
    porServir ? (
      <BotonDeLaMesa
        key="servido"
        icono={IconoServido}
        texto="Servido"
        etiqueta="Marcar lo servido"
        tono="verde"
        onClick={() => {
          setPaso('servido');
        }}
      />
    ) : null,
    // **Siempre que haya algo que cobrar** (0169), en papel (0170): sin impresora, dice dónde se añade.
    conAlgo && loQueQueda > 0 ? (
      <BotonDeLaMesa
        key="cuenta"
        icono={IconoCuenta}
        texto="Cuenta"
        etiqueta="Imprimir la cuenta"
        tono="azul"
        onClick={() => {
          void pedirLaCuenta();
        }}
      />
    ) : null,
    // Pagada (0214): el mismo botón saca su ticket otra vez, por si el cliente lo pide.
    pagada ? (
      <BotonDeLaMesa
        key="ticket"
        icono={IconoImprimir}
        texto="Ticket"
        etiqueta="Imprimir el ticket"
        tono="azul"
        onClick={() => {
          void sacarElTicket();
        }}
      />
    ) : null,
    // Pagada del todo y sin nada por mandar (0167), «Liberar»: no hace ningún ticket. La venta
    // rápida, «Entregado» (0187): se la lleva el cliente.
    pagada && esLaRapida && !esBarra ? (
      <BotonDeLaMesa
        key="entregar"
        icono={IconoBien}
        texto="Entregado"
        etiqueta="Entregar el pedido"
        tono="verde"
        onClick={() => {
          void entregarLa(false);
        }}
      />
    ) : pagada && !esBarra ? (
      <BotonDeLaMesa
        key="liberar"
        icono={IconoLibre}
        texto="Liberar"
        tono="rosa"
        onClick={() => {
          setPaso('liberar');
        }}
      />
    ) : conAlgo && loQueQueda > 0 && cobra && !yaVaALaCaja && !esBarra ? (
      // Cobrar (R3 · 1, 0144): en la caja; en un comandero, dice que se cobra en la caja.
      <BotonDeLaMesa
        key="cobrar"
        icono={IconoCobrar}
        texto="Cobrar"
        tono="rosa"
        onClick={() => {
          setPaso('cobrar');
        }}
      />
    ) : null,
  ].filter((b) => b !== null);
  // **De una venta rápida, un botón principal** (0260; la maqueta): «Entregado» si está pagada; si no,
  // «Cobrar». Lo demás, debajo y más pequeño.
  const elPrincipal = !esBarra
    ? null
    : pagada
      ? {
          texto: 'Entregado',
          icono: IconoBien,
          clase: 'boton-efectivo',
          alTocar: () => void entregarLa(false),
        }
      : conAlgo && loQueQueda > 0 && cobra && !yaVaALaCaja
        ? {
            texto: `Cobrar ${eurosConSimbolo(loQueQueda)}`,
            icono: IconoCobrar,
            clase: 'boton-naranja-grande',
            alTocar: () => {
              setPaso('cobrar');
            },
          }
        : !conAlgo && alAbrir !== undefined
          ? {
              texto: 'Pedir',
              icono: IconoAnadir,
              clase: 'boton-naranja-grande',
              alTocar: alAbrir,
            }
          : null;
  // Lo que se usa menos, en una fila pequeña y gris: no compite con lo que toca hacer.
  const debajoDelPrincipal = !esBarra
    ? []
    : [
        ...(porServir
          ? [
              {
                texto: 'Servido',
                icono: IconoServido,
                alTocar: () => {
                  setPaso('servido');
                },
              },
            ]
          : []),
        ...(pagada
          ? [{ texto: 'Ticket', icono: IconoImprimir, alTocar: () => void sacarElTicket() }]
          : conAlgo && loQueQueda > 0
            ? [{ texto: 'Cuenta', icono: IconoCuenta, alTocar: () => void pedirLaCuenta() }]
            : []),
        {
          texto: 'Más opciones',
          icono: undefined,
          alTocar: () => {
            setPaso('mas');
          },
        },
      ];
  const pie = (
    <div className="flex flex-col gap-e2">
      {/* **El total, siempre a la vista** (Richi, 23-dic): iba al final de los platos, y en la pantalla
          de un portátil los botones lo cortaban por la mitad. */}
      <div className="flex items-baseline justify-between">
        <span className="font-bold">Total</span>
        <span className="text-cifra">{eurosConSimbolo(cuenta.totalCentimos)}</span>
      </div>
      {(cuenta.pagadoCentimos ?? 0) > 0 && (
        // Lo pagado y lo que falta (0167).
        <div className="flex items-center justify-between gap-e3">
          <span className="flex items-center gap-e2">
            <Pagado />
            <span className="tabular-nums">{eurosConSimbolo(cuenta.pagadoCentimos ?? 0)}</span>
          </span>
          <span className="font-bold tabular-nums">
            Pendiente {eurosConSimbolo(cuenta.pendienteCentimos ?? 0)}
          </span>
        </div>
      )}
      {loPendiente}
      {elPrincipal !== null && (
        <button
          type="button"
          disabled={haciendo}
          onClick={elPrincipal.alTocar}
          className={`flex min-h-[58px] items-center justify-center gap-2 rounded-[16px] px-e4 letra-[17px] font-extrabold disabled:opacity-60 ${elPrincipal.clase}`}
        >
          <elPrincipal.icono size={20} aria-hidden />
          {elPrincipal.texto}
        </button>
      )}
      {/* **Cada botón cuando sirve** (Richi, 7-dic: «que estén apagados queda raro… un diseño más
          inteligente»): sin nada pedido, solo «Pedir»; «Servido», con algo que llevar a la mesa;
          «Cuenta» y «Cobrar», con algo que cobrar (la cuenta, con impresora o sin ella, 0169). Cada
          uno con su color, suave, que se lee igual en el tema claro y en el oscuro. */}
      {esBarra && (
        <div
          className={`grid gap-2 ${debajoDelPrincipal.length > 2 ? 'grid-cols-3' : 'grid-cols-2'}`}
        >
          {debajoDelPrincipal.map((b) => (
            <BotonSecundario
              key={b.texto}
              ocupado={haciendo}
              alTocar={b.alTocar}
              {...(b.icono === undefined ? {} : { icono: b.icono })}
            >
              {b.texto}
            </BotonSecundario>
          ))}
        </div>
      )}
      {!esBarra && botones.length > 0 && (
        <div
          className={[
            'grid gap-e2',
            botones.length === 1
              ? 'grid-cols-1'
              : botones.length === 2
                ? 'grid-cols-2'
                : botones.length === 3
                  ? 'grid-cols-3'
                  : 'grid-cols-4',
          ].join(' ')}
        >
          {botones}
        </div>
      )}
    </div>
  );

  if (paso === 'cobrar' && envios.length > 0) {
    // **Lo último de la mesa, antes de cobrarla** (0215): si no, no entraría en la cuenta.
    return (
      <LaHojaDeLaMesa enLinea={enLinea} alCerrar={alCerrar} titulo={cuenta.titulo}>
        <div className="flex flex-col gap-e4 pb-e4">
          <p className="text-texto-suave">
            Lo último de esta mesa va de camino a la cocina. Se cobra en cuanto llegue.
          </p>
          <Cargando que="lo último de la mesa" forma="lista" lineas={2} />
          <Botonera alVolver={volver}>{null}</Botonera>
        </div>
      </LaHojaDeLaMesa>
    );
  }

  if (paso === 'cobrar') {
    return (
      <Cobrar
        mesa={mesa.data}
        alPedirLaCuenta={pedirLaCuenta}
        sinMandarAqui={sinMandarAqui}
        pendientes={pendientes}
        elQueSeAbre={aCobrar}
        alVolver={volver}
        // Dejado para la caja, lo siguiente es llevarlo (0260): fuera la hoja, y su «Ahora» se lo recuerda.
        alDejarloEnLaCaja={() => {
          alCerrar();
          irAlPlano();
        }}
        alAcabar={() => {
          alCerrar();
          irAlPlano();
        }}
      />
    );
  }

  if (paso === 'servido') {
    return (
      <LoServido
        titulo={cuenta.titulo}
        mesa={mesa.data}
        error={mesa.error}
        alVolver={volver}
        alAcabar={volver}
      />
    );
  }

  const anular =
    anulando === null ? null : (
      <AnularLaMesa
        titulo={cuenta.titulo}
        personas={cuenta.personas}
        totalCentimos={cuenta.totalCentimos}
        mesa={mesa.data}
        carta={carta.data}
        motivoPuesto={anulando}
        haciendo={haciendo}
        fallo={fallo}
        alAnular={(motivo, loHecho) => {
          void hacerYDejarLibre('anular_mesa', { cuenta_id: cuenta.cuentaId, motivo, ...loHecho });
        }}
        alCerrar={() => {
          setFallo(null);
          setAnulando(null);
        }}
      />
    );
  // En su ventana, y no una encima de otra; en la columna del PC, la mesa sigue detrás.
  if (anular !== null && !enLinea) return anular;

  return (
    <LaHojaDeLaMesa
      enLinea={enLinea}
      alCerrar={alCerrar}
      titulo={cuenta.titulo}
      {...(paso !== 'mesa' ? {} : esBarra ? { pie } : { acciones: iconos, pie })}
    >
      {paso === 'mesa' && esBarra && <ElPedidoRapido cuenta={cuenta} mesa={mesa.data} />}
      {paso === 'mesa' && !esBarra && (
        // Si no cabe en una fila (la letra grande), baja entera la parte que no cabe, nunca a
        // media frase (la entrega 4, 0162).
        <p className="mb-e2 mt-e2 text-secundario text-texto-suave">
          {[
            comensales(cuenta.personas),
            cuenta.camarero,
            `sentados hace ${cuantoLlevan(cuenta.minutos)}`,
          ]
            .filter((x) => x !== null)
            .map((x, i) => (
              // El « · », fuera de lo que no se parte: si no, nada se podía partir y la línea se
              // salía de la columna (Richi, 7-dic).
              <Fragment key={i}>
                {i > 0 ? ' · ' : ''}
                <span className="whitespace-nowrap">{x}</span>
              </Fragment>
            ))}
          {/* **Cuenta pedida** (0171, la A): con un pase por marchar, «Marchar» sigue arriba y
              «Cobrar» abajo; la etiqueta dice que la han pedido. Pagada, ya no sale. */}
          {cuenta.cuentaPedida === true && cuenta.comoVa !== 'para_cobrar' && (
            <span className="ml-e1 inline-block whitespace-nowrap rounded-redondo bg-mesa-cuenta px-e2 align-middle text-etiqueta font-extrabold text-sobre-mesa-cuenta">
              Cuenta pedida
            </span>
          )}
        </p>
      )}

      {fallo !== null && anulando === null && (
        <div className="mb-e4">
          <ErrorEnCristiano error={fallo} />
        </div>
      )}
      {envios.length > 0 && (
        <p role="status" className="mb-e4 font-semibold text-[var(--naranja-letra)]">
          {loQueDiceAlEnviar(envios)}
        </p>
      )}
      {impreso !== null && (
        <p role="status" className="mb-e4 font-semibold text-bien">
          {impreso}
        </p>
      )}

      {paso === 'mesa' && (
        <div className="flex flex-col gap-e2">
          {alergias.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMarcadas(alergias);
                setPaso('alergias');
              }}
              className="flex min-h-toque items-center gap-e1 self-start font-bold text-mal"
            >
              <IconoAtencion size={18} aria-hidden />
              {losNombres(alergias)}
            </button>
          )}
          {toca !== null && (
            <Boton
              tono="principal"
              tamano="l"
              ancho
              cargando={haciendo}
              onClick={() => {
                void marchar(toca);
              }}
            >
              Marchar {elPase(toca)}
            </Boton>
          )}
          {mesa.data === undefined ? (
            <CargandoOFallo
              que="los platos de la mesa"
              error={mesa.error}
              forma="lista"
              lineas={3}
            />
          ) : (
            <LaCuenta
              grupos={grupos}
              borrador={[]}
              alCambiarElBorrador={() => undefined}
              porPases={mesa.data.porPases}
              pases={losPasesQueSeEligen(mesa.data)}
              tocaMarchar={toca}
              marchandose={deCamino.pases}
              sinPreguntarAlMarchar={impresoras.data?.cocinaSaleEn === 'papel'}
              alMarchar={(pase) => {
                void marchar(pase);
              }}
            />
          )}
        </div>
      )}

      {/* **Mover**: las tres que cambian de sitio la mesa o de quién es, juntas. */}
      {paso === 'mover' && (
        <Menu alVolver={volver} volverEsCerrar={empiezaEn !== 'mesa'}>
          <OpcionDelMenu
            icono={IconoCambiarDeMesa}
            texto={cuenta.tipo === 'mesa' ? 'Cambiar de mesa' : 'Llevar a una mesa'}
            onClick={() => {
              setPaso('cambiar');
            }}
          />
          <OpcionDelMenu
            icono={IconoJuntar}
            texto="Juntar con otra mesa"
            onClick={() => {
              setPaso('juntar');
            }}
          />
          <OpcionDelMenu
            icono={IconoPersona}
            texto="Pasar a otro camarero"
            onClick={() => {
              setPaso('pasar');
            }}
          />
          {/* **Cualquiera se queda o pasa cualquier mesa**, con rastro (0107, Anexo 11.8). */}
          {cuenta.camareroId !== yo.personaId && (
            <OpcionDelMenu
              icono={IconoBien}
              texto="Quedármela"
              detalle={
                cuenta.suCamareroSeHaIdo
                  ? `${cuenta.camarero ?? 'Su camarero'} ha fichado la salida`
                  : `ahora es de ${cuenta.camarero ?? 'nadie'}`
              }
              onClick={() => {
                void hacer('pasar_a_otro_camarero', {
                  cuenta_ids: [cuenta.cuentaId],
                  camarero_id: yo.personaId,
                });
              }}
            />
          )}
        </Menu>
      )}

      {/* **«···»**: lo que se usa menos; lo que borra, al final y en rojo. */}
      {paso === 'mas' && (
        <Menu alVolver={volver} volverEsCerrar={empiezaEn !== 'mesa'}>
          {esBarra && alAbrir !== undefined && (
            <OpcionDelMenu icono={IconoAnadir} texto="Pedir algo más" onClick={alAbrir} />
          )}
          {conMoverYNota && (
            <>
              <OpcionDelMenu
                icono={IconoMover}
                texto={esBarra ? 'Llevarla a una mesa' : 'Mover la mesa'}
                detalle={
                  esBarra ? 'O juntarla, o pasarla a otro camarero' : 'Cambiar, juntar o pasar'
                }
                onClick={() => {
                  setPaso('mover');
                }}
              />
              <OpcionDelMenu
                icono={IconoCuaderno}
                texto="Nota para cocina"
                {...(notaParaCocina === null ? {} : { detalle: notaParaCocina })}
                onClick={() => {
                  setTexto(notaParaCocina ?? '');
                  setPaso('nota');
                }}
              />
              <hr className="my-e1 border-borde" />
            </>
          )}
          {/* **Repetir pedido** (0148): lo último que se mandó a la vez, a lo que se pide, para
              mandarlo con un toque o cambiar algo antes. Siempre en su sitio, apagado si no hay
              nada: que no aparezca de golpe al llegar la cuenta y empuje lo de debajo. */}
          <OpcionDelMenu
            icono={IconoReintentar}
            texto="Repetir pedido"
            apagado={repetible.length === 0}
            {...(repetible.length > 0
              ? { detalle: loQueSeRepite(repetible) }
              : mesa.data === undefined
                ? {}
                : { detalle: 'Nada que repetir todavía' })}
            onClick={() => {
              const lineas = comoLineasNuevas(repetible);
              alCerrar();
              if (alRepetir !== undefined) {
                alRepetir(lineas);
                return;
              }
              guardarBorrador(cuenta.cuentaId, [...leerBorrador(cuenta.cuentaId), ...lineas]);
              irALaMesa(cuenta.cuentaId);
            }}
          />
          <OpcionDelMenu
            icono={IconoAtencion}
            texto={alergias.length === 0 ? 'Alergias' : `Alergias · ${losNombres(alergias)}`}
            peligro={alergias.length > 0}
            onClick={() => {
              setMarcadas(alergias);
              setPaso('alergias');
            }}
          />
          <OpcionDelMenu
            icono={IconoPrisa}
            texto={cuenta.conPrisa ? 'Ya no tienen prisa' : 'Tienen prisa'}
            onClick={() => {
              void hacer('cambiar_la_prisa', {
                cuenta_id: cuenta.cuentaId,
                con_prisa: !cuenta.conPrisa,
              });
            }}
          />
          {!esBarra && (
            <OpcionDelMenu
              icono={IconoEquipo}
              texto={`Comensales · ${cuenta.personas === null ? 'sin decir' : String(cuenta.personas)}`}
              onClick={() => {
                setTexto(cuenta.personas === null ? '' : String(cuenta.personas));
                setPaso('personas');
              }}
            />
          )}
          {/* Lo de llevar sale siempre todo junto (28-oct): ni pases ni «Sacadlo todo». */}
          {cuenta.tipo !== 'para_llevar' && (
            <OpcionDelMenu
              icono={IconoPases}
              texto={porPases ? 'Marcha y pasa' : 'Por pases'}
              onClick={() => {
                void hacer('cambiar_la_mesa', { cuenta_id: cuenta.cuentaId, por_pases: !porPases });
              }}
            />
          )}
          {/* La cuenta se imprime con «Cuenta», abajo de la comanda (0162, entrega 2 · 2). */}
          {impresoras.data?.hayParaLaComanda === true && (
            <OpcionDelMenu
              icono={IconoImprimir}
              texto="Reimprimir la comanda"
              onClick={() => {
                setImpreso(null);
                void hacer('reimprimir_la_comanda', { cuenta_id: cuenta.cuentaId }, () => {
                  setImpreso('La comanda sale otra vez, marcada «COPIA».');
                });
              }}
            />
          )}
          <hr className="my-e1 border-borde" />
          <OpcionDelMenu
            icono={IconoBien}
            texto={esBarra ? 'Cerrar el pedido' : 'Liberar la mesa'}
            onClick={() => {
              setPaso('liberar');
            }}
          />
          {esJefe && (
            <OpcionDelMenu
              icono={IconoCerrar}
              texto={esBarra ? 'Anular el pedido' : 'Anular la mesa'}
              peligro
              onClick={() => {
                setFallo(null);
                setAnulando('');
              }}
            />
          )}
        </Menu>
      )}

      {paso === 'cambiar' && (
        <Elegir
          titulo="¿A qué mesa se cambian?"
          vacio="No hay ninguna mesa libre."
          alVolver={volver}
          opciones={libres.map((m) => ({
            id: m.id,
            texto: `Mesa ${m.nombre}`,
            detalle: `${m.zona} · ${m.plazas} plazas`,
          }))}
          alElegir={(id) => {
            void hacer('cambiar_de_mesa', { cuenta_id: cuenta.cuentaId, mesa_id: id });
          }}
        />
      )}

      {paso === 'juntar' && (
        <Elegir
          titulo="¿Con qué mesa se juntan?"
          vacio="No hay otra mesa abierta."
          ayuda={`Lo de la otra pasa a ${cuenta.titulo}, y la otra queda libre.`}
          alVolver={volver}
          opciones={otras.map((c) => ({
            id: c.cuentaId,
            texto: c.titulo,
            detalle: `${euros(c.totalCentimos)} € · ${c.camarero ?? ''}`,
          }))}
          alElegir={(id) => {
            void hacer('juntar_mesas', { cuenta_id: cuenta.cuentaId, con: id });
          }}
        />
      )}

      {paso === 'pasar' && (
        <Elegir
          titulo="¿A quién se la pasas?"
          vacio="No hay nadie más que tome nota en el local."
          alVolver={volver}
          opciones={plano.camareros
            .filter((c) => c.id !== cuenta.camareroId)
            .map((c) => ({ id: c.id, texto: c.nombre, detalle: '' }))}
          alElegir={(id) => {
            void hacer('pasar_a_otro_camarero', {
              cuenta_ids: [cuenta.cuentaId],
              camarero_id: id,
            });
          }}
        />
      )}

      {paso === 'nota' && (
        <Escribir
          etiqueta="Nota para cocina"
          valor={texto}
          alCambiar={setTexto}
          ejemplo="Tienen prisa · cumpleaños, el postre con vela…"
          alVolver={volver}
          haciendo={haciendo}
          boton="Guardar la nota"
          alGuardar={() => {
            void hacer('cambiar_la_mesa', {
              cuenta_id: cuenta.cuentaId,
              nota_para_cocina: texto.trim() === '' ? null : texto.trim(),
            });
          }}
        />
      )}

      {paso === 'personas' && (
        <div className="flex flex-col gap-e4">
          <Envoltorio id="personas-de-la-mesa" etiqueta="Nº de comensales">
            <input
              id="personas-de-la-mesa"
              inputMode="numeric"
              className={CAJA}
              value={texto}
              onChange={(e) => {
                setTexto(e.target.value.replace(/\D/g, '').slice(0, 2));
              }}
            />
          </Envoltorio>
          <Botonera alVolver={volver}>
            <Boton
              tono="principal"
              disabled={texto === '' || Number(texto) < 1}
              cargando={haciendo}
              onClick={() => {
                void hacer('cambiar_la_mesa', {
                  cuenta_id: cuenta.cuentaId,
                  personas: Number(texto),
                });
              }}
            >
              Guardar
            </Boton>
          </Botonera>
        </div>
      )}

      {paso === 'alergias' && (
        <div className="flex flex-col gap-e4">
          <p className="text-secundario text-texto-suave">
            Toca lo que no pueden tomar. Al pedir algo que lo lleve, te avisamos; y en cocina sale
            en rojo.
          </p>
          <div className="grid grid-cols-2 gap-e2 sm:grid-cols-3">
            {ALERGENOS.map((a) => {
              const puesta = marcadas.includes(a);
              return (
                <button
                  key={a}
                  type="button"
                  aria-pressed={puesta}
                  onClick={() => {
                    setMarcadas(puesta ? marcadas.filter((x) => x !== a) : [...marcadas, a]);
                  }}
                  className={[
                    'min-h-toque-cocina rounded-grande border-2 px-e3 text-left font-bold',
                    puesta ? 'border-mal bg-mal-suave text-mal' : 'border-borde bg-superficie',
                  ].join(' ')}
                >
                  {NOMBRE_CORTO_DEL_ALERGENO[a]}
                </button>
              );
            })}
          </div>
          {deSuReserva !== null && marcadas.length > 0 && (
            <label className="flex cursor-pointer items-center gap-e3 rounded-grande border border-borde bg-superficie p-e3">
              <input
                type="checkbox"
                checked={enSuFicha}
                onChange={(e) => {
                  setEnSuFicha(e.target.checked);
                }}
                className="size-7 shrink-0 accent-naranja"
              />
              <span className="flex flex-col">
                <span className="font-bold">Guardar en la ficha de {deSuReserva}</span>
                <span className="text-secundario text-texto-suave">
                  Pregúntale antes. La próxima vez que reserve, la mesa ya saldrá con su alergia.
                </span>
              </span>
            </label>
          )}
          <Botonera alVolver={volver}>
            <Boton
              tono="principal"
              cargando={haciendo}
              onClick={() => {
                void hacer('cambiar_las_alergias', {
                  cuenta_id: cuenta.cuentaId,
                  alergenos: enSuOrden(marcadas),
                  ...(deSuReserva !== null && enSuFicha && marcadas.length > 0
                    ? { guardar_en_su_ficha: true }
                    : {}),
                });
              }}
            >
              {marcadas.length === 0 && alergias.length > 0 ? 'Quitar las alergias' : 'Guardar'}
            </Boton>
          </Botonera>
        </div>
      )}

      {paso === 'liberar' && (cuenta.pendienteCentimos ?? 0) > 0 && (
        // **Con algo por cobrar, no se libera** (0167; Richi, 6-dic: «nunca liberar con importes
        // pendientes»). Se cobra, o, si se fueron sin pagar, la anula un jefe con su motivo.
        <div className="flex flex-col gap-e4">
          <p className="rounded-medio bg-atencion-suave px-e3 py-e2 font-semibold text-atencion">
            Quedan {eurosConSimbolo(cuenta.pendienteCentimos ?? 0)} por cobrar: cóbralos antes de
            liberarla.
          </p>
          <p className="text-texto-suave">
            Si se fueron sin pagar, la anula un jefe, con su motivo: queda apuntado quién y por qué.
          </p>
          <Botonera alVolver={volver}>
            {esJefe && (
              <Boton
                onClick={() => {
                  setFallo(null);
                  setAnulando(SE_FUERON_SIN_PAGAR);
                }}
              >
                {SE_FUERON_SIN_PAGAR}
              </Boton>
            )}
            {cobra && (
              <Boton
                tono="principal"
                onClick={() => {
                  setPaso('cobrar');
                }}
              >
                Cobrar {eurosConSimbolo(cuenta.pendienteCentimos ?? 0)}
              </Boton>
            )}
          </Botonera>
        </div>
      )}

      {paso === 'entregar' && (
        <div className="flex flex-col gap-e3 pt-e2">
          <p className="letra-[17px] font-extrabold">{LA_COCINA_NO_HA_ACABADO}</p>
          <LaListaDeLaCocina
            platos={sinTachar}
            boton="Sí, entregado"
            haciendo={haciendo}
            alConfirmar={() => {
              void entregarLa(true);
            }}
            alCerrar={volver}
          />
        </div>
      )}

      {paso === 'liberar' && (cuenta.pendienteCentimos ?? 0) <= 0 && (
        // **Con algo por servir, pregunta** (0170): la lista y «¿Seguro que quieres liberarla?».
        <LiberarLaMesa
          titulo={cuenta.titulo}
          cuentaId={cuenta.cuentaId}
          mesa={mesa.data}
          sinMandarAqui={sinMandarAqui}
          laSalaMarcaLaCocina={mesa.data?.marcanServido?.cocina === true}
          // Una API de antes no dice los minutos de «A revisar», ni entiende la pregunta.
          conLaApiNueva={plano.minutosParaRevisar !== undefined}
          haciendo={haciendo}
          alLiberar={(como) => {
            void hacerYDejarLibre('liberar_mesa', { cuenta_id: cuenta.cuentaId, ...como });
          }}
          alVolver={volver}
        />
      )}
      {anular}
    </LaHojaDeLaMesa>
  );
}

/**
 * **La mesa en la columna de la derecha** (el rediseño, 0148): en el PC, la mesa tocada no tapa el
 * plano; se abre en la columna «Ahora», con lo mismo que la hoja. En la tablet y el móvil, la hoja.
 */
function LaHojaDeLaMesa({
  enLinea,
  alCerrar,
  titulo,
  acciones,
  pie,
  children,
}: {
  readonly enLinea: boolean;
  readonly alCerrar: () => void;
  readonly titulo: string;
  readonly acciones?: ReactNode;
  readonly pie?: ReactNode;
  readonly children: ReactNode;
}) {
  if (!enLinea) {
    return (
      <Hoja abierta ajustada alCerrar={alCerrar} titulo={titulo} acciones={acciones} pie={pie}>
        {children}
      </Hoja>
    );
  }
  return (
    // Un diálogo que no tapa nada (`aria-modal` falso): la mesa abierta al lado del plano.
    <section
      role="dialog"
      aria-modal="false"
      aria-label={titulo}
      className="flex min-h-0 flex-1 flex-col"
    >
      <header className="flex shrink-0 items-center gap-e2 border-b border-borde px-e4 py-e3">
        <h2 className="min-w-0 flex-1 [overflow-wrap:break-word] text-pantalla font-bold">
          {titulo}
        </h2>
        {acciones}
        <button
          type="button"
          onClick={alCerrar}
          aria-label="Cerrar"
          className="grid size-toque place-items-center rounded-medio text-texto-suave hover:bg-fondo"
        >
          <IconoCerrar size={20} aria-hidden />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-e4 pb-e4">{children}</div>
      {pie !== undefined && <footer className="border-t border-borde px-e4 py-e3">{pie}</footer>}
    </section>
  );
}

/** Uno de los tres iconos de arriba: mover, la nota y «···». Con su nombre para quien no ve. */
function BotonRedondo({
  etiqueta,
  icono: Dibujo,
  onClick,
  puesto = false,
}: {
  readonly etiqueta: string;
  readonly icono: Icono;
  readonly onClick: () => void;
  /** Con algo dentro: la nota escrita se nota en el icono, en naranja. */
  readonly puesto?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      onClick={onClick}
      className={[
        'grid size-toque place-items-center rounded-redondo',
        puesto ? 'bg-naranja-suave text-naranja' : 'bg-fondo text-texto',
      ].join(' ')}
    >
      <Dibujo size={20} aria-hidden />
    </button>
  );
}

/**
 * **Los colores de los botones de abajo** (Richi, 7-dic: «pedir en naranja, servido en otro, cuenta
 * en otro y cobrar en otro, que no sean chillones»). Pedir, lleno y en degradado: es lo de cada
 * minuto. Los demás, un tinte de su color con el icono en su color y la letra de siempre, que se lee
 * igual en el tema claro y en el oscuro. Cobrar, del rosa de «Cobro» en el plano.
 */
const TONOS = {
  naranja: {
    boton:
      'bg-[linear-gradient(135deg,#ff9a3d_0%,#ff7a00_55%,#f06400_100%)] text-sobre-naranja shadow-[0_10px_24px_-14px_rgba(255,122,0,0.9)]',
    icono: 'bg-white/20 text-sobre-naranja',
  },
  verde: {
    boton:
      'bg-[linear-gradient(160deg,var(--bien-tinte),transparent_140%)] text-texto ring-1 ring-inset ring-[color-mix(in_srgb,var(--color-bien)_28%,transparent)]',
    icono: 'bg-[color-mix(in_srgb,var(--color-bien)_20%,transparent)] text-bien',
  },
  azul: {
    boton:
      'bg-[linear-gradient(160deg,var(--info-tinte),transparent_140%)] text-texto ring-1 ring-inset ring-[color-mix(in_srgb,var(--color-info)_28%,transparent)]',
    icono: 'bg-[color-mix(in_srgb,var(--color-info)_20%,transparent)] text-info',
  },
  rosa: {
    boton:
      'bg-[linear-gradient(160deg,color-mix(in_srgb,var(--color-mesa-cuenta)_14%,transparent),transparent_140%)] text-texto ring-1 ring-inset ring-[color-mix(in_srgb,var(--color-mesa-cuenta)_30%,transparent)]',
    icono:
      'bg-[color-mix(in_srgb,var(--color-mesa-cuenta)_20%,transparent)] text-[var(--color-mesa-cuenta)]',
  },
} as const;

/**
 * Un botón de abajo: Pedir, Servido, Cuenta y Cobrar, con su icono encima, que en pleno servicio
 * se pulsa con el pulgar. **Nunca apagado** (7-dic): lo que no sirve, no sale.
 */
function BotonDeLaMesa({
  icono: Dibujo,
  texto,
  etiqueta = texto,
  tono,
  onClick,
}: {
  readonly icono: Icono;
  readonly texto: string;
  /** Lo que oye quien no ve, si dice más que el texto: «Imprimir la cuenta». */
  readonly etiqueta?: string;
  readonly tono: keyof typeof TONOS;
  readonly onClick: () => void;
}) {
  const color = TONOS[tono];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      className={[
        'flex min-h-toque-cocina flex-col items-center justify-center gap-[5px] rounded-grande px-e2 py-e2 font-bold transition-transform active:scale-[0.97]',
        color.boton,
      ].join(' ')}
    >
      <span className={`grid size-8 place-items-center rounded-[10px] ${color.icono}`}>
        <Dibujo size={19} strokeWidth={2.2} aria-hidden />
      </span>
      <span>{texto}</span>
    </button>
  );
}

/** Un menú de la mesa (mover o «···»): sus opciones en filas, y abajo «Volver» o «Cerrar». */
function Menu({
  children,
  alVolver,
  volverEsCerrar,
}: {
  readonly children: ReactNode;
  readonly alVolver: () => void;
  /** Se entró por el icono, desde dentro de la mesa: volver es cerrar. */
  readonly volverEsCerrar: boolean;
}) {
  return (
    <div className="flex flex-col gap-e1 pt-e3">
      {children}
      <div className="flex justify-end pt-e2">
        <Boton tono="texto" onClick={alVolver}>
          {volverEsCerrar ? 'Cerrar' : 'Volver'}
        </Boton>
      </div>
    </div>
  );
}

/** Una fila de un menú: su icono y lo que hace, en una línea; lo que borra, en rojo. */
function OpcionDelMenu({
  icono: Dibujo,
  texto,
  detalle,
  onClick,
  peligro = false,
  apagado = false,
}: {
  readonly icono: Icono;
  readonly texto: string;
  readonly detalle?: string;
  readonly onClick: () => void;
  readonly peligro?: boolean;
  readonly apagado?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={apagado}
      className={[
        'flex min-h-toque-cocina items-center gap-e3 rounded-grande px-e3 text-left hover:bg-fondo disabled:opacity-45 disabled:hover:bg-transparent',
        peligro ? 'text-mal' : 'text-texto',
      ].join(' ')}
    >
      <Dibujo size={22} aria-hidden className="shrink-0" />
      <span className="flex min-w-0 flex-col">
        <span className="font-semibold">{texto}</span>
        {detalle !== undefined && (
          <span className="text-secundario text-texto-suave">{detalle}</span>
        )}
      </span>
    </button>
  );
}

function Botonera({
  alVolver,
  children,
}: {
  readonly alVolver: () => void;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-e2">
      <Boton tono="texto" onClick={alVolver}>
        Volver
      </Boton>
      {children}
    </div>
  );
}

function Elegir({
  titulo,
  vacio,
  ayuda,
  opciones,
  alElegir,
  alVolver,
}: {
  readonly titulo: string;
  readonly vacio: string;
  readonly ayuda?: string;
  readonly opciones: readonly { id: string; texto: string; detalle: string }[];
  readonly alElegir: (id: string) => void;
  readonly alVolver: () => void;
}) {
  return (
    <div className="flex flex-col gap-e3">
      <h3 className="text-seccion font-bold">{titulo}</h3>
      {ayuda !== undefined && <p className="text-secundario text-texto-suave">{ayuda}</p>}
      {opciones.length === 0 ? (
        <p className="text-texto-suave">{vacio}</p>
      ) : (
        <div className="grid grid-cols-2 gap-e2 sm:grid-cols-3">
          {opciones.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => {
                alElegir(o.id);
              }}
              className="flex min-h-toque-cocina flex-col items-start justify-center rounded-grande border border-borde bg-superficie px-e4 py-e2 text-left"
            >
              <span className="font-bold">{o.texto}</span>
              {o.detalle !== '' && (
                <span className="text-secundario text-texto-suave">{o.detalle}</span>
              )}
            </button>
          ))}
        </div>
      )}
      <Botonera alVolver={alVolver}>{null}</Botonera>
    </div>
  );
}

function Escribir({
  etiqueta,
  valor,
  alCambiar,
  ejemplo,
  alVolver,
  alGuardar,
  haciendo,
  boton,
}: {
  readonly etiqueta: string;
  readonly valor: string;
  readonly alCambiar: (valor: string) => void;
  readonly ejemplo: string;
  readonly alVolver: () => void;
  readonly alGuardar: () => void;
  readonly haciendo: boolean;
  readonly boton: string;
}) {
  return (
    <div className="flex flex-col gap-e4">
      <Envoltorio id="texto-de-la-mesa" etiqueta={etiqueta}>
        <textarea
          id="texto-de-la-mesa"
          rows={3}
          maxLength={200}
          className={[CAJA, 'min-h-[6rem] py-e2'].join(' ')}
          placeholder={ejemplo}
          value={valor}
          onChange={(e) => {
            alCambiar(e.target.value);
          }}
        />
      </Envoltorio>
      <Botonera alVolver={alVolver}>
        <Boton tono="principal" cargando={haciendo} onClick={alGuardar}>
          {boton}
        </Boton>
      </Botonera>
    </div>
  );
}

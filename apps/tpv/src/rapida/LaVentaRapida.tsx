import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { elTituloDeLaRapida, loQueFaltaParaElMinimo, type FormaDePago } from '@estook/dominio';
import { Aviso, ErrorEnCristiano, Hoja, usarMedia } from '@estook/ui';
import {
  IconoCobrar,
  IconoComanda,
  IconoDinero,
  IconoEditar,
  IconoFlechaAbajo,
  IconoMoto,
  IconoMovil,
  IconoParaLlevar,
  IconoPersona,
  IconoPrisa,
  IconoRejilla,
  IconoReintentar,
  type Icono,
} from '@estook/iconos';
import { usarSesion } from '../sesion/Sesion.tsx';
import {
  FalloDeLaSala,
  usarAcciones,
  usarAlSegundo,
  usarElPlano,
  usarLaCarta,
  usarLaMesa,
  usarLoQueEspera,
} from '../ganchos/usarLaSala.ts';
import { usarLaCaja } from '../ganchos/usarLaCaja.ts';
import { LaBarraDeArriba } from '../inicio/LaBarraDeArriba.tsx';
import { LaBarraDeAbajo } from '../inicio/LaBarraDeAbajo.tsx';
import { ElCatalogo } from '../mesa/ElCatalogo.tsx';
import { LasLineasDeLaComanda } from '../mesa/LaComanda.tsx';
import { Cobrar } from '../caja/Cobrar.tsx';
import { lasUnidades, losPasesDeLaComanda } from '../logica/laComanda.ts';
import { losDelFinal } from '../logica/laCuenta.ts';
import {
  alDiaConLaCarta,
  comoPedido,
  guardarBorrador,
  leerBorrador,
  loQueVale,
  type Borrador,
} from '../logica/comanda.ts';
import type { PestanaDelPase } from '../logica/losPases.ts';
import { cuantoLlevan, eurosConSimbolo } from '../logica/texto.ts';
import { usarMandarPorDetras } from '../ganchos/usarLosEnvios.ts';
import { estamosSinInternet } from '../sinInternet/laConexion.ts';
import { laCola, loQueEspera } from '../sinInternet/laCola.ts';
import { laHoraDeAhora, loMandadoParaLaCaja } from '../sinInternet/paraLaCaja.ts';
import { irA, irALaMesa, irAlPlano } from '../navegar.ts';
import { usarElEnvioDeLlevar, usarLosMinutosDeLlevar } from '../ganchos/usarLoDeLlevar.ts';
import { LaHojaDelCliente } from '../llevar/LaHojaDelCliente.tsx';
import {
  cuandoYComoPaga,
  elEnvioDeLaCuenta,
  laEntrega,
  laHoraDeSalir,
  UN_CLIENTE_NUEVO,
  type ElClienteDelPedido,
} from '../llevar/logica.ts';
import { esDeEsteAparato } from '../llevar/loNuevo.ts';
import {
  conNumerosNuevos,
  esUnaVacia,
  guardarElIntento,
  guardarLasQueSobran,
  guardarLaVentaAMedias,
  laVentaSinMesa,
  leerElIntento,
  leerLasQueSobran,
  leerLaVentaAMedias,
  LOS_METODOS_DE_LA_RAPIDA,
  MINUTOS_PARA_DARLA_POR_VACIA,
  olvidarLaVentaAMedias,
  loTicadoComoCuenta,
} from './sinMesa.ts';
import type { CuentaEnElPlano, LaMesa, MesaDelPlano } from '../datos/tipos.ts';
import {
  comoSeGuarda,
  elIvaPlegado,
  lasLineasConSuIva,
  loQueEsCadaPlato,
} from '../logica/elIva.ts';
import { ElIvaPlegado, VerElIva } from './ElIvaPlegado.tsx';

/**
 * **La venta rápida** (el rediseño, 0148; Anexo 3.1; Richi, 17-nov: «ticar y cobrar, sin comensales,
 * para los que lo piden directo en la barra; la pizzería de mi amigo suele ser así»).
 *
 * **También en el comandero** (la Ampliación, 0153, fallo 3): tarjeta y Bizum se cobran ahí mismo, y el
 * efectivo se deja para la caja, como al cobrar en la mesa (0145); su botón dice «A la caja».
 *
 * **Con el aspecto de cristal** (0162, entrega 3 · Vender; la maqueta del 4-dic): a la izquierda, la
 * misma carta que la mesa (el raíl de secciones y los platos en tres tamaños); a la derecha, el pedido
 * de cristal y, abajo, **un toque por método**: efectivo (verde, «Cajón»),
 * tarjeta (naranja, «Datáfono») o Bizum (azul), si el local lo usa. En el móvil y la tablet de pie,
 * la carta ocupa la pantalla y el pedido sube desde la barra de abajo. Cobrar abre la
 * cuenta, la pide y cobra con el cobro de siempre (0144), ya en ese método; **a la cocina y a la
 * barra la manda el cobro, al quedar pagada** (0187).
 * Lo opcional, al final y en una fila: **el nombre o el número** para cantarlo y **«Pasar a una
 * mesa»**, que se lleva lo ticado a esa mesa sin cobrar. **«Para llevar» ya no está aquí** (M29 · 1 · 1,
 * 0181; Richi, 11-dic): tiene su tablero; arriba, **«2 sin cobrar»** lleva a lo que se mandó y no se cobró.
 *
 * **«Para llevar del local»** (`#/llevar/nuevo`, 0181) es esta misma venta a nombre de un cliente: primero
 * la hoja del cliente; arriba, quién es, cómo se lo lleva y cómo paga, con «Cambiar»; y abajo **un solo
 * botón, «Mandar a cocina»**, que la abre para llevar y la deja en el tablero. Se cobra al recogerla.
 *
 * Lo ticado se queda en el aparato hasta cobrar o pasarlo: si se bloquea a medias, sigue ahí. **Sin
 * internet se cobra igual** (M20C · 2, 0157): se abre, se pide y se manda guardado en el aparato, y se
 * cobra con justificante, como una mesa.
 *
 * **Y lo ya mandado, también** (la Ampliación, 0153, fallo 1): en cuanto la venta se abre y se manda,
 * el aparato guarda esa cuenta y olvida el ticket suelto. Si se sale antes de cobrar, al volver sale
 * «Tienes un cobro a medias» con esa misma cuenta: nunca se abre otra con los mismos platos.
 *
 * **Y si no contesta, no se pilla** (0199): el número de la cuenta se guarda antes de mandar nada y se
 * repite con él; si ya estaba hecho, se sigue por el cobro; y lo que quede vacío se deshace solo.
 */
/** La venta abierta y pedida para cobrarla: lo ticado va con ella, por si vuelve al ticket. */
interface LaVentaAbierta {
  readonly cuentaId: string;
  readonly titulo: string;
  readonly borrador: Borrador;
}

/** Lo que se está cobrando, y cómo estaba el ticket para dejarlo igual si no se cobra (0187). */
interface LoQueSeCobra extends LaVentaAbierta {
  readonly forma: FormaDePago;
  readonly nombre: string;
  readonly paraLlevar: boolean;
  readonly tipo: 'barra' | 'para_llevar';
  /** La venta a medias que se retoma: no se sabe su ticket, así que no vuelve a él. */
  readonly retomada?: boolean;
  /**
   * **Abriéndose** (0205): la ventana de Cobrar ya está delante, con lo ticado, y la cuenta se abre por
   * detrás. Da la venta abierta, o nulo si no se pudo. Sin ella, ya está abierta.
   */
  readonly abriendose?: Promise<LaVentaAbierta | null>;
  /** Mientras se abre: lo ticado, como lo enseñará la cuenta. */
  readonly deMomento?: LaMesa;
}

/**
 * **Si el cobro de esta venta se hizo sin internet** (o se dejó el efectivo para la caja): está en la
 * cola del aparato esperando a subir. Entonces el servidor no la ha mandado a la cocina.
 */
function algoCobradoSinInternet(cuentaId: string): boolean {
  return loQueEspera(laCola()).some(
    (c) =>
      c.cuentaId === cuentaId &&
      (c.nombre === 'cobrar' || c.nombre === 'dejar_el_cobro_en_la_caja'),
  );
}

export function LaVentaRapida({ llevar = false }: { readonly llevar?: boolean } = {}) {
  const { aparato } = usarSesion();
  const conectado = usarAlSegundo();
  const carta = usarLaCarta();
  const plano = usarElPlano(conectado);
  const caja = usarLaCaja();
  const ejecutar = usarAcciones();
  const porDetras = usarMandarPorDetras();
  // Lo que lleva cada plato, para «LLEVA GLUTEN» en el papel de la caja sin internet (0123).
  const alergenosDe = (platoId: string): readonly string[] =>
    carta.data?.paginas.flatMap((p) => p.platos).find((p) => p.id === platoId)?.alergenos ?? [];
  // Lo de llevar, aparte: un ticket a medias de la rápida no se cuela en el de un cliente.
  const clave = `${llevar ? 'venta-llevar' : 'venta-rapida'}-${aparato.terminalId}`;
  const [apuntado, setBorrador] = useState<Borrador>(() => leerBorrador(clave));
  // Si la carta cambia con el ticket a medias, lo ticado va con ella (0197).
  const borrador = useMemo(() => alDiaConLaCarta(apuntado, carta.data), [apuntado, carta.data]);
  /**
   * **«En el local | Para llevar»** (0185, 1 · 2): el IVA lo decide cómo se vende. En el local (la barra o
   * una mesa), todo al del servicio; para llevar, cada producto con el suyo. Vuelve a «En el local» al
   * cobrar, para que no se quede puesto sin querer.
   */
  const [paraLlevar, setParaLlevar] = useState(false);
  const [verElIva, setVerElIva] = useState(false);
  const tipo: 'barra' | 'para_llevar' = llevar || paraLlevar ? 'para_llevar' : 'barra';
  /** Para llevar del local (0181): el cliente de la hoja; nulo hasta «Seguir con el pedido». */
  const [cliente, setCliente] = useState<ElClienteDelPedido | null>(null);
  const [conLaHoja, setConLaHoja] = useState(llevar);
  const minutosDeLlevar = usarLosMinutosDeLlevar(llevar);
  /** El envío y el pedido mínimo del local (0257): solo cuentan en lo que va a domicilio. */
  const envioDelLocal = usarElEnvioDeLlevar(llevar);
  const [nombre, setNombre] = useState('');
  const [poniendoNombre, setPoniendoNombre] = useState(false);
  const [pasando, setPasando] = useState(false);
  const [marcada, setMarcada] = useState<PestanaDelPase>('bebidas');
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [cobrando, setCobrando] = useState<LoQueSeCobra | null>(null);
  // En lo de llevar no hay cobro a medias: se cobra al recogerlo, desde el tablero.
  const [aMedias, setAMedias] = useState<string | null>(() =>
    llevar ? null : leerLaVentaAMedias(aparato.terminalId),
  );
  /** En el móvil y la tablet de pie: el pedido, en su hoja. */
  const [verElPedido, setVerElPedido] = useState(false);
  const esTablet = usarMedia('(min-width: 768px)');
  const tumbada = usarMedia('(min-width: 1024px)');

  const olvidarAMedias = useCallback(() => {
    olvidarLaVentaAMedias(aparato.terminalId);
    setAMedias(null);
  }, [aparato.terminalId]);

  // En la tablet y el móvil, lo que falla se cuenta en el pie del pedido: se abre la hoja para verlo.
  useEffect(() => {
    if (fallo !== null && !tumbada) setVerElPedido(true);
  }, [fallo, tumbada]);

  /** Dejarla sin cobrar (o que ya no esté): se olvida, y en la tablet y el móvil se cierra la hoja. */
  const dejarLaAMedias = useCallback(() => {
    setVerElPedido(false);
    olvidarAMedias();
  }, [olvidarAMedias]);

  useEffect(() => {
    guardarBorrador(clave, borrador);
  }, [clave, borrador]);

  // ── Lo que se quedó a medio abrir (0199): se deshace solo, y no sale en «sin cobrar» ──
  const [sobran, setSobran] = useState<readonly string[]>(() => leerLasQueSobran(clave));
  /** Las vacías que Estook no deja deshacer (tuvieron platos y se quitaron): esas sí se enseñan. */
  const [noSeDeshacen, setNoSeDeshacen] = useState<readonly string[]>([]);
  const sobra = useCallback((cuentaId: string) => {
    setSobran((antes) => (antes.includes(cuentaId) ? antes : [...antes, cuentaId]));
  }, []);
  useEffect(() => {
    guardarLasQueSobran(clave, sobran);
  }, [clave, sobran]);
  // El ticket vaciado con un intento sin contestar: su cuenta, si llegó a abrirse, sobra.
  useEffect(() => {
    if (borrador.length > 0 || ocupado) return;
    const intento = leerElIntento(clave);
    if (intento === null) return;
    guardarElIntento(clave, null);
    sobra(intento.cuentaId);
  }, [borrador, ocupado, clave, sobra]);
  useEffect(() => {
    const primera = sobran[0];
    if (primera === undefined || estamosSinInternet()) return;
    void (async () => {
      const hecho = await ejecutar('volver_sin_cobrar', { cuenta_id: primera });
      if (!hecho.ok) {
        // Sin saber si se deshizo, se queda para la próxima.
        if (['sin_conexion', 'sin_sesion', 'fallo_nuestro'].includes(hecho.error.codigo)) return;
        setNoSeDeshacen((antes) => [...antes, primera]);
      }
      setSobran((antes) => antes.filter((x) => x !== primera));
    })();
  }, [sobran, conectado, ejecutar]);
  const sinMesa = plano.data?.sinMesa;
  useEffect(() => {
    if (sinMesa === undefined || estamosSinInternet() || loQueEspera(laCola()).length > 0) return;
    const intento = leerElIntento(clave)?.cuentaId;
    for (const c of sinMesa) {
      if (
        esUnaVacia(c) &&
        c.minutos >= MINUTOS_PARA_DARLA_POR_VACIA &&
        c.cuentaId !== intento &&
        !noSeDeshacen.includes(c.cuentaId)
      ) {
        sobra(c.cuentaId);
      }
    }
  }, [sinMesa, noSeDeshacen, clave, sobra]);

  const deNuevo = () => {
    setBorrador([]);
    setNombre('');
    setFallo(null);
    setParaLlevar(false);
    setVerElIva(false);
  };

  /** El nombre de la cuenta: el del cliente en lo de llevar; en la rápida, el que se le pone. */
  const elNombre = (llevar ? (cliente?.nombre ?? '') : nombre).trim();
  /**
   * Lo que lleva `abrir_mesa` en lo de llevar: la entrega y, si se programó, la hora a la que sale (0121).
   * Se calcula al mandar: a domicilio sale antes de la hora del cliente (0253).
   */
  const loDeLlevar = () => {
    if (!llevar || cliente === null) return {};
    const sale = laHoraDeSalir(cliente, minutosDeLlevar, Date.now());
    return {
      entrega: laEntrega(cliente, minutosDeLlevar, envioDelLocal.envioCentimos),
      ...(sale === null ? {} : { para_las: sale.toISOString() }),
    };
  };

  const mesa = laVentaSinMesa(tipo);
  const grupos = losPasesDeLaComanda(mesa, borrador, losDelFinal(carta.data));
  const unidades = lasUnidades(grupos);
  const vacia = borrador.length === 0;
  const loPedido = loQueVale(borrador);
  // A domicilio, el envío se suma solo (0257): la misma línea que pondrá Estook en la cuenta.
  const envio =
    llevar && cliente?.como === 'domicilio' && !vacia
      ? elEnvioDeLaCuenta('', envioDelLocal.envioCentimos)
      : null;
  const total = loPedido + (envio?.precioCentimos ?? 0);
  const faltaParaElMinimo = loQueFaltaParaElMinimo(
    loPedido,
    llevar ? envioDelLocal.pedidoMinimoCentimos : null,
    cliente?.como ?? 'recoge',
  );
  // El IVA del pedido, como lo pondrá Estook en el ticket. Sin los tipos (una API de antes), no se ve.
  const tipos = carta.data?.iva ?? null;
  const elIva =
    tipos === null || vacia
      ? null
      : elIvaPlegado(
          lasLineasConSuIva(
            tipo,
            envio === null ? borrador : [...borrador, envio],
            tipos,
            loQueEsCadaPlato(carta.data),
          ),
          tipos,
        );
  const formas = (caja.data?.formas ?? ['efectivo', 'tarjeta']).filter((f) =>
    LOS_METODOS_DE_LA_RAPIDA.includes(f),
  );
  /** **Sin cajón** (el comandero, 0153): el efectivo no se cobra aquí, se deja para la caja. */
  const sinCajon = caja.data?.cajon === null;
  const formasEnOrden = sinCajon
    ? [...formas.filter((f) => f !== 'efectivo'), ...formas.filter((f) => f === 'efectivo')]
    : [...formas.filter((f) => f === 'efectivo'), ...formas.filter((f) => f !== 'efectivo')];

  /**
   * El título de la venta, como la llama la cola sin internet: «Rápida · Laura», «Para llevar». Su número
   * lo da Estook al abrirla (0260): con dos cajas a la vez, uno puesto aquí podría repetirse.
   */
  const elTitulo = (conNombre: string) =>
    tipo === 'para_llevar'
      ? conNombre === ''
        ? 'Para llevar'
        : `Para llevar · ${conNombre}`
      : elTituloDeLaRapida(null, conNombre);

  /**
   * **Sin internet** (0157): se abre, se pide y se manda guardado en el aparato, en su orden, y la
   * cocina lo recibe por la caja. Lo usan «Mandar a cocina» de lo de llevar y «Pasar a una mesa»: la
   * venta que se cobra se abre con `abrirYPedirSinInternet` y se manda al cobrarla (0187).
   */
  async function abrirYMandarSinInternet(): Promise<string | null> {
    const abierta = await abrirYPedirSinInternet();
    if (abierta === null) return null;
    setOcupado(true);
    const mandado = await mandarSinInternet(abierta.cuentaId, abierta.titulo, abierta.borrador);
    setOcupado(false);
    if (!mandado.ok) {
      setFallo(mandado.error);
      return null;
    }
    return abierta.cuentaId;
  }

  /** Lo mandado sin internet: a la cola y, con la caja de centro, a la cocina en papel ya. */
  async function mandarSinInternet(cuentaId: string, titulo: string, loQueVa: Borrador) {
    const mesaGuardada = { ...laVentaSinMesa(tipo), cuentaId, titulo };
    return ejecutar('mandar_a_cocina', { cuenta_id: cuentaId }, undefined, {
      que: `${titulo} · mandar a cocina`,
      cuentaId,
      respuesta: { aCocina: 0, aLaBarra: 0, talCual: 0, salen: [], esperan: [], guardado: true },
      // Sin lo ticado (una venta a medias retomada) no hay papel que sacar: llega al subir.
      ...(loQueVa.length === 0
        ? {}
        : {
            paraLaCaja: (claveDeLoMandado: string) =>
              loMandadoParaLaCaja(
                claveDeLoMandado,
                mesaGuardada,
                loQueVa,
                laCola(),
                { hora: laHoraDeAhora(), aparato: aparato.nombre },
                alergenosDe,
              ),
          }),
    });
  }

  /**
   * **Lo que ya estaba hecho se sigue, no se repite** (0199): el pedido de este ticket llegó a Estook en
   * un intento de antes. Si está en una mesa, se abre esa mesa; si no, es la venta a medias y se cobra.
   */
  function retomar(cuentaId: string) {
    guardarElIntento(clave, null);
    if (llevar) {
      setFallo({
        codigo: 'ya_hecho',
        quePasa: 'Este pedido ya está en cocina.',
        queSePuedeHacer: 'Ábrelo en «Para llevar» para añadir lo que falte, y vacía este.',
        boton: null,
      });
      return;
    }
    setBorrador([]);
    if (mesas.some((m) => m.cuenta?.cuentaId === cuentaId)) {
      irALaMesa(cuentaId);
      return;
    }
    guardarLaVentaAMedias(aparato.terminalId, cuentaId);
    setAMedias(cuentaId);
    if (!tumbada) setVerElPedido(true);
  }

  /**
   * **La cuenta de este ticket** (0199): la misma en cada intento, y guardada antes de mandar nada. Si el
   * ticket ha cambiado desde el intento anterior, aquel se deshace primero; sin internet no se puede
   * saber si llegó, así que lo ticado sale con números nuevos y aquel se deshace al volver.
   */
  async function laCuentaDelTicket(): Promise<{
    readonly cuentaId: string;
    readonly loTicado: Borrador;
  } | null> {
    const laFirma = (b: Borrador) =>
      JSON.stringify([
        tipo,
        elNombre,
        llevar ? cliente : null,
        comoPedido(b, carta.data?.subeLoVendido),
      ]);
    let loTicado = borrador;
    const antes = leerElIntento(clave);
    if (antes !== null && antes.firma === laFirma(loTicado)) {
      return { cuentaId: antes.cuentaId, loTicado };
    }
    if (antes !== null) {
      const deshecho = estamosSinInternet()
        ? null
        : await ejecutar('volver_sin_cobrar', { cuenta_id: antes.cuentaId });
      if (deshecho === null || (!deshecho.ok && deshecho.error.codigo === 'sin_conexion')) {
        sobra(antes.cuentaId);
        loTicado = conNumerosNuevos(loTicado);
        setBorrador(loTicado);
      } else if (!deshecho.ok && deshecho.error.codigo !== 'no_existe') {
        // Ya está en la cocina o cobrado: se sigue con él.
        if (deshecho.error.codigo === 'ya_hecho') retomar(antes.cuentaId);
        else setFallo(deshecho.error);
        return null;
      }
    }
    const cuentaId = crypto.randomUUID();
    guardarElIntento(clave, { cuentaId, firma: laFirma(loTicado) });
    // Lo apunta este aparato: que en Para llevar no se avise a sí mismo (0253).
    esDeEsteAparato(cuentaId);
    return { cuentaId, loTicado };
  }

  /** Sin internet, se abre y se pide guardado en el aparato, en su orden: sin mandar todavía. */
  async function abrirYPedirSinInternet(): Promise<LaVentaAbierta | null> {
    setOcupado(true);
    setFallo(null);
    setAviso(null);
    const suya = await laCuentaDelTicket();
    if (suya === null) {
      setOcupado(false);
      return null;
    }
    const { cuentaId, loTicado } = suya;
    const conNombre = elNombre;
    const titulo = elTitulo(conNombre);
    const abierta = await ejecutar(
      'abrir_mesa',
      {
        cuenta_id: cuentaId,
        tipo,
        por_pases: false,
        ...(conNombre === '' ? {} : { nombre: conNombre }),
        ...loDeLlevar(),
      },
      cuentaId,
      { que: `${titulo} · abrir`, cuentaId, respuesta: { cuentaId } },
    );
    if (!abierta.ok) {
      setOcupado(false);
      setFallo(abierta.error);
      return null;
    }
    // El envío lo suma Estook al subir: aquí va para que la cuenta y su cobro cuadren entretanto (0257).
    const suEnvio =
      llevar && cliente?.como === 'domicilio'
        ? elEnvioDeLaCuenta(cuentaId, envioDelLocal.envioCentimos)
        : null;
    const lineas = [...loTicado, ...(suEnvio === null ? [] : [suEnvio])]
      .filter((l) => l.parteDe === null)
      .map((l) => ({ nombre: l.nombre, cantidad: l.cantidad, precioCentimos: l.precioCentimos }));
    const pedido = await ejecutar(
      'pedir',
      { cuenta_id: cuentaId, platos: comoPedido(loTicado, carta.data?.subeLoVendido) },
      undefined,
      {
        que: `${titulo} · ${String(loTicado.filter((l) => l.parteDe === null).reduce((s, l) => s + l.cantidad, 0))} pedidos`,
        cuentaId,
        lineas,
        // Con lo que es para Hacienda: el IVA de cada línea en el justificante (0185, 1 · 2).
        platos: [
          ...loTicado.map((l) => comoSeGuarda(l, loQueEsCadaPlato(carta.data))),
          ...(suEnvio === null ? [] : [suEnvio]),
        ],
        respuesta: { pedidos: loTicado.length, yaEstaban: 0 },
      },
    );
    setOcupado(false);
    if (!pedido.ok) {
      setFallo(pedido.error);
      return null;
    }
    guardarElIntento(clave, null);
    setBorrador([]);
    return { cuentaId, titulo, borrador: loTicado };
  }

  /**
   * **Abre la venta y la pide, sin mandarla** (Richi, 14-dic, 0187): primero se cobra, y es el cobro
   * el que la manda a la cocina al quedar pagada. Si no se cobra, vuelve al ticket sin que la cocina
   * se entere. Lo ticado se guarda en la venta para devolverlo. `mandar_a_cocina` la pide y la manda:
   * lo de llevar y «Pasar a una mesa».
   *
   * **Si no contesta, no se pilla** (0199): se corta a los 20 segundos y sigue como sin internet, con la
   * misma cuenta y la misma clave de cada plato, así que nada se pide ni se cobra dos veces.
   */
  async function abrirConInternet(
    como: 'pedir' | 'mandar_a_cocina' | 'mandar_por_detras',
    /** La cuenta de este ticket, si ya se sabe: en el primer intento no se vuelve a mirar. */
    yaSuya: Awaited<ReturnType<typeof laCuentaDelTicket>> = null,
  ): Promise<LaVentaAbierta | 'sin_internet' | null> {
    setOcupado(true);
    setFallo(null);
    setAviso(null);
    for (let vuelta = 0; ; vuelta += 1) {
      const suya = (vuelta === 0 ? yaSuya : null) ?? (await laCuentaDelTicket());
      if (suya === null) return null;
      const { cuentaId, loTicado } = suya;
      const abierta = await ejecutar(
        'abrir_mesa',
        {
          cuenta_id: cuentaId,
          tipo,
          por_pases: false,
          ...(elNombre === '' ? {} : { nombre: elNombre }),
          ...loDeLlevar(),
        },
        undefined,
        undefined,
        // Detrás va lo pedido, que ya relee la sala (0205).
        'nada',
      );
      if (!abierta.ok) {
        if (abierta.error.codigo === 'sin_conexion') return 'sin_internet';
        setFallo(abierta.error);
        return null;
      }
      if (como === 'mandar_por_detras' && porDetras.vaPorDetras(cuentaId)) {
        const titulo = elTitulo(elNombre);
        // Primero se guarda el envío y después se suelta lo ticado: un corte en medio no pierde nada.
        porDetras.mandar({
          cuentaId,
          titulo,
          lineas: loTicado,
          deLaMesa: [],
          subeLoVendido: carta.data?.subeLoVendido,
          deMomento: { ...laVentaSinMesa(tipo), cuentaId, titulo },
        });
        guardarElIntento(clave, null);
        setBorrador([]);
        return { cuentaId, titulo, borrador: loTicado };
      }
      const pedida = await ejecutar(
        como === 'pedir' ? 'pedir' : 'mandar_a_cocina',
        { cuenta_id: cuentaId, platos: comoPedido(loTicado, carta.data?.subeLoVendido) },
        undefined,
        undefined,
        ['sala', 'la_mesa', cuentaId],
      );
      if (pedida.ok) {
        // Lo ticado ya es de esa cuenta: fuera del aparato, para no pedirlo dos veces.
        guardarElIntento(clave, null);
        setBorrador([]);
        return { cuentaId, titulo: elTitulo(elNombre), borrador: loTicado };
      }
      if (pedida.error.codigo === 'sin_conexion') return 'sin_internet';
      if (pedida.error.codigo === 'ya_hecho') {
        // Esos platos ya son de otra cuenta: se sigue con ella.
        const laOtra = pedida.error.detalle?.['cuentaId'];
        if (typeof laOtra === 'string') {
          // La que se acaba de abrir se queda sin nada: se deshace.
          sobra(cuentaId);
          retomar(laOtra);
          return null;
        }
        // Esta se cerró entretanto (vacía): otra vez, con una nueva.
        guardarElIntento(clave, null);
        if (vuelta === 0) continue;
      }
      setFallo(pedida.error);
      return null;
    }
  }

  async function abrirYPedir(
    yaSuya: Awaited<ReturnType<typeof laCuentaDelTicket>>,
  ): Promise<LaVentaAbierta | null> {
    const abierta = await abrirConInternet('pedir', yaSuya);
    setOcupado(false);
    return abierta === 'sin_internet' ? abrirYPedirSinInternet() : abierta;
  }

  /**
   * Abre la cuenta y la manda. **Lo de llevar, por detrás** (0215): se espera a abrirla, para que el
   * nombre, el teléfono y la hora del cliente queden en Estook, y no a que llegue a la cocina.
   */
  async function abrirYMandar(
    como: 'mandar_a_cocina' | 'mandar_por_detras' = 'mandar_a_cocina',
  ): Promise<string | null> {
    if (estamosSinInternet()) return abrirYMandarSinInternet();
    const abierta = await abrirConInternet(como);
    setOcupado(false);
    if (abierta === 'sin_internet') return abrirYMandarSinInternet();
    return abierta?.cuentaId ?? null;
  }

  /** «Mandar a cocina» (0181): se abre para llevar a su nombre, se manda, y al tablero. */
  async function mandarLoDeLlevar() {
    if (cliente === null) {
      setConLaHoja(true);
      return;
    }
    const cuentaId = await abrirYMandar('mandar_por_detras');
    if (cuentaId === null) return;
    setCliente(null);
    irA('llevar');
  }

  async function cobrar(forma: FormaDePago) {
    const ponerla = (venta: LaVentaAbierta) => {
      guardarLaVentaAMedias(aparato.terminalId, venta.cuentaId);
      setAMedias(venta.cuentaId);
      setCobrando({ ...venta, forma, nombre, paraLlevar, tipo });
    };
    if (estamosSinInternet()) {
      const venta = await abrirYPedirSinInternet();
      if (venta !== null) ponerla(venta);
      return;
    }
    // **La ventana, al momento** (0205; Richi, 22-dic: «le doy a Cobrar y tarda 1 segundo»): lo que hay
    // que cobrar es lo ticado, y ya se sabe. La cuenta se abre y se pide mientras se elige el billete, y
    // «Cobrar» la espera si aún no está.
    setOcupado(true);
    setFallo(null);
    const suya = await laCuentaDelTicket();
    if (suya === null) {
      setOcupado(false);
      return;
    }
    const abriendose = abrirYPedir(suya);
    setCobrando({
      cuentaId: suya.cuentaId,
      titulo: elTitulo(elNombre),
      borrador: suya.loTicado,
      forma,
      nombre,
      paraLlevar,
      tipo,
      abriendose,
      deMomento: loTicadoComoCuenta(
        tipo,
        suya.cuentaId,
        elTitulo(elNombre),
        suya.loTicado.map((l) => comoSeGuarda(l, loQueEsCadaPlato(carta.data))),
      ),
    });
    const venta = await abriendose;
    // Sin poderse abrir, fuera la ventana: el ticket sigue como estaba, y debajo dice por qué.
    if (venta === null) setCobrando(null);
    else {
      guardarLaVentaAMedias(aparato.terminalId, venta.cuentaId);
      setAMedias(venta.cuentaId);
      // Si entretanto se cerró la ventana, no se vuelve a abrir: lo deshace `volverAlTicket`.
      setCobrando((antes) =>
        antes === null ? null : { ...venta, forma, nombre, paraLlevar, tipo },
      );
    }
  }

  /**
   * **Volver sin cobrar** (0187): el cliente no paga, o se ha equivocado. Sin nada cobrado, la venta
   * se deshace (la cocina no la ha visto) y lo pedido vuelve al ticket para cambiarlo o cobrarlo
   * otra vez. Con algo ya cobrado o dejado en la caja, sigue a medias, como siempre.
   */
  async function volverAlTicket(venta: LoQueSeCobra) {
    setCobrando(null);
    setFallo(null);
    // Cerrada mientras se abría (0205): se espera a que esté para deshacerla. Si no se pudo abrir, no
    // hay nada que deshacer y el ticket sigue como estaba.
    let cuentaId = venta.cuentaId;
    if (venta.abriendose !== undefined) {
      const abierta = await venta.abriendose;
      if (abierta === null) return;
      cuentaId = abierta.cuentaId;
    }
    if (venta.retomada === true || algoCobradoSinInternet(cuentaId)) return;
    const deshecha = await ejecutar('volver_sin_cobrar', { cuenta_id: cuentaId }, undefined, {
      que: `${venta.titulo} · volver sin cobrar`,
      cuentaId,
      respuesta: { cuentaId, yaEstaba: false },
    });
    if (!deshecha.ok) return;
    olvidarAMedias();
    setBorrador(venta.borrador);
    setNombre(venta.nombre);
    setParaLlevar(venta.paraLlevar);
    setAviso('Sin cobrar: vuelve al ticket. La cocina no lo ha visto.');
  }

  /**
   * Cobrada (o con su efectivo dejado en la caja): con internet, el cobro ya la mandó a la cocina.
   * **Sin internet** el cobro va en la cola y no la manda: se manda detrás, y la cocina la recibe en
   * papel por la caja de centro, como siempre sin internet.
   */
  function yaCobrada(venta: LoQueSeCobra) {
    if (algoCobradoSinInternet(venta.cuentaId)) {
      void mandarSinInternet(venta.cuentaId, venta.titulo, venta.borrador);
    }
  }

  async function pasarA(m: MesaDelPlano) {
    setPasando(false);
    // Una mesa ocupada se lleva lo ticado como un pedido más; una libre, la venta entera.
    if (m.cuenta !== null) {
      setOcupado(true);
      const hecho = await ejecutar(
        'mandar_a_cocina',
        { cuenta_id: m.cuenta.cuentaId, platos: comoPedido(borrador, carta.data?.subeLoVendido) },
        undefined,
        undefined,
        ['sala', 'la_mesa', m.cuenta.cuentaId],
      );
      setOcupado(false);
      if (!hecho.ok) {
        const laOtra = hecho.error.detalle?.['cuentaId'];
        if (typeof laOtra === 'string') retomar(laOtra);
        else setFallo(hecho.error);
        return;
      }
    } else {
      const cuentaId = await abrirYMandar();
      if (cuentaId === null) return;
      const movida = await ejecutar('cambiar_de_mesa', { cuenta_id: cuentaId, mesa_id: m.id });
      if (!movida.ok) {
        setFallo(movida.error);
        return;
      }
    }
    deNuevo();
    irAlPlano();
  }

  const mesas = (plano.data?.zonas ?? []).flatMap((z) => z.mesas);

  const cambiarElBorrador = (b: Borrador) => {
    // Mientras se manda no se cambia: lo tocado se perdería al contestar.
    if (ocupado) return;
    if (aMedias !== null) {
      setAviso('Primero cobra la venta a medias, o déjala sin cobrar.');
      return;
    }
    setBorrador(b);
    setAviso(null);
  };

  /** **«En el local | Para llevar»** (maqueta 1 de la 0185), encima del pedido. */
  const elSegmento = (conMargen: boolean) =>
    llevar || aMedias !== null ? null : (
      <div
        role="radiogroup"
        aria-label="Cómo se vende"
        className={`${conMargen ? 'mx-4 mt-3 ' : ''}grid shrink-0 grid-cols-2 rounded-[14px] border border-[var(--linea-vidrio)] bg-[var(--relieve)] p-1`}
      >
        {([false, true] as const).map((llevarlo) => (
          <button
            key={String(llevarlo)}
            type="button"
            role="radio"
            aria-checked={paraLlevar === llevarlo}
            disabled={ocupado}
            onClick={() => {
              setParaLlevar(llevarlo);
            }}
            className={[
              'flex h-10 items-center justify-center gap-2 rounded-[11px] letra-[14px] font-bold',
              paraLlevar === llevarlo
                ? 'bg-naranja text-[#111c1f] shadow-[0_6px_14px_-8px_rgba(255,122,0,0.9)]'
                : 'text-texto-suave',
            ].join(' ')}
          >
            {llevarlo && <IconoParaLlevar size={17} aria-hidden />}
            {llevarlo ? 'Para llevar' : 'En el local'}
          </button>
        ))}
      </div>
    );

  /** Las líneas del pedido, o «Toca un producto», o la venta a medias. */
  const lasLineas = (
    <>
      {aMedias !== null ? (
        <LaVentaAMedias
          cuentaId={aMedias}
          conectado={conectado}
          formas={formasEnOrden}
          sinCajon={sinCajon}
          alCobrar={(forma) => {
            setVerElPedido(false);
            // La de antes no trae su ticket: al volver sin cobrar, sigue a medias.
            setCobrando({
              cuentaId: aMedias,
              forma,
              titulo: elTitulo(''),
              borrador: [],
              nombre: '',
              paraLlevar: false,
              tipo: 'barra',
              retomada: true,
            });
          }}
          alDejarla={dejarLaAMedias}
        />
      ) : vacia ? (
        <div className="flex flex-col items-center gap-1 px-4 pt-[60px] text-center">
          <span aria-hidden className="mb-2 text-[var(--rayo)]">
            <IconoPrisa size={30} />
          </span>
          <b className="letra-[16px] font-extrabold">Toca un producto</b>
          <span className="letra-[13.5px] font-semibold text-texto-tenue">
            {llevar ? 'Va a cocina a su nombre.' : 'Se cobra sin abrir mesa.'}
          </span>
        </div>
      ) : (
        <LasLineasDeLaComanda
          grupos={grupos}
          borrador={borrador}
          alCambiarElBorrador={cambiarElBorrador}
          porPases={false}
          pases={[]}
          tocaMarchar={null}
          sinPreguntarAlMarchar
          alMarchar={() => undefined}
          enLaRapida
        />
      )}
    </>
  );

  /** «Vaciar» (la maqueta): se quita lo ticado, sin cobrar. */
  const vaciar =
    aMedias === null && !vacia ? (
      <div
        className={`flex justify-end px-[18px] pb-2 pt-2 ${tumbada ? 'border-t border-[var(--linea-vidrio)]' : ''}`}
      >
        <button
          type="button"
          disabled={ocupado}
          onClick={() => {
            setBorrador([]);
            setAviso(null);
            setFallo(null);
          }}
          className="letra-[13.5px] font-bold text-mal"
        >
          Vaciar
        </button>
      </div>
    ) : null;

  /** El pie del pedido: lo opcional, el total y un toque por método. */
  const elPie =
    aMedias !== null ? null : (
      <div className="grid gap-[10px] border-t border-[var(--linea-vidrio)] bg-[linear-gradient(180deg,transparent,var(--relieve))] p-[14px]">
        {aviso !== null && (
          <p role="status" className="text-center letra-[13px] font-semibold text-texto-suave">
            {aviso}
          </p>
        )}
        {fallo !== null && <ErrorEnCristiano error={fallo} />}
        {/* Lo opcional en una fila (Richi, 6-dic). «Para llevar» ya no va aquí: tiene su tablero
            (0181). En lo de llevar, nada: el cliente está arriba. */}
        {!llevar && (
          <div className="grid grid-cols-2 gap-2">
            <BotonOpcional
              icono={IconoEditar}
              texto={nombre.trim() === '' ? 'Nombre o número' : 'Cambiar el nombre'}
              corto={nombre.trim() === '' ? 'Nombre o nº' : 'Otro nombre'}
              onClick={() => {
                setPoniendoNombre(true);
              }}
            />
            {/* Lo que se lleva no se pasa a una mesa (0185, 1 · 2). */}
            <BotonOpcional
              icono={IconoRejilla}
              texto="Pasar a una mesa"
              corto="Pasar a mesa"
              apagado={vacia || ocupado || paraLlevar}
              onClick={() => {
                setVerElPedido(false);
                setPasando(true);
              }}
            />
          </div>
        )}
        {/* Lo de a domicilio (0257): el envío, y si no llega al mínimo, se dice y se sigue igual. */}
        {envio !== null && (
          <p className="flex items-baseline justify-between px-1 letra-[14px] font-semibold text-texto-suave">
            <span>{envio.nombre}</span>
            <b className="tabular-nums text-texto">{eurosConSimbolo(envio.precioCentimos)}</b>
          </p>
        )}
        {faltaParaElMinimo > 0 && (
          <p
            role="status"
            className="rounded-[12px] bg-atencion-suave px-3 py-2 letra-[13.5px] font-bold leading-[1.3] text-atencion"
          >
            Pedido mínimo a domicilio: {eurosConSimbolo(envioDelLocal.pedidoMinimoCentimos ?? 0)}.
            Faltan {eurosConSimbolo(faltaParaElMinimo)}.
          </p>
        )}
        {/* El IVA, plegado encima del total (0185, 1 · 2): se abre con «Ver el IVA». */}
        {elIva !== null && tipos !== null && verElIva && <ElIvaPlegado iva={elIva} tipos={tipos} />}
        <div className="flex items-end justify-between px-1">
          <div>
            <small className="block letra-[13px] font-semibold text-texto-suave">
              Total del pedido
            </small>
            <small className="block letra-[12px] font-semibold text-texto-tenue">
              IVA incluido
            </small>
          </div>
          <div className="grid justify-items-end gap-[6px]">
            {elIva !== null && <VerElIva abierto={verElIva} alCambiar={setVerElIva} />}
            <b className="letra-[34px] font-extrabold leading-none tracking-[-0.02em] tabular-nums">
              {eurosConSimbolo(total)}
            </b>
          </div>
        </div>
        {llevar ? (
          <button
            type="button"
            disabled={vacia || ocupado}
            onClick={() => {
              setVerElPedido(false);
              void mandarLoDeLlevar();
            }}
            className="boton-naranja-grande flex h-[60px] items-center justify-center gap-2 rounded-[14px] letra-[16px] font-extrabold disabled:opacity-45"
          >
            <IconoComanda size={22} aria-hidden />
            {ocupado ? 'Mandando…' : 'Mandar a cocina'}
          </button>
        ) : (
          <div
            className="grid gap-2"
            style={{ gridTemplateColumns: `repeat(${String(formas.length)}, minmax(0, 1fr))` }}
          >
            {formasEnOrden.map((f) => (
              <BotonDelMetodo
                key={f}
                forma={f}
                sinCajon={sinCajon}
                apagado={vacia || ocupado}
                onClick={() => {
                  setVerElPedido(false);
                  void cobrar(f);
                }}
              />
            ))}
          </div>
        )}
      </div>
    );

  /**
   * Lo que se mandó desde la rápida y no se ha cobrado (0181): antes vivía en «Para llevar». Lo pagado
   * que espera a la cocina no (0186): está cobrado, y se sigue en «Ahora».
   */
  // La de llevar dejada sin cobrar también (0187): aún no ha ido a cocina, y el tablero no la enseña.
  const sinCobrar = (plano.data?.sinMesa ?? []).filter(
    (c) =>
      // La que se quedó vacía no se enseña: se deshace sola (0199).
      (!esUnaVacia(c) || noSeDeshacen.includes(c.cuentaId)) &&
      (c.tipo === 'barra' || (c.tipo === 'para_llevar' && c.comoVa === 'por_mandar')) &&
      c.pagada !== true,
  );

  /** «2 sin cobrar», con su menú: hacia abajo en la columna de la caja; hacia arriba sobre la barra. */
  const elBotonSinCobrar = (haciaArriba: boolean) =>
    sinCobrar.length > 0 && <SinCobrar cuentas={sinCobrar} haciaArriba={haciaArriba} />;

  const laCabecera = llevar ? (
    <div className="flex items-center gap-3 border-b border-[var(--linea-vidrio)] px-4 pb-3 pt-4">
      <span
        aria-hidden
        className="logo-del-local grid size-[46px] shrink-0 place-items-center rounded-[14px]"
      >
        {cliente?.como === 'domicilio' ? (
          <IconoMoto size={24} strokeWidth={2.2} />
        ) : (
          <IconoParaLlevar size={24} strokeWidth={2.2} />
        )}
      </span>
      <div className="min-w-0 flex-1 leading-[1.2]">
        <h1 className="truncate letra-[17px] font-extrabold">
          {cliente === null ? 'Para llevar del local' : cliente.nombre}
        </h1>
        {cliente !== null && (
          <>
            <small className="block truncate letra-[12.5px] font-semibold text-texto-tenue">
              {cliente.como === 'domicilio'
                ? `A domicilio${cliente.direccion.trim() === '' ? '' : ` · ${cliente.direccion.trim()}`}`
                : 'Lo recoge'}
            </small>
            <small className="mt-px block letra-[12.5px] font-semibold text-texto-tenue">
              {cuandoYComoPaga(cliente, Date.now(), minutosDeLlevar)}
            </small>
          </>
        )}
      </div>
      <button
        type="button"
        onClick={() => {
          setConLaHoja(true);
        }}
        className="shrink-0 rounded-[10px] px-e2 py-1 letra-[14px] font-bold text-[var(--naranja-letra)]"
      >
        Cambiar
      </button>
    </div>
  ) : (
    <div className="flex items-center gap-3 border-b border-[var(--linea-vidrio)] px-4 pb-3 pt-4">
      <span
        aria-hidden
        className="rayo-de-la-rapida grid size-[46px] shrink-0 place-items-center rounded-[14px]"
      >
        <IconoPrisa size={24} />
      </span>
      <div className="min-w-0 flex-1">
        <h1 className="letra-[24px] font-extrabold leading-[1.1] tracking-[-0.01em] [overflow-wrap:break-word]">
          Venta rápida{nombre.trim() === '' ? '' : ` · ${nombre.trim()}`}
        </h1>
        <p className="mt-1 letra-[13px] font-semibold text-texto-suave">
          {aMedias !== null
            ? 'Un cobro a medias'
            : `Pedido nuevo · ${String(unidades)} ${unidades === 1 ? 'unidad' : 'unidades'}`}
        </p>
      </div>
      {elBotonSinCobrar(false)}
    </div>
  );

  const elCatalogo = (enMovil: boolean, alLado: ReactNode) => (
    <ElCatalogo
      carta={carta.data}
      error={carta.error}
      mesa={mesa}
      borrador={borrador}
      alCambiarElBorrador={cambiarElBorrador}
      marcada={marcada}
      alMarcar={setMarcada}
      enMovil={enMovil}
      enLaRapida={{ alLado }}
    />
  );

  let pantalla: ReactNode;
  if (tumbada) {
    // **La caja y la tablet tumbada**: la carta a la izquierda y el pedido a la derecha.
    pantalla = (
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_max(336px,calc(336px*var(--escala)))] gap-3 p-3 xl:grid-cols-[minmax(0,1fr)_max(404px,calc(404px*var(--escala)))]">
        {elCatalogo(false, null)}
        <aside
          aria-label="La venta rápida"
          className="vidrio flex min-h-0 flex-col overflow-hidden rounded-[24px]"
        >
          {laCabecera}
          {elSegmento(true)}
          <div className="min-h-0 flex-1 overflow-y-auto px-[14px] py-[10px] [scrollbar-width:thin]">
            {lasLineas}
          </div>
          {vaciar}
          {elPie}
        </aside>
      </div>
    );
  } else {
    // **La tablet de pie y el móvil**: la carta ocupa la pantalla y el pedido sube desde la barra.
    const laBarra = (
      <div className="vidrio flex h-[72px] w-full shrink-0 items-center gap-[10px] rounded-[24px] pl-4 pr-[10px]">
        <button
          type="button"
          aria-label={
            aMedias !== null ? 'Ver el cobro a medias' : `Ver el pedido: ${eurosConSimbolo(total)}`
          }
          onClick={() => {
            setVerElPedido(true);
          }}
          className="flex min-w-0 flex-1 flex-col items-start text-left"
        >
          <b className="letra-[19px] font-extrabold tabular-nums">
            {aMedias !== null ? (
              <LoQueFaltaAMedias cuentaId={aMedias} conectado={conectado} />
            ) : (
              eurosConSimbolo(total)
            )}
          </b>
          {/* Lo que dice el pie (que en el móvil está en la hoja, cerrada), aquí a la vista. */}
          <small
            role={aviso !== null ? 'status' : undefined}
            className="max-w-full [overflow-wrap:break-word] letra-[12.5px] font-semibold text-texto-suave"
          >
            {aviso ??
              (aMedias !== null
                ? 'Un cobro a medias · ver el pedido'
                : `${String(unidades)} ${unidades === 1 ? 'unidad' : 'unidades'} · ver el pedido`)}
          </small>
        </button>
        <button
          type="button"
          disabled={aMedias === null && vacia}
          onClick={() => {
            setVerElPedido(true);
          }}
          className="boton-naranja-grande flex h-[52px] items-center gap-2 rounded-[14px] px-[18px] letra-[14.5px] font-bold disabled:opacity-50"
        >
          {llevar ? <IconoComanda size={20} /> : <IconoCobrar size={20} />}
          {llevar ? 'Mandar' : 'Cobrar'}
        </button>
      </div>
    );
    // Lo de llevar (0181): quién es y cómo paga, arriba y siempre a la vista, con «Cambiar».
    const elClienteArriba = llevar && (
      <div className="vidrio shrink-0 overflow-hidden rounded-[24px] [&>div]:border-b-0 [&>div]:py-3">
        {laCabecera}
      </div>
    );
    const abajo = !verElPedido && (
      <div
        className={[
          'flex flex-col items-end gap-2',
          esTablet ? '' : 'absolute inset-x-3 bottom-3 z-10',
        ].join(' ')}
      >
        {!llevar && elBotonSinCobrar(true)}
        {laBarra}
      </div>
    );
    pantalla = esTablet ? (
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-3">
        {elClienteArriba}
        {elCatalogo(false, null)}
        {abajo}
      </div>
    ) : (
      <div className="relative flex min-h-0 flex-1 flex-col">
        {elClienteArriba !== false && <div className="px-3 pt-3">{elClienteArriba}</div>}
        {elCatalogo(true, null)}
        {abajo}
      </div>
    );
  }

  return (
    <div className="fondo-con-luz flex h-pantalla flex-col text-texto">
      <LaBarraDeArriba titulo={llevar ? 'Para llevar' : 'Venta rápida'} />
      {/* El interlineado de la maqueta (1,35), solo en la pantalla: las hojas, como siempre. */}
      <div className="flex min-h-0 flex-1 flex-col leading-[1.35]">{pantalla}</div>
      <LaBarraDeAbajo />

      {/* Mientras se cobra, la hoja se aparta: es un <dialog> y tapaba la ventana de Cobrar. */}
      {verElPedido && !tumbada && cobrando === null && (
        <Hoja
          abierta
          titulo={
            llevar
              ? `Para llevar${elNombre === '' ? '' : ` · ${elNombre}`}`
              : `Venta rápida${nombre.trim() === '' ? '' : ` · ${nombre.trim()}`}`
          }
          alCerrar={() => {
            setVerElPedido(false);
          }}
          pie={elPie ?? undefined}
        >
          <div className="flex flex-col gap-2 pt-e2">
            {elSegmento(false)}
            {lasLineas}
            {vaciar}
          </div>
        </Hoja>
      )}

      {conLaHoja && (
        <LaHojaDelCliente
          inicial={cliente ?? UN_CLIENTE_NUEVO}
          minutos={minutosDeLlevar}
          envio={envioDelLocal}
          alSeguir={(c) => {
            setCliente(c);
            setConLaHoja(false);
          }}
          alCerrar={() => {
            // Cerrar sin seguir es no apuntar nada: de vuelta al tablero.
            setConLaHoja(false);
            if (cliente === null) irA('llevar');
          }}
        />
      )}

      {cobrando !== null && (
        <ElCobro
          cuentaId={cobrando.cuentaId}
          deMomento={cobrando.deMomento}
          abriendose={cobrando.abriendose}
          forma={cobrando.forma}
          alAcabar={() => {
            yaCobrada(cobrando);
            setCobrando(null);
            olvidarAMedias();
            deNuevo();
            setAviso('Cobrado. Otra venta.');
          }}
          alVolver={() => {
            void volverAlTicket(cobrando);
          }}
          alDejarloEnLaCaja={() => {
            // En el comandero, el efectivo va a la caja: la venta ya está hecha aquí.
            yaCobrada(cobrando);
            setCobrando(null);
            olvidarAMedias();
            deNuevo();
            setAviso('El efectivo, para la caja. Otra venta.');
          }}
        />
      )}

      <Hoja
        abierta={poniendoNombre}
        ajustada
        titulo="Nombre o número"
        alCerrar={() => {
          setPoniendoNombre(false);
        }}
      >
        <form
          className="flex flex-col gap-e3 pb-e2"
          onSubmit={(e) => {
            e.preventDefault();
            setPoniendoNombre(false);
          }}
        >
          <label htmlFor="nombre-de-la-venta" className="font-semibold">
            Para cantarlo cuando salga
          </label>
          <input
            id="nombre-de-la-venta"
            value={nombre}
            maxLength={40}
            autoFocus
            onChange={(e) => {
              setNombre(e.target.value);
            }}
            placeholder="Laura, o el 23"
            className="min-h-toque rounded-[14px] border border-borde bg-fondo px-e3 text-cuerpo"
          />
          <button
            type="submit"
            className="boton-naranja-grande min-h-toque-cocina rounded-[14px] font-bold"
          >
            Listo
          </button>
        </form>
      </Hoja>

      <Hoja
        abierta={pasando}
        ajustada
        titulo="Pasar a una mesa"
        alCerrar={() => {
          setPasando(false);
        }}
      >
        <p className="mb-e3 text-secundario text-texto-suave">
          Lo ticado se va a esa mesa, a cocina y a la barra, sin cobrar. Si está libre, se abre.
        </p>
        {mesas.length === 0 ? (
          <Aviso tono="info" titulo="Sin mesas en el plano">
            Dibuja la sala en Ajustes para poder pasar una venta a una mesa.
          </Aviso>
        ) : (
          <div className="grid grid-cols-3 gap-e2 pb-e2 sm:grid-cols-4">
            {mesas.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-label={`Mesa ${m.nombre}: ${m.cuenta === null ? 'libre' : 'ocupada'}`}
                onClick={() => {
                  void pasarA(m);
                }}
                className={[
                  'flex min-h-[4.5rem] flex-col items-center justify-center gap-1 rounded-[18px] font-bold',
                  m.cuenta === null ? 'relieve-fuerte' : 'bg-[var(--naranja-tinte)]',
                ].join(' ')}
              >
                <span className="letra-[24px] font-extrabold leading-none text-texto">
                  {m.nombre}
                </span>
                <span
                  className={`letra-[12px] font-semibold ${m.cuenta === null ? 'text-texto-tenue' : 'text-[var(--naranja-letra)]'}`}
                >
                  {m.cuenta === null ? 'Libre' : 'Ocupada'}
                </span>
              </button>
            ))}
          </div>
        )}
      </Hoja>
    </div>
  );
}

/**
 * **«Tienes un cobro a medias»** (0153, fallo 1): la venta que se pidió y no se cobró, con sus platos
 * y lo que falta por cobrar, y un toque por método para seguir donde se dejó. Si ya se cobró o se
 * cerró desde otro sitio, se olvida sola.
 */
function LaVentaAMedias({
  cuentaId,
  conectado,
  formas,
  sinCajon,
  alCobrar,
  alDejarla,
}: {
  readonly cuentaId: string;
  readonly conectado: boolean;
  readonly formas: readonly FormaDePago[];
  readonly sinCajon: boolean;
  readonly alCobrar: (forma: FormaDePago) => void;
  readonly alDejarla: () => void;
}) {
  const mesa = usarLaMesa(cuentaId, conectado);
  // Pagada entera ya no está a medias (0186): sigue abierta solo para verla hasta entregarla.
  const yaNoEsta =
    mesa.data?.abierta === false ||
    (mesa.data?.cobrado !== undefined &&
      mesa.data.totalCentimos > 0 &&
      mesa.data.totalCentimos - mesa.data.cobrado.importe <= 0) ||
    (mesa.error instanceof FalloDeLaSala &&
      (mesa.error.error.codigo === 'no_existe' || mesa.error.error.codigo === 'ya_hecho'));
  useEffect(() => {
    if (yaNoEsta) alDejarla();
  }, [yaNoEsta, alDejarla]);

  if (mesa.data === undefined) {
    return <p className="py-e6 text-center text-texto-suave">Buscando la venta a medias…</p>;
  }
  const platos = mesa.data.platos.filter((p) => p.estado !== 'quitado' && p.parteDe === null);
  const falta = mesa.data.totalCentimos - (mesa.data.cobrado?.importe ?? 0);
  // Primero se cobra, después va a la cocina (0187): a medias, la cocina aún no la ha visto.
  const sinMandar = platos.length > 0 && platos.every((p) => p.estado === 'sin_mandar');
  return (
    <div className="flex flex-col gap-e3 py-e2">
      <div
        role="status"
        className="flex items-start gap-e3 rounded-[16px] bg-info-suave p-e3 text-info"
      >
        <IconoReintentar size={20} aria-hidden className="mt-[2px] shrink-0" />
        <div>
          <p className="font-bold">Tienes un cobro a medias</p>
          <p className="text-secundario">
            Venta rápida · {String(platos.length)} {platos.length === 1 ? 'plato' : 'platos'} ·{' '}
            {eurosConSimbolo(falta)}. Sigue donde lo dejaste.
            {sinMandar && ' Va a cocina al cobrarla.'}
          </p>
        </div>
      </div>
      <ul className="flex flex-col">
        {platos.map((p, i) => (
          <li
            key={p.id}
            className={[
              'grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 px-1 py-[10px]',
              i > 0 ? 'border-t border-[var(--linea-vidrio)]' : '',
            ].join(' ')}
          >
            <span className="min-w-0">
              <b className="block letra-[15px] font-semibold [overflow-wrap:break-word]">
                {p.nombre}
              </b>
              <small className="mt-px block letra-[12.5px] font-semibold text-texto-tenue">
                {String(p.cantidad)} × {eurosConSimbolo(p.precioCentimos)}
              </small>
            </span>
            <b className="whitespace-nowrap letra-[15px] font-extrabold tabular-nums">
              {eurosConSimbolo(p.precioCentimos * p.cantidad)}
            </b>
          </li>
        ))}
      </ul>
      <div className="flex items-end justify-between gap-3 border-t border-[var(--linea-vidrio)] pt-3">
        <span className="letra-[13px] font-semibold text-texto-suave">Por cobrar</span>
        <b className="letra-[34px] font-extrabold leading-none tracking-[-0.02em] tabular-nums">
          {eurosConSimbolo(falta)}
        </b>
      </div>
      <div
        className="grid gap-e2"
        style={{ gridTemplateColumns: `repeat(${String(formas.length)}, minmax(0, 1fr))` }}
      >
        {formas.map((f) => (
          <BotonDelMetodo
            key={f}
            forma={f}
            sinCajon={sinCajon}
            apagado={falta <= 0}
            onClick={() => {
              alCobrar(f);
            }}
          />
        ))}
      </div>
      <button
        type="button"
        onClick={alDejarla}
        className="min-h-toque rounded-[14px] text-secundario font-bold text-texto-suave underline underline-offset-4"
      >
        Dejarla sin cobrar y empezar otra
      </button>
    </div>
  );
}

/** Lo que falta por cobrar de la venta a medias, para la barra de la tablet y el móvil. */
function LoQueFaltaAMedias({
  cuentaId,
  conectado,
}: {
  readonly cuentaId: string;
  readonly conectado: boolean;
}) {
  const mesa = usarLaMesa(cuentaId, conectado);
  if (mesa.data === undefined) return <>…</>;
  return <>{eurosConSimbolo(mesa.data.totalCentimos - (mesa.data.cobrado?.importe ?? 0))}</>;
}

/** El cobro de siempre (0144), con la cuenta ya abierta y pedida, empezando en el método tocado. */
function ElCobro({
  cuentaId,
  deMomento,
  abriendose,
  forma,
  alAcabar,
  alVolver,
  alDejarloEnLaCaja,
}: {
  readonly cuentaId: string;
  readonly deMomento: LaMesa | undefined;
  readonly abriendose: Promise<LaVentaAbierta | null> | undefined;
  readonly forma: FormaDePago;
  readonly alAcabar: () => void;
  readonly alVolver: () => void;
  readonly alDejarloEnLaCaja: () => void;
}) {
  const pendientes = usarLoQueEspera(cuentaId);
  const mesa = usarLaMesa(cuentaId, usarAlSegundo(), abriendose === undefined);
  // Lo ticado vale hasta que llega la cuenta: abierta y aún sin leer, se sigue viendo lo mismo.
  const [loDeAntes] = useState(deMomento);
  return (
    <Cobrar
      mesa={mesa.data ?? loDeAntes}
      {...(abriendose === undefined
        ? {}
        : { laQueSeAbre: async () => (await abriendose)?.cuentaId ?? null })}
      sinMandarAqui={0}
      pendientes={pendientes}
      formaDeEntrada={forma}
      textoDeAcabar="Listo · otra venta"
      textoSiSigue="Listo · otra venta"
      alVolver={alVolver}
      alAcabar={alAcabar}
      alDejarloEnLaCaja={alDejarloEnLaCaja}
    />
  );
}

const COMO_SE_VE_EL_METODO: Readonly<
  Record<
    'efectivo' | 'tarjeta' | 'bizum',
    { texto: string; debajo: string | null; icono: Icono; clase: string }
  >
> = {
  efectivo: { texto: 'Efectivo', debajo: 'Cajón', icono: IconoDinero, clase: 'boton-efectivo' },
  tarjeta: {
    texto: 'Tarjeta',
    debajo: 'Datáfono',
    icono: IconoCobrar,
    clase: 'boton-tarjeta',
  },
  bizum: { texto: 'Bizum', debajo: null, icono: IconoMovil, clase: 'boton-bizum' },
};

/**
 * **Un toque por método** (la maqueta): grande, con su color, su icono y, debajo, a dónde va. En el
 * comandero el efectivo no se cobra: «Efectivo · A la caja» (0153).
 */
function BotonDelMetodo({
  forma,
  sinCajon = false,
  apagado,
  onClick,
}: {
  readonly forma: FormaDePago;
  /** En el comandero el efectivo no se cobra: «A la caja» (0153). */
  readonly sinCajon?: boolean;
  readonly apagado: boolean;
  readonly onClick: () => void;
}) {
  const como =
    forma === 'efectivo' || forma === 'tarjeta' || forma === 'bizum'
      ? COMO_SE_VE_EL_METODO[forma]
      : COMO_SE_VE_EL_METODO.tarjeta;
  const debajo = forma === 'efectivo' && sinCajon ? 'A la caja' : como.debajo;
  const Dibujo = como.icono;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={apagado}
      aria-label={`Cobrar en ${forma === 'efectivo' && sinCajon ? 'a la caja' : como.texto.toLowerCase()}`}
      className={[
        'flex h-[76px] flex-col items-center justify-center gap-[2px] rounded-[14px] letra-[15px] font-bold leading-[1.1] disabled:opacity-45',
        como.clase,
      ].join(' ')}
    >
      <Dibujo size={24} aria-hidden className="mb-[2px]" />
      {como.texto}
      {debajo !== null && <small className="letra-[11px] font-semibold opacity-85">{debajo}</small>}
    </button>
  );
}

function BotonOpcional({
  icono: Dibujo,
  texto,
  corto,
  apagado = false,
  onClick,
}: {
  readonly icono: Icono;
  readonly texto: string;
  /** Lo que se lee debajo del icono; el nombre completo lo dice el botón a quien no ve. */
  readonly corto: string;
  readonly apagado?: boolean;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={texto}
      onClick={onClick}
      disabled={apagado}
      className={[
        // El icono encima y la palabra debajo (el repaso del 6-dic): caben enteros en el móvil y en
        // la columna de la caja; en una línea se cortaban («Nombre o…»).
        'relieve-fuerte flex min-h-[3.75rem] min-w-0 flex-col items-center justify-center gap-[5px] rounded-[14px] px-1 py-[7px] letra-[12.5px] font-bold leading-tight disabled:opacity-45 md:letra-[13px]',
      ].join(' ')}
    >
      <Dibujo size={19} aria-hidden className="shrink-0" />
      <span aria-hidden className="max-w-full truncate">
        {corto}
      </span>
    </button>
  );
}

/**
 * **«2 sin cobrar»** (0181; maqueta del 11-dic): lo que se mandó desde la rápida y no se cobró —antes, en
 * la zona «Para llevar» del plano—. Tocar una la abre, como una mesa. Se cierra al tocar fuera o con
 * Escape.
 */
function SinCobrar({
  cuentas,
  haciaArriba,
}: {
  readonly cuentas: readonly CuentaEnElPlano[];
  /** Sobre la barra del móvil se abre hacia arriba; en la columna de la caja, hacia abajo. */
  readonly haciaArriba: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (evento: PointerEvent) => {
      if (!(evento.target instanceof Node) || caja.current?.contains(evento.target) !== true) {
        setAbierto(false);
      }
    };
    const escape = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') setAbierto(false);
    };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', fuera);
      document.removeEventListener('keydown', escape);
    };
  }, [abierto]);
  return (
    <div ref={caja} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={abierto}
        onClick={() => {
          setAbierto(!abierto);
        }}
        className={[
          'inline-flex h-9 items-center gap-[6px] whitespace-nowrap rounded-[11px] bg-atencion-suave px-e3 letra-[13.5px] font-extrabold text-atencion',
          haciaArriba ? 'shadow-[0_10px_24px_-14px_rgb(0_0_0/0.6)]' : '',
        ].join(' ')}
      >
        {cuentas.length} sin cobrar
        <IconoFlechaAbajo size={16} aria-hidden className={haciaArriba ? 'rotate-180' : ''} />
      </button>
      {abierto && (
        <div
          role="menu"
          aria-label="Sin cobrar"
          className={[
            'vidrio-firme absolute right-0 z-30 flex w-[300px] max-w-[calc(100vw-2rem)] flex-col gap-[2px] rounded-[18px] border border-[var(--linea-vidrio-fuerte)] p-e2 shadow-[0_18px_40px_-18px_rgb(0_0_0/0.7)]',
            haciaArriba ? 'bottom-[calc(100%+8px)]' : 'top-[calc(100%+8px)]',
          ].join(' ')}
        >
          <p className="px-e2 pb-1 pt-[6px] letra-[12.5px] font-bold text-texto-tenue">
            Pendientes de cobrar
          </p>
          {cuentas.map((c) => (
            <button
              key={c.cuentaId}
              type="button"
              role="menuitem"
              onClick={() => {
                setAbierto(false);
                irALaMesa(c.cuentaId);
              }}
              className="flex items-center gap-[10px] rounded-[12px] p-[10px] text-left letra-[14px] font-bold hover:bg-[var(--relieve)]"
            >
              <span className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-[var(--info-tinte)] text-info">
                <IconoPersona size={18} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{c.titulo}</span>
                <small className="block letra-[12px] font-semibold text-texto-tenue">
                  Hace {cuantoLlevan(c.minutos)}
                </small>
              </span>
              <b className="whitespace-nowrap tabular-nums">
                {eurosConSimbolo(c.pendienteCentimos ?? c.totalCentimos)}
              </b>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

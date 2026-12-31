import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { comoSeVende, esUnSuplementoDelPedido } from '@estook/dominio';
import { puedeEditar } from '@estook/permisos';
import { Aviso, Boton, Cargando, ErrorEnCristiano, Hoja, usarMedia } from '@estook/ui';
import {
  FalloDeLaSala,
  usarAcciones,
  usarAlSegundo,
  usarElPlano,
  usarLaCarta,
  usarLaCola,
  usarLaMesa,
  usarLasImpresoras,
} from '../ganchos/usarLaSala.ts';
import { lineasGuardadas, marchadoSinInternet } from '../sinInternet/loGuardado.ts';
import { laCocinaLoTiene, type LineaGuardada } from '../sinInternet/laCola.ts';
import {
  laHoraDeAhora,
  laMarchaParaLaCaja,
  loMandadoParaLaCaja,
} from '../sinInternet/paraLaCaja.ts';
import { segunLoQueFalla } from '../sinInternet/laConexion.ts';
import { LaFranjaSinInternet } from '../sinInternet/LaFranjaSinInternet.tsx';
import type { CuentaEnElPlano } from '../datos/tipos.ts';
import {
  alDiaConLaCarta,
  comoPedido,
  guardarBorrador,
  leerBorrador,
  loQueVale,
  platosPedidos,
  type Borrador,
} from '../logica/comanda.ts';
import { elPase, losDelFinal } from '../logica/laCuenta.ts';
import { LaFranjaDeLosEnvios } from '../envios/LaFranjaDeLosEnvios.tsx';
import { losDeLaMesa } from '../envios/losEnvios.ts';
import {
  loQueDiceAlEnviar,
  loQueDiceAlMandar,
  loQueDiceAlMarchar,
  type LoMandado,
} from '../envios/loQueDice.ts';
import { loQueFaltaPorMandar, loQueVaDeCamino } from '../envios/loQueSeVe.ts';
import { usarCuandoAcabe, usarLosEnvios, usarMandarPorDetras } from '../ganchos/usarLosEnvios.ts';
import { lasUnidades, laNotaDelPase, losPasesDeLaComanda } from '../logica/laComanda.ts';
import { eurosConSimbolo } from '../logica/texto.ts';
import { irAlPlano } from '../navegar.ts';
import { usarTenerListaLaCaja } from '../ganchos/usarLaCaja.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { ElCatalogo } from './ElCatalogo.tsx';
import { ElPieDeLaComanda, LaCabeceraDeLaComanda, LasLineasDeLaComanda } from './LaComanda.tsx';
import { LosPasesEnPestanas } from './LosPasesEnPestanas.tsx';
import {
  laPestanaDeFabrica,
  laPestanaQueVale,
  losPasesQueSeEligen,
  type PestanaDelPase,
} from '../logica/losPases.ts';
import { LaVentanaDeLaMesa, type PasoDeLaMesa } from './OpcionesDeLaMesa.tsx';
import { loQueDiceElTicket, loQueDiceLaCuenta, type LaCuentaPedida } from './laCuentaEnPapel.ts';
import { IconoBien, IconoCobrar, IconoEnviar, IconoLibre } from '@estook/iconos';
import { LaCocinaNoHaAcabado } from '../llevar/LaCocinaNoHaAcabado.tsx';
import { loQueLaCocinaNoHaTachado } from '../llevar/logica.ts';
import { loPagadoDeLaMesa } from '../logica/loPagado.ts';
import {
  comoSeGuarda,
  elIvaPlegado,
  lasLineasConSuIva,
  loQueEsCadaPlato,
} from '../logica/elIva.ts';

/**
 * **Una mesa** (0106, «Comanda»; el rediseño de cristal, 0162, entrega 2 · 2; maqueta del 4-dic):
 *
 * - **En la caja y la tablet tumbada** (desde 1024 px): los platos a la izquierda, con el raíl de
 *   secciones, y la comanda a la derecha (`LaComanda.tsx`): sus pases, lo pedido y, abajo, el total
 *   con «Cobrar» y «Mandar 3», o «Cuenta» y «Cobrar 42,50 €».
 * - **En la tablet de pie** (768 a 1023): el raíl y los platos ocupan la pantalla, los pases encima,
 *   y la comanda se abre desde la barra de abajo (Richi, 4-dic: «Raíl + platos»).
 * - **En el móvil**: las secciones en una fila que se desliza y la barra de abajo con el total y
 *   «Mandar»; el pedido, en una hoja.
 *
 * **Marchar** va en la cabecera de cada pase que espera: en naranja lleno cuando ya toca; antes de
 * tiempo pregunta, salvo con la cocina en papel (0119).
 *
 * Lo nuevo se queda en el aparato hasta «Mandar» (`comanda.ts`): sale a la vez a cocina
 * y a la barra, y lo que sale en marcha lo decide la API (el 1.º sale; el 2.º espera).
 */
export function LaMesa({ cuentaId }: { readonly cuentaId: string }) {
  const conectado = usarAlSegundo();
  const mesa = usarLaMesa(cuentaId, conectado);
  const plano = usarElPlano(conectado);
  // **Con la cocina solo en papel, marchar va directo** (T5 · 1, 0119): nadie tacha, así que
  // «lo de antes aún no ha salido» saldría siempre.
  const impresoras = usarLasImpresoras(conectado);
  const sinPreguntarAlMarchar = impresoras.data?.cocinaSaleEn === 'papel';
  const carta = usarLaCarta();
  const ejecutar = usarAcciones();
  const { aparato, yo } = usarSesion();
  usarTenerListaLaCaja(puedeEditar(yo.permisos, 'accion.cobrar'));
  const esTablet = usarMedia('(min-width: 768px)');
  const tumbada = usarMedia('(min-width: 1024px)');
  // Lo que lleva cada plato de la carta, para «LLEVA GLUTEN» en el papel de la caja (0123).
  const alergenosDe = (platoId: string): readonly string[] =>
    carta.data?.paginas.flatMap((p) => p.platos).find((p) => p.id === platoId)?.alergenos ?? [];
  // **Lo mandado sin internet** (T5 · 2 · 1): se ve aparte hasta que llega a Estook.
  const cola = usarLaCola();
  const loGuardado = lineasGuardadas(cuentaId, cola);
  const [apuntado, setBorradorEnMemoria] = useState<Borrador>(() => leerBorrador(cuentaId));
  // Si la carta cambia con el pedido a medias, lo ticado va con ella (0197).
  const alDia = useMemo(() => alDiaConLaCarta(apuntado, carta.data), [apuntado, carta.data]);
  // **Lo que va de camino a la cocina** (0215): se ve como «Enviando» hasta que Estook contesta.
  const envios = losDeLaMesa(cuentaId, usarLosEnvios());
  const deCamino = loQueVaDeCamino(envios, mesa.data);
  const borrador = loQueFaltaPorMandar(alDia, deCamino, mesa.data);
  const porDetras = usarMandarPorDetras();
  usarCuandoAcabe(cuentaId, (envio, como) => {
    if (como.como === 'no_llego') {
      // Sus platos han vuelto a lo apuntado de esta mesa; el porqué lo dice la franja.
      setHecho(null);
      setBorradorEnMemoria(leerBorrador(cuentaId));
    } else if (envio.que === 'marchar') setHecho(loQueDiceAlMarchar(envio.pase ?? 1, como));
    else setHecho(loQueDiceAlMandar(como));
  });
  const [mandando, setMandando] = useState(false);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  /** Lo que la cocina tiene sin tachar al entregar la venta rápida (0187): la pregunta. */
  const [sinTachar, setSinTachar] = useState<readonly string[]>([]);
  /** La hoja de la mesa, abierta por uno de sus tres iconos de arriba (0131). */
  const [opciones, setOpciones] = useState<PasoDeLaMesa | null>(null);
  /** La cuenta en la pantalla, sin impresora (0169): la que devuelve la API al pedirla. */
  /** Cobrando aquí: si lo cobrado cierra la mesa, se queda hasta «Listo» (el ✓ y el cambio). */
  const [cobrandoAqui, setCobrandoAqui] = useState(false);
  const [cuentaEnElMovil, setCuentaEnElMovil] = useState(false);
  const [salir, setSalir] = useState(false);
  /** El pase marcado: lo que se toca va aquí (Anexo 11.10). Sin tocar, el que toca. */
  const [marcada, setMarcada] = useState<PestanaDelPase | null>(null);

  const setBorrador = (nuevo: Borrador) => {
    setBorradorEnMemoria(nuevo);
    guardarBorrador(cuentaId, nuevo);
  };

  useEffect(() => {
    if (hecho === null) return undefined;
    const reloj = window.setTimeout(() => {
      setHecho(null);
    }, 5_000);
    return () => {
      window.clearTimeout(reloj);
    };
  }, [hecho]);

  if (mesa.isLoading) {
    return (
      <main className="flex min-h-pantalla items-center justify-center bg-fondo">
        <Cargando que="la mesa" />
      </main>
    );
  }
  const datos = mesa.data;
  if (datos === undefined) {
    return (
      <main className="flex min-h-pantalla flex-col items-center justify-center gap-e4 bg-fondo p-e5">
        {mesa.error instanceof FalloDeLaSala ? (
          <ErrorEnCristiano error={mesa.error.error} />
        ) : (
          <Aviso tono="mal" titulo="No llegamos a la mesa">
            Puede ser la conexión. Se vuelve a probar solo.
          </Aviso>
        )}
        <Boton onClick={irAlPlano}>Volver al plano</Boton>
      </main>
    );
  }

  // Otro la liberó, la anuló o la juntó con otra mientras se miraba: se dice, y lo que
  // no se llegó a mandar se enseña para pedirlo donde toque, en vez de perderlo callado.
  if (!datos.abierta && !(cobrandoAqui && opciones !== null)) {
    return (
      <main className="flex min-h-pantalla flex-col items-center justify-center gap-e4 bg-fondo p-e5">
        <div className="w-full max-w-[32rem]">
          <Aviso tono="atencion" titulo={`${datos.titulo} ya no está abierta`}>
            Se liberó, se anuló o se juntó con otra desde otro aparato.
            {borrador.length > 0 &&
              ` No se llegó a mandar: ${borrador
                .filter((l) => l.parteDe === null)
                .map((l) => `${l.cantidad} ${l.nombre}`)
                .join(', ')}.`}
          </Aviso>
        </div>
        <Boton
          tono="principal"
          onClick={() => {
            guardarBorrador(cuentaId, []);
            irAlPlano();
          }}
        >
          Volver al plano
        </Boton>
      </main>
    );
  }

  // Las unidades sin mandar, para «Mandar 3»: las de este aparato y las guardadas en otro.
  const porMandar =
    borrador.filter((l) => l.parteDe === null).reduce((suma, l) => suma + l.cantidad, 0) +
    datos.platos
      .filter((p) => p.estado === 'sin_mandar' && p.parteDe === null && !deCamino.platos.has(p.id))
      .reduce((suma, p) => suma + p.cantidad, 0);
  const lineasNuevas = [...deCamino.lineas, ...borrador];
  const grupos = losPasesDeLaComanda(datos, lineasNuevas, losDelFinal(carta.data));
  const total =
    datos.totalCentimos +
    loQueVale(lineasNuevas) +
    loGuardado.reduce((suma, l) => suma + l.precioCentimos * l.cantidad, 0);
  const pestana = laPestanaQueVale(datos, marcada ?? laPestanaDeFabrica(datos));
  // Lo marchado sin internet no se vuelve a ofrecer: ya va camino de la cocina.
  const siguiente =
    datos.loSiguiente.que === 'marchar' &&
    (marchadoSinInternet(cuentaId, datos.loSiguiente.pase, cola) ||
      deCamino.pases.has(datos.loSiguiente.pase))
      ? ({ que: 'pedir' } as const)
      : datos.loSiguiente;
  const enElPlano: CuentaEnElPlano | undefined = [
    ...(plano.data?.zonas.flatMap((z) =>
      z.mesas.flatMap((m) => (m.cuenta === null ? [] : [m.cuenta])),
    ) ?? []),
    ...(plano.data?.sinMesa ?? []),
  ].find((c) => c.cuentaId === cuentaId);

  const titulo = datos.titulo;
  // Para lo que se arma al mandar sin internet (0123): la mesa tal como se leyó.
  const laMesaLeida = datos;

  /** Lo que dice abajo al mandar, y la cuenta del móvil que se cierra. */
  function mandado(
    datos: LoMandado & {
      readonly guardado?: true;
      readonly porLaCaja?: true;
    },
  ): true {
    setHecho(
      loQueDiceAlMandar(
        datos.guardado === true || datos.porLaCaja === true
          ? { como: 'guardado', porLaCaja: datos.porLaCaja === true }
          : { como: 'llego', datos },
      ),
    );
    setCuentaEnElMovil(false);
    return true;
  }

  /**
   * **Pedir sin mandar** (Richi, 14-dic, 0187): en la barra y para llevar, primero se cobra y es el
   * cobro el que lo manda a la cocina al quedar pagada. Si no se cobra, la cocina no se entera.
   */
  async function pedirSinMandar(): Promise<boolean> {
    if (borrador.length === 0) return true;
    setMandando(true);
    setFallo(null);
    const lineas = borrador
      .filter((l) => l.parteDe === null)
      .map((l) => ({ nombre: l.nombre, cantidad: l.cantidad, precioCentimos: l.precioCentimos }));
    const pedido = await ejecutar(
      'pedir',
      { cuenta_id: cuentaId, platos: comoPedido(borrador, carta.data?.subeLoVendido) },
      undefined,
      {
        que: `${titulo} · ${platosPedidos(lineas)}`,
        cuentaId,
        lineas,
        platos: borrador.map((l) => comoSeGuarda(l, loQueEsCadaPlato(carta.data))),
        respuesta: { pedidos: borrador.length, yaEstaban: 0 },
      },
    );
    setMandando(false);
    if (!pedido.ok) {
      setFallo(pedido.error);
      return false;
    }
    setBorrador([]);
    return true;
  }

  /**
   * **«Entregado»** (0187): la venta rápida pagada se la lleva el cliente, sin marcar las bebidas. Si
   * la cocina tiene algo sin tachar, el servidor lo dice y se pregunta con la lista.
   */
  async function entregar(confirmado: boolean) {
    setMandando(true);
    setFallo(null);
    const hecho = await ejecutar('entregar_el_pedido', {
      cuenta_id: cuentaId,
      ...(confirmado ? { aunque_la_cocina_no_haya_acabado: true } : {}),
    });
    setMandando(false);
    if (hecho.ok) {
      setSinTachar([]);
      irAlPlano();
      return;
    }
    const faltan = confirmado ? null : loQueLaCocinaNoHaTachado(hecho.error);
    if (faltan !== null) setSinTachar(faltan);
    else {
      setSinTachar([]);
      setFallo(hecho.error);
    }
  }

  async function mandar(): Promise<boolean> {
    // **Toca y sigue** (0215): se apunta en el aparato y sale por detrás; la mesa dice «Enviando» hasta
    // que Estook contesta. Si no llega, los platos vuelven aquí y lo dice una franja en todas partes.
    if (porDetras.vaPorDetras(cuentaId)) {
      setFallo(null);
      setHecho(null);
      porDetras.mandar({
        cuentaId,
        titulo,
        lineas: borrador,
        deLaMesa: laMesaLeida.platos
          .filter((p) => p.estado === 'sin_mandar' && !deCamino.platos.has(p.id))
          .map((p) => p.id),
        subeLoVendido: carta.data?.subeLoVendido,
      });
      setBorrador([]);
      setCuentaEnElMovil(false);
      return true;
    }
    setMandando(true);
    setFallo(null);
    if (borrador.length > 0) {
      const lineas = borrador
        .filter((l) => l.parteDe === null)
        .map((l) => ({ nombre: l.nombre, cantidad: l.cantidad, precioCentimos: l.precioCentimos }));
      const pedido = await ejecutar(
        'pedir',
        { cuenta_id: cuentaId, platos: comoPedido(borrador, carta.data?.subeLoVendido) },
        undefined,
        {
          que: `${titulo} · ${platosPedidos(lineas)}`,
          cuentaId,
          lineas,
          // Con su id y su menú: para cobrarlo sin internet, también por platos (0157).
          // Y con lo que es para Hacienda: el IVA de cada línea en el justificante (0185, 1 · 2).
          platos: borrador.map((l) => comoSeGuarda(l, loQueEsCadaPlato(carta.data))),
          respuesta: { pedidos: borrador.length, yaEstaban: 0 },
        },
      );
      if (!pedido.ok) {
        setMandando(false);
        setFallo(pedido.error);
        return false;
      }
      setBorrador([]);
    }
    const loQueVa = borrador;
    const loMandado = await ejecutar<{
      aCocina: number;
      aLaBarra: number;
      talCual?: number;
      salen: number[];
      esperan: number[];
      guardado?: true;
      porLaCaja?: true;
    }>('mandar_a_cocina', { cuenta_id: cuentaId }, undefined, {
      que: `${titulo} · mandar a cocina`,
      cuentaId,
      respuesta: { aCocina: 0, aLaBarra: 0, salen: [], esperan: [], guardado: true },
      paraLaCaja: (clave) =>
        loMandadoParaLaCaja(
          clave,
          laMesaLeida,
          loQueVa,
          cola,
          { hora: laHoraDeAhora(), aparato: aparato.nombre },
          alergenosDe,
        ),
    });
    setMandando(false);
    if (!loMandado.ok) {
      setFallo(loMandado.error);
      return false;
    }
    return mandado(loMandado.datos);
  }

  async function marchar(pase: number) {
    if (porDetras.vaPorDetras(cuentaId)) {
      setFallo(null);
      setHecho(null);
      porDetras.marchar(cuentaId, titulo, pase);
      return;
    }
    setMandando(true);
    setFallo(null);
    const marchado = await ejecutar<{ pase: number; guardado?: true; porLaCaja?: true }>(
      'marchar',
      { cuenta_id: cuentaId, pase },
      undefined,
      {
        que: `${titulo} · marchar ${elPase(pase)}`,
        cuentaId,
        respuesta: { pase, guardado: true },
        paraLaCaja: (clave) =>
          laMarchaParaLaCaja(clave, laMesaLeida, pase, cola, {
            hora: laHoraDeAhora(),
            aparato: aparato.nombre,
          }),
      },
      ['sala', 'la_mesa', cuentaId],
    );
    setMandando(false);
    if (!marchado.ok) setFallo(marchado.error);
    else {
      setHecho(
        loQueDiceAlMarchar(
          pase,
          marchado.datos.guardado === true
            ? { como: 'guardado', porLaCaja: marchado.datos.porLaCaja === true }
            : { como: 'llego', datos: null },
        ),
      );
    }
  }

  const unidades = lasUnidades(grupos);
  const notaDelPase = datos.porPases ? laNotaDelPase(datos, pestana) : null;
  const listas = enElPlano !== undefined && plano.data !== undefined;
  const abrirOpciones = (paso: PasoDeLaMesa) =>
    listas
      ? () => {
          setOpciones(paso);
        }
      : null;
  const cobra = puedeEditar(yo.permisos, 'accion.cobrar');
  const hayParaLaCuenta = impresoras.data?.hayParaLaCuenta === true;
  // **La mesa que paga y se queda** (0167): en sala se cobra lo mandado, y pagada del todo sale
  // «Liberar mesa» en vez de «Cobrar». Si piden algo más y se manda, vuelve «Cobrar».
  const loPagado = loPagadoDeLaMesa(datos);
  const enSala = datos.tipo === 'mesa';
  const nueva = loPagado.conLaApiNueva;
  // Lo que va de camino entra en la cuenta en cuanto llega, y «Cobrar» lo espera (0215).
  const aCobrar = enSala && nueva ? loPagado.pendiente + loQueVale(deCamino.lineas) : total;
  const pagadaYSinNada =
    enSala && nueva && loPagado.pagada && porMandar === 0 && envios.length === 0;
  // **La venta rápida** (0187): pagada, «Entregado»; sin nada mandado aún, el botón es «Cobrar», que
  // la manda al quedar pagada (no «Mandar», que la mandaría sin pagar).
  const esLaRapida = datos.tipo === 'barra' || datos.tipo === 'para_llevar';
  const rapidaPagada =
    esLaRapida && nueva && loPagado.pagada && porMandar === 0 && envios.length === 0;
  const rapidaSinMandar =
    esLaRapida &&
    envios.length === 0 &&
    datos.platos.every(
      (p) => p.estado === 'sin_mandar' || p.estado === 'quitado' || esUnSuplementoDelPedido(p),
    );
  // **El IVA plegado de lo de llevar** (0185, 1 · 2): cada línea con el suyo, como saldrá en el ticket.
  // En la mesa y en la barra todo va al mismo tipo y no se enseña. Solo si cuadra con el total: sin
  // nada pagado ni nada pedido sin internet, que aún no se sabe qué es.
  const tipos = datos.iva ?? null;
  const elIva =
    tipos === null ||
    comoSeVende(datos.tipo) !== 'para_llevar' ||
    total <= 0 ||
    loPagado.pagado > 0 ||
    loGuardado.length > 0
      ? null
      : {
          iva: elIvaPlegado(
            lasLineasConSuIva(
              datos.tipo,
              [...datos.platos.filter((p) => p.estado !== 'quitado'), ...lineasNuevas],
              tipos,
              loQueEsCadaPlato(carta.data),
            ),
            tipos,
          ),
          tipos,
        };
  const alCobrarLaMesa: (() => void) | null =
    !cobra || !listas
      ? null
      : enSala
        ? // **En sala, cobrar no manda nada** (Richi, 6-dic): lo sin mandar se queda para después.
          aCobrar > 0
          ? () => {
              setOpciones('cobrar');
            }
          : null
        : // En la barra y para llevar, como en la venta rápida (0187): lo nuevo se pide y se cobra, y
          // el cobro lo manda a la cocina al quedar pagada.
          total > 0
          ? () => {
              void pedirSinMandar().then((bien) => {
                if (bien) setOpciones('cobrar');
              });
            }
          : null;
  const sinCobrarPorque = !cobra
    ? 'Sin permiso para cobrar'
    : total === 0
      ? 'Aún no hay nada que cobrar'
      : enSala && aCobrar === 0
        ? 'Mándalo y se cobra: lo sin mandar no entra en la cuenta'
        : 'Un momento: llega la sala';

  /**
   * **«Cuenta»**, siempre (0169), y **en papel** (0170): por la impresora de este aparato o la de la
   * caja. Sin ninguna, lo dice y dónde se añade.
   */
  async function pedirLaCuenta() {
    setFallo(null);
    const pedida = await ejecutar<LaCuentaPedida>(
      'imprimir_la_cuenta',
      { cuenta_id: cuentaId },
      undefined,
      undefined,
      [],
    );
    if (!pedida.ok) {
      setFallo(pedida.error);
      return;
    }
    const dice = loQueDiceLaCuenta(pedida.datos);
    if ('fallo' in dice) setFallo(dice.fallo);
    else setHecho(dice.dice);
  }

  /** **El ticket de una mesa ya pagada**, otra vez (0214): el mismo botón de imprimir. */
  async function sacarElTicket() {
    setFallo(null);
    const hecho = await ejecutar<{ tickets: number }>(
      'imprimir_el_ticket_de_la_mesa',
      {
        cuenta_id: cuentaId,
      },
      undefined,
      undefined,
      [],
    );
    if (hecho.ok) setHecho(loQueDiceElTicket(hecho.datos.tickets));
    else setFallo(hecho.error);
  }

  const volver = () => {
    if (borrador.length > 0) setSalir(true);
    else irAlPlano();
  };

  /** Mientras va de camino, «Enviando»; que la cocina lo tiene, solo cuando es verdad (0215). */
  const dice = envios.length > 0 ? loQueDiceAlEnviar(envios) : hecho;
  const avisos = (
    <>
      <LaFranjaDeLosEnvios />
      <LaFranjaSinInternet />
      <Avisos hecho={dice} fallo={fallo} />
    </>
  );
  const elPie = (enHoja: boolean) => (
    <ElPieDeLaComanda
      totalCentimos={total}
      porMandar={porMandar}
      mandando={mandando}
      alMandar={() => {
        void mandar();
      }}
      // Con nada pedido no hay nada que cobrar (6-dic: salía «Cobrar 0,00 €» en naranja). Una mesa
      // vacía se libera en «⋯».
      alCobrar={alCobrarLaMesa}
      pagadoCentimos={loPagado.pagado}
      aCobrarCentimos={aCobrar}
      alLiberar={pagadaYSinNada ? abrirOpciones('liberar') : null}
      // **Siempre que haya algo que cobrar** (0169): sin impresora, dice dónde se añade (0170).
      alImprimir={
        listas && (enSala ? aCobrar : total) > 0
          ? () => {
              void pedirLaCuenta();
            }
          : listas && (pagadaYSinNada || rapidaPagada)
            ? () => {
                void sacarElTicket();
              }
            : null
      }
      imprimeElTicket={pagadaYSinNada || rapidaPagada}
      sinCobrarPorque={sinCobrarPorque}
      sinImprimirPorque={
        total === 0
          ? 'Aún no hay nada en la cuenta'
          : enSala && aCobrar === 0
            ? 'Mándalo y sale en la cuenta: lo sin mandar no entra'
            : 'Un momento: llega la sala'
      }
      conImpresora={hayParaLaCuenta}
      elIva={elIva}
      avisos={avisos}
      enHoja={enHoja}
    />
  );
  const lasLineas = (
    <LasLineasDeLaComanda
      grupos={grupos}
      borrador={borrador}
      alCambiarElBorrador={setBorrador}
      porPases={datos.porPases}
      pases={losPasesQueSeEligen(datos)}
      tocaMarchar={siguiente.que === 'marchar' ? siguiente.pase : null}
      sinPreguntarAlMarchar={sinPreguntarAlMarchar}
      alMarchar={(pase) => {
        void marchar(pase);
      }}
      enviandose={deCamino.platos}
      marchandose={deCamino.pases}
      antes={<LoGuardado lineas={loGuardado} enCocina={laCocinaLoTiene(cuentaId, cola)} />}
    />
  );
  const lasPestanas = (compacta: boolean) =>
    datos.porPases ? (
      <LosPasesEnPestanas
        mesa={datos}
        marcada={pestana}
        alMarcar={setMarcada}
        compacta={compacta}
      />
    ) : null;
  const elCatalogo = (enMovil: boolean, encima: ReactNode, conMas: boolean) => (
    <ElCatalogo
      carta={carta.data}
      error={carta.error}
      mesa={datos}
      borrador={borrador}
      alCambiarElBorrador={setBorrador}
      marcada={pestana}
      alMarcar={setMarcada}
      enMovil={enMovil}
      alVolver={volver}
      {...(conMas ? { alMas: abrirOpciones('mas') } : {})}
      encima={encima}
      notaDelPase={notaDelPase}
    />
  );

  let pantalla: ReactNode;
  if (tumbada) {
    // **La caja y la tablet tumbada**: los platos a la izquierda y la comanda a la derecha.
    pantalla = (
      <div className="grid h-full grid-cols-[minmax(0,1fr)_max(336px,calc(336px*var(--escala)))] gap-3 p-3 xl:grid-cols-[minmax(0,1fr)_max(404px,calc(404px*var(--escala)))]">
        {elCatalogo(false, null, false)}
        <aside
          aria-label="La cuenta de la mesa"
          className="vidrio flex min-h-0 flex-col overflow-hidden rounded-[24px]"
        >
          <LaCabeceraDeLaComanda
            mesa={datos}
            alMover={abrirOpciones('mover')}
            alNota={abrirOpciones('nota')}
            alMas={abrirOpciones('mas')}
          />
          {datos.porPases && <div className="px-[14px] pt-[10px]">{lasPestanas(false)}</div>}
          <p className="px-4 pt-[7px] letra-[12px] font-semibold text-texto-tenue">
            {[notaDelPase, `${String(unidades)} ${unidades === 1 ? 'unidad' : 'unidades'}`]
              .filter((x) => x !== null)
              .join(' · ')}
          </p>
          <div className="min-h-0 flex-1 overflow-y-auto px-[14px] py-[10px] [scrollbar-width:thin]">
            {lasLineas}
          </div>
          {elPie(false)}
        </aside>
      </div>
    );
  } else {
    // **La tablet de pie y el móvil**: los platos ocupan la pantalla y la comanda se abre desde la
    // barra de abajo (en la tablet de pie, con el raíl; en el móvil, las secciones en fila).
    const encima = datos.porPases ? (
      <div className="flex flex-col gap-[7px]">
        {lasPestanas(!esTablet)}
        {esTablet && notaDelPase !== null && (
          <p className="px-1 letra-[12px] font-semibold text-texto-tenue">{notaDelPase}</p>
        )}
      </div>
    ) : null;
    const laBarra = (
      <div
        className={[
          'vidrio flex min-h-[72px] shrink-0 items-center gap-[10px] rounded-[24px] py-2 pl-4 pr-[10px]',
          esTablet ? '' : 'absolute inset-x-3 bottom-4 z-10',
        ].join(' ')}
      >
        <button
          type="button"
          aria-label={`Ver el pedido: ${porMandar > 0 ? `${String(porMandar)} sin mandar, ` : ''}${eurosConSimbolo(total)}`}
          onClick={() => {
            setCuentaEnElMovil(true);
          }}
          className="flex min-w-0 flex-1 flex-col items-start text-left"
        >
          <b className="letra-[19px] font-extrabold tabular-nums">{eurosConSimbolo(total)}</b>
          <small className="[overflow-wrap:break-word] letra-[12.5px] font-semibold text-texto-suave">
            {/* En la tablet de pie no hay otra cabecera que diga qué mesa es: aquí. */}
            {/* A trozos enteros: si no cabe, baja «ver el pedido», no «pedido» solo. */}
            {[
              esTablet ? datos.titulo : null,
              porMandar > 0 ? `${String(porMandar)} sin mandar` : null,
              porMandar > 0 ? 'ver el pedido' : 'Ver el pedido',
            ]
              .filter((x) => x !== null)
              .map((trozo, i, todos) => (
                <Fragment key={trozo}>
                  <span className="whitespace-nowrap">
                    {trozo}
                    {i < todos.length - 1 ? ' ·' : ''}
                  </span>
                  {i < todos.length - 1 ? ' ' : ''}
                </Fragment>
              ))}
          </small>
        </button>
        {porMandar > 0 && !rapidaSinMandar ? (
          <button
            type="button"
            aria-label={`Mandar ${String(porMandar)}`}
            aria-busy={mandando}
            disabled={mandando}
            onClick={() => {
              void mandar();
            }}
            className="boton-naranja-grande flex h-[52px] items-center gap-2 rounded-[14px] px-[18px] letra-[14.5px] font-bold disabled:opacity-60"
          >
            <IconoEnviar size={20} />
            {mandando ? 'Mandando' : 'Mandar'}
          </button>
        ) : rapidaPagada ? (
          // La venta rápida pagada (0187): se la lleva el cliente.
          <button
            type="button"
            aria-busy={mandando}
            disabled={mandando}
            onClick={() => {
              void entregar(false);
            }}
            className="boton-naranja-grande flex h-[52px] items-center gap-2 rounded-[14px] px-[18px] letra-[14.5px] font-bold disabled:opacity-60"
          >
            <IconoBien size={20} />
            Entregado
          </button>
        ) : pagadaYSinNada ? (
          // Pagada del todo (0167): se libera cuando se vayan. No hace ningún ticket.
          <button
            type="button"
            disabled={!listas}
            onClick={() => {
              setOpciones('liberar');
            }}
            className="boton-naranja-grande flex h-[52px] items-center gap-2 rounded-[14px] px-[18px] letra-[14.5px] font-bold disabled:opacity-50"
          >
            <IconoLibre size={20} />
            Liberar mesa
          </button>
        ) : (
          <button
            type="button"
            disabled={alCobrarLaMesa === null}
            title={alCobrarLaMesa === null ? sinCobrarPorque : undefined}
            onClick={alCobrarLaMesa ?? undefined}
            className="boton-naranja-grande flex h-[52px] items-center gap-2 rounded-[14px] px-[18px] letra-[14.5px] font-bold disabled:opacity-50"
          >
            <IconoCobrar size={20} />
            Cobrar
          </button>
        )}
      </div>
    );
    const losAvisos =
      dice !== null || fallo !== null ? <Avisos hecho={dice} fallo={fallo} /> : null;
    pantalla = esTablet ? (
      <div className="flex h-full flex-col gap-3 p-3">
        {elCatalogo(false, encima, true)}
        {losAvisos}
        <LaFranjaDeLosEnvios />
        <LaFranjaSinInternet />
        {/* Con el pedido abierto, su «Mandar» es el de la hoja: uno solo a la vez. */}
        {!cuentaEnElMovil && laBarra}
      </div>
    ) : (
      <div className="relative flex h-full flex-col">
        {elCatalogo(true, encima, true)}
        {!cuentaEnElMovil && (
          <>
            <div className="absolute inset-x-3 bottom-[100px] z-10 flex flex-col gap-2">
              {losAvisos}
              <LaFranjaDeLosEnvios />
              <LaFranjaSinInternet />
            </div>
            {laBarra}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="fondo-con-luz h-pantalla text-texto">
      {/* El interlineado de la maqueta (1,35), solo en la pantalla: las hojas, como siempre. */}
      <div className="h-full leading-[1.35]">{pantalla}</div>

      {/* Mientras está abierta una ventana de la mesa (Cobrar…), la hoja se aparta: es un
          <dialog> y se quedaba encima de la ventana, que no se veía. Al cerrarla, vuelve. */}
      {cuentaEnElMovil && !tumbada && opciones === null && (
        <Hoja
          abierta
          titulo={`Pedido · ${datos.titulo}`}
          alCerrar={() => {
            setCuentaEnElMovil(false);
          }}
          pie={elPie(true)}
        >
          <div className="pt-e2">{lasLineas}</div>
        </Hoja>
      )}

      <LaCocinaNoHaAcabado
        platos={sinTachar}
        boton="Sí, entregado"
        haciendo={mandando}
        alConfirmar={() => {
          void entregar(true);
        }}
        alCerrar={() => {
          setSinTachar([]);
        }}
      />

      {opciones !== null && plano.data !== undefined && (
        <LaVentanaDeLaMesa
          cuenta={enElPlano}
          plano={plano.data}
          sinMandarAqui={borrador.length}
          empiezaEn={opciones}
          conMoverYNota={!tumbada}
          alCerrar={() => {
            setOpciones(null);
            setCobrandoAqui(false);
          }}
          alCambiarElCobro={setCobrandoAqui}
          alRepetir={(lineas) => {
            setBorrador([...borrador, ...lineas]);
          }}
        />
      )}

      {salir && (
        <Hoja
          abierta
          titulo="Hay platos sin mandar"
          alCerrar={() => {
            setSalir(false);
          }}
        >
          <div className="flex flex-col gap-e3">
            <p>
              {borrador.length === 1 ? 'Un plato nuevo' : `${borrador.length} platos nuevos`} no han
              llegado a la cocina. Se quedan apuntados en esta tablet para cuando vuelvas.
            </p>
            <Boton
              tono="principal"
              tamano="l"
              ancho
              cargando={mandando}
              onClick={() => {
                void mandar().then((bien) => {
                  setSalir(false);
                  if (bien) irAlPlano();
                });
              }}
            >
              Mandar ahora
            </Boton>
            <Boton ancho onClick={irAlPlano}>
              Volver al plano sin mandar
            </Boton>
          </div>
        </Hoja>
      )}
    </div>
  );
}

/**
 * **Lo mandado sin internet** (T5 · 2 · 1): aparte y en ámbar, porque la cocina aún no lo
 * tiene. Al subir, desaparece de aquí y sale en la cuenta como todo lo demás.
 */
function LoGuardado({
  lineas,
  enCocina,
}: {
  readonly lineas: readonly LineaGuardada[];
  /** La caja de centro ya se lo dio a la cocina (0123): solo falta que llegue a Estook. */
  readonly enCocina: boolean;
}) {
  if (lineas.length === 0) return null;
  return (
    <section
      aria-label="Guardado en este aparato"
      className={[
        'my-e3 flex flex-col gap-e2 rounded-grande border-2 p-e3',
        enCocina
          ? 'border-borde bg-superficie text-texto'
          : 'border-atencion bg-atencion-suave text-atencion',
      ].join(' ')}
    >
      <span className="font-bold">
        {enCocina
          ? segunLoQueFalla('En cocina, por la caja · sube a Estook al volver internet')
          : 'Guardado aquí · la cocina aún no lo recibe'}
      </span>
      <ul className="flex flex-col gap-e1 text-texto">
        {lineas.map((l, i) => (
          <li key={`${l.nombre}-${String(i)}`} className="flex justify-between gap-e3">
            <span>
              {l.cantidad} {l.nombre}
            </span>
            <span className="tabular-nums">{eurosConSimbolo(l.precioCentimos * l.cantidad)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Avisos({
  hecho,
  fallo,
}: {
  readonly hecho: string | null;
  readonly fallo: ErrorDeLaApi | null;
}) {
  if (fallo !== null) return <ErrorEnCristiano error={fallo} />;
  if (hecho !== null) {
    return (
      <p role="status" className="rounded-medio bg-bien-suave px-e3 py-e2 font-semibold text-bien">
        {hecho}
      </p>
    );
  }
  return null;
}

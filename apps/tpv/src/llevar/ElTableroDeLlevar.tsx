import { useEffect, useState } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { type FormaDePago, type MotivoDeRechazoDeUber } from '@estook/dominio';
import { IconoAnadir } from '@estook/iconos';
import { puedeEditar } from '@estook/permisos';
import {
  Aviso,
  Cargando,
  ErrorEnCristiano,
  LogoDePlataforma,
  usarMedia,
  type PlataformaDeReparto,
} from '@estook/ui';
import { LaBarraDeArriba } from '../inicio/LaBarraDeArriba.tsx';
import { LaBarraDeAbajo } from '../inicio/LaBarraDeAbajo.tsx';
import {
  FalloDeLaSala,
  usarAcciones,
  usarAlSegundo,
  usarLaMesa,
  usarLoQueEspera,
} from '../ganchos/usarLaSala.ts';
import { usarLoDeLlevar } from '../ganchos/usarLoDeLlevar.ts';
import { usarLasFases, type Pestana } from '../ganchos/usarLasFases.ts';
import { usarLoNuevo } from '../ganchos/usarLoNuevo.ts';
import { Cobrar } from '../caja/Cobrar.tsx';
import { eurosConSimbolo } from '../logica/texto.ts';
import { irA } from '../navegar.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import type {
  PedidoDeGlovoEnNuevos,
  PedidoDeUberEnNuevos,
  PedidoOnlineEnNuevos,
  PedidoParaLlevar,
} from '../datos/tipos.ts';
import { empezarOSeguir } from '../reparto/empezar.ts';
import { LasHojasDelReparto, type HojaDeLaCaja } from '../reparto/LasHojasDelReparto.tsx';
import { LoQueLlevoYo, type LoQueSeHaceConLaGente } from '../reparto/LaGente.tsx';
import { loQueCobra } from '../reparto/loMio.ts';
import type { LoDelReparto, LoQueSeHaceConEl } from './ElResguardo.tsx';
import { LaCocinaNoHaAcabado } from './LaCocinaNoHaAcabado.tsx';
import { LaHojaDelCliente } from './LaHojaDelCliente.tsx';
import { LasFases, LasPestanas } from './LasFases.tsx';
import { LaVentanaDelPedido } from './LaVentanaDelPedido.tsx';
import {
  elClienteDe,
  elNombreDelPedido,
  elPlatoEnPalabras,
  laFormaDeEntrada,
  laHoraDeListo,
  loQueLaCocinaNoHaTachado,
  loQueSeHaReimpreso,
  losDatosCambiados,
  type ElClienteDelPedido,
  type LoReimpreso,
} from './logica.ts';
import { aceptadoAqui, yaSeMira } from './loNuevo.ts';
import { HojaDeRechazarElPedido, HojaDelPedidoDeUber } from './LoDeUber.tsx';
import { cuandoEstaListo, HojaDelPedidoOnline } from './LoOnline.tsx';
import { lasTiendasDe } from './lasTiendas.ts';
import { BotonDeTusTiendas, HojaDeTusTiendas, hayAlgunaParada } from './TusTiendas.tsx';
import { HojaDeCancelarElPedidoDeGlovo, HojaDelPedidoDeGlovo } from './LoDeGlovo.tsx';

/** Lo que se queda a la vista lo que se acaba de hacer: «Ane, listo». */
const LO_QUE_DURA_LA_NOTICIA = 6_000;

/**
 * **Para llevar** (0181; claro y en orden desde la 0253, maqueta aprobada el 30-dic): lo que entra, lo que se
 * hace y lo que espera, en tres fases (`LasFases`). Cada pedido es un resguardo con su color y su número
 * (`ElResguardo`), y tocarlo abre su ventana (`LaVentanaDelPedido`): a dónde va, qué lleva, cómo paga,
 * «Cambiar los datos», «Reimprimir» y «Abrir la cuenta».
 *
 * Aquí está lo que se hace: dar por listo, cobrar, entregar, aceptar lo de Uber Eats (0183) y Glovo (0184),
 * y las tiendas. **Sin marcar nada** (0187): «Listo» y «Entregado» preguntan solo si la cocina tiene algo
 * sin tachar; las bebidas van con el pedido.
 *
 * **«Para llevar del local»** abre la venta con la hoja del cliente (`#/llevar/nuevo`). En el móvil va
 * arriba, junto al símbolo, para que los pedidos empiecen cuanto antes.
 */
export function ElTableroDeLlevar() {
  const lo = usarLoDeLlevar();
  const ejecutar = usarAcciones();
  const { yo, aparato, cliente } = usarSesion();
  const tresColumnas = usarMedia('(min-width: 1024px)');
  const [pestana, setPestana] = useState<Pestana>('curso');
  /** El pedido abierto en su ventana, y el que se está cambiando. */
  const [abierto, setAbierto] = useState<string | null>(null);
  const [cambiando, setCambiando] = useState<PedidoParaLlevar | null>(null);
  const [cobrando, setCobrando] = useState<PedidoParaLlevar | null>(null);
  const [haciendo, setHaciendo] = useState<string | null>(null);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);
  const [noticia, setNoticia] = useState<string | null>(null);
  /** «La cocina no lo ha marcado como listo» (0187): qué se iba a hacer, y la lista de platos. */
  const [confirmando, setConfirmando] = useState<{
    readonly p: PedidoParaLlevar;
    readonly que: 'listo' | 'entregar';
    readonly platos: readonly string[];
  } | null>(null);
  // Uber Eats (0183): el pedido abierto en su hoja, y el que se va a rechazar.
  const [viendo, setViendo] = useState<PedidoDeUberEnNuevos | null>(null);
  const [rechazando, setRechazando] = useState<PedidoDeUberEnNuevos | null>(null);
  // Glovo (0184): el pedido abierto en su hoja, y el que se va a cancelar.
  const [viendoGlovo, setViendoGlovo] = useState<PedidoDeGlovoEnNuevos | null>(null);
  const [cancelando, setCancelando] = useState<PedidoDeGlovoEnNuevos | null>(null);
  // La tienda online (0265): el pedido abierto en su hoja, y el que se va a rechazar.
  const [viendoOnline, setViendoOnline] = useState<PedidoOnlineEnNuevos | null>(null);
  const [rechazandoOnline, setRechazandoOnline] = useState<PedidoOnlineEnNuevos | null>(null);
  const [enTusTiendas, setEnTusTiendas] = useState(false);
  /** Lo del reparto que está abierto (0255): quién lo lleva, su dinero, anular lo que vuelve. */
  const [delReparto, setDelReparto] = useState<HojaDeLaCaja | null>(null);
  const datos = lo.data;
  const fases = usarLasFases(datos, lo.ahora, pestana, tresColumnas);
  // Con «Para llevar» delante, su número de arriba deja de avisar (0253).
  const avisaArriba = usarLoNuevo()?.sinVer.has('arriba') === true;
  useEffect(() => {
    if (avisaArriba) yaSeMira('arriba');
  }, [avisaArriba]);
  // Lo que se acaba de hacer se dice un momento, sin mover los pedidos de su sitio.
  useEffect(() => {
    if (noticia === null) return;
    const reloj = window.setTimeout(() => {
      setNoticia(null);
    }, LO_QUE_DURA_LA_NOTICIA);
    return () => {
      window.clearTimeout(reloj);
    };
  }, [noticia]);
  // Sin permiso para cobrar, «Cobrar» sale apagado, como en la mesa.
  const cobra = puedeEditar(yo.permisos, 'accion.cobrar');
  // Ajustes › Integraciones se tocan en la caja (0143).
  const aIntegraciones =
    aparato.funcion === 'caja' && puedeEditar(yo.permisos, 'accion.ajustes_del_tpv')
      ? () => {
          irA('ajustes/integraciones');
        }
      : null;
  const conTickets =
    puedeEditar(yo.permisos, 'accion.factura_de_un_ticket') ||
    puedeEditar(yo.permisos, 'accion.factura_a_mano');

  async function hacer(
    p: PedidoParaLlevar,
    nombre: string,
    dice: string,
    mas: Record<string, unknown> = {},
  ) {
    setHaciendo(p.cuentaId);
    setFallo(null);
    setNoticia(null);
    const hecho = await ejecutar(nombre, { cuenta_id: p.cuentaId, ...mas });
    setHaciendo(null);
    if (hecho.ok) setNoticia(dice);
    else setFallo(hecho.error);
  }

  /** La impresora de la tarjeta (0185, 7): dice lo que ha salido, que no siempre son los dos papeles. */
  async function reimprimir(p: PedidoParaLlevar) {
    setHaciendo(p.cuentaId);
    setFallo(null);
    setNoticia(null);
    const hecho = await ejecutar<LoReimpreso>('reimprimir_el_pedido', { cuenta_id: p.cuentaId });
    setHaciendo(null);
    if (hecho.ok) setNoticia(loQueSeHaReimpreso(p, hecho.datos));
    else setFallo(hecho.error);
  }

  /** «Pedido listo»: si la cocina tiene algo sin tachar, antes se pregunta (0187). */
  function darloPorListo(p: PedidoParaLlevar, confirmado: boolean) {
    const sinTachar = p.platos.filter((x) => x.sinTachar === true).map(elPlatoEnPalabras);
    if (!confirmado && sinTachar.length > 0) {
      setConfirmando({ p, que: 'listo', platos: sinTachar });
      return;
    }
    setConfirmando(null);
    void hacer(
      p,
      'listo_para_llevar',
      `${p.nombre === null ? 'El pedido' : elNombreDelPedido(p)}, listo.`,
    );
  }

  /**
   * **«Pedido entregado»** (0187): lo pagado sale por la puerta sin marcar nada. Si la cocina tiene
   * algo sin tachar, el servidor lo dice y se pregunta; confirmado, se quita de su pantalla.
   */
  async function entregar(p: PedidoParaLlevar, confirmado: boolean) {
    setHaciendo(p.cuentaId);
    setFallo(null);
    setNoticia(null);
    const hecho = await ejecutar('entregar_el_pedido', {
      cuenta_id: p.cuentaId,
      ...(confirmado ? { aunque_la_cocina_no_haya_acabado: true } : {}),
    });
    setHaciendo(null);
    if (hecho.ok) {
      setConfirmando(null);
      setNoticia(`${p.nombre === null ? 'El pedido' : elNombreDelPedido(p)}, entregado.`);
      return;
    }
    const sinTachar = confirmado ? null : loQueLaCocinaNoHaTachado(hecho.error);
    if (sinTachar !== null) setConfirmando({ p, que: 'entregar', platos: sinTachar });
    else {
      setConfirmando(null);
      setFallo(hecho.error);
    }
  }

  const nuevo = () => {
    irA('llevar/nuevo');
  };

  /** «Cambiar los datos» (0253): la calle, el teléfono, cómo paga o a qué hora. */
  async function cambiar(p: PedidoParaLlevar, cliente: ElClienteDelPedido) {
    setHaciendo(p.cuentaId);
    setFallo(null);
    setNoticia(null);
    const hecho = await ejecutar('cambiar_la_entrega', {
      cuenta_id: p.cuentaId,
      ...losDatosCambiados(
        elClienteDe(p),
        cliente,
        {
          preparacion: datos?.minutosDePreparacion ?? 15,
          reparto: datos?.minutosDeReparto ?? null,
        },
        lo.ahora,
      ),
    });
    setHaciendo(null);
    setCambiando(null);
    if (hecho.ok) setNoticia(`${cliente.nombre.trim()}: datos cambiados.`);
    else setFallo(hecho.error);
  }

  async function aceptar(pedido: PedidoDeUberEnNuevos) {
    setHaciendo(pedido.id);
    setFallo(null);
    setNoticia(null);
    const hecho = await ejecutar<{ cuentaId: string }>('aceptar_pedido_de_uber', {
      pedido_id: pedido.id,
    });
    setHaciendo(null);
    setViendo(null);
    if (hecho.ok) {
      aceptadoAqui(hecho.datos.cuentaId);
      setNoticia(`#${pedido.codigo} aceptado: ya está en cocina.`);
    } else setFallo(hecho.error);
  }

  async function rechazar(pedido: PedidoDeUberEnNuevos, motivo: MotivoDeRechazoDeUber) {
    setHaciendo(pedido.id);
    setFallo(null);
    setNoticia(null);
    const hecho = await ejecutar('rechazar_pedido_de_uber', { pedido_id: pedido.id, motivo });
    setHaciendo(null);
    setRechazando(null);
    setViendo(null);
    if (hecho.ok) setNoticia(`#${pedido.codigo} rechazado: Uber se lo dice al cliente.`);
    else setFallo(hecho.error);
  }

  async function aceptarGlovo(pedido: PedidoDeGlovoEnNuevos) {
    setHaciendo(pedido.id);
    setFallo(null);
    setNoticia(null);
    const hecho = await ejecutar<{ cuentaId: string }>('aceptar_pedido_de_glovo', {
      pedido_id: pedido.id,
    });
    setHaciendo(null);
    setViendoGlovo(null);
    if (hecho.ok) {
      aceptadoAqui(hecho.datos.cuentaId);
      setNoticia(`#${pedido.codigo} aceptado: ya está en cocina.`);
    } else setFallo(hecho.error);
  }

  async function cancelarGlovo(pedido: PedidoDeGlovoEnNuevos, motivo: MotivoDeRechazoDeUber) {
    setHaciendo(pedido.id);
    setFallo(null);
    setNoticia(null);
    const hecho = await ejecutar('cancelar_pedido_de_glovo', { pedido_id: pedido.id, motivo });
    setHaciendo(null);
    setCancelando(null);
    setViendoGlovo(null);
    if (hecho.ok) setNoticia(`#${pedido.codigo} cancelado: Glovo se lo dice al cliente.`);
    else setFallo(hecho.error);
  }

  async function aceptarOnline(pedido: PedidoOnlineEnNuevos) {
    setHaciendo(pedido.id);
    setFallo(null);
    setNoticia(null);
    const hecho = await ejecutar<{ cuentaId: string }>('aceptar_pedido_online', { id: pedido.id });
    setHaciendo(null);
    setViendoOnline(null);
    if (hecho.ok) {
      aceptadoAqui(hecho.datos.cuentaId);
      setNoticia(`${pedido.nombre ?? 'El pedido'}, aceptado: ya está en cocina.`);
    } else setFallo(hecho.error);
  }

  async function rechazarOnline(pedido: PedidoOnlineEnNuevos, motivo: MotivoDeRechazoDeUber) {
    setHaciendo(pedido.id);
    setFallo(null);
    setNoticia(null);
    const hecho = await ejecutar('rechazar_pedido_online', { id: pedido.id, motivo });
    setHaciendo(null);
    setRechazandoOnline(null);
    setViendoOnline(null);
    if (hecho.ok) setNoticia(`${pedido.nombre ?? 'El pedido'}, rechazado: el cliente ya lo ve.`);
    else setFallo(hecho.error);
  }

  if (cobrando !== null) {
    return (
      <ElCobroDeLlevar
        cuentaId={cobrando.cuentaId}
        forma={laFormaDeEntrada(cobrando)}
        alVolver={() => {
          setCobrando(null);
        }}
        alAcabar={() => {
          setNoticia(`${cobrando.nombre ?? 'El pedido'}: cobrado y entregado.`);
          setCobrando(null);
        }}
        alDejarloEnLaCaja={() => {
          setNoticia(`${cobrando.nombre ?? 'El pedido'}: el efectivo, para la caja.`);
          setCobrando(null);
        }}
      />
    );
  }

  // ── El reparto del local (0255) ──
  const enLaCaja = aparato.funcion === 'caja';
  /** Una API de antes no sabe del reparto: todo sigue como estaba. */
  const conReparto = datos?.gente !== undefined;

  /** «Lo llevo yo»: el comandero pasa a ser el móvil del reparto, con ese pedido marcado. */
  async function loLlevoYo(elegidos: readonly string[]) {
    setAbierto(null);
    setFallo(null);
    setNoticia(null);
    setHaciendo(elegidos[0] ?? null);
    const error = await empezarOSeguir(cliente, yo, elegidos);
    setHaciendo(null);
    if (error !== null) setFallo(error);
  }

  async function darElCambio(g: { readonly salidaId: string; readonly nombre: string }) {
    setFallo(null);
    setNoticia(null);
    const hecho = await ejecutar<{ importe: number; cajonAbierto: boolean }>('dar_el_cambio', {
      salida_id: g.salidaId,
    });
    if (!hecho.ok) setFallo(hecho.error);
    else if (hecho.datos.importe > 0) {
      setNoticia(
        `${hecho.datos.cajonAbierto ? 'Cajón abierto: ' : ''}${eurosConSimbolo(hecho.datos.importe)} para ${g.nombre}.`,
      );
    }
  }

  const elNumeroDe = (p: PedidoParaLlevar) =>
    p.numero == null ? (p.nombre ?? 'El pedido') : `El ${String(p.numero)}`;
  const loDelReparto: LoDelReparto | null = !conReparto
    ? null
    : {
        llevar:
          datos.apuntaElReparto === true
            ? {
                yo: !enLaCaja,
                alPulsar: !cobra
                  ? null
                  : (p) => {
                      setAbierto(null);
                      if (enLaCaja) setDelReparto({ que: 'quien', p });
                      else void loLlevoYo([p.cuentaId]);
                    },
              }
            : null,
        alAnular:
          puedeEditar(yo.permisos, 'accion.devolver') &&
          puedeEditar(yo.permisos, 'accion.quitar_de_cocina')
            ? (p) => {
                setAbierto(null);
                setDelReparto({ que: 'anular', p });
              }
            : null,
        alReenviar: (p) => {
          setAbierto(null);
          void hacer(p, 'volver_a_enviarlo', `${elNumeroDe(p)}, otra vez para repartir.`);
        },
        alEntregado: (p) => {
          setAbierto(null);
          if (loQueCobra(p) > 0 && p.formaPrevista === null) {
            setDelReparto({ que: 'como_pago', p });
            return;
          }
          void hacer(p, 'entregar_en_la_puerta', `${elNumeroDe(p)}, entregado.`, {
            cobro_id: crypto.randomUUID(),
            forma: p.formaPrevista ?? 'efectivo',
          });
        },
        alQueLoLleveOtro: (p) => {
          setAbierto(null);
          setDelReparto({ que: 'quien', p });
        },
        alNoEstabaEntregado: (p) => {
          setAbierto(null);
          void hacer(p, 'deshacer_la_entrega', `${elNumeroDe(p)}, otra vez en reparto.`);
        },
      };
  const conLaGente: LoQueSeHaceConLaGente | null =
    enLaCaja && conReparto
      ? {
          alDarleElCambio: (g) => void darElCambio(g),
          alVerlo: (g) => {
            setDelReparto({ que: 'dinero', personaId: g.personaId });
          },
        }
      : null;
  const mio = enLaCaja ? undefined : datos?.gente?.find((g) => g.personaId === yo.personaId);

  const hacerConEl: LoQueSeHaceConEl = {
    reparto: loDelReparto,
    alAbrir: (p) => {
      setAbierto(p.cuentaId);
    },
    alListo: (p) => {
      setAbierto(null);
      darloPorListo(p, false);
    },
    alEntregar: (p) => {
      setAbierto(null);
      void entregar(p, false);
    },
    alRecoger: (p) => {
      setAbierto(null);
      if (p.plataforma === 'glovo') {
        void hacer(
          p,
          'salio_el_pedido_de_glovo',
          `#${p.codigo ?? ''}, ${p.glovo?.quienLoLleva === 'local' ? 'entregado' : 'recogido'}.`,
        );
      } else {
        void hacer(p, 'recogido_por_uber', `#${p.codigo ?? ''}, recogido por Uber.`);
      }
    },
    alMasTiempo: (p) => {
      void hacer(p, 'mas_tiempo_para_glovo', `#${p.codigo ?? ''}: cinco minutos más.`);
    },
    alCobrar: cobra
      ? (p) => {
          setAbierto(null);
          setCobrando(p);
        }
      : null,
  };
  const elAbierto =
    abierto === null
      ? undefined
      : [...(datos?.enMarcha ?? []), ...(datos?.listos ?? []), ...(datos?.porTraer ?? [])].find(
          (p) => p.cuentaId === abierto,
        );

  const cuerpo =
    datos === undefined ? (
      <div className="flex flex-1 items-center justify-center p-e5">
        {lo.isLoading ? (
          <Cargando que="lo de llevar" />
        ) : lo.error instanceof FalloDeLaSala ? (
          <ErrorEnCristiano error={lo.error.error} />
        ) : (
          <Aviso tono="mal" titulo="No llegamos a lo de llevar">
            Puede ser la conexión. Se vuelve a probar solo.
          </Aviso>
        )}
      </div>
    ) : (
      <LasFases
        lo={datos}
        fases={fases}
        ahora={lo.ahora}
        diferencia={lo.diferencia}
        tresColumnas={tresColumnas}
        pestana={pestana}
        haciendo={haciendo}
        conTickets={conTickets}
        hacer={hacerConEl}
        conLaGente={conLaGente}
        banda={
          mio === undefined ? null : <LoQueLlevoYo mio={mio} alSeguir={() => void loLlevoYo([])} />
        }
        aceptar={{
          alVerElNuevo: setViendo,
          alAceptar: (pedido) => void aceptar(pedido),
          alRechazar: setRechazando,
          alVerElDeGlovo: setViendoGlovo,
          alAceptarElDeGlovo: (pedido) => void aceptarGlovo(pedido),
          alCancelarElDeGlovo: setCancelando,
          alVerElOnline: setViendoOnline,
          alAceptarElOnline: (pedido) => void aceptarOnline(pedido),
          alRechazarElOnline: setRechazandoOnline,
          alAbrirLaCaja: enLaCaja
            ? () => {
                irA('caja/abrir');
              }
            : null,
        }}
      />
    );
  const uber = datos?.uber;
  const glovo = datos?.glovo;
  const tiendas = datos === undefined ? [] : lasTiendasDe(datos, lo.ahora);
  const conTiendas = tiendas.length > 0 && (pestana === 'nuevos' || hayAlgunaParada(tiendas));
  const sinConectar = [
    ...(uber?.tienda == null && uber?.abierto === true ? [LAS_PLATAFORMAS[0]] : []),
    ...(glovo?.tienda == null && glovo?.abierto === true ? [LAS_PLATAFORMAS[1]] : []),
  ];
  const elBotonDeLasTiendas = (
    <BotonDeTusTiendas
      tiendas={tiendas}
      ahora={lo.ahora}
      alAbrir={() => {
        setEnTusTiendas(true);
      }}
    />
  );
  const listoALas = laHoraDeListo(
    lo.ahora,
    datos?.minutosDePreparacion ?? 15,
    uber?.tienda ?? null,
  );

  return (
    <div className="fondo-con-luz flex h-pantalla flex-col text-texto">
      <LaBarraDeArriba sinTituloEnElMovil>
        {/* En el móvil, apuntar un pedido va arriba: debajo, solo las pestañas y los pedidos (0253). */}
        <button
          type="button"
          onClick={nuevo}
          aria-label="Para llevar del local"
          className="flex h-11 shrink-0 items-center gap-1 justify-center whitespace-nowrap rounded-[14px] pl-[10px] pr-[14px] letra-[15px] font-extrabold boton-naranja group-data-[sin-palabra]/barra:size-10 group-data-[sin-palabra]/barra:p-0 md:hidden"
        >
          <IconoAnadir size={19} aria-hidden />
          <span className="group-data-[sin-palabra]/barra:hidden">Pedido</span>
        </button>
      </LaBarraDeArriba>
      {/* Lo de arriba: el título, las plataformas y «Para llevar del local». */}
      <div className="mx-e3 mt-e3 flex min-h-[2.875rem] items-center gap-[10px] max-md:mt-e1 lg:flex-wrap">
        <h1 className="ml-1 mr-e2 whitespace-nowrap letra-[24px] font-extrabold tracking-[-0.01em] max-lg:hidden">
          Para llevar
        </h1>
        {tresColumnas ? (
          tiendas.length > 0 ? (
            elBotonDeLasTiendas
          ) : (
            <>
              <LasPlataformas
                alIr={aIntegraciones}
                uber={
                  uber?.tienda != null
                    ? 'conectada'
                    : uber?.abierto === true
                      ? 'sin_conectar'
                      : 'proximamente'
                }
                glovo={
                  glovo?.tienda != null
                    ? 'conectada'
                    : glovo?.abierto === true
                      ? 'sin_conectar'
                      : 'proximamente'
                }
              />
            </>
          )
        ) : (
          <LasPestanas fases={fases} ahora={lo.ahora} pestana={pestana} alCambiar={setPestana} />
        )}
        <span aria-hidden className="flex-1 max-lg:hidden" />
        <button
          type="button"
          onClick={nuevo}
          aria-label="Para llevar del local"
          className="flex min-h-[2.875rem] shrink-0 items-center justify-center gap-e2 whitespace-nowrap rounded-[14px] px-[18px] letra-[15px] font-extrabold boton-naranja max-md:hidden"
        >
          <IconoAnadir size={20} aria-hidden />
          <span className="max-lg:hidden">Para llevar del local</span>
          <span className="lg:hidden">Pedido</span>
        </button>
      </div>
      {/* En el móvil y la tablet de pie, las tiendas van en «Nuevos». Con una cerrada o con retraso, en
          todas: es fácil olvidarse de volver a abrirla. */}
      {!tresColumnas && datos !== undefined && conTiendas && (
        <div className="mx-e3 mt-e1 flex">{elBotonDeLasTiendas}</div>
      )}
      {fallo !== null && (
        <div className="mx-e3 mt-e3">
          <ErrorEnCristiano error={fallo} />
        </div>
      )}
      <div className="mx-e3 mb-e3 mt-e3 flex min-h-0 flex-1 flex-col max-md:mb-0 max-md:mt-e1">
        {cuerpo}
      </div>
      {noticia !== null && (
        <p
          role="status"
          className="fixed inset-x-e3 bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] z-40 mx-auto w-fit max-w-[calc(100%-24px)] rounded-[14px] border border-[var(--linea-vidrio-fuerte)] bg-[var(--menu-opaco)] px-e4 py-e3 text-center letra-[14.5px] font-bold text-bien shadow-s3 md:bottom-e4"
        >
          {noticia}
        </p>
      )}
      <LaBarraDeAbajo />
      {elAbierto !== undefined && cambiando === null && (
        <LaVentanaDelPedido
          p={elAbierto}
          enCurso={fases.listas?.enCurso.includes(elAbierto) === true}
          haciendo={haciendo === elAbierto.cuentaId}
          hacer={hacerConEl}
          conTickets={conTickets}
          alCambiar={
            datos?.cambiaLosDatos === true && (elAbierto.plataforma ?? null) === null
              ? () => {
                  setAbierto(null);
                  setCambiando(elAbierto);
                }
              : null
          }
          alReimprimir={
            datos?.reimprime === true
              ? () => {
                  setAbierto(null);
                  void reimprimir(elAbierto);
                }
              : null
          }
          alCerrar={() => {
            setAbierto(null);
          }}
        />
      )}
      {delReparto !== null && datos !== undefined && (
        <LasHojasDelReparto
          lo={datos}
          hoja={delReparto}
          alAbrir={setDelReparto}
          alCerrar={() => {
            setDelReparto(null);
          }}
          alDecir={(texto) => {
            setFallo(null);
            setNoticia(texto);
          }}
          alFallar={(error) => {
            setNoticia(null);
            setFallo(error);
          }}
        />
      )}
      {cambiando !== null && datos !== undefined && (
        <LaHojaDelCliente
          inicial={elClienteDe(cambiando)}
          minutos={{
            preparacion: datos.minutosDePreparacion,
            reparto: datos.minutosDeReparto ?? null,
          }}
          envio={{
            envioCentimos: datos.envioCentimos ?? null,
            pedidoMinimoCentimos: datos.pedidoMinimoCentimos ?? null,
          }}
          cambiar
          haciendo={haciendo === cambiando.cuentaId}
          alSeguir={(cliente) => void cambiar(cambiando, cliente)}
          alCerrar={() => {
            setCambiando(null);
          }}
        />
      )}
      {enTusTiendas && (
        <HojaDeTusTiendas
          tiendas={tiendas}
          ahora={lo.ahora}
          sinConectar={sinConectar}
          alConectar={aIntegraciones}
          alCerrar={() => {
            setEnTusTiendas(false);
          }}
        />
      )}
      {viendoOnline !== null && rechazandoOnline === null && datos !== undefined && (
        <HojaDelPedidoOnline
          p={viendoOnline}
          diferencia={lo.diferencia}
          listoALas={cuandoEstaListo(viendoOnline, datos, lo.ahora)}
          haciendo={haciendo === viendoOnline.id}
          alCerrar={() => {
            setViendoOnline(null);
          }}
          alRechazar={() => {
            setRechazandoOnline(viendoOnline);
          }}
          alAceptar={() => void aceptarOnline(viendoOnline)}
        />
      )}
      {rechazandoOnline !== null && (
        <HojaDeRechazarElPedido
          p={{ cliente: rechazandoOnline.nombre }}
          deUber={false}
          haciendo={haciendo === rechazandoOnline.id}
          alCerrar={() => {
            setRechazandoOnline(null);
          }}
          alRechazar={(motivo) => void rechazarOnline(rechazandoOnline, motivo)}
        />
      )}
      {viendo !== null && rechazando === null && (
        <HojaDelPedidoDeUber
          p={viendo}
          diferencia={lo.diferencia}
          listoALas={listoALas}
          haciendo={haciendo === viendo.id}
          alCerrar={() => {
            setViendo(null);
          }}
          alRechazar={() => {
            setRechazando(viendo);
          }}
          alAceptar={() => void aceptar(viendo)}
        />
      )}
      {viendoGlovo !== null && cancelando === null && (
        <HojaDelPedidoDeGlovo
          p={viendoGlovo}
          haciendo={haciendo === viendoGlovo.id}
          alCerrar={() => {
            setViendoGlovo(null);
          }}
          alCancelar={() => {
            setCancelando(viendoGlovo);
          }}
          alAceptar={() => void aceptarGlovo(viendoGlovo)}
        />
      )}
      {cancelando !== null && (
        <HojaDeCancelarElPedidoDeGlovo
          p={cancelando}
          haciendo={haciendo === cancelando.id}
          alCerrar={() => {
            setCancelando(null);
          }}
          alCancelar={(motivo) => void cancelarGlovo(cancelando, motivo)}
        />
      )}
      {rechazando !== null && (
        <HojaDeRechazarElPedido
          p={rechazando}
          haciendo={haciendo === rechazando.id}
          alCerrar={() => {
            setRechazando(null);
          }}
          alRechazar={(motivo) => void rechazar(rechazando, motivo)}
        />
      )}
      <LaCocinaNoHaAcabado
        platos={confirmando?.platos ?? []}
        boton={confirmando?.que === 'entregar' ? 'Sí, entregado' : 'Sí, pedido listo'}
        haciendo={confirmando !== null && haciendo === confirmando.p.cuentaId}
        alCerrar={() => {
          setConfirmando(null);
        }}
        alConfirmar={() => {
          if (confirmando === null) return;
          if (confirmando.que === 'entregar') void entregar(confirmando.p, true);
          else darloPorListo(confirmando.p, true);
        }}
      />
    </div>
  );
}

// ─── Los logos y las plataformas ────────────────────────────────────────────

/**
 * Las del tablero. **Just Eat no está** (Richi, 12-dic): exige su tablet para aceptar el pedido
 * ([lo investigado](../../../../docs/legal/lo-investigado.md), F5) y aquí no entra hasta que diga que
 * en España se trabaja sin ella. En Ajustes › Integraciones sigue en «Próximamente».
 */
const LAS_PLATAFORMAS = [
  { id: 'uber_eats', nombre: 'Uber Eats' },
  { id: 'glovo', nombre: 'Glovo' },
] as const;

type EstadoDeLaPlataforma = 'conectada' | 'sin_conectar' | 'proximamente';

/**
 * **Las plataformas, arriba** (maqueta): cada una con su estado. Conectada, sale aparte con su tienda
 * (Uber Eats, 0183; Glovo, 0184); sin conectar, lo dice en rojo; sin abrir en Estook, «Próximamente».
 * En la caja llevan a Ajustes › Integraciones.
 */
function LasPlataformas({
  alIr,
  uber,
  glovo,
}: {
  readonly alIr: (() => void) | null;
  readonly uber: EstadoDeLaPlataforma;
  readonly glovo: EstadoDeLaPlataforma;
}) {
  const estado = (id: PlataformaDeReparto): EstadoDeLaPlataforma =>
    id === 'uber_eats' ? uber : id === 'glovo' ? glovo : 'proximamente';
  return (
    <>
      {LAS_PLATAFORMAS.filter((pl) => estado(pl.id) !== 'conectada').map((pl) => {
        const sinConectar = estado(pl.id) === 'sin_conectar';
        const dentro = (
          <>
            <LogoDePlataforma id={pl.id} apagado />
            <span className="text-left leading-[1.1]">
              <span className="block letra-[14px] font-bold">{pl.nombre}</span>
              <small
                className={`block letra-[12px] font-semibold ${sinConectar ? 'text-mal' : 'text-texto-tenue'}`}
              >
                {sinConectar ? 'Sin conectar' : 'Próximamente'}
              </small>
            </span>
          </>
        );
        const clase =
          'vidrio inline-flex h-11 items-center gap-[9px] whitespace-nowrap rounded-[14px] pl-1 pr-e3';
        return alIr === null ? (
          <span key={pl.id} className={clase}>
            {dentro}
          </span>
        ) : (
          <button
            key={pl.id}
            type="button"
            onClick={alIr}
            title="Ajustes › Integraciones"
            className={clase}
          >
            {dentro}
          </button>
        );
      })}
    </>
  );
}

// ─── El cobro ───────────────────────────────────────────────────────────────

/** El cobro de siempre (0144), empezando por cómo dijo que pagaría. */
function ElCobroDeLlevar({
  cuentaId,
  forma,
  alVolver,
  alAcabar,
  alDejarloEnLaCaja,
}: {
  readonly cuentaId: string;
  readonly forma: FormaDePago;
  readonly alVolver: () => void;
  readonly alAcabar: () => void;
  readonly alDejarloEnLaCaja: () => void;
}) {
  const mesa = usarLaMesa(cuentaId, usarAlSegundo());
  const pendientes = usarLoQueEspera(cuentaId);
  return (
    <Cobrar
      mesa={mesa.data}
      pendientes={pendientes}
      sinMandarAqui={0}
      formaDeEntrada={forma}
      textoDeAcabar="Listo · entregado"
      alVolver={alVolver}
      alAcabar={alAcabar}
      alDejarloEnLaCaja={alDejarloEnLaCaja}
    />
  );
}

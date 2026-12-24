import { useState, type ReactNode } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { puedeEditar } from '@estook/permisos';
import { Aviso, Cargando, ErrorEnCristiano, usarMedia } from '@estook/ui';
import {
  IconoAnadir,
  IconoBien,
  IconoCajon,
  IconoEntrar,
  IconoFogon,
  IconoImprimir,
  IconoInicio,
  IconoMoto,
  IconoNota,
  IconoParaLlevar,
  IconoPersona,
  IconoReloj,
  type Icono,
} from '@estook/iconos';
import type { FormaDePago } from '@estook/dominio';
import { LaBarraDeArriba } from '../inicio/LaBarraDeArriba.tsx';
import { LaBarraDeAbajo } from '../inicio/LaBarraDeAbajo.tsx';
import { FalloDeLaSala, usarAcciones, usarAlSegundo, usarLaMesa } from '../ganchos/usarLaSala.ts';
import { usarLoDeLlevar } from '../ganchos/usarLoDeLlevar.ts';
import { Cobrar } from '../caja/Cobrar.tsx';
import { irA, irALaMesa } from '../navegar.ts';
import { losDeLaMesa } from '../envios/losEnvios.ts';
import { usarLosEnvios } from '../ganchos/usarLosEnvios.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import type {
  LoDeLlevar,
  PedidoDeGlovoEnNuevos,
  PedidoDeUberEnNuevos,
  PedidoParaLlevar,
} from '../datos/tipos.ts';
import type { MotivoDeRechazoDeUber } from '@estook/dominio';
import { euros, eurosConSimbolo, laHora } from '../logica/texto.ts';
import {
  comoSeLleva,
  cuandoPasaACocina,
  elPlatoEnPalabras,
  elNombreDelPedido,
  elTiempoDelPedido,
  laHoraDeListo,
  laFormaDeEntrada,
  lasColumnasDeLlevar,
  loQueLaCocinaNoHaTachado,
  loDeDebajo,
  loQueSeHaReimpreso,
  type LoReimpreso,
} from './logica.ts';
import { LaCocinaNoHaAcabado } from './LaCocinaNoHaAcabado.tsx';
import {
  HojaDeRechazarElPedido,
  HojaDelPedidoDeUber,
  LaTiendaDeUber,
  LogoDeUber,
  TarjetaCanceladaDeUber,
  TarjetaNuevaDeUber,
} from './LoDeUber.tsx';
import {
  ElCodigoDeGlovo,
  HojaDeCancelarElPedidoDeGlovo,
  HojaDelPedidoDeGlovo,
  LaTiendaDeGlovo,
  LogoDeGlovo,
  PagoEnLaRecogida,
  TarjetaCanceladaDeGlovo,
  TarjetaNuevaDeGlovo,
} from './LoDeGlovo.tsx';

/**
 * **Para llevar** (M29 · 1 · 1, decisión 0181; maqueta aprobada el 11-dic): un tablero de tres columnas,
 * como las cocinas que trabajan con plataformas.
 *
 *   Nuevos     lo que entra de las plataformas (Uber Eats, 0183; Glovo, 0184) y, abajo, lo programado,
 *              que pasa solo a cocina el tiempo de preparación antes de su hora
 *   En curso   por hora de salida, con lo que queda: **ámbar** cuando queda poco y **rojo** si se pasa;
 *              «Pedido listo» lo saca de la cocina y lo pasa a Acabados
 *   Acabados   «Por recoger» (con «Cobrar», «Pedido entregado» o «Pedido recogido») y «Entregados», lo
 *              que ya salió hoy
 *
 * **Los textos dicen qué es** (Richi, 12-dic, 0184): «Pedido listo», «Pedido recogido», «Esperando al
 * repartidor», igual para las plataformas y para lo del local. El botón de cada tarjeta, **a lo ancho**:
 * así nada se sale en ningún ancho.
 *
 * **«Para llevar del local»** abre la venta con la hoja del cliente (`#/llevar/nuevo`). **Tocar un pedido
 * despliega su comanda ahí mismo** (Richi, 14-dic, 0187): lo que va en la bolsa, bebidas incluidas, sin
 * entrar en la cuenta; dentro, «Abrir la cuenta». En el móvil y la tablet de pie, las tres columnas en
 * pestañas.
 *
 * **La impresora de cada tarjeta** de En curso y de Acabados (0185, 7) vuelve a sacar la comanda y el
 * ticket, en copia: se atascó el papel, se manchó o el repartidor pide otro.
 *
 * **Sin marcar nada** (0187): «Pedido listo» y «Pedido entregado» preguntan solo si la cocina tiene algo
 * sin tachar («La cocina no lo ha marcado como listo»); las bebidas van con el pedido.
 */
export function ElTableroDeLlevar() {
  const lo = usarLoDeLlevar();
  const ejecutar = usarAcciones();
  const { yo, aparato } = usarSesion();
  const tresColumnas = usarMedia('(min-width: 1024px)');
  const [pestana, setPestana] = useState<'nuevos' | 'curso' | 'hechos'>('curso');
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

  async function hacer(p: PedidoParaLlevar, nombre: string, dice: string) {
    setHaciendo(p.cuentaId);
    setFallo(null);
    setNoticia(null);
    const hecho = await ejecutar(nombre, { cuenta_id: p.cuentaId });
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

  async function aceptar(pedido: PedidoDeUberEnNuevos) {
    setHaciendo(pedido.id);
    setFallo(null);
    setNoticia(null);
    const hecho = await ejecutar('aceptar_pedido_de_uber', { pedido_id: pedido.id });
    setHaciendo(null);
    setViendo(null);
    if (hecho.ok) setNoticia(`#${pedido.codigo} aceptado: ya está en cocina.`);
    else setFallo(hecho.error);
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
    const hecho = await ejecutar('aceptar_pedido_de_glovo', { pedido_id: pedido.id });
    setHaciendo(null);
    setViendoGlovo(null);
    if (hecho.ok) setNoticia(`#${pedido.codigo} aceptado: ya está en cocina.`);
    else setFallo(hecho.error);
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

  const datos = lo.data;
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
      <ElTablero
        lo={datos}
        ahora={lo.ahora}
        diferencia={lo.diferencia}
        tresColumnas={tresColumnas}
        pestana={pestana}
        haciendo={haciendo}
        conTickets={conTickets}
        alListo={(p) => {
          darloPorListo(p, false);
        }}
        alEntregar={(p) => {
          void entregar(p, false);
        }}
        alReimprimir={
          datos.reimprime === true
            ? (p) => {
                void reimprimir(p);
              }
            : null
        }
        alRecoger={(p) => {
          if (p.plataforma === 'glovo') {
            void hacer(
              p,
              'salio_el_pedido_de_glovo',
              `#${p.codigo ?? ''}, ${p.glovo?.quienLoLleva === 'local' ? 'entregado' : 'recogido'}.`,
            );
          } else {
            void hacer(p, 'recogido_por_uber', `#${p.codigo ?? ''}, recogido por Uber.`);
          }
        }}
        alMasTiempo={(p) => {
          void hacer(p, 'mas_tiempo_para_glovo', `#${p.codigo ?? ''}: cinco minutos más.`);
        }}
        alCobrar={cobra ? setCobrando : null}
        alVerElNuevo={setViendo}
        alAceptar={(pedido) => void aceptar(pedido)}
        alRechazar={setRechazando}
        alVerElDeGlovo={setViendoGlovo}
        alAceptarElDeGlovo={(pedido) => void aceptarGlovo(pedido)}
        alCancelarElDeGlovo={setCancelando}
      />
    );
  const uber = datos?.uber;
  const glovo = datos?.glovo;
  const listoALas = laHoraDeListo(
    lo.ahora,
    datos?.minutosDePreparacion ?? 15,
    uber?.tienda ?? null,
  );

  return (
    <div className="fondo-con-luz flex h-pantalla flex-col text-texto">
      <LaBarraDeArriba />
      {/* Lo de arriba: el título, las plataformas y «Para llevar del local». */}
      <div className="mx-e3 mt-e3 flex min-h-[3rem] flex-wrap items-center gap-[10px]">
        <h1 className="ml-1 mr-e2 whitespace-nowrap letra-[24px] font-extrabold tracking-[-0.01em] max-md:hidden">
          Para llevar
        </h1>
        {tresColumnas ? (
          <>
            {uber?.tienda != null && datos !== undefined && (
              <LaTiendaDeUber
                tienda={uber.tienda}
                ahora={lo.ahora}
                minutos={datos.minutosDePreparacion}
                alFallar={setFallo}
              />
            )}
            {glovo?.tienda != null && (
              <LaTiendaDeGlovo tienda={glovo.tienda} ahora={lo.ahora} alFallar={setFallo} />
            )}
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
        ) : (
          <LasPestanas
            pestana={pestana}
            lo={datos}
            ahora={lo.ahora}
            alCambiar={(nueva) => {
              setPestana(nueva);
            }}
          />
        )}
        <span aria-hidden className="flex-1 max-md:hidden" />
        <button
          type="button"
          onClick={nuevo}
          aria-label="Para llevar del local"
          className="flex min-h-[2.875rem] shrink-0 items-center justify-center gap-e2 whitespace-nowrap rounded-[14px] px-[18px] letra-[15px] font-extrabold boton-naranja max-md:size-[2.875rem] max-md:px-0"
        >
          <IconoAnadir size={20} aria-hidden />
          <span className="max-md:sr-only">Para llevar del local</span>
        </button>
      </div>
      {/* En el móvil y la tablet de pie, la tienda de Uber va debajo de las pestañas. */}
      {!tresColumnas && datos !== undefined && (uber?.tienda != null || glovo?.tienda != null) && (
        <div className="mx-e3 mt-e2 flex flex-wrap gap-e2">
          {uber?.tienda != null && (
            <LaTiendaDeUber
              tienda={uber.tienda}
              ahora={lo.ahora}
              minutos={datos.minutosDePreparacion}
              alFallar={setFallo}
            />
          )}
          {glovo?.tienda != null && (
            <LaTiendaDeGlovo tienda={glovo.tienda} ahora={lo.ahora} alFallar={setFallo} />
          )}
        </div>
      )}
      {fallo !== null && (
        <div className="mx-e3 mt-e3">
          <ErrorEnCristiano error={fallo} />
        </div>
      )}
      {noticia !== null && (
        <p
          role="status"
          className="mx-e3 mt-e3 rounded-[12px] bg-bien-suave px-e3 py-e2 letra-[14px] font-bold text-bien"
        >
          {noticia}
        </p>
      )}
      <div className="mx-e3 mb-e3 mt-e3 flex min-h-0 flex-1 flex-col">{cuerpo}</div>
      <LaBarraDeAbajo />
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

// ─── El tablero ─────────────────────────────────────────────────────────────

function ElTablero({
  lo,
  ahora,
  diferencia,
  tresColumnas,
  pestana,
  haciendo,
  conTickets,
  alReimprimir,
  alListo,
  alEntregar,
  alRecoger,
  alMasTiempo,
  alCobrar,
  alVerElNuevo,
  alAceptar,
  alRechazar,
  alVerElDeGlovo,
  alAceptarElDeGlovo,
  alCancelarElDeGlovo,
}: {
  readonly lo: LoDeLlevar;
  readonly ahora: number;
  /** Lo que se adelanta el servidor, para la cuenta atrás de Uber, que cuenta segundos. */
  readonly diferencia: number;
  readonly tresColumnas: boolean;
  readonly pestana: 'nuevos' | 'curso' | 'hechos';
  readonly haciendo: string | null;
  readonly conTickets: boolean;
  /** La impresora de cada tarjeta (0185, 7). Nulo: una API de antes no sabe. */
  readonly alReimprimir: ((p: PedidoParaLlevar) => void) | null;
  readonly alListo: (p: PedidoParaLlevar) => void;
  readonly alEntregar: (p: PedidoParaLlevar) => void;
  readonly alRecoger: (p: PedidoParaLlevar) => void;
  readonly alMasTiempo: (p: PedidoParaLlevar) => void;
  readonly alCobrar: ((p: PedidoParaLlevar) => void) | null;
  readonly alVerElNuevo: (p: PedidoDeUberEnNuevos) => void;
  readonly alAceptar: (p: PedidoDeUberEnNuevos) => void;
  readonly alRechazar: (p: PedidoDeUberEnNuevos) => void;
  readonly alVerElDeGlovo: (p: PedidoDeGlovoEnNuevos) => void;
  readonly alAceptarElDeGlovo: (p: PedidoDeGlovoEnNuevos) => void;
  readonly alCancelarElDeGlovo: (p: PedidoDeGlovoEnNuevos) => void;
}) {
  const { programados, enCurso, esperan } = lasColumnasDeLlevar(lo, ahora);
  const elDeReimprimir = (p: PedidoParaLlevar) =>
    alReimprimir === null
      ? null
      : () => {
          alReimprimir(p);
        };
  const uber = lo.uber;
  const listoALas = laHoraDeListo(ahora, lo.minutosDePreparacion, uber?.tienda ?? null);
  const conUber = uber?.tienda != null;
  const glovo = lo.glovo;
  const conGlovo = glovo?.tienda != null;
  const porAceptar = (conUber ? uber.nuevos.length : 0) + (conGlovo ? glovo.nuevos.length : 0);
  const conectadas = [conUber ? 'Uber Eats' : null, conGlovo ? 'Glovo' : null].filter(
    (x) => x !== null,
  );

  const nuevos = (
    <>
      {conGlovo &&
        glovo.nuevos.map((pedido) => (
          <TarjetaNuevaDeGlovo
            key={pedido.id}
            p={pedido}
            haciendo={haciendo === pedido.id}
            alAbrir={() => {
              alVerElDeGlovo(pedido);
            }}
            alCancelar={() => {
              alCancelarElDeGlovo(pedido);
            }}
            alAceptar={() => {
              alAceptarElDeGlovo(pedido);
            }}
          />
        ))}
      {conGlovo &&
        glovo.cancelados.map((pedido) => <TarjetaCanceladaDeGlovo key={pedido.id} p={pedido} />)}
      {conUber ? (
        <>
          {uber.nuevos.map((pedido) => (
            <TarjetaNuevaDeUber
              key={pedido.id}
              p={pedido}
              diferencia={diferencia}
              listoALas={listoALas}
              haciendo={haciendo === pedido.id}
              alAbrir={() => {
                alVerElNuevo(pedido);
              }}
              alRechazar={() => {
                alRechazar(pedido);
              }}
              alAceptar={() => {
                alAceptar(pedido);
              }}
            />
          ))}
          {uber.cancelados.map((pedido) => (
            <TarjetaCanceladaDeUber key={pedido.id} p={pedido} />
          ))}
        </>
      ) : null}
      {/* **Nuevos, para los pedidos** (Richi, 13-dic, 0186): sin la tarjeta de «Conectar». Arriba ya
          están Uber Eats y Glovo «Sin conectar», que llevan a Ajustes; en la tablet de pie y el móvil,
          donde no caben, lo dice una línea. */}
      {porAceptar === 0 &&
        (uber?.cancelados.length ?? 0) + (glovo?.cancelados.length ?? 0) === 0 && (
          <Vacio>
            {conectadas.length > 0
              ? `Nada por aceptar. Los pedidos de ${conectadas.join(' y ')} suenan aquí al entrar.`
              : tresColumnas
                ? 'Nada por aceptar.'
                : 'Nada por aceptar. Uber Eats y Glovo se conectan en Ajustes › Integraciones.'}
          </Vacio>
        )}
      {programados.length > 0 && (
        <>
          <Subtitulo icono={IconoReloj}>Programados</Subtitulo>
          {programados.map((p) => (
            <TarjetaProgramada key={p.cuentaId} p={p} minutos={lo.minutosDePreparacion} />
          ))}
        </>
      )}
    </>
  );
  const curso =
    enCurso.length === 0 ? (
      <Vacio>Nada en marcha. Lo que mandes a cocina sale aquí, por su hora.</Vacio>
    ) : (
      enCurso.map((p) => (
        <TarjetaEnCurso
          key={p.cuentaId}
          p={p}
          ahora={ahora}
          ambar={lo.minutosDelAmbar}
          haciendo={haciendo === p.cuentaId}
          alReimprimir={elDeReimprimir(p)}
          alListo={() => {
            alListo(p);
          }}
          alMasTiempo={() => {
            alMasTiempo(p);
          }}
        />
      ))
    );
  const hechos = (
    <>
      <Subtitulo icono={IconoMoto}>Por recoger</Subtitulo>
      {esperan.length === 0 ? (
        <Vacio>Nada por recoger.</Vacio>
      ) : (
        esperan.map((p) => (
          <TarjetaQueEspera
            key={p.cuentaId}
            p={p}
            haciendo={haciendo === p.cuentaId}
            alReimprimir={elDeReimprimir(p)}
            alEntregar={() => {
              alEntregar(p);
            }}
            alRecoger={() => {
              alRecoger(p);
            }}
            alCobrar={
              alCobrar === null
                ? null
                : () => {
                    alCobrar(p);
                  }
            }
          />
        ))
      )}
      {lo.salieron.length > 0 && (
        <>
          <Subtitulo icono={IconoBien}>Entregados</Subtitulo>
          <ul className="flex flex-col gap-[6px]">
            {lo.salieron.map((s) => (
              <li
                key={s.cuentaId}
                className="relieve flex items-center gap-[10px] rounded-[14px] px-[10px] py-[9px] letra-[14px] font-semibold text-texto-suave"
              >
                {s.plataforma === 'uber_eats' ? (
                  <LogoDeUber tam={26} />
                ) : s.plataforma === 'glovo' ? (
                  <LogoDeGlovo tam={26} />
                ) : (
                  <LogoDeLlevar como={s.como} mini />
                )}
                <span className="min-w-0 flex-1 truncate">
                  <b className="font-bold text-texto">{s.nombre ?? 'Sin nombre'}</b>
                  {(s.plataforma ?? null) === null && <> · {comoSeLleva(s).toLowerCase()}</>}
                </span>
                <span className="tabular-nums">{laHora(s.salioEn)}</span>
                <IconoBien size={18} aria-hidden className="text-bien" />
              </li>
            ))}
          </ul>
          {lo.salieronHoy > lo.salieron.length && conTickets && (
            <button
              type="button"
              onClick={() => {
                irA('facturas');
              }}
              className="self-center rounded-[10px] px-e3 py-e2 letra-[13.5px] font-bold text-[var(--naranja-letra)]"
            >
              Ver los {lo.salieronHoy} de hoy
            </button>
          )}
        </>
      )}
    </>
  );

  if (!tresColumnas) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-[10px] overflow-y-auto pb-e2">
        {pestana === 'nuevos' ? nuevos : pestana === 'curso' ? curso : hechos}
      </div>
    );
  }

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[1.08fr_1fr_0.92fr] gap-e3">
      <Columna
        titulo="Nuevos"
        icono={IconoEntrar}
        color="text-mal"
        cuantos={conUber || conGlovo ? porAceptar : null}
        late
        debajo={
          conGlovo ? 'Aceptar o cancelar' : conUber ? 'Aceptar o rechazar' : 'De las plataformas'
        }
      >
        {nuevos}
      </Columna>
      <Columna
        titulo="En curso"
        icono={IconoFogon}
        color="text-naranja"
        cuantos={enCurso.length}
        debajo="Por hora de salida"
      >
        {curso}
      </Columna>
      <Columna
        titulo="Acabados"
        icono={IconoBien}
        color="text-bien"
        cuantos={esperan.length}
        debajo={`Hoy, ${String(lo.salieronHoy)}`}
      >
        {hechos}
      </Columna>
    </div>
  );
}

function Columna({
  titulo,
  icono: Dibujo,
  color,
  cuantos,
  late = false,
  debajo,
  children,
}: {
  readonly titulo: string;
  readonly icono: Icono;
  readonly color: string;
  readonly cuantos: number | null;
  /** Lo nuevo por aceptar: el número, en rojo y latiendo. */
  readonly late?: boolean;
  readonly debajo: string;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-label={titulo}
      className="vidrio flex min-h-0 flex-col overflow-hidden rounded-[22px]"
    >
      <h2 className="flex items-center gap-[10px] px-e4 pb-[10px] pt-[14px] letra-[16px] font-extrabold">
        <Dibujo size={22} aria-hidden className={color} />
        <span className="flex flex-1 items-center gap-[10px]">
          {titulo}
          {cuantos !== null && cuantos > 0 && <Cuantos n={cuantos} late={late} />}
        </span>
        <small className="letra-[13px] font-semibold text-texto-tenue">{debajo}</small>
      </h2>
      <div className="flex min-h-0 flex-1 flex-col gap-[10px] overflow-y-auto px-e3 pb-[14px] pt-[2px]">
        {children}
      </div>
    </section>
  );
}

function Cuantos({ n, late = false }: { readonly n: number; readonly late?: boolean }) {
  return (
    <span
      className={`${late ? 'cuenta-que-late ' : ''}inline-grid h-[21px] min-w-[21px] place-items-center rounded-redondo bg-[var(--relieve-fuerte)] px-[6px] letra-[12px] font-extrabold text-texto`}
    >
      {n}
    </span>
  );
}

function Subtitulo({
  icono: Dibujo,
  children,
}: {
  readonly icono: Icono;
  readonly children: string;
}) {
  return (
    <h3 className="mx-1 mt-[6px] flex items-center gap-e2 letra-[13px] font-bold text-texto-tenue">
      <Dibujo size={16} aria-hidden />
      {children}
    </h3>
  );
}

function Vacio({ children }: { readonly children: string }) {
  return (
    <p className="mx-1 rounded-[14px] px-e2 py-e3 letra-[13.5px] text-texto-tenue">{children}</p>
  );
}

// ─── Las tarjetas ───────────────────────────────────────────────────────────

/** La cabecera de cada tarjeta: el logo, quién y lo de debajo, y lo de la derecha. */
function Cabecera({
  p,
  debajo,
  derecha,
}: {
  readonly p: PedidoParaLlevar;
  readonly debajo: string;
  readonly derecha?: ReactNode;
}) {
  // Recién mandado (0215): hasta que Estook contesta, la cocina aún no lo tiene.
  const enviando = losDeLaMesa(p.cuentaId, usarLosEnvios()).length > 0;
  return (
    <div className="relative flex items-center gap-[10px]">
      {p.plataforma === 'uber_eats' ? (
        <LogoDeUber tam={38} />
      ) : p.plataforma === 'glovo' ? (
        <LogoDeGlovo tam={38} />
      ) : (
        <LogoDeLlevar como={p.como} />
      )}
      <div className="min-w-0 flex-1 leading-[1.2]">
        <b className="block truncate letra-[16px] font-extrabold">{elNombreDelPedido(p)}</b>
        <small className="mt-[2px] block truncate letra-[12.5px] font-semibold text-texto-tenue">
          {enviando ? `Enviando · ${debajo}` : debajo}
        </small>
      </div>
      {derecha}
    </div>
  );
}

function LasLineas({ p }: { readonly p: PedidoParaLlevar }) {
  return (
    <ul className="relative flex flex-col gap-[5px] letra-[14.5px] font-semibold">
      {p.platos.map((plato, i) => (
        <li key={`${plato.nombre}-${String(i)}`} className="flex items-baseline gap-[9px]">
          <i className="inline-grid h-[22px] min-w-[26px] place-items-center rounded-[7px] bg-[var(--relieve-fuerte)] px-[6px] letra-[13px] font-extrabold not-italic">
            {plato.cantidad}
          </i>
          <span className="min-w-0">
            {plato.nombre}
            {(plato.opciones.length > 0 || plato.nota !== null) && (
              <small className="block letra-[12.5px] font-bold text-atencion">
                {[
                  ...plato.opciones,
                  // La de una plataforma ya viene montada (lo elegido, «la nota» y la alergia, 0183
                  // y 0184): tal cual.
                  ...(plato.nota === null
                    ? []
                    : [(p.plataforma ?? null) !== null ? plato.nota : `«${plato.nota}»`]),
                ].join(' · ')}
              </small>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Un chip pequeño: el reloj con lo que queda, «Para las 22:30», «con 20 €». */
function Chip({
  icono: Dibujo,
  clase,
  seMueve = false,
  children,
}: {
  readonly icono: Icono;
  readonly clase: string;
  /** La moto o la persona que espera, que se mueve un poco. */
  readonly seMueve?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex h-[30px] shrink-0 items-center gap-[5px] whitespace-nowrap rounded-[10px] px-[10px] letra-[13.5px] font-extrabold ${clase}`}
    >
      <Dibujo size={16} aria-hidden className={seMueve ? 'moto-que-espera' : undefined} />
      {children}
    </span>
  );
}

/**
 * **Tocar la tarjeta despliega su comanda** (Richi, 14-dic, 0187): lo que va en la bolsa, bebidas
 * incluidas, ahí mismo, sin entrar en la cuenta; y debajo, «Abrir la cuenta». Los botones de dentro no
 * la despliegan. Donde la tarjeta ya enseña sus platos (En curso), solo sale «Abrir la cuenta».
 */
function Tarjeta({
  p,
  clase,
  conLasLineas = false,
  children,
}: {
  readonly p: PedidoParaLlevar;
  readonly clase: string;
  /** La tarjeta ya enseña sus platos: al desplegarla no se repiten. */
  readonly conLasLineas?: boolean;
  readonly children: ReactNode;
}) {
  const [abierta, setAbierta] = useState(false);
  return (
    <article
      aria-label={p.nombre === null ? 'Pedido para llevar' : elNombreDelPedido(p)}
      aria-expanded={abierta}
      onClick={() => {
        setAbierta(!abierta);
      }}
      className={`pedido-de-llevar flex cursor-pointer flex-col gap-[10px] rounded-[18px] p-[12px] ${p.plataforma === 'uber_eats' ? 'de-uber' : p.plataforma === 'glovo' ? 'de-glovo' : ''} ${clase}`}
    >
      {children}
      {abierta && (
        <div className="relative flex flex-col gap-e2 border-t border-[var(--linea-vidrio)] pt-[10px]">
          {!conLasLineas && <LasLineas p={p} />}
          <button
            type="button"
            onClick={sinAbrir(() => {
              irALaMesa(p.cuentaId);
            })}
            className="inline-flex h-10 items-center justify-center gap-[6px] self-start rounded-[12px] px-[6px] letra-[13.5px] font-bold text-texto-suave underline underline-offset-4"
          >
            <IconoEntrar size={16} aria-hidden />
            Abrir la cuenta
          </button>
        </div>
      )}
    </article>
  );
}

function sinAbrir(hacer: () => void) {
  return (evento: { stopPropagation: () => void }) => {
    evento.stopPropagation();
    hacer();
  };
}

function LaNota({ p }: { readonly p: PedidoParaLlevar }) {
  if (p.nota === null && p.piso === null) return null;
  return (
    <p className="relative flex items-center gap-e2 rounded-[11px] bg-info-suave px-[10px] py-[7px] letra-[13px] font-bold text-info">
      <IconoNota size={16} aria-hidden className="shrink-0" />
      <span className="min-w-0">
        {[p.piso, p.nota === null ? null : `«${p.nota}»`].filter((x) => x !== null).join(' · ')}
      </span>
    </p>
  );
}

/** «Pedido listo», a lo ancho: el botón de cada tarjeta, como en la maqueta (0184). */
const BOTON_A_LO_ANCHO =
  'inline-flex h-11 w-full items-center justify-center gap-[6px] whitespace-nowrap rounded-[12px] px-[14px] letra-[14.5px] font-extrabold disabled:opacity-60';
const EN_VERDE =
  'border border-[color-mix(in_srgb,var(--color-bien)_30%,transparent)] bg-bien-suave text-bien';

/**
 * **La fila de abajo de la tarjeta** (0185, 7; maqueta del 13-dic): la impresora, cuadrada, a la izquierda
 * de «Pedido listo» o «Pedido recogido», y el botón en todo lo que queda.
 */
function ConLaImpresora({
  haciendo,
  alReimprimir,
  children,
}: {
  readonly haciendo: boolean;
  /** Nulo: la API todavía no sabe (una de antes), y el botón no sale. */
  readonly alReimprimir: (() => void) | null;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-e2">
      {alReimprimir !== null && (
        <button
          type="button"
          disabled={haciendo}
          onClick={sinAbrir(alReimprimir)}
          title="Reimprimir"
          aria-label="Reimprimir"
          className="relieve grid size-11 shrink-0 place-items-center rounded-[12px] text-texto-suave disabled:opacity-60"
        >
          <IconoImprimir size={18} aria-hidden />
        </button>
      )}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Del pedido de Glovo, sus chips: «Pago en la recogida» (lo paga su repartidor). */
function LoQuePagaElRepartidor({ p }: { readonly p: PedidoParaLlevar }) {
  if (p.glovo?.pagaElRepartidor !== true) return null;
  return (
    <div className="relative flex flex-wrap gap-[6px]">
      <PagoEnLaRecogida />
    </div>
  );
}

function TarjetaEnCurso({
  p,
  ahora,
  ambar,
  haciendo,
  alReimprimir,
  alListo,
  alMasTiempo,
}: {
  readonly p: PedidoParaLlevar;
  readonly ahora: number;
  readonly ambar: number;
  readonly haciendo: boolean;
  readonly alReimprimir: (() => void) | null;
  readonly alListo: () => void;
  readonly alMasTiempo: () => void;
}) {
  const tiempo = elTiempoDelPedido(p, ahora, ambar);
  const clase = tiempo.color === 'rojo' ? 'en-rojo' : tiempo.color === 'ambar' ? 'en-ambar' : '';
  const chip =
    tiempo.color === 'rojo'
      ? 'bg-[#d93a2b] text-white'
      : tiempo.color === 'ambar'
        ? 'bg-[#e8920c] text-[#1d1300]'
        : 'bg-[var(--relieve-fuerte)]';
  const glovo = p.glovo ?? null;
  return (
    <Tarjeta p={p} clase={clase} conLasLineas>
      <Cabecera
        p={p}
        debajo={loDeDebajo(p, false)}
        derecha={
          <Chip icono={IconoReloj} clase={chip}>
            {tiempo.quedan}
          </Chip>
        }
      />
      <LasLineas p={p} />
      {p.como === 'domicilio' && <LaNota p={p} />}
      <LoQuePagaElRepartidor p={p} />
      <div className="relative flex flex-col gap-e2">
        <div className="flex min-w-0 items-center gap-e2">
          {glovo !== null && <ElCodigoDeGlovo codigo={glovo.codigoDeRecogida} tam="peq" />}
          <span className="min-w-0 flex-1 truncate letra-[13px] font-semibold text-texto-suave">
            {glovo !== null && glovo.quienLoLleva !== 'local' ? 'Recogida' : tiempo.sale}{' '}
            <b className="text-texto">{tiempo.hora}</b>
          </span>
          {p.pagaCon !== null && (
            <Chip icono={IconoCajon} clase="bg-[var(--relieve-fuerte)] text-texto-suave">
              <b className="text-texto">con {euros(p.pagaCon).replace(/,00$/, '')} €</b>
            </Chip>
          )}
          {glovo?.masTiempo === true && (
            <button
              type="button"
              disabled={haciendo}
              onClick={sinAbrir(alMasTiempo)}
              title="Pedir 5 minutos más a Glovo"
              aria-label="Pedir 5 minutos más a Glovo"
              className="inline-flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-[12px] bg-[var(--relieve-fuerte)] px-[11px] letra-[13.5px] font-extrabold disabled:opacity-60"
            >
              <IconoAnadir size={16} aria-hidden />5
            </button>
          )}
        </div>
        <ConLaImpresora haciendo={haciendo} alReimprimir={alReimprimir}>
          <button
            type="button"
            disabled={haciendo}
            onClick={sinAbrir(alListo)}
            className={`${BOTON_A_LO_ANCHO} ${EN_VERDE}`}
          >
            <IconoBien size={18} aria-hidden />
            Pedido listo
          </button>
        </ConLaImpresora>
      </div>
    </Tarjeta>
  );
}

function TarjetaProgramada({
  p,
  minutos,
}: {
  readonly p: PedidoParaLlevar;
  readonly minutos: number;
}) {
  return (
    <Tarjeta p={p} clase="programado gap-e2">
      <Cabecera
        p={p}
        debajo={loDeDebajo(p, true)}
        derecha={
          <Chip icono={IconoReloj} clase="bg-info-suave text-info">
            Para las {laHora(p.paraLas ?? p.saleALas)}
          </Chip>
        }
      />
      <p className="letra-[13px] font-semibold text-texto-suave">
        Pasa sola a cocina a las <b className="text-texto">{cuandoPasaACocina(p, minutos)}</b>
      </p>
    </Tarjeta>
  );
}

function TarjetaQueEspera({
  p,
  haciendo,
  alReimprimir,
  alEntregar,
  alRecoger,
  alCobrar,
}: {
  readonly p: PedidoParaLlevar;
  readonly haciendo: boolean;
  readonly alReimprimir: (() => void) | null;
  readonly alEntregar: () => void;
  readonly alRecoger: () => void;
  readonly alCobrar: (() => void) | null;
}) {
  const glovo = p.glovo ?? null;
  if (p.plataforma === 'uber_eats' || glovo !== null) {
    // Lo pagó el cliente en la plataforma: espera a quien lo recoge, y «Pedido recogido» lo saca de
    // aquí (0183). Con Glovo sale solo cuando Glovo avisa; el botón se queda por si no avisa (0184).
    const quien = glovo?.quienLoLleva ?? 'glovo';
    return (
      <Tarjeta p={p} clase="">
        <Cabecera
          p={p}
          debajo={loDeDebajo(p, false)}
          derecha={glovo === null ? undefined : <ElCodigoDeGlovo codigo={glovo.codigoDeRecogida} />}
        />
        <div className="relative flex flex-col gap-e2">
          <div className="flex flex-wrap gap-[6px]">
            <Chip
              icono={quien === 'cliente' ? IconoPersona : IconoMoto}
              clase="bg-info-suave text-info"
              seMueve
            >
              {quien === 'cliente'
                ? 'Esperando al cliente'
                : quien === 'local'
                  ? 'Listo para salir'
                  : 'Esperando al repartidor'}
            </Chip>
            {glovo?.pagaElRepartidor === true && <PagoEnLaRecogida />}
          </div>
          <ConLaImpresora haciendo={haciendo} alReimprimir={alReimprimir}>
            <button
              type="button"
              disabled={haciendo}
              onClick={sinAbrir(alRecoger)}
              className={`${BOTON_A_LO_ANCHO} ${EN_VERDE}`}
            >
              <IconoBien size={18} aria-hidden />
              {quien === 'local' ? 'Pedido entregado' : 'Pedido recogido'}
            </button>
          </ConLaImpresora>
        </div>
      </Tarjeta>
    );
  }
  const forma =
    p.formaPrevista === null
      ? null
      : { efectivo: 'Efectivo', tarjeta: 'Tarjeta', bizum: 'Bizum' }[p.formaPrevista];
  return (
    <Tarjeta p={p} clase="">
      <Cabecera
        p={p}
        debajo={[comoSeLleva(p), p.pagada ? 'Pagado' : forma].filter((x) => x !== null).join(' · ')}
        derecha={
          <span className="letra-[15px] font-extrabold tabular-nums">
            {eurosConSimbolo(p.pagada ? p.totalCentimos : p.pendienteCentimos)}
          </span>
        }
      />
      <div className="relative flex flex-col gap-e2">
        <div className="flex flex-wrap gap-[6px]">
          <Chip
            icono={p.como === 'domicilio' ? IconoMoto : IconoPersona}
            clase="bg-info-suave text-info"
            seMueve
          >
            {p.como === 'domicilio' ? 'Listo para salir' : 'Esperando al cliente'}
          </Chip>
        </div>
        <ConLaImpresora haciendo={haciendo} alReimprimir={alReimprimir}>
          {p.pagada ? (
            <button
              type="button"
              disabled={haciendo}
              onClick={sinAbrir(alEntregar)}
              className={`${BOTON_A_LO_ANCHO} ${EN_VERDE}`}
            >
              <IconoBien size={18} aria-hidden />
              Pedido entregado
            </button>
          ) : (
            <button
              type="button"
              disabled={haciendo || alCobrar === null}
              title={alCobrar === null ? 'Sin permiso para cobrar' : undefined}
              onClick={sinAbrir(alCobrar ?? (() => undefined))}
              className={`${BOTON_A_LO_ANCHO} boton-naranja`}
            >
              Cobrar
            </button>
          )}
        </ConLaImpresora>
      </div>
    </Tarjeta>
  );
}

// ─── Los logos y las plataformas ────────────────────────────────────────────

/** Lo del local: la moto si se lleva, la bolsa si lo recogen (Richi, 11-dic). */
export function LogoDeLlevar({
  como,
  mini = false,
}: {
  readonly como: PedidoParaLlevar['como'];
  readonly mini?: boolean;
}) {
  const Dibujo = como === 'domicilio' ? IconoMoto : IconoParaLlevar;
  return (
    <span
      title={comoSeLleva({ como })}
      className={[
        'logo-del-local grid shrink-0 place-items-center shadow-[inset_0_0_0_1px_rgba(0,0,0,0.06)]',
        mini ? 'size-[26px] rounded-[8px]' : 'size-[38px] rounded-[11px]',
      ].join(' ')}
    >
      <Dibujo size={mini ? 15 : 21} aria-hidden strokeWidth={2.2} />
    </span>
  );
}

type Plataforma = 'uber_eats' | 'glovo' | 'just_eat';

/**
 * Las del tablero. **Just Eat no está** (Richi, 12-dic): exige su tablet para aceptar el pedido
 * ([lo investigado](../../../../docs/legal/lo-investigado.md), F5) y aquí no entra hasta que diga que
 * en España se trabaja sin ella. En Ajustes › Integraciones sigue en «Próximamente».
 */
const LAS_PLATAFORMAS: readonly { id: Plataforma; nombre: string }[] = [
  { id: 'uber_eats', nombre: 'Uber Eats' },
  { id: 'glovo', nombre: 'Glovo' },
];

/** El logo de cada plataforma, en sus colores. */
export function LogoDePlataforma({
  id,
  tam = 34,
  apagado = false,
}: {
  readonly id: Plataforma;
  readonly tam?: number;
  readonly apagado?: boolean;
}) {
  const base = `grid shrink-0 place-items-center content-center text-center font-extrabold leading-[0.95] tracking-[-0.03em] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.06)] ${apagado ? 'opacity-70 saturate-[0.55]' : ''}`;
  const estilo = { width: tam, height: tam, borderRadius: tam * 0.3 };
  if (id === 'uber_eats') {
    return (
      <span aria-hidden className={`logo-uber ${base}`} style={{ ...estilo, fontSize: tam * 0.3 }}>
        Uber<b>Eats</b>
      </span>
    );
  }
  if (id === 'glovo') {
    return (
      <span
        aria-hidden
        className={`logo-glovo ${base}`}
        style={{ ...estilo, fontSize: tam * 0.33 }}
      >
        glovo
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className={`logo-just-eat ${base}`}
      style={{ ...estilo, fontSize: tam * 0.22 }}
    >
      <IconoInicio size={tam * 0.4} aria-hidden className="mb-[2px]" />
      Just Eat
    </span>
  );
}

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
  const estado = (id: Plataforma): EstadoDeLaPlataforma =>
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

/** Lo que espera a que lo acepten, de todas las plataformas. */
function losNuevos(lo: LoDeLlevar | undefined): number {
  return (lo?.uber?.nuevos.length ?? 0) + (lo?.glovo?.nuevos.length ?? 0);
}

/** En el móvil y la tablet de pie, las tres columnas en pestañas (maqueta). */
function LasPestanas({
  pestana,
  lo,
  ahora,
  alCambiar,
}: {
  readonly pestana: 'nuevos' | 'curso' | 'hechos';
  readonly lo: LoDeLlevar | undefined;
  readonly ahora: number;
  readonly alCambiar: (nueva: 'nuevos' | 'curso' | 'hechos') => void;
}) {
  const columnas = lo === undefined ? null : lasColumnasDeLlevar(lo, ahora);
  return (
    <div
      role="tablist"
      aria-label="Para llevar"
      className="vidrio grid min-w-0 flex-1 grid-cols-3 gap-[3px] rounded-[16px] p-1"
    >
      {(
        [
          ['nuevos', 'Nuevos', (columnas?.programados.length ?? 0) + losNuevos(lo)],
          ['curso', 'En curso', columnas?.enCurso.length ?? 0],
          ['hechos', 'Acabados', columnas?.esperan.length ?? 0],
        ] as const
      ).map(([id, texto, n]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={pestana === id}
          onClick={() => {
            alCambiar(id);
          }}
          className={[
            'inline-flex h-[42px] items-center justify-center gap-[6px] rounded-[12px] letra-[14px] font-bold',
            pestana === id ? 'vidrio-firme text-texto' : 'text-texto-suave',
          ].join(' ')}
        >
          {texto}
          {n > 0 && <Cuantos n={n} late={id === 'nuevos' && losNuevos(lo) > 0} />}
        </button>
      ))}
    </div>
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
  return (
    <Cobrar
      mesa={mesa.data}
      sinMandarAqui={0}
      formaDeEntrada={forma}
      textoDeAcabar="Listo · entregado"
      alVolver={alVolver}
      alAcabar={alAcabar}
      alDejarloEnLaCaja={alDejarloEnLaCaja}
    />
  );
}

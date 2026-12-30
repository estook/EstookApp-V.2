import { useState, type ReactNode } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { NOMBRE_DE_LA_FORMA_DE_PAGO, unJustificanteNuevo } from '@estook/dominio';
import { Cargando, ErrorEnCristiano } from '@estook/ui';
import { IconoCobrar, IconoDinero, IconoMovil } from '@estook/iconos';
import { usarSesion } from '../sesion/Sesion.tsx';
import { eurosConSimbolo } from '../logica/texto.ts';
import type { CobroPendienteEnLaMesa, LaMesa } from '../datos/tipos.ts';
import { idNuevo, usarLaCaja, usarRecargarLaCaja } from '../ganchos/usarLaCaja.ts';
import { apuntarQuienAbrioElCajon, mirarElCajonYa } from '../ganchos/usarElCajon.ts';
import { AbrirCaja, ErrorDeLaCaja } from './AbrirCaja.tsx';
import { usarElPlano } from '../ganchos/usarLaSala.ts';
import { irAlPlano } from '../navegar.ts';
import type { Cobrado } from './tipos.ts';
import { laCajaParaWindows } from '../datos/laCajaParaWindows.ts';
import { anadirALaCola, laCola, ponerElTicket, quitarDeLaCola } from '../sinInternet/laCola.ts';
import { leerLaMesa } from '../sinInternet/laCopia.ts';
import { dichoSinInternet, estamosSinInternet } from '../sinInternet/laConexion.ts';
import { cobrarPorLaCaja, elPinPorLaCaja, hayCaja } from '../sinInternet/laCaja.ts';
import {
  armarElCobro,
  laMesaConLoGuardado,
  lasLineasDelCobro,
} from '../sinInternet/cobrarSinInternet.ts';
import { LaVentanaDeCobrar } from './LaVentanaDeCobrar.tsx';
import {
  BotonDeCobrar,
  BotonSecundario,
  ConCuantoPaga,
  DebajoDelBoton,
  ElCambioEnGrande,
  ElPinDeQuienCobra,
  ElTotalDelCobro,
  ElVisto,
  EnElDatafono,
  QuienLoTrae,
  esDelPin,
  lasCuentasDelEfectivo,
  loQueApuntoElCamarero,
  type LoQueDaElCliente,
} from './LasPiezasDelCobro.tsx';
import { CargandoOFallo } from '../inicio/CargandoOFallo.tsx';

/**
 * **Cobrar en la caja el efectivo que trae un camarero** (0145; y desde la 0260, la misma ventana que
 * cualquier cobro): desde «Ahora», desde la mesa o desde la pantalla del PIN.
 *
 *   1 · **¿Con cuánto paga?**, ya puesto si el camarero lo apuntó en su móvil, con el cambio en grande.
 *   2 · **El PIN de quien cobra**, siempre, al final: abre el cajón y el cobro queda a su nombre, aunque
 *       la caja la tenga otro. Desde la pantalla del PIN ya se ha tecleado para esto, y no se repite.
 *   3 · **Cobrada**: el cambio y el ticket, que sale solo.
 *
 * **«Paga con tarjeta»** lo cambia de un toque: el mismo cobro resuelve lo que esperaba. **«Más opciones»**
 * lleva a la ventana entera (dividir, descuento…). **Con la caja cerrada, se abre aquí mismo** (14-nov).
 */
export function CobrarElPendiente({
  pendiente,
  cuentaId,
  titulo,
  conPin,
  alVolver,
  alAcabar,
  alMasOpciones,
}: {
  readonly pendiente: CobroPendienteEnLaMesa;
  readonly cuentaId: string;
  readonly titulo: string;
  /** Desde la mesa, con la caja abierta: el PIN de quien cobra. Desde el PIN de la caja ya está. */
  readonly conPin: boolean;
  readonly alVolver: () => void;
  /** Ya cobrado: con lo que queda de la cuenta (cero si se cobró entera). */
  readonly alAcabar: (hecho: Cobrado) => void;
  /** Cobrar la cuenta de otra forma: dividir, con descuento… Sin esto, no sale. */
  readonly alMasOpciones?: () => void;
}) {
  const { cliente, yo, aparato, seSubeCon } = usarSesion();
  const caja = usarLaCaja();
  const recargar = usarRecargarLaCaja();
  const [abriendoLaCaja, setAbriendoLaCaja] = useState(false);
  const [justificante, setJustificante] = useState<string | null>(null);
  /** El ticket que firmó la caja sin internet, en «sin envío» (0159). */
  const [ticketDeLaCaja, setTicketDeLaCaja] = useState<string | null>(null);
  const aCobrar = pendiente.enEfectivo;
  const [loQueDa, setLoQueDa] = useState<LoQueDaElCliente>(() =>
    loQueApuntoElCamarero(aCobrar, pendiente),
  );
  /** **Al final paga de otra forma** (0260): nulo, en efectivo, como se dejó. */
  const [enVezDe, setEnVezDe] = useState<'tarjeta' | 'bizum' | null>(null);
  const [conElPin, setConElPin] = useState(false);
  const [cobroId] = useState(idNuevo);
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);
  const [hecho, setHecho] = useState<Cobrado | null>(null);

  const cuentas = lasCuentasDelEfectivo(loQueDa, aCobrar);
  const daAhora = cuentas.entregado ?? aCobrar;

  /**
   * **Cobrar el efectivo sin internet** (0157): en la caja, con justificante, como cualquier cobro. Lo
   * que dejó un comandero a través de la caja trae sus líneas; lo que dejó antes del corte, las de la
   * mesa como se leyó.
   */
  async function cobrarSinInternet(pin: string | null): Promise<ErrorDeLaApi | null> {
    if (laCajaParaWindows() === null || !hayCaja()) {
      return dichoSinInternet(
        'Sin internet, el efectivo se cobra en la caja para Windows.',
        'Cóbralo cuando vuelva internet.',
      );
    }
    let quien = { id: yo.personaId, nombre: yo.nombre };
    if (pin !== null) {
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
    const leida = leerLaMesa<LaMesa>(cuentaId);
    const mesa: LaMesa =
      leida === undefined
        ? {
            cuentaId,
            titulo,
            tipo: 'barra',
            mesaId: null,
            personas: null,
            camarero: pendiente.sinInternet?.camarero ?? null,
            porPases: false,
            notaParaCocina: null,
            conPrisa: false,
            cocinaLlamaEn: null,
            abierta: true,
            minutos: 0,
            totalCentimos: pendiente.importe,
            platos: [],
            pases: [],
            loSiguiente: { que: 'cobrar' },
          }
        : laMesaConLoGuardado(leida, laCola());
    const lo =
      pendiente.que === 'platos'
        ? ({ que: 'platos', lineas: pendiente.lineas } as const)
        : pendiente.que === 'parte' && pendiente.parte !== null && pendiente.de !== null
          ? ({ que: 'parte', parte: pendiente.parte, de: pendiente.de } as const)
          : ({ que: 'toda' } as const);
    const conPropina = enVezDe === null ? cuentas.propina : 0;
    const elCodigo = unJustificanteNuevo();
    const armado = armarElCobro({
      cobroId,
      justificante: elCodigo,
      mesa,
      lo,
      importe: pendiente.importe,
      pagos:
        enVezDe === null
          ? [...pendiente.yaPagado, { forma: 'efectivo', importe: aCobrar, entregado: daAhora }]
          : conEsaForma(pendiente, enVezDe),
      propina: conPropina,
      propinaAlBote: caja.data?.ajustes.propinasEnElCajon !== true,
      turnoId: caja.data?.abierta?.turnoId ?? null,
      pendienteId: pendiente.id,
      entregado: enVezDe === null ? daAhora : null,
      ahora: new Date(Date.now()),
      aparato: aparato.nombre,
      quien,
      enEuros: eurosConSimbolo,
      lineas: pendiente.sinInternet?.lineas ?? lasLineasDelCobro(mesa, lo, pendiente.importe),
      ...(pendiente.sinInternet === undefined ? {} : { liberada: pendiente.sinInternet.liberada }),
      ...(pendiente.sinInternet?.consumido === undefined
        ? {}
        : { consumido: pendiente.sinInternet.consumido }),
      // El descuento que se puso al dejarlo (0173): el justificante sale con lo que de verdad paga.
      ...(pendiente.descuento === undefined
        ? {}
        : { descuento: { quita: pendiente.descuento.centimos, como: pendiente.descuento.como } }),
    });
    anadirALaCola({
      id: cobroId,
      nombre: 'cobrar',
      entrada: {
        ...armado.entrada,
        ...(enVezDe === null ? {} : { en_vez_de_efectivo: enVezDe }),
        ...(quien.id === yo.personaId ? {} : { hecho_por: quien.id }),
      },
      hechoEn: Date.now(),
      quien,
      con: seSubeCon,
      que: armado.que,
      cuentaId,
      cobro: armado.cobro,
    });
    const dice = await cobrarPorLaCaja(armado.lo);
    setOcupado(false);
    if (!dice.ok) {
      quitarDeLaCola(cobroId);
      setConElPin(false);
      setFallo(
        dichoSinInternet(
          dice.porque === 'ya_cobrada'
            ? 'Este efectivo ya se cobró sin internet.'
            : 'La caja no ha podido apuntar el cobro.',
          dice.porque === 'ya_cobrada' ? 'No lo cobres otra vez.' : 'Vuelve a darle.',
        ),
      );
      return null;
    }
    // En «sin envío» la caja firmó el ticket (0159): el cobro sube unido a él.
    if (dice.ticket !== null) ponerElTicket(cobroId, dice.ticket);
    setJustificante(elCodigo);
    setTicketDeLaCaja(dice.ticket);
    setHecho({
      cobroId,
      documentoId: '',
      numero: dice.ticket ?? elCodigo,
      cambio: enVezDe === null ? cuentas.cambio : 0,
      queda: 0,
      liberada: armado.cobro.liberada,
      cajonAbierto: dice.impreso,
      propina: conPropina,
      propinaAlBote: caja.data?.ajustes.propinasEnElCajon !== true,
    });
    return null;
  }

  /**
   * **Cobrarlo**, con el PIN de quien cobra si se abre el cajón. En un solo viaje: el servidor mira el PIN
   * y cobra a la vez, y el cajón se abre en cuanto se teclea. Contesta el fallo solo si es del PIN, para
   * teclearlo otra vez sin perder lo de antes; los demás se dicen en la ventana.
   */
  async function cobrar(pin: string | null): Promise<ErrorDeLaApi | null> {
    setFallo(null);
    if (estamosSinInternet()) return dicho(await cobrarSinInternet(pin), pin);
    setOcupado(true);
    const respuesta = await cliente.ejecutar<Cobrado>('cobrar', {
      cobro_id: cobroId,
      cuenta_id: cuentaId,
      que: pendiente.que,
      ...(pendiente.que === 'platos' ? { lineas: pendiente.lineas } : {}),
      ...(pendiente.parte === null ? {} : { parte: pendiente.parte, de: pendiente.de }),
      importe: pendiente.importe,
      pendiente_id: pendiente.id,
      ...(enVezDe === null
        ? {
            entregado: daAhora,
            ...(cuentas.propina > 0 ? { propina: cuentas.propina } : {}),
          }
        : { en_vez_de_efectivo: enVezDe }),
      ...(pin === null ? {} : { pin }),
    });
    setOcupado(false);
    if (respuesta.ok) {
      if (respuesta.datos.cajonAbierto) {
        apuntarQuienAbrioElCajon(respuesta.datos.cobradoPorNombre ?? yo.nombre);
        mirarElCajonYa();
      }
      setHecho(respuesta.datos);
      await recargar();
      return null;
    }
    if (respuesta.error.codigo === 'sin_conexion') return dicho(await cobrarSinInternet(pin), pin);
    return dicho(respuesta.error, pin);
  }

  /** Dónde se dice un fallo: el del PIN, en su teclado; los demás, en la ventana. */
  function dicho(error: ErrorDeLaApi | null, pin: string | null): ErrorDeLaApi | null {
    if (error === null) return null;
    if (pin !== null && (esDelPin(error) || estamosSinInternet())) return error;
    setConElPin(false);
    setFallo(error);
    return null;
  }

  // ── La caja, antes que nada: sin ella no se cobra efectivo (0144) ──────────────────────
  if (hecho === null) {
    if (caja.isLoading || caja.data === undefined) {
      return (
        <Marco titulo={titulo} alVolver={alVolver}>
          {caja.error === null ? <Cargando que="la caja" /> : <ErrorDeLaCaja />}
        </Marco>
      );
    }
    if (caja.data.cajon === null) {
      return (
        <Marco titulo={titulo} alVolver={alVolver}>
          <p className="text-pantalla font-bold">El efectivo se cobra en la caja</p>
          <p className="text-texto-suave">Este aparato no tiene cajón: llévalo a la caja.</p>
        </Marco>
      );
    }
    if (caja.data.abierta === null || abriendoLaCaja) {
      return (
        <Marco titulo={titulo} alVolver={alVolver} ancha={abriendoLaCaja}>
          {!abriendoLaCaja ? (
            <div className="flex flex-col items-start gap-e4">
              <p className="text-pantalla font-bold">Abre la caja para cobrar</p>
              <p className="text-texto-suave">
                {eurosConSimbolo(aCobrar)} que dejó {pendiente.por} esperan a que la caja esté
                abierta. Se abre aquí mismo, con lo que quedó en el cajón al cerrar.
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
  }

  // ── Cobrada ────────────────────────────────────────────────────────────────────────
  if (hecho !== null) {
    return (
      <Marco
        titulo={titulo}
        alVolver={() => {
          alAcabar(hecho);
        }}
      >
        <ElVisto titulo={`${titulo} · ${titulo.startsWith('Para llevar') ? 'cobrado' : 'cobrada'}`}>
          {hecho.cambio > 0 && <ElCambioEnGrande cambio={hecho.cambio} />}
          {(hecho.propina ?? 0) > 0 && (
            <p className="w-full rounded-[16px] bg-atencion-suave p-e3 font-bold text-atencion">
              {eurosConSimbolo(hecho.propina ?? 0)} de propina,{' '}
              {hecho.propinaAlBote === false ? 'en el cajón' : 'al bote'}.
            </p>
          )}
          {justificante !== null && ticketDeLaCaja !== null ? (
            <p className="font-semibold text-texto-suave">
              Sin internet: el ticket <b className="tabular-nums text-texto">{ticketDeLaCaja}</b>{' '}
              {hecho.cajonAbierto
                ? 'sale por la impresora, firmado'
                : 'no ha salido (la impresora no responde)'}
              . Sube a Estook al volver internet.
            </p>
          ) : justificante !== null ? (
            <p className="font-semibold text-texto-suave">
              Sin internet: el justificante{' '}
              <b className="tabular-nums text-texto">{justificante}</b>{' '}
              {hecho.cajonAbierto
                ? 'sale por la impresora'
                : 'no ha salido (la impresora no responde)'}
              . El ticket se emite solo al volver.
            </p>
          ) : (
            <p className="font-semibold text-texto-suave">
              {hecho.cajonAbierto ? 'El cajón está abierto y el ticket' : 'El ticket'}{' '}
              <b className="whitespace-nowrap tabular-nums text-texto">{hecho.numero}</b> sale solo.
            </p>
          )}
        </ElVisto>
        <BotonDeCobrar
          texto={
            hecho.liberada && titulo.startsWith('Mesa') ? 'Listo · la mesa queda libre' : 'Listo'
          }
          ocupado={false}
          apagado={false}
          alTocar={() => {
            alAcabar(hecho);
          }}
        />
      </Marco>
    );
  }

  const alPagar = () => {
    if (enVezDe === null && conPin) setConElPin(true);
    else void cobrar(null);
  };

  if (conElPin) {
    return (
      <Marco
        titulo={titulo}
        alVolver={() => {
          setConElPin(false);
        }}
      >
        <ElPinDeQuienCobra
          que={`${eurosConSimbolo(aCobrar)} en efectivo`}
          cambio={cuentas.cambio}
          ocupado={ocupado}
          alTeclear={cobrar}
          alVolver={() => {
            setConElPin(false);
          }}
        />
      </Marco>
    );
  }

  // Con una API de antes, lo que esperaba en efectivo solo se cobra en efectivo.
  const seCambia = caja.data?.unSoloCobro === true;
  const conBizum = caja.data?.formas.includes('bizum') === true;
  return (
    <Marco titulo={titulo} alVolver={alVolver}>
      <ElTotalDelCobro importe={aCobrar} forma={enVezDe ?? 'efectivo'}>
        {pendiente.descuento !== undefined && (
          <p className="mt-[6px] letra-[14px] font-bold text-bien">
            Con un descuento de {pendiente.descuento.como}
          </p>
        )}
        {pendiente.yaPagado.length > 0 && (
          <p className="mt-[6px] letra-[14px] font-semibold text-texto-suave">
            Ya cobrado en la mesa:{' '}
            {pendiente.yaPagado
              .map((p) => `${NOMBRE_DE_LA_FORMA_DE_PAGO[p.forma]} ${eurosConSimbolo(p.importe)}`)
              .join(' · ')}
            . Va en el mismo ticket.
          </p>
        )}
      </ElTotalDelCobro>
      {fallo !== null && <ErrorEnCristiano error={fallo} />}
      {enVezDe === null ? (
        <>
          <QuienLoTrae por={pendiente.por} entregado={pendiente.entregado ?? null} />
          <ConCuantoPaga
            aCobrar={aCobrar}
            lo={loQueDa}
            alCajon={caja.data?.ajustes.propinasEnElCajon === true}
            alCambiar={setLoQueDa}
          />
          <BotonDeCobrar
            ocupado={ocupado}
            apagado={cuentas.entregado === null || cuentas.sobra < 0}
            texto={
              cuentas.cambio > 0
                ? `Cobrar y dar ${eurosConSimbolo(cuentas.cambio)}`
                : `Cobrar ${eurosConSimbolo(aCobrar)}`
            }
            alTocar={alPagar}
          />
        </>
      ) : (
        <>
          <EnElDatafono>
            {enVezDe === 'tarjeta'
              ? 'Pásala por el datáfono'
              : 'Que te enseñe el Bizum enviado al móvil del local'}
          </EnElDatafono>
          <BotonDeCobrar
            ocupado={ocupado}
            apagado={false}
            texto={enVezDe === 'tarjeta' ? 'Cobrado con tarjeta' : 'Recibido por Bizum'}
            alTocar={alPagar}
          />
        </>
      )}
      {seCambia && (
        <DebajoDelBoton>
          {enVezDe !== null ? (
            <BotonSecundario
              icono={IconoDinero}
              ocupado={ocupado}
              alTocar={() => {
                setEnVezDe(null);
              }}
            >
              Paga en efectivo
            </BotonSecundario>
          ) : (
            <BotonSecundario
              icono={IconoCobrar}
              ocupado={ocupado}
              alTocar={() => {
                setFallo(null);
                setEnVezDe('tarjeta');
              }}
            >
              Paga con tarjeta
            </BotonSecundario>
          )}
          {/* Con algo ya cobrado en el datáfono, la cuenta no se empieza de otra forma: lo que falta se
              paga en efectivo, con tarjeta o por Bizum, y va en el mismo ticket. */}
          {alMasOpciones !== undefined && pendiente.yaPagado.length === 0 ? (
            <BotonSecundario ocupado={ocupado} alTocar={alMasOpciones}>
              Más opciones
            </BotonSecundario>
          ) : (
            conBizum &&
            enVezDe !== 'bizum' && (
              <BotonSecundario
                icono={IconoMovil}
                ocupado={ocupado}
                alTocar={() => {
                  setFallo(null);
                  setEnVezDe('bizum');
                }}
              >
                Paga por Bizum
              </BotonSecundario>
            )
          )}
        </DebajoDelBoton>
      )}
    </Marco>
  );
}

/** Lo ya pagado con lo que faltaba en efectivo pagado de otra forma: cada forma, una vez (0260). */
function conEsaForma(pendiente: CobroPendienteEnLaMesa, forma: 'tarjeta' | 'bizum') {
  const conEsa = pendiente.yaPagado
    .filter((p) => p.forma === forma)
    .reduce((s, p) => s + p.importe, 0);
  return [
    ...pendiente.yaPagado.filter((p) => p.forma !== forma),
    { forma, importe: pendiente.enEfectivo + conEsa },
  ];
}

function Marco({
  titulo,
  alVolver,
  ancha = false,
  children,
}: {
  readonly titulo: string;
  readonly alVolver: () => void;
  /** Para abrir la caja, que lleva los billetes y las monedas (0220). */
  readonly ancha?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <LaVentanaDeCobrar titulo={titulo} alVolver={alVolver} ancha={ancha}>
      {children}
    </LaVentanaDeCobrar>
  );
}

/**
 * **Desde la pantalla del PIN** (0145): se tocó «Cobro pendiente · Mesa 4», se tecleó el PIN para entrar
 * y se llega aquí, a cobrarlo, sin pedir el PIN otra vez. Si mientras tanto lo cobró otro, se dice.
 */
export function CobroPendienteDesdeLaPuerta({
  id,
  conectado,
}: {
  readonly id: string;
  readonly conectado: boolean;
}) {
  const plano = usarElPlano(conectado);
  // **Lo encontrado se queda** mientras se cobra: al cobrarlo, la sala se refresca y el pendiente deja
  // de estar, y la pantalla del cambio no puede irse con él (como el cambio de la mesa, lección 268).
  const [encontrado, setEncontrado] = useState<{
    readonly pendiente: CobroPendienteEnLaMesa;
    readonly cuentaId: string;
    readonly titulo: string;
  } | null>(null);
  const cuentas =
    plano.data === undefined
      ? []
      : [
          ...plano.data.zonas.flatMap((z) =>
            z.mesas.flatMap((m) => (m.cuenta === null ? [] : [m.cuenta])),
          ),
          ...plano.data.sinMesa,
        ];
  const ahora = cuentas.flatMap((cuenta) =>
    (cuenta.pendientes ?? [])
      .filter((p) => p.id === id)
      .map((pendiente) => ({ pendiente, cuentaId: cuenta.cuentaId, titulo: cuenta.titulo })),
  )[0];
  if (encontrado === null && ahora !== undefined) setEncontrado(ahora);
  const elCobro = encontrado ?? ahora;
  if (elCobro !== undefined) {
    return (
      <CobrarElPendiente
        pendiente={elCobro.pendiente}
        cuentaId={elCobro.cuentaId}
        titulo={elCobro.titulo}
        conPin={false}
        alVolver={irAlPlano}
        alAcabar={irAlPlano}
      />
    );
  }
  if (plano.data === undefined) {
    return (
      <Marco titulo="" alVolver={irAlPlano}>
        <CargandoOFallo que="el cobro" error={plano.error} />
      </Marco>
    );
  }
  return (
    <Marco titulo="" alVolver={irAlPlano}>
      <div className="flex flex-col items-start gap-e4">
        <h2 className="text-pantalla font-bold">Ese cobro ya no está pendiente</h2>
        <p className="text-texto-suave">Lo ha cobrado otra persona, o lo han quitado.</p>
        <button
          type="button"
          onClick={irAlPlano}
          className="min-h-toque-cocina rounded-[16px] boton-naranja-grande px-e6 letra-[17px] font-bold"
        >
          Volver a la sala
        </button>
      </div>
    </Marco>
  );
}

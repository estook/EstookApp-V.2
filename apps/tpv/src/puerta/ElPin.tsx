import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { escucharAlSegundo, haySegundo } from '@estook/cliente-api/al-segundo';
import { DONDE } from '../ganchos/usarLaSala.ts';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { CIFRAS_DEL_PIN, tokenDelAparato } from '@estook/dominio';
import { ErrorEnCristiano, Logo, usarElReloj } from '@estook/ui';
import {
  IconoAtras,
  IconoCaja,
  IconoCuenta,
  IconoDinero,
  IconoFlechaDerecha,
  IconoPersona,
  IconoPrisa,
  IconoReloj,
  type Icono,
} from '@estook/iconos';
import { ElSimboloDeLaMarca } from '../iconos.tsx';
import { Avatar } from '../inicio/Avatar.tsx';
import { usarElTemaElegido } from '../ganchos/usarElTema.ts';
import {
  EnLinea,
  LaSalaEnElMovil,
  LasTarjetas,
  elSaludo,
  laLineaDeLaSala,
} from './DeUnVistazo.tsx';
import { crearClienteDelTpv } from '../datos/cliente.ts';
import type { Dentro, DentroDelTpv, ElAparatoPorDentro } from '../datos/tipos.ts';
import {
  escucharLaConexion,
  estamosSinInternet,
  loQueFalla,
  segunLoQueFalla,
} from '../sinInternet/laConexion.ts';
import {
  apuntarQuienEntro,
  guardarSuYo,
  quienEsSinInternet,
} from '../sinInternet/quienEntroHoy.ts';
import {
  elPinPorLaCaja,
  escucharLaCaja,
  ficharPorLaCaja,
  hayCaja,
  llegamosALaCaja,
  type QuienEsParaLaCaja,
} from '../sinInternet/laCaja.ts';
import {
  elYoQueDaLaCaja,
  guardarElFichaje,
  guardarLaEntrada,
  porQueNoEntra,
} from '../sinInternet/porLaCaja.ts';
import { Puntos, Teclado } from './Teclado.tsx';
import { cifraDeLaTecla } from './teclas.ts';
import { OlvideMiPin } from './OlvideMiPin.tsx';
import { FicharEnLaCaja } from './FicharEnLaCaja.tsx';
import { ElAvisoDeWindows } from '../sinInternet/ElAvisoDeWindows.tsx';
import { eurosConSimbolo } from '../logica/texto.ts';

/**
 * **Teclea tu PIN, y ya está** (maquetas 3 y 22; Anexo 11.4): sin buscar antes la cara.
 * El PIN es único en el local, así que dice quién es. En el móvil de un camarero, «Hola,
 * Sara»: solo entra el suyo.
 *
 * Después del PIN, en la caja, a quien no ha fichado se le ofrece la entrada en un toque
 * (maqueta 19). Si el local pide fichar para usar el TPV, «Entrar sin fichar» no sale.
 * **En un comandero no se entra sin fichar** (0115): se ficha antes, en la caja o en Estook.
 *
 * **La puerta con botones** (el rediseño, 0148; Richi, 17-nov: «prefiero que haya botones y ocultar
 * el teclado»): **Entrar**, **Tickets** y **Abrir o cerrar caja**, grandes y con su color; al tocar
 * uno, el teclado sale en su mitad de la pantalla con lo que se va a hacer arriba. Fichar va dentro
 * de Entrar: quien no ha fichado ficha ahí mismo. Y sin textos que expliquen lo que ya se ve. En el
 * PC, teclear una cifra es tocar Entrar.
 *
 * **¿Has olvidado tu PIN?** (0109) manda un enlace al correo para sacar uno nuevo, sin
 * esperar al gerente.
 *
 * **Sin internet** (T5 · 2 · 1), entra quien ya entró hoy en este aparato: su PIN se comprueba
 * aquí con lo que se guardó al entrar, y se guarda cifrado para que Estook lo dé por bueno al
 * volver, delante de lo que haga. **Y si el aparato llega a la caja** (T5 · 2 · 2 · 2, 0124),
 * entra cualquiera del local: el PIN lo mira la caja (maqueta de T5 · 2, sección 1). En la caja,
 * quien no ha fichado ficha ahí mismo; en un comandero, se le dice que fiche en la caja. A los
 * demás, que no se puede comprobar su PIN, sin decir nunca de quién era.
 */
export function ElPin({
  llave,
  aparato,
  antesDeEntrar,
  alEntrar,
  alDesvincularse,
}: {
  readonly llave: string;
  readonly aparato: ElAparatoPorDentro;
  /**
   * Antes de entrar, sube lo guardado: entrar echa a quien estaba, y lo suyo tiene que llegar
   * antes con su turno.
   */
  readonly antesDeEntrar: () => Promise<void>;
  readonly alEntrar: (dentro: Dentro) => void;
  /** Lo han desvinculado desde otro aparato: se dice en vez de enseñar un error. */
  readonly alDesvincularse: () => void;
}) {
  const cliente = useMemo(() => crearClienteDelTpv({ token: () => null }), []);
  const [pin, setPin] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  /** Después del PIN, sin fichar: el PIN se guarda solo para fichar y entrar. */
  const [sinFichar, setSinFichar] = useState<{
    readonly pin: string;
    readonly nombre: string;
    readonly dentro: DentroDelTpv | null;
    /** En un comandero no se ficha: se dice dónde, y nada más. */
    readonly enLaCaja: boolean;
    /** Sin internet, lo que dijo la caja de esta persona (0124). */
    readonly porLaCaja?: QuienEsParaLaCaja;
  } | null>(null);
  const [olvidado, setOlvidado] = useState(false);
  /** **Fichar sin entrar** (0115): la entrada, la pausa o la salida, con el PIN y nada más. */
  const [fichando, setFichando] = useState(false);
  const [hecho, setHecho] = useState<string | null>(null);
  /**
   * El botón tocado (0148): entrar, los tickets o la caja (0144). Quien teclee su PIN entra directo
   * a hacerlo; nulo, los botones.
   */
  const [intencion, setIntencion] = useState<Intencion | null>(null);
  /** Un cobro pendiente tocado (0145): quien teclee su PIN entra directo a cobrarlo, a su nombre. */
  const [paraCobrar, setParaCobrar] = useState<{
    readonly id: string;
    readonly titulo: string;
    readonly enEfectivo: number;
    readonly por: string;
  } | null>(null);
  // Al llegar a la puerta nadie ha tocado la caja todavía: una dirección de la caja que quedara de
  // antes (un bloqueo, una recarga) no manda a abrirla ni a cerrarla a quien entra después.
  useEffect(() => {
    if (window.location.hash.startsWith('#/caja/') || window.location.hash.startsWith('#/cobro/')) {
      window.location.hash = '/';
    }
  }, []);
  /** Sin internet, un PIN que no se puede comprobar aquí: lo que se le dice. */
  const [noSePuedeSinInternet, setNoSePuedeSinInternet] = useState<{
    readonly titulo: string;
    readonly frase: string;
  } | null>(null);
  const sinInternet = useSyncExternalStore(escucharLaConexion, estamosSinInternet);
  const falla = useSyncExternalStore(escucharLaConexion, loQueFalla);
  useSyncExternalStore(escucharLaCaja, llegamosALaCaja);
  const porLaCaja = sinInternet && hayCaja() && llegamosALaCaja() !== false;
  const enLaCaja = aparato.funcion === 'caja';
  // El móvil que solo reparte (0256): sin cobertura no hay pedidos que ver, y no se guarda quién entró.
  const soloReparte = aparato.funcion === 'reparto';
  // **La caja bloqueada se entera al momento** (0145): el camarero deja un cobro y va a la caja, que
  // no puede esperar al latido de cada minuto para enseñarlo. Con el toque de la sala, se vuelve a latir.
  const cache = useQueryClient();
  const tema = aparato.temaAlSegundo;
  useEffect(() => {
    if (!enLaCaja || !haySegundo(DONDE) || tema === null) return undefined;
    const escucha = escucharAlSegundo(
      DONDE,
      tema,
      (canal) => {
        if (canal.startsWith('servicio:'))
          void cache.invalidateQueries({ queryKey: ['latido', llave] });
      },
      () => undefined,
    );
    return () => {
      escucha.parar();
    };
  }, [enLaCaja, tema, cache, llave]);
  // El reloj de la pantalla **solo se pinta**: la hora de lo que se hace la pone el servidor. Cambia en
  // el mismo segundo en que cambia el minuto (0171), no hasta 15 s después.
  const reloj = usarElReloj(60_000);

  /** Por la caja: entra con lo que dijo ella, y su PIN cifrado sube al volver (0124). */
  const entrarPorLaCaja = useCallback(
    async (elPin: string, quien: QuienEsParaLaCaja, clave: string) => {
      const yo = elYoQueDaLaCaja(aparato, quien);
      const id = await guardarLaEntrada(llave, clave, elPin, quien.persona);
      const dentro: DentroDelTpv = {
        turno: '',
        persona: quien.persona,
        fichaje: quien.fichaje,
        caeEn: 'mesas',
      };
      // Y queda como quien entró hoy aquí: si luego no llega a la caja, vuelve a entrar igual.
      void apuntarQuienEntro(elPin, dentro).then(() => {
        guardarSuYo(yo);
      });
      alEntrar({ ...dentro, sinInternet: id, yo });
    },
    [aparato, llave, alEntrar],
  );

  /**
   * Sin internet: quien entró hoy aquí entra con lo guardado; si no, se pregunta a la caja. Su
   * PIN cifrado sube al volver, delante de lo que haga.
   */
  const entrarSinInternet = useCallback(
    async (elPin: string) => {
      const clave = aparato.clavePublica ?? null;
      const esDeOtro = (id: string) => aparato.dueno !== null && aparato.dueno.id !== id;
      if (soloReparte) {
        setNoSePuedeSinInternet({
          titulo: segunLoQueFalla('Sin cobertura no se puede entrar.'),
          frase: 'Prueba otra vez en cuanto vuelva.',
        });
        return;
      }
      if (clave === null) {
        setNoSePuedeSinInternet(porQueNoEntra('sin_caja'));
        return;
      }
      const quien = await quienEsSinInternet(elPin);
      if (quien !== null && quien.yo !== null && !esDeOtro(quien.persona.id)) {
        const id = await guardarLaEntrada(llave, clave, elPin, quien.persona);
        alEntrar({
          turno: '',
          persona: quien.persona,
          fichaje: quien.fichaje,
          caeEn: 'mesas',
          sinInternet: id,
          yo: quien.yo,
        });
        return;
      }
      if (!hayCaja()) {
        setNoSePuedeSinInternet(porQueNoEntra('sin_caja'));
        return;
      }
      const dice = await elPinPorLaCaja(elPin);
      if (!dice.ok) {
        setNoSePuedeSinInternet(porQueNoEntra(dice.porque));
        return;
      }
      if (esDeOtro(dice.persona.id)) {
        setNoSePuedeSinInternet({
          titulo: `Este móvil es de ${aparato.dueno?.nombre ?? 'otra persona'}.`,
          frase: 'Solo entra su PIN.',
        });
        return;
      }
      if (dice.fichaje === 'fuera') {
        setSinFichar({
          pin: elPin,
          nombre: dice.persona.nombre,
          dentro: null,
          enLaCaja,
          porLaCaja: dice,
        });
        return;
      }
      await entrarPorLaCaja(elPin, dice, clave);
    },
    [aparato, llave, alEntrar, enLaCaja, soloReparte, entrarPorLaCaja],
  );

  /** En la caja, sin internet: «Fichar la entrada y entrar», con la caja comprobando el PIN. */
  const ficharYEntrarPorLaCaja = useCallback(
    async (elPin: string) => {
      const clave = aparato.clavePublica ?? null;
      if (clave === null) return;
      const fichado = await ficharPorLaCaja(elPin, 'entrada');
      if (!fichado.ok) {
        setSinFichar(null);
        setNoSePuedeSinInternet(porQueNoEntra(fichado.porque));
        return;
      }
      await guardarElFichaje(llave, clave, elPin, fichado.persona, 'entrada');
      await entrarPorLaCaja(elPin, fichado, clave);
    },
    [aparato, llave, entrarPorLaCaja],
  );

  const entrar = useCallback(
    async (elPin: string, ficharLaEntrada: boolean) => {
      setOcupado(true);
      setError(null);
      setNoSePuedeSinInternet(null);
      await antesDeEntrar();
      const respuesta = await cliente.ejecutar<DentroDelTpv>('entrar_con_pin', {
        llave,
        pin: elPin,
        ...(ficharLaEntrada ? { fichar_la_entrada: true } : {}),
      });
      if (!respuesta.ok && respuesta.error.codigo === 'sin_conexion') {
        await entrarSinInternet(elPin);
        setOcupado(false);
        setPin('');
        return;
      }
      setOcupado(false);
      setPin('');
      if (respuesta.ok) {
        // Para que pueda volver a entrar sin internet en este aparato (T5 · 2 · 1).
        if (!soloReparte) void apuntarQuienEntro(elPin, respuesta.datos);
        if (respuesta.datos.fichaje === 'fuera') {
          setSinFichar({
            pin: elPin,
            nombre: respuesta.datos.persona.nombre,
            dentro: respuesta.datos,
            enLaCaja: true,
          });
          return;
        }
        alEntrar(respuesta.datos);
        return;
      }
      if (respuesta.error.codigo === 'aparato_retirado') {
        alDesvincularse();
        return;
      }
      if (respuesta.error.codigo === 'falta_fichar') {
        const nombre = respuesta.error.detalle?.['nombre'];
        setSinFichar({
          pin: elPin,
          nombre: typeof nombre === 'string' ? nombre : '',
          dentro: null,
          enLaCaja: respuesta.error.detalle?.['enLaCaja'] !== false,
        });
        return;
      }
      setError(respuesta.error);
    },
    [cliente, llave, soloReparte, alEntrar, alDesvincularse, antesDeEntrar, entrarSinInternet],
  );

  const teclear = useCallback(
    (cifra: string) => {
      if (ocupado) return;
      setError(null);
      // En el PC, teclear sin tocar un botón es entrar.
      if (intencion === null && paraCobrar === null && aparato.dueno === null) {
        setIntencion('entrar');
        window.location.hash = '/';
      }
      setPin((p) => (p.length >= CIFRAS_DEL_PIN ? p : `${p}${cifra}`));
    },
    [ocupado, intencion, paraCobrar, aparato.dueno],
  );

  // Con la última cifra, entra solo: sin botón de «Entrar».
  useEffect(() => {
    if (pin.length === CIFRAS_DEL_PIN && !ocupado) void entrar(pin, false);
  }, [pin, ocupado, entrar]);
  const borrar = useCallback(() => {
    setPin((p) => p.slice(0, -1));
  }, []);

  useEffect(() => {
    // Escribiendo el correo, las cifras van al campo y no al PIN; fichando, al de fichar.
    if (sinFichar !== null || olvidado || fichando) return undefined;
    const alPulsar = (evento: KeyboardEvent) => {
      const tecla = cifraDeLaTecla(evento);
      if (tecla === 'borrar') borrar();
      else if (tecla !== null) teclear(tecla);
    };
    window.addEventListener('keydown', alPulsar);
    return () => {
      window.removeEventListener('keydown', alPulsar);
    };
  }, [teclear, borrar, sinFichar, olvidado, fichando]);

  // «✓ Ana · entrada a las 12:02» se queda unos segundos y se va.
  useEffect(() => {
    if (hecho === null) return undefined;
    const fuera = window.setTimeout(() => {
      setHecho(null);
    }, 5_000);
    return () => {
      window.clearTimeout(fuera);
    };
  }, [hecho]);

  if (fichando) {
    return (
      <FicharEnLaCaja
        llave={llave}
        clavePublica={aparato.clavePublica ?? null}
        alAcabar={(loHecho) => {
          setFichando(false);
          setHecho(loHecho);
        }}
      />
    );
  }

  if (olvidado) {
    return (
      <OlvideMiPin
        llave={llave}
        alVolver={() => {
          setOlvidado(false);
          setError(null);
        }}
      />
    );
  }

  if (sinFichar !== null && !sinFichar.enLaCaja) {
    // **En un comandero no se entra sin fichar, ni se ficha** (0115).
    return (
      // De cristal, como la entrada (el repaso del 6-dic): el reloj en rojo, lo que pasa y «Volver».
      <main className="fondo-con-luz flex min-h-pantalla items-center justify-center p-e5 text-texto">
        <section className="vidrio flex w-full max-w-[30rem] flex-col items-center gap-[14px] rounded-[28px] px-6 py-8 text-center">
          <span
            aria-hidden
            className="grid size-16 place-items-center rounded-[20px] bg-mal/15 text-mal"
          >
            <IconoReloj size={30} />
          </span>
          <h1 className="letra-[26px] font-extrabold tracking-[-0.01em]">Sin fichar</h1>
          <p className="letra-[15.5px] font-semibold text-texto-suave">
            {sinFichar.nombre === '' ? 'Ficha' : `${sinFichar.nombre}, ficha`} la entrada en la caja
            o en Estook con el móvil, y entra.
          </p>
          <button
            type="button"
            onClick={() => {
              setSinFichar(null);
              setError(null);
            }}
            className="relieve-fuerte mt-2 h-12 w-full rounded-[14px] letra-[15px] font-bold"
          >
            Volver
          </button>
        </section>
      </main>
    );
  }

  if (sinFichar !== null) {
    return (
      // De cristal, como la entrada (el repaso del 6-dic): quién es, lo que pasa y un botón grande.
      <main className="fondo-con-luz flex min-h-pantalla items-center justify-center p-e5 text-texto">
        <section className="vidrio flex w-full max-w-[30rem] flex-col items-stretch gap-[12px] rounded-[28px] px-6 py-8">
          <span className="flex flex-col items-center gap-[10px] pb-2 text-center">
            {sinFichar.nombre === '' ? (
              <span
                aria-hidden
                className="grid size-16 place-items-center rounded-[20px] bg-naranja/15 text-naranja"
              >
                <IconoReloj size={30} />
              </span>
            ) : (
              <Avatar nombre={sinFichar.nombre} lado={64} />
            )}
            <h1 className="flex flex-col gap-[6px]">
              <span className="letra-[26px] font-extrabold tracking-[-0.01em]">
                Hola{sinFichar.nombre === '' ? '' : `, ${sinFichar.nombre}`}.
              </span>
              <span className="letra-[15.5px] font-semibold text-texto-suave">
                No has fichado la entrada.
              </span>
            </h1>
          </span>
          {error !== null && <ErrorEnCristiano error={error} />}
          <button
            type="button"
            disabled={ocupado}
            onClick={() => {
              void (async () => {
                if (sinFichar.porLaCaja !== undefined) {
                  setOcupado(true);
                  await ficharYEntrarPorLaCaja(sinFichar.pin);
                  setOcupado(false);
                  return;
                }
                if (sinFichar.dentro === null) {
                  await entrar(sinFichar.pin, true);
                  return;
                }
                // Ya está dentro (el local deja entrar sin fichar): ficha con su turno.
                setOcupado(true);
                const turno = sinFichar.dentro.turno;
                const conTurno = crearClienteDelTpv({ token: () => tokenDelAparato(turno, llave) });
                const fichado = await conTurno.ejecutar('fichar_en_el_tpv', { que: 'entrada' });
                setOcupado(false);
                if (!fichado.ok) {
                  setError(fichado.error);
                  return;
                }
                alEntrar({ ...sinFichar.dentro, fichaje: 'dentro' });
              })();
            }}
            className="boton-naranja flex h-14 items-center justify-center gap-2 rounded-[16px] letra-[16px] font-bold disabled:opacity-60"
          >
            <IconoReloj size={20} aria-hidden />
            {ocupado ? 'Fichando…' : 'Fichar la entrada y entrar'}
          </button>
          {(sinFichar.dentro !== null ||
            (sinFichar.porLaCaja !== undefined && !aparato.bloqueo.soloEntraQuienFicha)) && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => {
                if (sinFichar.dentro !== null) alEntrar(sinFichar.dentro);
                else if (sinFichar.porLaCaja !== undefined && aparato.clavePublica != null) {
                  void entrarPorLaCaja(sinFichar.pin, sinFichar.porLaCaja, aparato.clavePublica);
                }
              }}
              className="relieve-fuerte h-12 rounded-[14px] letra-[15px] font-bold disabled:opacity-60"
            >
              Entrar sin fichar
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setSinFichar(null);
              setError(null);
            }}
            className="mt-1 h-10 self-center rounded-[12px] px-3 letra-[14px] font-semibold text-texto-tenue"
          >
            No soy yo
          </button>
        </section>
      </main>
    );
  }

  const hora = new Date(reloj).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const dia = new Date(reloj).toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const pendientes = enLaCaja ? (aparato.cobrosPendientes ?? []) : [];
  // El móvil de un camarero es suyo: solo entra él, y el teclado está siempre a la vista.
  const conTeclado = aparato.dueno !== null || intencion !== null || paraCobrar !== null;
  const volver = () => {
    setIntencion(null);
    setParaCobrar(null);
    setPin('');
    setError(null);
    setNoSePuedeSinInternet(null);
    window.location.hash = '/';
  };
  const elegir = (para: Intencion) => {
    setIntencion(para);
    setParaCobrar(null);
    setPin('');
    setError(null);
    window.location.hash = DONDE_ENTRA[para](aparato.cajaAbierta === true);
  };
  const laDeAhora: LoQueSeVaAHacer | null =
    paraCobrar !== null
      ? {
          titulo: `Cobrar ${paraCobrar.titulo}`,
          detalle: `${eurosConSimbolo(paraCobrar.enEfectivo)} en efectivo que dejó ${paraCobrar.por}. El cobro queda a tu nombre.`,
          icono: IconoDinero,
          color: 'bg-atencion-suave text-atencion',
        }
      : intencion !== null
        ? COMO_SE_VE_LA_INTENCION[intencion](aparato.cajaAbierta === true)
        : null;

  return (
    // **Un tercio para «Acceso al terminal»** (maqueta del 4-dic; Richi, 6-dic): crece con la pantalla
    // y no se queda en una tira estrecha a la derecha del monitor grande.
    <main className="fondo-con-luz flex min-h-pantalla flex-col text-texto md:grid md:h-pantalla md:grid-cols-[minmax(0,1fr)_360px] md:grid-rows-[minmax(0,1fr)_auto] md:overflow-hidden lg:grid-cols-[minmax(0,1fr)_clamp(404px,33vw,600px)]">
      {/* **A la izquierda, arriba, la hora grande y en negrita con el saludo; abajo, de un
          vistazo** (Richi, 6-dic). En el móvil, arriba y en pequeño, con la sala en un cuadro. */}
      <section className="flex min-h-0 flex-col px-[22px] pb-2 pt-4 md:px-6 md:pb-2 md:pt-8 lg:px-8 xl:pt-[34px] min-[1440px]:px-11">
        {enLaCaja && <ElAvisoDeWindows />}
        <div className="flex items-center gap-[14px]">
          <span className="md:hidden">
            <ElSimboloDeLaMarca alto={38} />
          </span>
          <span className="max-md:hidden">
            <ElSimboloDeLaMarca alto={46} />
          </span>
          <span className="flex min-w-0 flex-col leading-tight">
            <b className="break-words letra-[16px] font-extrabold md:letra-[18px]">
              {aparato.local.nombre}
            </b>
            <span className="break-words letra-[13px] font-semibold text-texto-tenue">
              {aparato.nombre}
            </span>
          </span>
          <EnLinea sinInternet={sinInternet} falla={falla} />
        </div>
        <div className="flex min-h-0 flex-col py-[10px] md:mt-[clamp(16px,5vh,64px)]">
          <span className="mt-[22px] letra-[76px] font-bold leading-[0.88] tracking-[-0.05em] tabular-nums md:mt-0 md:letra-[112px] lg:letra-[136px] xl:letra-[164px] min-[1700px]:letra-[188px]">
            {hora}
          </span>
          <span className="mt-[6px] letra-[16px] font-semibold text-texto-suave first-letter:uppercase md:mt-[14px] md:letra-[20px] xl:letra-[22px]">
            {dia}
          </span>
          <span className="mt-[18px] flex flex-col letra-[30px] font-extrabold tracking-[-0.015em] max-md:hidden xl:letra-[34px]">
            {elSaludo(reloj)}
            {laLineaDeLaSala(aparato) !== null && (
              <span className="mt-1 letra-[15px] font-semibold tracking-normal text-texto-tenue xl:letra-[16px]">
                {laLineaDeLaSala(aparato)}
              </span>
            )}
          </span>
          {/* **Los cobros en efectivo que esperan** (0145; Richi, 10-nov): los de todos, a la
              vista. Se toca uno, se teclea el PIN de quien cobra y se entra directo a cobrarlo. */}
          {pendientes.length > 0 && (
            <div
              className={[
                // Muchos a la vez (sala llena), con su barra: nunca empujan las tarjetas fuera.
                'mt-[18px] flex flex-col gap-2 md:mt-[22px] md:min-h-0 md:overflow-y-auto md:pb-1',
                conTeclado ? 'max-md:hidden' : '',
              ].join(' ')}
            >
              {pendientes.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={paraCobrar?.id === p.id}
                  aria-label={`${p.titulo}: ${eurosConSimbolo(p.enEfectivo)} en efectivo que dejó ${p.por}`}
                  onClick={() => {
                    setParaCobrar(p);
                    setIntencion(null);
                    setPin('');
                    window.location.hash = `/cobro/${p.id}`;
                  }}
                  className={[
                    'vidrio flex w-full max-w-[520px] items-center gap-3 rounded-[18px] py-[10px] pl-3 pr-[10px] text-left active:scale-[0.99]',
                    paraCobrar?.id === p.id ? 'elegido-naranja' : '',
                  ].join(' ')}
                >
                  <span
                    aria-hidden
                    className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-[var(--bien-tinte)] text-bien"
                  >
                    <IconoDinero size={22} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <b className="letra-[15px]">Efectivo por cobrar</b>
                    <span className="break-words letra-[12.5px] font-semibold text-texto-tenue">
                      {p.titulo} · lo dejó {p.por}
                    </span>
                  </span>
                  <span className="whitespace-nowrap letra-[17px] font-extrabold tabular-nums">
                    {eurosConSimbolo(p.enEfectivo)}
                  </span>
                  <span
                    aria-hidden
                    className="boton-naranja-grande grid h-10 shrink-0 place-items-center rounded-[12px] px-[14px] letra-[13.5px] font-bold"
                  >
                    Cobrar
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="mt-[14px] md:hidden">
          <LaSalaEnElMovil aparato={aparato} />
        </div>
      </section>

      {/* **A la derecha, «Acceso al terminal»** (maqueta del 4-dic), repartido en toda la altura:
          Entrar al TPV, Venta rápida y, abajo, la caja, Tickets y Fichar. Al tocar uno, el
          teclado en su sitio, con lo que se va a hacer arriba. */}
      <section className="relative flex flex-1 flex-col gap-[14px] px-[22px] pb-[22px] pt-3 max-md:justify-end md:vidrio md:m-[14px] md:ml-0 md:max-h-[calc(100%-28px)] md:self-start md:overflow-y-auto md:rounded-[30px] md:px-5 md:pb-[22px] md:pt-[30px] lg:px-7 xl:px-8">
        {!conTeclado ? (
          <>
            <div className="flex flex-col max-md:items-center max-md:text-center">
              <h2 className="letra-[18px] font-extrabold tracking-[-0.015em] md:letra-[28px]">
                Acceso al terminal
              </h2>
              <p className="mt-1 letra-[13px] font-semibold text-texto-tenue md:letra-[14px]">
                Elige qué quieres hacer
              </p>
            </div>
            {/* Sin internet se dice ya aquí, antes de tocar nada (T5 · 2 · 1 y 0124). */}
            {sinInternet && (
              <div className="flex flex-col items-center gap-e2">
                {porLaCaja && (
                  <span className="rounded-redondo bg-info-suave px-e3 py-e1 text-secundario font-bold text-info">
                    Por la caja
                  </span>
                )}
                <p
                  role="status"
                  className="text-center text-secundario font-semibold text-atencion"
                >
                  {porLaCaja
                    ? segunLoQueFalla('Sin internet: el PIN lo mira la caja', falla)
                    : segunLoQueFalla(
                        'Sin conexión: entra quien ya entró hoy en este aparato.',
                        falla,
                      )}
                </p>
              </div>
            )}
            {/* Juntos y a su altura: nada de botones estirados a lo alto del monitor (Richi, 6-dic). El
                panel abraza lo que lleva; lo que sobra de pantalla es fondo, no cristal vacío. */}
            <div className="flex flex-col gap-[14px] md:mt-2">
              <button
                type="button"
                onClick={() => {
                  elegir('entrar');
                }}
                className="boton-entrar flex min-h-[clamp(84px,10.5vh,116px)] items-center gap-[14px] rounded-[24px] px-[18px] text-left transition-transform active:scale-[0.98] xl:gap-[18px] xl:px-[22px]"
              >
                <span
                  aria-hidden
                  className="grid size-[54px] shrink-0 place-items-center rounded-[17px] bg-white/30 xl:size-[62px] xl:rounded-[19px]"
                >
                  <IconoPersona size={30} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <b className="letra-[22px] font-extrabold leading-tight xl:letra-[24px]">
                    Entrar al TPV
                  </b>
                  <span className="letra-[14px] font-semibold opacity-80">Con tu PIN</span>
                </span>
                <IconoFlechaDerecha size={26} aria-hidden className="shrink-0 max-lg:hidden" />
              </button>
              {/* **La venta rápida** (0148): ticar y cobrar, sin mesa. En la caja y en el comandero
                (la Ampliación, 0153, fallo 3); en el comandero, el efectivo va a la caja. */}
              <button
                type="button"
                onClick={() => {
                  elegir('rapida');
                }}
                className="relieve-fuerte flex min-h-[clamp(72px,8.5vh,92px)] items-center gap-[14px] rounded-[22px] px-[18px] text-left transition-transform active:scale-[0.98] xl:gap-[18px] xl:px-[22px]"
              >
                <span
                  aria-hidden
                  className="rayo-de-la-rapida grid size-[54px] shrink-0 place-items-center rounded-[17px]"
                >
                  <IconoPrisa size={26} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <b className="letra-[20px] font-extrabold leading-tight">Venta rápida</b>
                  <span className="letra-[13.5px] font-semibold text-texto-tenue">
                    {enLaCaja ? 'Cobrar sin mesa' : 'Sin mesa; el efectivo, a la caja'}
                  </span>
                </span>
              </button>
              {hecho !== null && (
                <span
                  role="status"
                  className="rounded-[16px] bg-[var(--bien-tinte)] p-e3 text-center font-bold text-bien"
                >
                  {hecho}
                </span>
              )}
              {/* **Abajo, la caja, Tickets y Fichar** (Richi, 18-nov), cada uno con su icono en su color:
                la caja en verde (en ámbar para cerrarla), los tickets en azul y fichar en naranja. */}
              <div className="grid auto-cols-fr grid-flow-col gap-[10px]">
                {enLaCaja && aparato.cajaAbierta != null && (
                  <BotonPequeno
                    icono={IconoCaja}
                    titulo="Caja"
                    detalle={aparato.cajaAbierta ? 'Cerrar' : 'Abrir'}
                    etiqueta={aparato.cajaAbierta ? 'Cerrar caja' : 'Abrir caja'}
                    color={
                      aparato.cajaAbierta
                        ? 'bg-atencion-suave text-atencion'
                        : 'bg-[var(--bien-tinte)] text-bien'
                    }
                    onClick={() => {
                      elegir('caja');
                    }}
                  />
                )}
                <BotonPequeno
                  icono={IconoCuenta}
                  titulo="Tickets"
                  color="bg-[var(--info-tinte)] text-info"
                  onClick={() => {
                    elegir('tickets');
                  }}
                />
                {/* **Fichar sin entrar** (0115), solo en la caja: la pausa y la salida en un toque. */}
                {enLaCaja && (
                  <BotonPequeno
                    icono={IconoReloj}
                    titulo="Fichar"
                    color="bg-[var(--naranja-tinte)] text-[var(--naranja-letra)]"
                    onClick={() => {
                      setFichando(true);
                      setHecho(null);
                      setPin('');
                    }}
                  />
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setOlvidado(true);
                  setPin('');
                }}
                className="min-h-toque self-center letra-[14px] font-semibold text-texto-tenue underline-offset-4 hover:underline"
              >
                ¿Has olvidado tu PIN?
              </button>
            </div>
            <ElPie />
          </>
        ) : (
          <div className="flex flex-1 flex-col gap-[14px] anima-sube">
            {aparato.dueno !== null ? (
              <div className="flex flex-col items-center gap-e2 text-center">
                <Avatar nombre={aparato.dueno.nombre} lado={56} />
                <span className="letra-[22px] font-extrabold">Hola, {aparato.dueno.nombre}</span>
              </div>
            ) : (
              laDeAhora !== null && (
                <div className="flex w-full items-center gap-3">
                  <button
                    type="button"
                    onClick={volver}
                    aria-label="Volver"
                    className="relieve grid size-[42px] shrink-0 place-items-center rounded-[12px]"
                  >
                    <IconoAtras size={20} aria-hidden />
                  </button>
                  <span
                    aria-hidden
                    className={[
                      'grid size-[42px] shrink-0 place-items-center rounded-[12px]',
                      laDeAhora.color,
                    ].join(' ')}
                  >
                    <laDeAhora.icono size={22} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col leading-tight">
                    <span className="break-words letra-[22px] font-extrabold md:letra-[24px]">
                      {laDeAhora.titulo}
                    </span>
                    {laDeAhora.detalle !== null && (
                      <span className="letra-[13px] font-semibold text-texto-tenue">
                        {laDeAhora.detalle}
                      </span>
                    )}
                  </span>
                </div>
              )
            )}
            <div className="flex flex-1 flex-col items-center justify-center gap-[14px]">
              <span className="letra-[15px] font-bold text-texto-suave">Teclea tu PIN</span>
              {porLaCaja && (
                <span className="rounded-redondo bg-info-suave px-e3 py-e1 text-secundario font-bold text-info">
                  Por la caja
                </span>
              )}
              <Puntos tecleadas={pin.length} de={CIFRAS_DEL_PIN} />
              {error !== null && <ErrorEnCristiano error={error} />}
              {noSePuedeSinInternet !== null ? (
                <p
                  role="alert"
                  className="rounded-grande bg-atencion-suave p-e3 text-center text-atencion"
                >
                  <b>{noSePuedeSinInternet.titulo}</b> {noSePuedeSinInternet.frase}
                </p>
              ) : (
                sinInternet && (
                  <p
                    role="status"
                    className="text-center text-secundario font-semibold text-atencion"
                  >
                    {porLaCaja
                      ? segunLoQueFalla('Sin internet: el PIN lo mira la caja', falla)
                      : segunLoQueFalla(
                          soloReparte
                            ? 'Sin cobertura: hace falta para entrar.'
                            : 'Sin conexión: entra quien ya entró hoy en este aparato.',
                          falla,
                        )}
                  </p>
                )
              )}
              <Teclado alTeclear={teclear} alBorrar={borrar} ocupado={ocupado} />
            </div>
            {!enLaCaja && (
              <p className="flex items-center justify-center gap-2 text-center letra-[13px] font-semibold text-texto-tenue">
                <IconoReloj
                  size={16}
                  aria-hidden
                  className="shrink-0 text-[var(--naranja-letra)]"
                />
                Ficha en la caja o en Estook antes de entrar
              </p>
            )}
            <button
              type="button"
              onClick={() => {
                setOlvidado(true);
                setPin('');
              }}
              className="min-h-toque self-center letra-[14px] font-semibold text-texto-tenue underline-offset-4 hover:underline"
            >
              ¿Has olvidado tu PIN?
            </button>
          </div>
        )}
      </section>

      {/* **Abajo, de lado a lado, de un vistazo** (Richi, 6-dic): compactas, aprovechando el ancho. */}
      {aparato.dueno === null && (
        <div className="max-md:hidden md:col-span-2 md:pb-[14px] md:pl-6 md:pr-[14px] lg:pl-8 min-[1440px]:pl-11">
          <LasTarjetas aparato={aparato} enLaCaja={enLaCaja} />
        </div>
      )}
    </main>
  );
}

/** El pie del panel: el logo de Estook y el nombre de la aplicación (maqueta del 4-dic). */
function ElPie() {
  const tema = usarElTemaElegido();
  const oscuro =
    tema === 'oscuro' ||
    (tema === 'auto' && !window.matchMedia('(prefers-color-scheme: light)').matches);
  return (
    <div className="flex items-center justify-between border-t border-[var(--linea-vidrio)] pt-[14px] max-md:hidden">
      <Logo alto={18} enOscuro={oscuro} />
      <small className="letra-[12px] font-semibold text-texto-tenue">Estook TPV</small>
    </div>
  );
}

/**
 * **A qué se entra** (el rediseño, 0148): el botón tocado en la puerta. La dirección se pone antes
 * del PIN, y al entrar la aplicación va ahí.
 */
type Intencion = 'entrar' | 'rapida' | 'tickets' | 'caja';

const DONDE_ENTRA: Readonly<Record<Intencion, (cajaAbierta: boolean) => string>> = {
  entrar: () => '/',
  rapida: () => '/rapida',
  tickets: () => '/facturas',
  caja: (abierta) => `/caja/${abierta ? 'cerrar' : 'abrir'}`,
};

interface LoQueSeVaAHacer {
  readonly titulo: string;
  readonly detalle: string | null;
  readonly icono: Icono;
  readonly color: string;
}

const COMO_SE_VE_LA_INTENCION: Readonly<
  Record<Intencion, (cajaAbierta: boolean) => LoQueSeVaAHacer>
> = {
  entrar: () => ({
    titulo: 'Entrar',
    detalle: null,
    icono: IconoPersona,
    color: 'bg-naranja text-sobre-naranja',
  }),
  rapida: () => ({
    titulo: 'Venta rápida',
    detalle: null,
    icono: IconoPrisa,
    color: 'bg-mesa-sin-pedir text-sobre-mesa-sin-pedir',
  }),
  tickets: () => ({
    titulo: 'Tickets',
    detalle: null,
    icono: IconoCuenta,
    color: 'bg-info-suave text-info',
  }),
  caja: (abierta) => ({
    titulo: abierta ? 'Cerrar caja' : 'Abrir caja',
    detalle: 'De quien lleva la caja. Si no la llevas, lo aprueba un encargado.',
    icono: IconoDinero,
    color: abierta ? 'bg-atencion-suave text-atencion' : 'bg-bien-suave text-bien',
  }),
};

/** Uno de los tres de abajo (la caja, Tickets y Fichar): su icono en su cuadro de color y el nombre. */
function BotonPequeno({
  icono: Dibujo,
  titulo,
  detalle,
  etiqueta,
  color,
  onClick,
}: {
  readonly icono: Icono;
  readonly titulo: string;
  /** Debajo, en pequeño: «Cerrar» o «Abrir» en la caja (maqueta del 4-dic). */
  readonly detalle?: string;
  /** Lo que se lee en voz alta, si no es el título: «Cerrar caja». */
  readonly etiqueta?: string;
  /** El cuadro del icono, con su color: lo que hace que se reconozca de un vistazo. */
  readonly color: string;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      className="relieve-fuerte flex min-h-[clamp(88px,10vh,112px)] flex-col items-center justify-center gap-2 rounded-[20px] px-2 py-3 text-center letra-[14.5px] font-bold transition-transform active:scale-[0.98]"
    >
      <span
        aria-hidden
        className={`grid size-[46px] shrink-0 place-items-center rounded-[14px] ${color}`}
      >
        <Dibujo size={23} />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="break-words">{titulo}</span>
        {detalle !== undefined && (
          <span className="letra-[11.5px] font-semibold text-texto-tenue">{detalle}</span>
        )}
      </span>
    </button>
  );
}

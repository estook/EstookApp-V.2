import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { elAparato as elNavegador, type ErrorDeLaApi } from '@estook/cliente-api';
import {
  irAGoogle,
  laVueltaDeGoogle,
  laVueltaDeGoogleEnLaCaja,
  type VueltaDeGoogle,
} from '@estook/cliente-api/con-google';
import { CODIGO_PARA_VINCULAR, elCodigoDeLaDireccion } from '@estook/dominio';
import { ErrorEnCristiano } from '@estook/ui';
import { crearClienteDelTpv, LA_VERSION } from '../datos/cliente.ts';
import { laCajaParaWindows } from '../datos/laCajaParaWindows.ts';
import type { AparatoVinculado, DondeSePuedeVincular, QueSera } from '../datos/tipos.ts';
import { Teclado } from './Teclado.tsx';
import { cifraDeLaTecla } from './teclas.ts';
import { ElegirQueSera, Pastilla } from './ElegirQueSera.tsx';

/**
 * **Vincular este aparato** (maqueta 1; Anexo 11.3). Dos caminos:
 *
 *   · **Tengo un código** (lo normal): las seis cifras que se sacan en otro aparato del
 *     local, o el QR, que abre `estook.com/tpv/vincular#482913` y se vincula solo. El
 *     aparato llega ya con su función, su nombre y su local.
 *   · **Es el primero: entro con mi correo**: quien lleva el local, una vez, en este
 *     aparato. Elige qué es, y **su sesión se cierra al acabar**: lo que se queda es la
 *     llave del aparato.
 *
 * **Con Google** (la pausa del 8-nov, 0142): quien creó la cuenta con Google no tiene contraseña, y
 * no podía vincular el primero. Debajo de «Entrar», «Continuar con Google». **En la caja para Windows**
 * (0171) Google no deja entrar dentro de un programa: se abre en el navegador de Windows y vuelve
 * sola a la caja (`estook-tpv://`, desde la 1.8.0). Una caja de antes lo dice y deja el código.
 *
 * **Si el local ya tiene aparatos, primero «¿Es uno que ya tenías?»** (Richi, 28-oct: entrar
 * con el correo creaba «Caja 2» en el mismo ordenador). Elegido, vuelve ese mismo, con otra
 * llave, y la de antes deja de valer; «Es uno nuevo» sigue como siempre.
 */
export function Vincular({ alVincular }: { readonly alVincular: (v: AparatoVinculado) => void }) {
  // La vuelta de Google, si se llega de allí: se lee una vez y se quita de la dirección (0142).
  const [vueltaDeGoogle] = useState<VueltaDeGoogle | null>(() => laVueltaDeGoogle());
  const [conCorreo, setConCorreo] = useState(vueltaDeGoogle !== null);
  // **Dentro de la caja para Windows** (0119): lo normal es pasarle la caja del navegador.
  const enLaApp = laCajaParaWindows() !== null;
  return (
    <main className="flex min-h-pantalla flex-col bg-fondo text-texto lg:flex-row">
      <section className="flex flex-col gap-e5 border-borde bg-superficie p-e5 lg:w-[28rem] lg:border-r lg:p-e7">
        <div className="flex items-center gap-e3">
          <span className="flex size-12 items-center justify-center rounded-grande bg-naranja text-pantalla font-bold text-sobre-naranja">
            E
          </span>
          <span className="flex flex-col">
            <span className="text-pantalla font-bold">Estook TPV</span>
            <span className="text-secundario text-texto-tenue">Sala, caja y cocina</span>
          </span>
        </div>
        <h1 className="text-cifra font-bold">
          {enLaApp ? 'Pasa aquí tu caja' : 'Vincula este aparato a tu local'}
        </h1>
        <p className="text-cuerpo text-texto-suave">
          Una vez y ya está. Después, cada persona entra con su PIN, el mismo con el que ficha.
        </p>
        {!conCorreo && enLaApp && (
          <ol className="flex flex-col gap-e3 text-cuerpo text-texto-suave">
            <Paso n={1}>
              En la caja del navegador:{' '}
              <b className="text-texto">
                Ajustes del TPV › Aparatos › esta caja › «Pasar a la app»
              </b>
              .
            </Paso>
            <Paso n={2}>
              Sale un código de 6 cifras que dura 10 minutos. Escríbelo aquí: llega con su nombre,
              su cajón y sus impresoras.
            </Paso>
            <Paso n={3}>¿Es un PC nuevo y no hay caja todavía? Entra con tu correo, abajo.</Paso>
          </ol>
        )}
        {!conCorreo && !enLaApp && (
          <ol className="flex flex-col gap-e3 text-cuerpo text-texto-suave">
            <Paso n={1}>
              En otro aparato del local:{' '}
              <b className="text-texto">Ajustes del TPV › Aparatos › Añadir</b>. Pídeselo a quien
              lleva el local.
            </Paso>
            <Paso n={2}>
              Sale un código de 6 cifras que dura 10 minutos. Escríbelo aquí, o lee su QR con la
              cámara.
            </Paso>
            <Paso n={3}>El código ya dice qué es: caja, comandero o el aparato para fichar.</Paso>
          </ol>
        )}
        <div className="flex-1" />
        <div className="flex flex-col gap-e2 rounded-grande bg-charcoal p-e4">
          {conCorreo ? (
            <>
              <span className="font-semibold">¿Tienes un código?</span>
              <button
                type="button"
                className="self-start text-cuerpo font-bold text-naranja"
                onClick={() => {
                  setConCorreo(false);
                }}
              >
                Vincular con un código
              </button>
            </>
          ) : (
            <>
              <span className="font-semibold">¿Es el primer aparato del local?</span>
              <span className="text-secundario text-texto-tenue">
                Entra una vez con el correo de quien lleva el local.
              </span>
              <button
                type="button"
                className="self-start text-cuerpo font-bold text-naranja"
                onClick={() => {
                  setConCorreo(true);
                }}
              >
                Entrar con mi correo
              </button>
            </>
          )}
        </div>
      </section>
      <section className="flex flex-1 flex-col items-center justify-center gap-e5 p-e5">
        {conCorreo ? (
          <ConMiCorreo
            alVincular={alVincular}
            vueltaDeGoogle={vueltaDeGoogle}
            enLaApp={enLaApp}
            alTenerUnCodigo={() => {
              setConCorreo(false);
            }}
          />
        ) : (
          <ConCodigo alVincular={alVincular} />
        )}
      </section>
    </main>
  );
}

function Paso({ n, children }: { readonly n: number; readonly children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-e3">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-redondo bg-charcoal text-secundario font-bold text-texto">
        {n}
      </span>
      <span>{children}</span>
    </li>
  );
}

// ── Con el código ────────────────────────────────────────────────────────────

function ConCodigo({ alVincular }: { readonly alVincular: (v: AparatoVinculado) => void }) {
  const cliente = useMemo(() => crearClienteDelTpv({ token: () => null }), []);
  // El código que trae el QR (`#482913`): se lee una vez y se quita de la dirección.
  const [codigo, setCodigo] = useState(() => elCodigoDeLaDireccion(window.location) ?? '');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const yaProbado = useRef<string | null>(null);

  const vincular = useCallback(
    async (elCodigo: string) => {
      if (yaProbado.current === elCodigo) return;
      yaProbado.current = elCodigo;
      setOcupado(true);
      setError(null);
      const respuesta = await cliente.ejecutar<AparatoVinculado>('vincular_con_codigo', {
        codigo: elCodigo,
        version: LA_VERSION,
      });
      setOcupado(false);
      if (respuesta.ok) {
        window.history.replaceState(null, '', import.meta.env.BASE_URL);
        alVincular(respuesta.datos);
        return;
      }
      setError(respuesta.error);
      setCodigo('');
      yaProbado.current = null;
    },
    [cliente, alVincular],
  );

  // **Al escribir la sexta cifra se vincula solo**, y también al llegar con el QR.
  useEffect(() => {
    if (codigo.length === CODIGO_PARA_VINCULAR.cifras) void vincular(codigo);
  }, [codigo, vincular]);

  const teclear = useCallback(
    (cifra: string) => {
      if (ocupado) return;
      setError(null);
      setCodigo((c) => (c.length >= CODIGO_PARA_VINCULAR.cifras ? c : `${c}${cifra}`));
    },
    [ocupado],
  );
  const borrar = useCallback(() => {
    setCodigo((c) => c.slice(0, -1));
  }, []);

  useEffect(() => {
    const alPulsar = (evento: KeyboardEvent) => {
      const tecla = cifraDeLaTecla(evento);
      if (tecla === 'borrar') borrar();
      else if (tecla !== null) teclear(tecla);
    };
    window.addEventListener('keydown', alPulsar);
    return () => {
      window.removeEventListener('keydown', alPulsar);
    };
  }, [teclear, borrar]);

  return (
    <div className="flex w-full max-w-[24rem] flex-col items-center gap-e5">
      <span className="text-seccion font-semibold text-texto-suave">El código de vinculación</span>
      {/* En el móvil más pequeño (320 px) las seis casillas encogen en vez de desbordar. */}
      <div
        className="flex w-full justify-center gap-e2"
        role="img"
        aria-label={`${String(codigo.length)} de 6 cifras`}
      >
        {Array.from({ length: CODIGO_PARA_VINCULAR.cifras }, (_, i) => (
          <span
            key={i}
            className={[
              'flex h-16 w-12 min-w-0 items-center justify-center rounded-grande bg-superficie text-cifra-media font-bold',
              i < codigo.length
                ? 'border-2 border-naranja'
                : 'border-2 border-borde text-texto-tenue',
            ].join(' ')}
          >
            {codigo[i] ?? '·'}
          </span>
        ))}
      </div>
      {error !== null && <ErrorEnCristiano error={error} />}
      <Teclado alTeclear={teclear} alBorrar={borrar} ocupado={ocupado} redondo={false} />
      <span className="text-center text-secundario text-texto-tenue">
        {ocupado
          ? 'Vinculando…'
          : 'Al escribir la sexta cifra se vincula solo. Con el QR, ábrelo con la cámara de este aparato.'}
      </span>
    </div>
  );
}

// ── El primero, con el correo ────────────────────────────────────────────────

type Paso =
  | { readonly que: 'entrar' }
  | { readonly que: 'doble_factor' }
  | { readonly que: 'elegir_local'; readonly donde: DondeSePuedeVincular['locales'] }
  | { readonly que: 'que_sera'; readonly local: ElLocal }
  | { readonly que: 'cual_es'; readonly local: ElLocal }
  | { readonly que: 'confirmar'; readonly local: ElLocal; readonly aparato: AparatoDeAntes }
  | {
      readonly que: 'tu_pin';
      readonly pin: string;
      readonly local: string;
      readonly vinculado: AparatoVinculado;
    };

type ElLocal = DondeSePuedeVincular['locales'][number];

/** Lo que devuelven `entrar` y `entrar_con_google`: la sesión, solo para vincular. */
interface Entrado {
  readonly token: string;
  readonly faltaDobleFactor: boolean;
  readonly debeActivarDobleFactor: boolean;
  readonly debeCambiarClave: boolean;
}

/** La «G» de Google con sus colores, como piden sus normas para el botón. */
function LaGDeGoogle() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className="size-5 shrink-0">
      <path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z"
      />
      <path
        fill="#FBBC05"
        d="M10.6 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.2-8.5 2.2-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"
      />
    </svg>
  );
}
type AparatoDeAntes = NonNullable<ElLocal['deAntes']>[number];

/** Con aparatos en el local, primero «¿Es uno que ya tenías?»; sin ninguno, qué es. */
function primerPaso(local: ElLocal): Paso {
  return (local.deAntes ?? []).length > 0 ? { que: 'cual_es', local } : { que: 'que_sera', local };
}

function ConMiCorreo({
  alVincular,
  vueltaDeGoogle,
  enLaApp,
  alTenerUnCodigo,
}: {
  readonly alVincular: (v: AparatoVinculado) => void;
  readonly vueltaDeGoogle: VueltaDeGoogle | null;
  readonly enLaApp: boolean;
  readonly alTenerUnCodigo: () => void;
}) {
  // **La sesión vive solo en la memoria y solo para esto**: no se guarda en el aparato,
  // y la API la cierra al vincular (Anexo 11.3).
  const token = useRef<string | null>(null);
  const cliente = useMemo(() => crearClienteDelTpv({ token: () => token.current }), []);
  const [paso, setPaso] = useState<Paso>({ que: 'entrar' });
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [codigo, setCodigo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  /** «No recuerdo mi PIN»: quien vincula saca uno nuevo para este local (0109). */
  const [pinNuevo, setPinNuevo] = useState(false);
  /** El cliente de Google de Estook, si el servidor lo tiene (0142). Sin él, no sale el botón. */
  const [clienteDeGoogle, setClienteDeGoogle] = useState<string | null>(null);
  /** Google abierto en el navegador de Windows, esperando a que vuelva a la caja (0171). */
  const [esperandoAGoogle, setEsperandoAGoogle] = useState(false);
  /** Una caja de antes de la 1.8.0, que no sabe entrar con Google (0171). */
  const [cajaDeAntes, setCajaDeAntes] = useState(false);
  const vueltaGastada = useRef(false);

  async function dondeSePuede() {
    const respuesta = await cliente.consultar<DondeSePuedeVincular>('donde_puedo_vincular');
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    const { locales } = respuesta.datos;
    if (locales.length === 0) {
      setAviso('Tu puesto no vincula aparatos. Lo hace quien lleva el local: pídeselo.');
      token.current = null;
      setPaso({ que: 'entrar' });
    } else if (locales.length === 1 && locales[0] !== undefined) {
      setPaso(primerPaso(locales[0]));
    } else {
      setPaso({ que: 'elegir_local', donde: locales });
    }
  }

  async function entrar() {
    setOcupado(true);
    setError(null);
    setAviso(null);
    const respuesta = await cliente.ejecutar<Entrado>('entrar', {
      correo: correo.trim(),
      contrasena,
      aparato: elNavegador() ?? undefined,
    });
    setOcupado(false);
    setContrasena('');
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await trasEntrar(respuesta.datos);
  }

  // ── Con Google (0142) ─────────────────────────────────────────────────────
  useEffect(() => {
    void cliente
      .consultar<{ google: { clienteId: string } | null }>('como_se_entra')
      .then((respuesta) => {
        if (respuesta.ok) setClienteDeGoogle(respuesta.datos.google?.clienteId ?? null);
      });
  }, [cliente]);

  async function irConGoogle() {
    if (clienteDeGoogle === null) return;
    if (enLaApp) {
      // **En la caja para Windows** (0171): Google, en el navegador de Windows; vuelve sola.
      const abrir = laCajaParaWindows()?.irAGoogle;
      if (abrir === undefined) {
        setCajaDeAntes(true);
        return;
      }
      setError(null);
      setAviso(null);
      try {
        await irAGoogle(
          clienteDeGoogle,
          { intencion: 'entrar' },
          `${window.location.origin}${import.meta.env.BASE_URL}`,
          abrir,
        );
        setEsperandoAGoogle(true);
      } catch {
        setAviso(
          'No se ha podido abrir el navegador de Windows. Vuelve a pulsar «Continuar con Google».',
        );
      }
      return;
    }
    setOcupado(true);
    try {
      await irAGoogle(
        clienteDeGoogle,
        { intencion: 'entrar' },
        `${window.location.origin}${import.meta.env.BASE_URL}`,
      );
    } catch {
      setOcupado(false);
      setAviso('Este navegador no deja entrar con Google. Entra con tu correo y tu contraseña.');
    }
  }

  /** La vuelta de Google, de la web o de la caja: se canjea y sigue como con el correo. */
  async function canjear(vuelta: VueltaDeGoogle) {
    if ('fallo' in vuelta) {
      setAviso(vuelta.fallo);
      return;
    }
    setOcupado(true);
    const navegador = elNavegador();
    const respuesta = await cliente.ejecutar<Entrado>('entrar_con_google', {
      codigo: vuelta.codigo,
      verificador: vuelta.verificador,
      redireccion: vuelta.redireccion,
      intencion: 'entrar',
      ...(navegador === null ? {} : { aparato: navegador }),
    });
    setOcupado(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await trasEntrar(respuesta.datos);
  }
  const elCanje = useRef(canjear);
  elCanje.current = canjear;

  // Al volver de Google en esta página se canjea una vez.
  useEffect(() => {
    if (vueltaDeGoogle === null || vueltaGastada.current) return;
    vueltaGastada.current = true;
    void elCanje.current(vueltaDeGoogle);
  }, [vueltaDeGoogle]);

  // **En la caja para Windows** (0171): la vuelta llega por el programa, desde el navegador.
  useEffect(() => {
    const escuchar = enLaApp ? laCajaParaWindows()?.alVolverDeGoogle : undefined;
    if (escuchar === undefined) return undefined;
    return escuchar((vuelta) => {
      setEsperandoAGoogle(false);
      void elCanje.current(laVueltaDeGoogleEnLaCaja(vuelta));
    });
  }, [enLaApp]);

  /** Tras entrar con el correo o con Google: lo que falte, y dónde se puede vincular. */
  async function trasEntrar(datos: Entrado) {
    token.current = datos.token;
    if (datos.debeCambiarClave || datos.debeActivarDobleFactor) {
      setAviso(
        datos.debeCambiarClave
          ? 'Antes tienes que poner tu propia contraseña: entra en Estook, cámbiala y vuelve aquí.'
          : 'Tu cuenta tiene que activar el segundo factor: hazlo en Estook › Ajustes › Tu cuenta y vuelve aquí.',
      );
      token.current = null;
      return;
    }
    if (datos.faltaDobleFactor) {
      setPaso({ que: 'doble_factor' });
      return;
    }
    await dondeSePuede();
  }

  async function superar() {
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar<{ superado: boolean }>('superar_doble_factor', {
      codigo: codigo.trim(),
    });
    setOcupado(false);
    setCodigo('');
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await dondeSePuede();
  }

  async function vincular(localId: string, que: QueSera, vuelve?: string) {
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar<AparatoVinculado>('vincular_el_primer_aparato', {
      local_id: localId,
      ...que,
      version: LA_VERSION,
      ...(pinNuevo ? { pin_nuevo: true } : {}),
      ...(vuelve === undefined ? {} : { vuelve_terminal_id: vuelve }),
    });
    setOcupado(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    token.current = null;
    // **Su PIN, una vez** (0109): quien crea el restaurante no tenía ninguno, y sin él
    // no podía entrar en su propio TPV.
    if (respuesta.datos.tuPinNuevo !== null) {
      setPaso({
        que: 'tu_pin',
        pin: respuesta.datos.tuPinNuevo,
        local: respuesta.datos.aparato.local.nombre,
        vinculado: respuesta.datos,
      });
      return;
    }
    alVincular(respuesta.datos);
  }

  const campo =
    'min-h-toque-cocina w-full rounded-grande border-2 border-borde bg-superficie px-e4 text-seccion text-texto';

  return (
    <div className="flex w-full max-w-[52rem] flex-col gap-e5">
      {aviso !== null && (
        <p
          role="status"
          className="rounded-grande bg-atencion-suave p-e4 text-cuerpo text-atencion"
        >
          {aviso}
        </p>
      )}
      {error !== null && <ErrorEnCristiano error={error} />}

      {paso.que === 'entrar' && (
        <form
          className="mx-auto flex w-full max-w-[24rem] flex-col gap-e4"
          onSubmit={(e) => {
            e.preventDefault();
            void entrar();
          }}
        >
          <h2 className="text-pantalla font-bold">Entra con tu correo</h2>
          <label className="flex flex-col gap-e2">
            <span className="text-secundario font-semibold text-texto-tenue">Correo</span>
            <input
              type="email"
              autoComplete="username"
              required
              value={correo}
              onChange={(e) => {
                setCorreo(e.target.value);
              }}
              className={campo}
            />
          </label>
          <label className="flex flex-col gap-e2">
            <span className="text-secundario font-semibold text-texto-tenue">Contraseña</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={contrasena}
              onChange={(e) => {
                setContrasena(e.target.value);
              }}
              className={campo}
            />
          </label>
          <button
            type="submit"
            disabled={ocupado}
            className="min-h-toque-cocina rounded-grande bg-naranja text-seccion font-bold text-sobre-naranja disabled:opacity-60"
          >
            {ocupado ? 'Entrando…' : 'Entrar'}
          </button>
          {clienteDeGoogle !== null && (
            <>
              <div className="flex items-center gap-e3 text-secundario text-texto-tenue">
                <span className="h-px flex-1 bg-borde" />o<span className="h-px flex-1 bg-borde" />
              </div>
              <button
                type="button"
                disabled={ocupado}
                onClick={() => {
                  void irConGoogle();
                }}
                className="flex min-h-toque-cocina items-center justify-center gap-e3 rounded-grande border-2 border-borde bg-white text-seccion font-semibold text-[#1f1f1f] disabled:opacity-60"
              >
                <LaGDeGoogle />
                Continuar con Google
              </button>
            </>
          )}
          {esperandoAGoogle && (
            <div
              role="status"
              className="flex flex-col gap-e3 rounded-grande bg-superficie p-e4 text-cuerpo"
            >
              <b>Sigue en el navegador: elige tu cuenta de Google.</b>
              <span className="text-texto-suave">
                Al acabar, el navegador pregunta si abre Estook TPV: pulsa «Abrir» y la caja sigue
                sola.
              </span>
              <button
                type="button"
                onClick={() => {
                  setEsperandoAGoogle(false);
                }}
                className="self-start text-cuerpo font-bold text-naranja"
              >
                Cancelar
              </button>
            </div>
          )}
          {cajaDeAntes && (
            <div
              role="status"
              className="flex flex-col gap-e3 rounded-grande bg-superficie p-e4 text-cuerpo"
            >
              <b>Esta caja es de antes de la 1.8.0 y aún no entra con Google.</b>
              <span className="text-texto-suave">
                Se actualiza sola: ciérrala y vuelve a abrirla. Mientras tanto, se vincula con un
                código:
              </span>
              <ol className="flex list-decimal flex-col gap-e1 pl-e5 text-texto-suave">
                <li>En tu móvil, entra en Estook (también con Google).</li>
                <li>
                  Ve a{' '}
                  <b className="text-texto">Ajustes › Ventas y canales › «Vincular un aparato»</b> y
                  elige «Caja».
                </li>
                <li>Sale un código de 6 cifras: escríbelo aquí.</li>
              </ol>
              <button
                type="button"
                onClick={alTenerUnCodigo}
                className="min-h-toque-cocina rounded-grande bg-naranja text-seccion font-bold text-sobre-naranja"
              >
                Ya tengo el código
              </button>
            </div>
          )}
          <p className="text-secundario text-texto-tenue">
            Tu sesión no se queda en este aparato: al vincularlo se cierra, y cada uno entra con su
            PIN.
          </p>
        </form>
      )}

      {paso.que === 'doble_factor' && (
        <form
          className="mx-auto flex w-full max-w-[24rem] flex-col gap-e4"
          onSubmit={(e) => {
            e.preventDefault();
            void superar();
          }}
        >
          <h2 className="text-pantalla font-bold">El código de tu aplicación</h2>
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="Código del segundo factor"
            value={codigo}
            onChange={(e) => {
              setCodigo(e.target.value);
            }}
            className={campo}
          />
          <button
            type="submit"
            disabled={ocupado || codigo.trim().length < 6}
            className="min-h-toque-cocina rounded-grande bg-naranja text-seccion font-bold text-sobre-naranja disabled:opacity-60"
          >
            {ocupado ? 'Comprobando…' : 'Seguir'}
          </button>
        </form>
      )}

      {paso.que === 'elegir_local' && (
        <div className="flex flex-col gap-e4">
          <h2 className="text-pantalla font-bold">¿De qué local es este aparato?</h2>
          <div role="radiogroup" aria-label="El local" className="flex flex-wrap gap-e2">
            {paso.donde.map((l) => (
              <Pastilla
                key={l.id}
                puesta={false}
                alElegir={() => {
                  setPaso(primerPaso(l));
                }}
              >
                {l.nombre}
              </Pastilla>
            ))}
          </div>
        </div>
      )}

      {paso.que === 'cual_es' && (
        <div className="flex flex-col gap-e4">
          <div className="flex flex-col">
            <span className="text-secundario text-texto-tenue">{paso.local.nombre}</span>
            <h2 className="text-cifra-media font-bold">¿Es uno que ya tenías?</h2>
          </div>
          <p className="text-cuerpo text-texto-suave">
            Si este aparato ya estaba vinculado (borraron la app o cambió el navegador), elígelo:
            vuelve con su nombre y lo suyo, y donde estuviera antes deja de valer.
          </p>
          <div role="radiogroup" aria-label="Los que ya hay" className="flex flex-wrap gap-e2">
            {(paso.local.deAntes ?? []).map((a) => (
              <Pastilla
                key={a.id}
                puesta={false}
                alElegir={() => {
                  setPaso({ que: 'confirmar', local: paso.local, aparato: a });
                }}
              >
                {a.nombre}
              </Pastilla>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setPaso({ que: 'que_sera', local: paso.local });
            }}
            className="min-h-toque-cocina self-start rounded-grande bg-charcoal px-e5 text-seccion font-bold"
          >
            No, es uno nuevo
          </button>
        </div>
      )}

      {paso.que === 'confirmar' && (
        <div className="flex flex-col gap-e4">
          <div className="flex flex-col">
            <span className="text-secundario text-texto-tenue">{paso.local.nombre}</span>
            <h2 className="text-cifra-media font-bold">
              ¿Volver a vincular {paso.aparato.nombre}?
            </h2>
          </div>
          <p className="text-cuerpo text-texto-suave">
            Este aparato pasa a ser {paso.aparato.nombre}.{' '}
            {paso.aparato.vistoEn === null
              ? 'No se había usado nunca.'
              : `Se usó por última vez el ${new Date(paso.aparato.vistoEn).toLocaleString('es-ES', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.`}{' '}
            <b className="text-texto">Si sigue encendido en otro sitio, allí deja de valer.</b>
          </p>
          <label className="flex min-h-toque items-center gap-e3 text-cuerpo">
            <input
              type="checkbox"
              checked={pinNuevo}
              onChange={(e) => {
                setPinNuevo(e.target.checked);
              }}
              className="size-6 accent-naranja"
            />
            No recuerdo mi PIN de este local: dame uno nuevo
          </label>
          <span className="flex flex-wrap gap-e3">
            <button
              type="button"
              disabled={ocupado}
              onClick={() => {
                void vincular(
                  paso.local.id,
                  { funcion: paso.aparato.funcion, nombre: paso.aparato.nombre },
                  paso.aparato.id,
                );
              }}
              className="min-h-toque-cocina rounded-grande bg-naranja px-e5 text-seccion font-bold text-sobre-naranja disabled:opacity-60"
            >
              {ocupado ? 'Vinculando…' : `Sí, es ${paso.aparato.nombre}`}
            </button>
            <button
              type="button"
              onClick={() => {
                setPaso({ que: 'cual_es', local: paso.local });
              }}
              className="min-h-toque-cocina rounded-grande border-2 border-borde px-e5 font-bold"
            >
              No
            </button>
          </span>
        </div>
      )}

      {paso.que === 'que_sera' && (
        <div className="flex flex-col gap-e4">
          <div className="flex flex-col">
            <span className="text-secundario text-texto-tenue">
              Vinculado a {paso.local.nombre}
            </span>
            <h2 className="text-cifra-media font-bold">¿Qué es este aparato?</h2>
          </div>
          <ElegirQueSera
            cajones={paso.local.cajones}
            personas={paso.local.personas}
            reparten={paso.local.reparten}
            losQueHay={paso.local.aparatos}
            textoDelBoton="Listo"
            ocupado={ocupado}
            alElegir={(que) => {
              void vincular(paso.local.id, que);
            }}
          />
          <label className="flex min-h-toque items-center gap-e3 text-cuerpo">
            <input
              type="checkbox"
              checked={pinNuevo}
              onChange={(e) => {
                setPinNuevo(e.target.checked);
              }}
              className="size-6 accent-naranja"
            />
            No recuerdo mi PIN de este local: dame uno nuevo
          </label>
          <p className="text-secundario text-texto-tenue">
            Al tocar «Listo» tu sesión se cierra en este aparato: se queda con su propia llave y
            cada uno entra con su PIN. Si no tienes PIN en este local, te damos uno. Se cambia
            cuando quieras en Ajustes del TPV › Aparatos.
          </p>
        </div>
      )}

      {paso.que === 'tu_pin' && (
        <div role="status" className="mx-auto flex w-full max-w-[28rem] flex-col gap-e4">
          <h2 className="text-cifra-media font-bold">Tu PIN de {paso.local}</h2>
          <p className="text-cuerpo text-texto-suave">
            Es el que tecleas para entrar en este aparato y para fichar.{' '}
            <b className="text-texto">Se enseña una sola vez</b>: apúntalo. Si lo olvidas, saca otro
            en «¿Has olvidado tu PIN?».
          </p>
          <span className="text-center text-[2.75rem] font-bold tracking-[0.2em] tabular-nums">
            {paso.pin}
          </span>
          <button
            type="button"
            onClick={() => {
              alVincular(paso.vinculado);
            }}
            className="min-h-toque-cocina rounded-grande bg-naranja text-seccion font-bold text-sobre-naranja"
          >
            Ya lo tengo apuntado
          </button>
        </div>
      )}
    </div>
  );
}

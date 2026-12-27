import { useState, type FormEvent } from 'react';
import { porQueNoValeLaClave } from '@estook/dominio';
import { Boton, Campo, CampoDeClaveNueva, EstadoVacio, ErrorEnCristiano } from '@estook/ui';
import { crearCliente, type ErrorDeLaApi } from '@estook/cliente-api';
import { DIRECCION_DE_LA_API, elAparato, guardarToken } from '../datos/cliente.ts';
import { BotonDeLaPuerta, MarcoDeLaPuerta } from './Formas.tsx';
import { guardarLaLlave, olvidarLaLlave, recordarComoEntro } from './laUltimaVez.ts';
import { Dibujo, ParaQueSirve } from './PiezasDelPin.tsx';

/**
 * Los dos enlaces de recuperar el acceso (0109), abiertos desde el correo:
 *
 *   · **la contraseña**: se escribe la nueva dos veces, y las sesiones de antes se cierran
 *   · **el PIN**: un PIN nuevo para un local, **enseñado una vez**, y «Entrar ya» (0200)
 *
 * Como el cambio de correo, van antes que cualquier otra puerta y se llaman **sin
 * token**: el enlace es lo que vale. Y **abrirlo no hace nada**: hay que pulsar, porque
 * los antivirus de algunos correos abren los enlaces solos y gastarían el enlace.
 */
export function EnlaceDeAcceso({
  enlace,
}: {
  readonly enlace: { readonly que: 'contrasena' | 'pin'; readonly token: string };
}) {
  if (enlace.que === 'pin') return <ElPin token={enlace.token} />;
  return (
    <main className="flex min-h-dvh items-center justify-center bg-fondo px-e4 pt-[env(safe-area-inset-top)]">
      <div className="w-full max-w-[30rem]">
        <LaContrasena token={enlace.token} />
      </div>
    </main>
  );
}

/** A Estook, sin el enlace en la dirección: si se recargara, no se repetiría nada. */
function aEstook() {
  window.location.replace(window.location.pathname);
}

function cliente() {
  return crearCliente({ base: DIRECCION_DE_LA_API, token: null });
}

function LaContrasena({ token }: { readonly token: string }) {
  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [puesta, setPuesta] = useState(false);
  const noCoinciden = repetida !== '' && repetida !== nueva;
  const [falta, setFalta] = useState<string | null>(null);

  async function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    const porque = porQueNoValeLaClave(nueva);
    setFalta(porque);
    if (enviando || noCoinciden || porque !== null) return;
    setEnviando(true);
    setError(null);
    const respuesta = await cliente().ejecutar('poner_contrasena_con_enlace', {
      enlace: token,
      contrasena: nueva,
    });
    setEnviando(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    setPuesta(true);
  }

  if (puesta) {
    return (
      <EstadoVacio
        esLaPagina
        dibujo="todo-en-orden"
        titulo="Contraseña puesta"
        frase="Ya puedes entrar en Estook con tu correo y esta contraseña. Por seguridad, se han cerrado las sesiones que tuvieras abiertas."
        accion={
          <Boton tono="principal" onClick={aEstook}>
            Entrar en Estook
          </Boton>
        }
      />
    );
  }

  return (
    <section className="rounded-grande bg-superficie p-e5 shadow-s1">
      <h1 className="mb-e2 text-pantalla font-semibold">Pon tu contraseña</h1>
      <p className="mb-e4 text-secundario text-texto-suave">
        Es la de entrar en Estook con tu correo. Tu PIN no cambia.
      </p>
      <form
        onSubmit={(evento) => {
          void alEnviar(evento);
        }}
        className="flex flex-col gap-e4"
      >
        <CampoDeClaveNueva
          etiqueta="La nueva"
          value={nueva}
          falta={falta}
          onChange={(evento) => {
            setNueva(evento.target.value);
            setFalta(null);
          }}
          obligatorio
        />
        <Campo
          etiqueta="Repítela"
          tipo="contrasena"
          autoComplete="new-password"
          value={repetida}
          onChange={(evento) => {
            setRepetida(evento.target.value);
          }}
          {...(noCoinciden ? { error: 'No es igual que la de arriba.' } : {})}
          obligatorio
        />
        {error && <ErrorEnCristiano error={error} />}
        <Boton
          type="submit"
          tono="principal"
          cargando={enviando}
          textoCargando="Poniéndola"
          disabled={noCoinciden}
          ancho
        >
          Poner mi contraseña
        </Boton>
      </form>
    </section>
  );
}

interface PinNuevo {
  readonly pin: string;
  readonly local: string;
  /**
   * Con qué entrar ya en Estook desde aquí (0200): el correo que ha abierto vale por el código.
   * Una API de antes no lo dice.
   */
  readonly entrar?: {
    readonly llave: string;
    readonly correo: string;
    readonly nombre: string;
  } | null;
}

/** El PIN nuevo, con el aspecto de la puerta: de aquí se entra en Estook sin escribir nada más. */
function ElPin({ token }: { readonly token: string }) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [nuevo, setNuevo] = useState<PinNuevo | null>(null);
  const entrada = nuevo?.entrar ?? null;

  async function sacarlo() {
    setEnviando(true);
    setError(null);
    const respuesta = await cliente().ejecutar<PinNuevo>('pin_con_enlace', { enlace: token });
    setEnviando(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    setNuevo(respuesta.datos);
    const suya = respuesta.datos.entrar ?? null;
    if (suya !== null) guardarLaLlave(suya.correo, suya.llave);
  }

  async function entrarYa() {
    if (nuevo === null || entrada === null) return;
    setEnviando(true);
    setError(null);
    const aparato = elAparato();
    const respuesta = await cliente().ejecutar<{
      token: string;
      codigoCadaVez?: boolean;
    }>('entrar_en_estook_con_pin', {
      llave: entrada.llave,
      pin: nuevo.pin,
      ...(aparato === null ? {} : { aparato }),
    });
    if (!respuesta.ok) {
      setEnviando(false);
      setError(respuesta.error);
      return;
    }
    // Quien lleva un local necesita otro código la próxima vez: su llave ya no vale (0228).
    if (respuesta.datos.codigoCadaVez === true) olvidarLaLlave(entrada.correo);
    recordarComoEntro('pin', { correo: entrada.correo, nombre: entrada.nombre });
    guardarToken(respuesta.datos.token);
    aEstook();
  }

  if (nuevo === null) {
    return (
      <MarcoDeLaPuerta
        titulo="Saca tu PIN nuevo"
        frase="Sale una sola vez, así que tenlo a mano para apuntarlo. El de antes dejará de valer."
        aspecto="corta"
        encima={<Dibujo que="candado" />}
      >
        {error && <ErrorEnCristiano error={error} />}
        <BotonDeLaPuerta
          cargando={enviando}
          onClick={() => {
            void sacarlo();
          }}
        >
          Ver mi PIN nuevo
        </BotonDeLaPuerta>
      </MarcoDeLaPuerta>
    );
  }

  return (
    <MarcoDeLaPuerta
      titulo="Tu PIN nuevo"
      frase={`${nuevo.local} · apúntalo, el de antes ya no vale.`}
      aspecto="corta"
      centrado
    >
      <p
        className="el-pin"
        role="status"
        aria-label={`Tu PIN nuevo es ${Array.from(nuevo.pin).join(' ')}`}
      >
        {Array.from(nuevo.pin).map((cifra, n) => (
          <b key={n} aria-hidden="true">
            {cifra}
          </b>
        ))}
      </p>
      <ParaQueSirve enEstook={entrada !== null} />
      {error && <ErrorEnCristiano error={error} />}
      {entrada !== null ? (
        <BotonDeLaPuerta
          cargando={enviando}
          textoCargando="Entrando"
          onClick={() => {
            void entrarYa();
          }}
        >
          Entrar ya
        </BotonDeLaPuerta>
      ) : (
        <BotonDeLaPuerta onClick={aEstook}>Ya lo tengo apuntado</BotonDeLaPuerta>
      )}
    </MarcoDeLaPuerta>
  );
}

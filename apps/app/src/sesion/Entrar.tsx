import { useState, type FormEvent, type ReactNode } from 'react';
import { Aviso, ErrorEnCristiano } from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { hayApi } from '../datos/cliente.ts';
import {
  BotonDeGoogle,
  CampoDeLaPuerta,
  EnlaceDeLaPuerta,
  MarcoDeLaPuerta,
  Separador,
  type ComoSeEntra,
} from './Formas.tsx';
import { HeOlvidado, MiraTuCorreo } from './HeOlvidado.tsx';
import { laLlaveDe, laUltimaVez, type LaUltimaVez } from './laUltimaVez.ts';
import { ElCodigo, ElPin, LaContrasena, PinBloqueado } from './PasosDeEntrar.tsx';
import { BotonDeForma, LaCara, QuienEntra } from './PiezasDelPin.tsx';
import { irAGoogle } from '@estook/cliente-api/con-google';
import { usarSesion } from './Sesion.tsx';

/**
 * La pantalla de entrar (M4; con Google desde la 0042, y por pasos y con PIN desde la 0200).
 *
 * Primero **quién eres** —Google, o tu correo— y después **cómo quieres entrar**: con las seis
 * cifras que te dieron en el local, o con contraseña. La próxima vez, este aparato se acuerda:
 * «Hola, Sara», y su teclado delante.
 *
 *   · **PIN**: todo el que tiene uno (0228). Antes, un código al correo: sin él no se puede
 *     probar ni un PIN desde fuera. A la plantilla, la primera vez en cada aparato; a quien
 *     lleva un local, cada vez. A los diez fallos, ese PIN ya no abre Estook y se saca otro.
 *   · **Contraseña o Google**: quien los tenga. **Están siempre a la vista**: a quien no
 *     tiene PIN no le llega ningún código, y no puede quedarse esperándolo.
 *
 * ── Lo que no se hace aquí, a propósito ──────────────────────────────────────
 *
 * **No se dice si el correo existe**, ni si entra con PIN o con contraseña: la pantalla es la
 * misma, y lo que pasa de verdad lo cuenta el correo que le llega a su dueño.
 *
 * **Google no sale si no está conectado**, ni el PIN si la API todavía no lo sabe: un botón
 * que no lleva a ningún sitio es peor que no tener botón (0022). Lo dice `como_se_entra`.
 */
type Paso =
  | { readonly en: 'inicio' }
  | { readonly en: 'vuelve'; readonly ultima: LaUltimaVez }
  | { readonly en: 'codigo'; readonly peticion: string }
  | { readonly en: 'pin' | 'bloqueado' | 'mira-tu-correo' | 'contrasena' }
  | { readonly en: 'olvidado'; readonly que: 'pin' | 'contrasena'; readonly desde: Paso };

const INICIO: Paso = { en: 'inicio' };

/** Con PIN, solo si aquí sigue su llave: sin ella habría que pedirle el código otra vez. */
function porDondeSeEmpieza(): Paso {
  const ultima = laUltimaVez();
  if (ultima === null || (ultima.como === 'pin' && laLlaveDe(ultima.correo) === null)) {
    return INICIO;
  }
  return { en: 'vuelve', ultima };
}

export function Entrar({
  como,
  alCrearCuenta,
  avisoDeGoogle,
}: {
  readonly como: ComoSeEntra | undefined;
  readonly alCrearCuenta: () => void;
  /** Lo que ha pasado al volver de Google, si ha ido mal. */
  readonly avisoDeGoogle: ReactNode;
}) {
  const { cliente } = usarSesion();

  const [elPaso, setPaso] = useState<Paso>(porDondeSeEmpieza);
  const [correo, setCorreo] = useState(() => laUltimaVez()?.correo ?? '');
  const [faltaElCorreo, setFaltaElCorreo] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [pidiendo, setPidiendo] = useState(false);
  const [yendoAGoogle, setYendoAGoogle] = useState(false);

  // Lo que recuerda este aparato, si sigue pudiéndose: sin Google o sin PIN, se elige otra vez.
  const yaNoSePuede =
    elPaso.en === 'vuelve' &&
    ((elPaso.ultima.como === 'google' && como?.google === null) ||
      (elPaso.ultima.como === 'pin' && como !== undefined && como.conPin !== true));
  const paso = yaNoSePuede || !hayApi ? INICIO : elPaso;

  const conCorreo = como?.conCorreo !== false;
  // Mientras llega la respuesta, el PIN ya ocupa su sitio, como Google.
  const sinPin = como !== undefined && como.conPin !== true;

  function ir(a: Paso) {
    setError(null);
    setFaltaElCorreo(false);
    setPaso(a);
  }
  const alInicio = () => {
    ir(INICIO);
  };
  const olvide = (que: 'pin' | 'contrasena') => () => {
    ir({ en: 'olvidado', que, desde: paso });
  };

  /** Pide el código de la primera vez. Nulo si ha ido bien. */
  async function pedirElCodigo(): Promise<ErrorDeLaApi | null> {
    const respuesta = await cliente.ejecutar<{ peticion: string }>('pedir_codigo_para_entrar', {
      correo,
    });
    if (!respuesta.ok) return respuesta.error;
    setPaso({ en: 'codigo', peticion: respuesta.datos.peticion });
    return null;
  }

  async function conPin() {
    if (pidiendo) return;
    if (laLlaveDe(correo) !== null) {
      ir({ en: 'pin' });
      return;
    }
    setPidiendo(true);
    setError(null);
    const fallo = await pedirElCodigo();
    setPidiendo(false);
    // Desde «Teclea tu PIN» también se llega aquí: si el código no sale, se cuenta al principio.
    if (fallo !== null) {
      setPaso(INICIO);
      setError(fallo);
    }
  }

  function conCorreoEscrito(hacer: () => void) {
    if (correo.trim() === '') setFaltaElCorreo(true);
    else hacer();
  }

  async function conGoogle() {
    if (como?.google == null) return;
    setYendoAGoogle(true);
    try {
      await irAGoogle(como.google.clienteId, { intencion: 'entrar' });
    } catch {
      setYendoAGoogle(false);
    }
  }

  const otrasFormas = (
    <p className="dos-enlaces">
      <EnlaceDeLaPuerta
        onClick={() => {
          ir({ en: 'contrasena' });
        }}
      >
        Entrar con contraseña
      </EnlaceDeLaPuerta>
      {como?.google != null && (
        <EnlaceDeLaPuerta
          disabled={yendoAGoogle}
          onClick={() => {
            void conGoogle();
          }}
        >
          Entrar con Google
        </EnlaceDeLaPuerta>
      )}
    </p>
  );

  const elPin = (
    <ElPin
      correo={correo}
      alBloquearse={() => {
        ir({ en: 'bloqueado' });
      }}
      alFaltarElCodigo={() => {
        void conPin();
      }}
      alOlvidarlo={olvide('pin')}
    />
  );

  switch (paso.en) {
    case 'olvidado':
      return (
        <HeOlvidado
          que={paso.que}
          correoDeAntes={correo}
          alVolver={() => {
            ir(paso.desde);
          }}
          alAcabar={alInicio}
          otrasFormas={otrasFormas}
        />
      );

    case 'mira-tu-correo':
      return <MiraTuCorreo correo={correo} alVolver={alInicio} otrasFormas={otrasFormas} />;

    case 'codigo':
      return (
        <ElCodigo
          correo={correo.trim()}
          peticion={paso.peticion}
          alPedirOtro={pedirElCodigo}
          alConfirmar={() => {
            ir({ en: 'pin' });
          }}
          alVolver={alInicio}
          otrasFormas={otrasFormas}
        />
      );

    case 'bloqueado':
      return (
        <PinBloqueado
          correo={correo}
          alPedirlo={() => {
            ir({ en: 'mira-tu-correo' });
          }}
          alOlvidarLaContrasena={olvide('contrasena')}
          alVolver={alInicio}
          otrasFormas={otrasFormas}
        />
      );

    case 'pin':
      return (
        <MarcoDeLaPuerta titulo="Teclea tu PIN" centrado aspecto="corta" alVolver={alInicio}>
          <QuienEntra correo={correo} alCambiar={alInicio} />
          {elPin}
          {otrasFormas}
        </MarcoDeLaPuerta>
      );

    case 'contrasena':
      return (
        <MarcoDeLaPuerta titulo="Tu contraseña" aspecto="corta" alVolver={alInicio}>
          <QuienEntra correo={correo} alCambiar={alInicio} />
          <LaContrasena
            correo={correo}
            conCorreo={conCorreo}
            enfocar
            alOlvidarla={olvide('contrasena')}
          />
        </MarcoDeLaPuerta>
      );

    case 'vuelve': {
      const { como: comoEntro, nombre } = paso.ultima;
      return (
        <MarcoDeLaPuerta
          titulo={`Hola, ${nombre}`}
          aspecto="corta"
          encima={<LaCara nombre={nombre} />}
        >
          {avisoDeGoogle}
          {comoEntro === 'pin' && (
            <>
              {elPin}
              {otrasFormas}
            </>
          )}
          {comoEntro === 'contrasena' && (
            <LaContrasena
              correo={correo}
              conCorreo={conCorreo}
              alOlvidarla={olvide('contrasena')}
            />
          )}
          {comoEntro === 'google' && (
            <BotonDeGoogle
              cargando={yendoAGoogle}
              alPulsar={() => {
                void conGoogle();
              }}
            />
          )}
          <p className="dos-enlaces">
            {comoEntro !== 'pin' && (
              <EnlaceDeLaPuerta onClick={alInicio}>Entrar de otra forma</EnlaceDeLaPuerta>
            )}
            <EnlaceDeLaPuerta
              onClick={() => {
                setCorreo('');
                alInicio();
              }}
            >
              {`No soy ${nombre}`}
            </EnlaceDeLaPuerta>
          </p>
        </MarcoDeLaPuerta>
      );
    }

    case 'inicio':
  }

  return (
    <MarcoDeLaPuerta
      titulo="Entra en Estook"
      escena="entrar"
      aspecto="media"
      otroLado={
        <>
          ¿No tienes cuenta?{' '}
          <EnlaceDeLaPuerta onClick={alCrearCuenta}>Crear cuenta</EnlaceDeLaPuerta>
        </>
      }
    >
      {!hayApi ? (
        <Aviso tono="atencion" titulo="Todavía no hay servidor al que preguntar">
          La aplicación está publicada, pero la API aún no está desplegada, así que no hay dónde
          comprobar quién eres. En cuanto se despliegue, esta pantalla funciona sin tocar nada.
        </Aviso>
      ) : (
        <>
          {avisoDeGoogle}

          {/*
            Mientras llega `como_se_entra`, Google ya ocupa su sitio. Antes aparecía
            al llegar y empujaba el formulario unos 90 px: quien pulsaba en ese momento
            tocaba donde ya no estaba el botón y no pasaba nada (lo cazó Safari en las
            pruebas, 25-sep). Pulsarlo antes de tiempo no hace nada, y si al final Google
            no está conectado, se va.
          */}
          {(como === undefined || como.google != null) && (
            <>
              <BotonDeGoogle
                cargando={yendoAGoogle}
                alPulsar={() => {
                  void conGoogle();
                }}
              />
              <Separador />
            </>
          )}

          {/* La tecla «Intro» en el correo lleva a la contraseña, que sirve a todos. */}
          <form
            onSubmit={(evento: FormEvent) => {
              evento.preventDefault();
              conCorreoEscrito(() => {
                ir({ en: 'contrasena' });
              });
            }}
            className="caja-formulario"
            noValidate
          >
            <CampoDeLaPuerta
              etiqueta="Tu correo"
              tipo="correo"
              name="correo"
              autoComplete="username"
              placeholder="lola@casalola.es"
              value={correo}
              onChange={(evento) => {
                setCorreo(evento.target.value);
                setFaltaElCorreo(false);
              }}
              {...(faltaElCorreo ? { error: 'Escribe primero tu correo.', enfocar: true } : {})}
              obligatorio
            />
          </form>

          {error && <ErrorEnCristiano error={error} />}

          <p className="pregunta" id="como-quieres-entrar">
            ¿Cómo quieres entrar?
          </p>
          <div
            className={sinPin ? 'dos-formas una' : 'dos-formas'}
            role="group"
            aria-labelledby="como-quieres-entrar"
          >
            {!sinPin && (
              <BotonDeForma
                que="pin"
                cargando={pidiendo}
                onClick={() => {
                  conCorreoEscrito(() => {
                    void conPin();
                  });
                }}
                nota={
                  <>
                    Las 6 cifras que
                    <br />
                    usas en el local
                  </>
                }
              />
            )}
            <BotonDeForma
              que="contrasena"
              disabled={pidiendo}
              onClick={() => {
                conCorreoEscrito(() => {
                  ir({ en: 'contrasena' });
                });
              }}
              nota={
                <>
                  La que pusiste
                  <br />
                  en Estook
                </>
              }
            />
          </div>

          <p className="pequeno">
            ¿Te dieron de alta sin correo? Tú entras en los aparatos del local, con tu PIN.
          </p>

          <LaDemostracion />
        </>
      )}
    </MarcoDeLaPuerta>
  );
}

/**
 * «Verlo por dentro sin cuenta» · el modo demostración (M5).
 *
 * Va al final: quien llega aquí casi siempre viene a trabajar o a crear su cuenta.
 * Abre una sesión de **solo lectura** en el restaurante de ejemplo; no se puede
 * escribir nada, así que no hay nada que limpiar después.
 */
function LaDemostracion() {
  const { entrar, cliente } = usarSesion();
  const [entrando, setEntrando] = useState(false);
  const [noSePuede, setNoSePuede] = useState(false);

  async function mirar() {
    setEntrando(true);
    setNoSePuede(false);

    const respuesta = await cliente.ejecutar<{ token: string }>('entrar_en_demostracion', {});

    if (!respuesta.ok) {
      setNoSePuede(true);
      setEntrando(false);
      return;
    }

    await entrar(respuesta.datos.token);
    setEntrando(false);
  }

  if (noSePuede) {
    return <p className="pequeno">Ahora mismo no hay ninguna demostración montada.</p>;
  }

  return (
    <div className="al-final">
      <EnlaceDeLaPuerta
        disabled={entrando}
        onClick={() => {
          void mirar();
        }}
      >
        {entrando ? 'Abriendo…' : 'Verlo por dentro sin cuenta'}
      </EnlaceDeLaPuerta>
    </div>
  );
}

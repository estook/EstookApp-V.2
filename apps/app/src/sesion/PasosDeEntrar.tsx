import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { SEGUNDOS_ENTRE_CODIGOS } from '@estook/dominio';
import { ErrorEnCristiano } from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { elAparato, queClaseDeAparatoEs } from '../datos/cliente.ts';
import {
  BotonDeLaPuerta,
  CampoDeLaPuerta,
  EnlaceDeLaPuerta,
  LasSeisCifras,
  MarcoDeLaPuerta,
} from './Formas.tsx';
import { guardarLaLlave, laLlaveDe, olvidarLaLlave, recordarComoEntro } from './laUltimaVez.ts';
import { BotonSegundo, Dibujo, IconoDelSobre, QuienEntra, TecladoDelPin } from './PiezasDelPin.tsx';
import { usarSesion } from './Sesion.tsx';

/**
 * Los pasos de después del correo (0200): el código de la primera vez, el PIN, el PIN
 * bloqueado y la contraseña. La maqueta aprobada es `docs/maquetas/entrar-con-pin.html`.
 */

// ── El código, antes del PIN: la primera vez en cada aparato, o cada vez ─────

const ESTE: Record<ReturnType<typeof queClaseDeAparatoEs>, string> = {
  movil: 'este móvil',
  tablet: 'esta tablet',
  escritorio: 'este ordenador',
};

export function ElCodigo({
  correo,
  peticion,
  alPedirOtro,
  alConfirmar,
  alVolver,
  otrasFormas,
}: {
  readonly correo: string;
  readonly peticion: string;
  readonly alPedirOtro: () => Promise<ErrorDeLaApi | null>;
  readonly alConfirmar: () => void;
  readonly alVolver: () => void;
  /** La contraseña y Google: a quien no tiene PIN no le llega ningún código. */
  readonly otrasFormas: ReactNode;
}) {
  const { cliente } = usarSesion();
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [reenviado, setReenviado] = useState(false);
  const [espera, setEspera] = useState(SEGUNDOS_ENTRE_CODIGOS);

  useEffect(() => {
    if (espera <= 0) return;
    const reloj = window.setTimeout(() => {
      setEspera((antes) => antes - 1);
    }, 1_000);
    return () => {
      window.clearTimeout(reloj);
    };
  }, [espera]);

  async function comprobar(escrito: string) {
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar<{ llave: string }>('confirmar_codigo_para_entrar', {
      peticion,
      codigo: escrito,
    });
    setOcupado(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      setCodigo('');
      return;
    }
    guardarLaLlave(correo, respuesta.datos.llave);
    alConfirmar();
  }

  return (
    <MarcoDeLaPuerta
      titulo="Mira tu correo"
      frase={
        <>
          Si <strong>{correo}</strong> está en Estook, te acaba de llegar un código. Escríbelo aquí.
        </>
      }
      aspecto="corta"
      alVolver={alVolver}
      encima={<Dibujo que="sobre" />}
    >
      <LasSeisCifras
        soloLasCifras
        enfocar
        valor={codigo}
        alCambiar={(valor) => {
          if (ocupado) return;
          const escrito = valor.replace(/[^0-9]/g, '').slice(0, 6);
          setCodigo(escrito);
          // A la sexta se manda solo, como el PIN.
          if (escrito.length === 6) void comprobar(escrito);
        }}
      />
      {error && <ErrorEnCristiano error={error} />}
      {reenviado && error === null && (
        <p role="status" className="hecho-bien centro">
          Te hemos mandado otro código.
        </p>
      )}
      <p className="pequeno">
        Después, tu PIN. Si llevas un local, recursos humanos o la gestoría, te pediremos un código
        cada vez que entres. Si no, solo la primera vez en {ESTE[queClaseDeAparatoEs()]}.
      </p>
      <p className="dos-enlaces">
        <EnlaceDeLaPuerta
          disabled={espera > 0 || ocupado}
          onClick={() => {
            void (async () => {
              setError(null);
              setReenviado(false);
              setCodigo('');
              const fallo = await alPedirOtro();
              if (fallo !== null) setError(fallo);
              else setReenviado(true);
              setEspera(SEGUNDOS_ENTRE_CODIGOS);
            })();
          }}
        >
          {espera > 0 ? `Mandarme otro en ${String(espera)} s` : 'Mandarme otro'}
        </EnlaceDeLaPuerta>
      </p>
      {otrasFormas}
    </MarcoDeLaPuerta>
  );
}

// ── El PIN ───────────────────────────────────────────────────────────────────

/** Los puntos, el teclado y «He olvidado mi PIN». Con el correo, o con «Hola, Sara». */
export function ElPin({
  correo,
  alBloquearse,
  alFaltarElCodigo,
  alOlvidarlo,
}: {
  readonly correo: string;
  readonly alBloquearse: () => void;
  /** La llave de este aparato ya no vale, o ya se ha usado: se pide otro código. */
  readonly alFaltarElCodigo: () => void;
  readonly alOlvidarlo: () => void;
}) {
  const { cliente, entrar } = usarSesion();
  const [pin, setPin] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [quedan, setQuedan] = useState<number | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  async function comprobar(escrito: string) {
    const llave = laLlaveDe(correo);
    if (llave === null) {
      alFaltarElCodigo();
      return;
    }
    setOcupado(true);
    setError(null);
    const aparato = elAparato();
    const respuesta = await cliente.ejecutar<{
      token: string;
      /** Quien lleva un local necesita otro código la próxima vez (0228). */
      codigoCadaVez?: boolean;
    }>('entrar_en_estook_con_pin', {
      llave,
      pin: escrito,
      ...(aparato === null ? {} : { aparato }),
    });
    if (respuesta.ok) {
      if (respuesta.datos.codigoCadaVez === true) olvidarLaLlave(correo);
      recordarComoEntro('pin');
      await entrar(respuesta.datos.token);
      return;
    }
    setPin('');
    setOcupado(false);
    const { error: fallo } = respuesta;
    if (fallo.codigo === 'pin_incorrecto') {
      setQuedan(Number(fallo.detalle?.['quedan'] ?? 0));
    } else if (fallo.codigo === 'pin_bloqueado') {
      alBloquearse();
    } else if (fallo.codigo === 'aparato_sin_confirmar') {
      olvidarLaLlave(correo);
      alFaltarElCodigo();
    } else {
      setError(fallo);
    }
  }

  return (
    <>
      <TecladoDelPin
        valor={pin}
        ocupado={ocupado}
        alCambiar={(valor) => {
          setPin(valor);
          if (valor.length === 6) void comprobar(valor);
        }}
        {...(quedan === null
          ? {}
          : {
              mal: (
                <>
                  PIN incorrecto.{' '}
                  {quedan > 0 && (
                    <b>
                      {quedan === 1
                        ? 'Te queda 1 intento.'
                        : `Te quedan ${String(quedan)} intentos.`}
                    </b>
                  )}
                </>
              ),
            })}
      />
      {error && <ErrorEnCristiano error={error} />}
      <BotonSegundo icono={<IconoDelSobre />} onClick={alOlvidarlo}>
        He olvidado mi PIN
      </BotonSegundo>
    </>
  );
}

/** Diez fallos: ese PIN ya no abre Estook, y solo se arregla con uno nuevo. */
export function PinBloqueado({
  correo,
  alPedirlo,
  alOlvidarLaContrasena,
  alVolver,
  otrasFormas,
}: {
  readonly correo: string;
  /** Ya está pedido: la pantalla de «Mira tu correo». */
  readonly alPedirlo: () => void;
  readonly alOlvidarLaContrasena: () => void;
  readonly alVolver: () => void;
  readonly otrasFormas: ReactNode;
}) {
  const { cliente } = usarSesion();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  async function pedirlo() {
    setEnviando(true);
    setError(null);
    const respuesta = await cliente.ejecutar('pedir_pin_para_entrar', { correo });
    setEnviando(false);
    if (!respuesta.ok) setError(respuesta.error);
    else alPedirlo();
  }

  return (
    <MarcoDeLaPuerta
      titulo="PIN bloqueado"
      frase="Diez intentos fallidos. Por seguridad, ese PIN ya no abre Estook: saca uno nuevo con tu correo."
      aspecto="corta"
      alVolver={alVolver}
      encima={<Dibujo que="candado" />}
    >
      <QuienEntra correo={correo} alCambiar={alVolver} />
      {error && <ErrorEnCristiano error={error} />}
      <BotonDeLaPuerta
        cargando={enviando}
        textoCargando="Mandando"
        onClick={() => {
          void pedirlo();
        }}
      >
        Sacar un PIN nuevo
      </BotonDeLaPuerta>
      <BotonSegundo icono={<IconoDelSobre />} onClick={alOlvidarLaContrasena}>
        He olvidado mi contraseña
      </BotonSegundo>
      <p className="pequeno">
        En el TPV y para fichar, tu PIN sigue valiendo hasta que saques el nuevo.
      </p>
      {otrasFormas}
    </MarcoDeLaPuerta>
  );
}

// ── La contraseña ────────────────────────────────────────────────────────────

export function LaContrasena({
  correo,
  conCorreo,
  enfocar = false,
  alOlvidarla,
}: {
  readonly correo: string;
  /** Sin el correo conectado no hay enlace que mandar: se dice quién lo arregla. */
  readonly conCorreo: boolean;
  readonly enfocar?: boolean;
  readonly alOlvidarla: () => void;
}) {
  const { cliente, entrar } = usarSesion();
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setError(null);

    // El aparato viaja con la entrada (M5), para que «Mis dispositivos» diga
    // «Chrome en Android» y no veintitrés visitas iguales.
    const aparato = elAparato();
    const respuesta = await cliente.ejecutar<{ token: string }>('entrar', {
      correo,
      contrasena,
      ...(aparato === null ? {} : { aparato }),
    });
    if (!respuesta.ok) {
      setError(respuesta.error);
      setEnviando(false);
      setContrasena('');
      return;
    }
    recordarComoEntro('contrasena');
    await entrar(respuesta.datos.token);
    setEnviando(false);
  }

  return (
    <>
      <form
        onSubmit={(evento) => {
          void alEnviar(evento);
        }}
        className="caja-formulario"
        noValidate
      >
        {/* Para el gestor de contraseñas, que las guarda con su correo: no se ve ni se toca. */}
        <input type="email" name="correo" autoComplete="username" value={correo} readOnly hidden />
        <CampoDeLaPuerta
          etiqueta="Tu contraseña"
          tipo="contrasena"
          name="contrasena"
          autoComplete="current-password"
          enfocar={enfocar}
          value={contrasena}
          onChange={(evento) => {
            setContrasena(evento.target.value);
          }}
          obligatorio
        />
        {error && <ErrorEnCristiano error={error} />}
        <BotonDeLaPuerta type="submit" cargando={enviando} textoCargando="Entrando">
          Entrar
        </BotonDeLaPuerta>
      </form>
      {conCorreo ? (
        <BotonSegundo icono={<IconoDelSobre />} onClick={alOlvidarla}>
          He olvidado mi contraseña
        </BotonSegundo>
      ) : (
        <p className="pequeno">
          ¿No te acuerdas? Quien lleva tu local puede darte una contraseña nueva en un momento,
          desde Equipo.
        </p>
      )}
    </>
  );
}

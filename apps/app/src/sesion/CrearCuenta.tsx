import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import { Aviso, ErrorEnCristiano } from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  LARGO_MINIMO_DE_CLAVE,
  SEGUNDOS_ENTRE_CODIGOS,
  elDescuentoEnPalabras,
  type LlegadaDelEnlace,
} from '@estook/dominio';
import { elAparato } from '../datos/cliente.ts';
import {
  BotonDeGoogle,
  BotonDeLaPuerta,
  CampoDeLaPuerta,
  DIRECCION_DE_LA_PRIVACIDAD,
  DIRECCION_DE_LAS_CONDICIONES,
  EnlaceDeLaPuerta,
  MarcoDeLaPuerta,
  Separador,
  type ComoSeEntra,
} from './Formas.tsx';
import { irAGoogle } from '@estook/cliente-api/con-google';
import { usarSesion } from './Sesion.tsx';

/**
 * Crear cuenta (0042).
 *
 * «Si dan a crear cuenta, pueden hacerlo con correo normal y verificación o con
 *  Google.» Lo que se pide es lo mínimo para montar su negocio: **el nombre del
 * negocio**, y aceptar las condiciones. Todo lo demás lo pregunta el alta, con su
 * porqué, cuando ya está dentro.
 *
 * ── El orden de la pantalla ─────────────────────────────────────────────────
 *
 * El nombre del negocio y las condiciones van **arriba**, antes de elegir cómo,
 * porque valen para las dos formas: así «Continuar con Google» no tiene que volver
 * a preguntarlo a la vuelta.
 *
 * Con correo, la cuenta **no existe hasta escribir el código** que llega por
 * correo: sin eso, cualquiera podría crear cuentas con correos de otros.
 *
 * Desde la 0175 con el aspecto de la web (la maqueta aprobada): el código de vendedor, plegado,
 * va al final, y el nombre y el correo, uno al lado del otro en el ordenador.
 */
export function CrearCuenta({
  como,
  llegada = {},
  alEntrar,
  avisoDeGoogle,
}: {
  readonly como: ComoSeEntra | undefined;
  /** Lo que trae el enlace por el que se llega: el código de vendedor, sobre todo (A3). */
  readonly llegada?: LlegadaDelEnlace;
  readonly alEntrar: () => void;
  readonly avisoDeGoogle: ReactNode;
}) {
  const { cliente, entrar } = usarSesion();

  const [codigoDeVendedor, setCodigoDeVendedor] = useState(llegada.codigo ?? '');
  // Lo que va con la cuenta: lo del enlace, con el código que haya en la casilla, que
  // es el que manda (lo pudo cambiar o borrar).
  const lasMarcas = sinElCodigo(llegada);
  const conLaLlegada: LlegadaDelEnlace =
    codigoDeVendedor.trim() === '' ? lasMarcas : { ...lasMarcas, codigo: codigoDeVendedor.trim() };
  const hayLlegada = Object.keys(conLaLlegada).length > 0;

  const [negocio, setNegocio] = useState('');
  const [acepta, setAcepta] = useState(false);
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [falta, setFalta] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [yendoAGoogle, setYendoAGoogle] = useState(false);
  /** Con el código ya pedido, se pasa a escribirlo. */
  const [codigoPedido, setCodigoPedido] = useState<string | null>(null);

  const negocioVale = negocio.trim().length >= 2;
  const corta = contrasena !== '' && contrasena.length < LARGO_MINIMO_DE_CLAVE;

  function faltaLoComun(): string | null {
    if (!negocioVale) return 'Escribe el nombre de tu negocio.';
    if (!acepta) return 'Para crear tu cuenta tienes que aceptar las condiciones y la privacidad.';
    return null;
  }

  async function conGoogle() {
    const motivo = faltaLoComun();
    setFalta(motivo);
    if (motivo !== null || como?.google == null) return;
    setYendoAGoogle(true);
    try {
      await irAGoogle(como.google.clienteId, {
        intencion: 'crear',
        negocio: negocio.trim(),
        aceptaCondiciones: true,
        ...(hayLlegada ? { llegada: conLaLlegada } : {}),
      });
    } catch {
      setYendoAGoogle(false);
    }
  }

  async function pedirCodigo(evento: FormEvent) {
    evento.preventDefault();
    const motivo = faltaLoComun();
    setFalta(motivo);
    if (motivo !== null || corta || enviando) return;

    setEnviando(true);
    setError(null);
    const respuesta = await cliente.ejecutar('pedir_codigo_de_registro', {
      nombre: nombre.trim(),
      negocio: negocio.trim(),
      correo: correo.trim(),
      contrasena,
      aceptaCondiciones: true,
    });
    setEnviando(false);

    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    setCodigoPedido(correo.trim().toLowerCase());
  }

  if (codigoPedido !== null) {
    return (
      <EscribirElCodigo
        correo={codigoPedido}
        alCambiarDeCorreo={() => {
          setCodigoPedido(null);
        }}
        alReenviar={async () => {
          const respuesta = await cliente.ejecutar('pedir_codigo_de_registro', {
            nombre: nombre.trim(),
            negocio: negocio.trim(),
            correo: codigoPedido,
            contrasena,
            aceptaCondiciones: true,
          });
          return respuesta.ok ? null : respuesta.error;
        }}
        alConfirmar={async (codigo) => {
          const aparato = elAparato();
          const respuesta = await cliente.ejecutar<{ token: string }>('confirmar_registro', {
            correo: codigoPedido,
            codigo,
            ...(aparato === null ? {} : { aparato }),
            ...(hayLlegada ? { llegada: conLaLlegada } : {}),
          });
          if (!respuesta.ok) return respuesta.error;
          await entrar(respuesta.datos.token);
          return null;
        }}
      />
    );
  }

  const nadaEncendido = como !== undefined && como.google === null && !como.conCorreo;

  return (
    <MarcoDeLaPuerta
      titulo="Crea tu cuenta"
      frase={
        como?.oferta.activa === true
          ? `Prueba Estook ${como.oferta.dias} días gratis. Montas tu negocio en unos minutos.`
          : 'Montas tu negocio en unos minutos, y eliges tu plan al terminar.'
      }
      escena="crear"
      paso={1}
      otroLado={
        <>
          ¿Ya tienes cuenta? <EnlaceDeLaPuerta onClick={alEntrar}>Entrar</EnlaceDeLaPuerta>
        </>
      }
    >
      {avisoDeGoogle}

      {como?.oferta.activa === true && (
        // Con tarjeta desde la 0048: hoy no se cobra, y se cancela antes sin pagar nada.
        <Aviso tono="bien" titulo={`${como.oferta.dias} días de prueba gratis`}>
          Pones tu tarjeta y hoy no se cobra nada. Si cancelas antes de que acabe, no pagas nada.
        </Aviso>
      )}

      {nadaEncendido ? (
        <Aviso tono="atencion" titulo="Todavía no se puede crear cuenta desde aquí">
          Estamos terminando de conectarlo. Vuelve dentro de poco.
        </Aviso>
      ) : (
        <>
          <CampoDeLaPuerta
            etiqueta="El nombre de tu negocio"
            name="negocio"
            autoComplete="organization"
            placeholder="Casa Lola"
            value={negocio}
            onChange={(evento) => {
              setNegocio(evento.target.value);
              setFalta(null);
            }}
            ayuda="Como lo conocen tus clientes. Luego se puede cambiar."
            obligatorio
          />

          <label className="casilla">
            <input
              type="checkbox"
              name="acepta"
              checked={acepta}
              onChange={(evento) => {
                setAcepta(evento.target.checked);
                setFalta(null);
              }}
            />
            <span>
              Acepto las{' '}
              <a href={DIRECCION_DE_LAS_CONDICIONES} target="_blank" rel="noreferrer">
                condiciones de uso
              </a>{' '}
              y la{' '}
              <a href={DIRECCION_DE_LA_PRIVACIDAD} target="_blank" rel="noreferrer">
                política de privacidad
              </a>
              .
            </span>
          </label>

          {falta !== null && (
            <p role="alert" className="falta">
              {falta}
            </p>
          )}

          {como?.google != null && (
            <>
              <BotonDeGoogle
                cargando={yendoAGoogle}
                alPulsar={() => {
                  void conGoogle();
                }}
              />
              {como.conCorreo && <Separador />}
            </>
          )}

          {como?.conCorreo === true ? (
            <form
              onSubmit={(evento) => {
                void pedirCodigo(evento);
              }}
              className="caja-formulario"
              noValidate
            >
              <div className="dos-campos">
                <CampoDeLaPuerta
                  etiqueta="Tu nombre"
                  name="nombre"
                  autoComplete="given-name"
                  placeholder="Lola"
                  value={nombre}
                  onChange={(evento) => {
                    setNombre(evento.target.value);
                  }}
                  obligatorio
                />
                <CampoDeLaPuerta
                  etiqueta="Tu correo"
                  tipo="correo"
                  name="correo"
                  autoComplete="email"
                  placeholder="lola@casalola.es"
                  value={correo}
                  onChange={(evento) => {
                    setCorreo(evento.target.value);
                  }}
                  obligatorio
                />
              </div>
              <p className="nota-del-correo">
                Te mandaremos un código al correo para comprobar que es tuyo.
              </p>
              <CampoDeLaPuerta
                etiqueta="Una contraseña"
                tipo="contrasena"
                name="contrasena"
                autoComplete="new-password"
                value={contrasena}
                onChange={(evento) => {
                  setContrasena(evento.target.value);
                }}
                ayuda={`Al menos ${LARGO_MINIMO_DE_CLAVE} caracteres. Una frase que recuerdes vale más que un símbolo raro.`}
                {...(corta
                  ? { error: `Te faltan caracteres: tiene que tener ${LARGO_MINIMO_DE_CLAVE}.` }
                  : {})}
                obligatorio
              />

              {error && <ErrorEnCristiano error={error} />}

              <BotonDeLaPuerta type="submit" cargando={enviando} textoCargando="Mandando el código">
                Crear cuenta
              </BotonDeLaPuerta>
            </form>
          ) : (
            como !== undefined && (
              <p className="pequeno">
                Crear cuenta con correo se abre muy pronto. Mientras, hazlo con Google.
              </p>
            )
          )}

          <CodigoDeVendedor
            valor={codigoDeVendedor}
            delEnlace={llegada.codigo !== undefined}
            alCambiar={setCodigoDeVendedor}
          />
        </>
      )}
    </MarcoDeLaPuerta>
  );
}

// ── El código de vendedor (A3 · 0076) ────────────────────────────────────────

/** Lo que trae el enlace, sin el código: el que vale es el de la casilla. */
function sinElCodigo({ codigo: _, ...marcas }: LlegadaDelEnlace): LlegadaDelEnlace {
  return marcas;
}

/**
 * La casilla del código de vendedor. **Plegada** en «¿Tienes un código de
 * vendedor?», salvo que se llegue por su enlace: entonces, abierta y escrita. Se
 * comprueba al dejar de escribir y dice lo que da; **un código que no vale no frena
 * nada**: la cuenta se crea igual, sin él.
 */
function CodigoDeVendedor({
  valor,
  delEnlace,
  alCambiar,
}: {
  readonly valor: string;
  readonly delEnlace: boolean;
  readonly alCambiar: (valor: string) => void;
}) {
  const { cliente } = usarSesion();
  const [abierta, setAbierta] = useState(delEnlace);
  const [como, setComo] = useState<
    { readonly vale: true; readonly descuento: number } | { readonly vale: false } | null
  >(null);

  useEffect(() => {
    const escrito = valor.trim();
    setComo(null);
    if (escrito === '') return;
    let vivo = true;
    // Al dejar de escribir, no en cada letra: cada comprobación va al servidor.
    const espera = window.setTimeout(() => {
      void cliente
        .consultar<{ codigo: string; descuento: number }>('el_codigo_de_vendedor', {
          codigo: escrito,
        })
        .then((respuesta) => {
          if (!vivo) return;
          setComo(
            respuesta.ok ? { vale: true, descuento: respuesta.datos.descuento } : { vale: false },
          );
        });
    }, 400);
    return () => {
      vivo = false;
      window.clearTimeout(espera);
    };
  }, [valor, cliente]);

  if (!abierta) {
    return (
      <button
        type="button"
        className="abrir-plegado"
        onClick={() => {
          setAbierta(true);
        }}
      >
        ¿Tienes un código de vendedor?
      </button>
    );
  }

  const descuento = como?.vale === true ? elDescuentoEnPalabras(como.descuento) : null;
  return (
    <CampoDeLaPuerta
      etiqueta="Código de vendedor"
      name="codigo_de_vendedor"
      value={valor}
      autoComplete="off"
      autoCapitalize="characters"
      placeholder="Opcional"
      onChange={(evento) => {
        alCambiar(evento.target.value);
      }}
      {...(como?.vale === false
        ? { error: 'Ese código no existe o ya no vale. Puedes crear la cuenta sin él.' }
        : {
            ayuda:
              como?.vale === true
                ? descuento === null
                  ? 'Código correcto.'
                  : `Código correcto: ${descuento.charAt(0).toLowerCase()}${descuento.slice(1)}.`
                : 'Si te lo ha dado alguien de Estook. Es opcional.',
          })}
    />
  );
}

// ── El código del correo ─────────────────────────────────────────────────────

function EscribirElCodigo({
  correo,
  alConfirmar,
  alReenviar,
  alCambiarDeCorreo,
}: {
  readonly correo: string;
  readonly alConfirmar: (codigo: string) => Promise<ErrorDeLaApi | null>;
  readonly alReenviar: () => Promise<ErrorDeLaApi | null>;
  readonly alCambiarDeCorreo: () => void;
}) {
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [espera, setEspera] = useState(SEGUNDOS_ENTRE_CODIGOS);
  const [reenviado, setReenviado] = useState(false);

  // La cuenta atrás para pedir otro: el servidor no deja antes, y un botón que
  // falla al pulsarlo es peor que uno que dice cuándo se puede.
  useEffect(() => {
    if (espera <= 0) return;
    const reloj = window.setTimeout(() => {
      setEspera((antes) => antes - 1);
    }, 1_000);
    return () => {
      window.clearTimeout(reloj);
    };
  }, [espera]);

  async function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setError(null);
    const fallo = await alConfirmar(codigo);
    if (fallo !== null) {
      setError(fallo);
      setCodigo('');
      setEnviando(false);
    }
  }

  return (
    <MarcoDeLaPuerta
      titulo="Mira tu correo"
      frase={
        <>
          Te hemos mandado un código de seis cifras a <strong>{correo}</strong>.
        </>
      }
      escena="crear"
      paso={2}
    >
      <form
        onSubmit={(evento) => {
          void alEnviar(evento);
        }}
        className="caja-formulario"
      >
        <LasSeisCifras
          valor={codigo}
          alCambiar={(valor) => {
            setCodigo(valor.replace(/[^0-9]/g, '').slice(0, 6));
          }}
        />

        {error && <ErrorEnCristiano error={error} />}
        {reenviado && error === null && (
          <p role="status" className="hecho-bien">
            Te hemos mandado otro código.
          </p>
        )}

        <BotonDeLaPuerta type="submit" cargando={enviando} textoCargando="Creando tu cuenta">
          Crear mi cuenta
        </BotonDeLaPuerta>

        <p className="dos-enlaces">
          <EnlaceDeLaPuerta
            disabled={espera > 0}
            onClick={() => {
              void (async () => {
                setError(null);
                const fallo = await alReenviar();
                if (fallo !== null) setError(fallo);
                else setReenviado(true);
                setEspera(SEGUNDOS_ENTRE_CODIGOS);
              })();
            }}
          >
            {espera > 0 ? `Pedir otro en ${espera} s` : 'Pedir otro código'}
          </EnlaceDeLaPuerta>
          <EnlaceDeLaPuerta onClick={alCambiarDeCorreo}>Cambiar el correo</EnlaceDeLaPuerta>
        </p>
      </form>
    </MarcoDeLaPuerta>
  );
}

/**
 * Las seis cifras del código, como en la maqueta: seis cajas. Por debajo es **una sola
 * casilla** («El código»), así que pegar el código entero, o el que el móvil ofrece solo al
 * llegar el correo, funciona igual que escribirlo.
 */
function LasSeisCifras({
  valor,
  alCambiar,
}: {
  readonly valor: string;
  readonly alCambiar: (valor: string) => void;
}) {
  const id = useId();
  const [dentro, setDentro] = useState(false);
  return (
    <div className="campo">
      <label htmlFor={id}>El código</label>
      <div className="cifras">
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <span
            key={n}
            aria-hidden="true"
            className={dentro && n === Math.min(valor.length, 5) ? 'aqui' : undefined}
          >
            {valor[n] ?? ''}
          </span>
        ))}
        <input
          id={id}
          name="codigo"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={6}
          value={valor}
          required
          aria-describedby={`${id}-ayuda`}
          onChange={(evento) => {
            alCambiar(evento.target.value);
          }}
          onFocus={() => {
            setDentro(true);
          }}
          onBlur={() => {
            setDentro(false);
          }}
        />
      </div>
      <small id={`${id}-ayuda`} className="ayuda">
        Si no llega en un minuto, mira en la carpeta de correo no deseado.
      </small>
    </div>
  );
}

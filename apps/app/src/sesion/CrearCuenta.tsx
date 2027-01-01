import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Aviso, ErrorEnCristiano, RequisitosDeLaClave } from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  porQueNoValeLaClave,
  SEGUNDOS_ENTRE_CODIGOS,
  loQueLeDaSuCodigo,
  type LlegadaDelEnlace,
} from '@estook/dominio';
import { elAparato } from '../datos/cliente.ts';
import {
  BotonDeGoogle,
  BotonDeLaPuerta,
  CampoDeLaPuerta,
  DIRECCION_DE_LA_PRIVACIDAD,
  DIRECCION_DE_LAS_CONDICIONES,
  DIRECCION_DEL_CONTRATO_DE_DATOS,
  EnlaceDeLaPuerta,
  LasSeisCifras,
  MarcoDeLaPuerta,
  Separador,
  type ComoSeEntra,
} from './Formas.tsx';
import { irAGoogle } from '@estook/cliente-api/con-google';
import { recordarComoEntro } from './laUltimaVez.ts';
import { LoQueDiceElCodigo } from './ElCodigoDeVendedor.tsx';
import { ESE_CODIGO_NO_VALE, usarElCodigo, type ComoEsElCodigo } from '../ganchos/usarElCodigo.ts';
import { usarSesion } from './Sesion.tsx';

const ID_DE_LOS_REQUISITOS = 'requisitos-de-la-contrasena';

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
 * Desde la 0175 con el aspecto de la web (la maqueta aprobada). Y desde la 0247, **lo primero es el código
 * de vendedor**, o seguir sin él: así nadie se lo salta sin verlo. Quien llega por el QR o el enlace de su
 * vendedor entra directo a crear la cuenta, con el código ya puesto.
 */
export function CrearCuenta({
  como,
  llegada = {},
  alEntrar,
  avisoDeGoogle,
  volviendoDeGoogle = false,
}: {
  readonly como: ComoSeEntra | undefined;
  /** Lo que trae el enlace por el que se llega: el código de vendedor, sobre todo (A3). */
  readonly llegada?: LlegadaDelEnlace;
  readonly alEntrar: () => void;
  readonly avisoDeGoogle: ReactNode;
  /** Google ha dicho que no al crear la cuenta: ya había pasado por el código. */
  readonly volviendoDeGoogle?: boolean;
}) {
  const { cliente, entrar } = usarSesion();

  const [codigoDeVendedor, setCodigoDeVendedor] = useState(llegada.codigo ?? '');
  const [enElCodigo, setEnElCodigo] = useState(llegada.codigo === undefined && !volviendoDeGoogle);
  /** Lo que había al pulsar «Cambiar», para volver sin perderlo. */
  const [codigoDeAntes, setCodigoDeAntes] = useState<string | null>(null);
  /** Si ya ha pasado por esta pantalla: entonces «Atrás» vuelve a ella. */
  const [haPasado, setHaPasado] = useState(false);
  const comoEsElCodigo = usarElCodigo(codigoDeVendedor);
  // Lo que va con la cuenta: lo del enlace, con el código que haya puesto, que
  // es el que manda (lo pudo cambiar o quitar).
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
  const [faltaEnLaClave, setFaltaEnLaClave] = useState<string | null>(null);

  function faltaLoComun(): string | null {
    if (!negocioVale) return 'Escribe el nombre de tu negocio.';
    if (!acepta)
      return 'Para crear tu cuenta tienes que aceptar las condiciones y el contrato de datos.';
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
    const porque = porQueNoValeLaClave(contrasena);
    setFaltaEnLaClave(porque);
    if (motivo !== null || porque !== null || enviando) return;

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
            contrasena,
            ...(aparato === null ? {} : { aparato }),
            ...(hayLlegada ? { llegada: conLaLlegada } : {}),
          });
          if (!respuesta.ok) return respuesta.error;
          recordarComoEntro('contrasena');
          await entrar(respuesta.datos.token);
          return null;
        }}
      />
    );
  }

  const otroLado = (
    <>
      ¿Ya tienes cuenta? <EnlaceDeLaPuerta onClick={alEntrar}>Entrar</EnlaceDeLaPuerta>
    </>
  );

  if (enElCodigo) {
    const seguir = (codigo: string) => {
      setCodigoDeVendedor(codigo);
      setCodigoDeAntes(null);
      setHaPasado(true);
      setEnElCodigo(false);
    };
    return (
      <MarcoDeLaPuerta
        titulo="¿Tienes un código de vendedor?"
        frase="Si te lo ha dado alguien de Estook, escríbelo aquí."
        escena="crear"
        paso={1}
        otroLado={otroLado}
        {...(codigoDeAntes === null
          ? {}
          : {
              alVolver: () => {
                seguir(codigoDeAntes);
              },
            })}
      >
        {avisoDeGoogle}
        <form
          className="caja-formulario"
          onSubmit={(evento) => {
            evento.preventDefault();
            if (comoEsElCodigo !== null && comoEsElCodigo.vale !== false) {
              seguir(
                comoEsElCodigo.vale === true ? comoEsElCodigo.codigo : codigoDeVendedor.trim(),
              );
            }
          }}
        >
          <CampoDeLaPuerta
            etiqueta="Tu código"
            name="codigo_de_vendedor"
            value={codigoDeVendedor}
            autoComplete="off"
            autoCapitalize="characters"
            placeholder="MARTA20-1M"
            onChange={(evento) => {
              setCodigoDeVendedor(evento.target.value.toUpperCase());
            }}
          />
          <LoQueDiceElCodigo como={comoEsElCodigo} />
          <BotonDeLaPuerta
            type="submit"
            disabled={comoEsElCodigo === null || comoEsElCodigo.vale === false}
          >
            Continuar con el código
          </BotonDeLaPuerta>
          <button
            type="button"
            className="boton-segundo"
            onClick={() => {
              seguir('');
            }}
          >
            Continuar sin código
          </button>
        </form>
      </MarcoDeLaPuerta>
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
      paso={2}
      otroLado={otroLado}
      {...(haPasado
        ? {
            alVolver: () => {
              setEnElCodigo(true);
            },
          }
        : {})}
    >
      {avisoDeGoogle}

      {codigoDeVendedor.trim() !== '' && (
        <ElCodigoPuesto
          codigo={codigoDeVendedor.trim().toUpperCase()}
          como={comoEsElCodigo}
          alCambiar={() => {
            setCodigoDeAntes(codigoDeVendedor);
            setEnElCodigo(true);
          }}
        />
      )}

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
              </a>
              , que incluyen los servicios y las comisiones de otras empresas, y el{' '}
              <a href={DIRECCION_DEL_CONTRATO_DE_DATOS} target="_blank" rel="noreferrer">
                contrato de datos
              </a>
              . He leído la{' '}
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
                  setFaltaEnLaClave(null);
                }}
                descritoPor={ID_DE_LOS_REQUISITOS}
                obligatorio
              />
              <RequisitosDeLaClave
                id={ID_DE_LOS_REQUISITOS}
                clave={contrasena}
                falta={faltaEnLaClave}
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
        </>
      )}
    </MarcoDeLaPuerta>
  );
}

// ── El código de vendedor (A3 · 0076) ────────────────────────────────────────

/** Lo que trae el enlace, sin el código (vale el que haya puesto) ni si la visita ya se contó. */
function sinElCodigo({ codigo: _, contada: __, ...marcas }: LlegadaDelEnlace): LlegadaDelEnlace {
  return marcas;
}

/** El código con que se crea la cuenta, con lo que da. Se puede cambiar o quitar. */
function ElCodigoPuesto({
  codigo,
  como,
  alCambiar,
}: {
  readonly codigo: string;
  readonly como: ComoEsElCodigo | null;
  readonly alCambiar: () => void;
}) {
  const noVale = como?.vale === false;
  return (
    <div className={noVale ? 'codigo-puesto mal' : 'codigo-puesto'} role="status">
      <span>
        <b>{codigo}</b>
        {noVale
          ? ESE_CODIGO_NO_VALE
          : como?.vale === true
            ? loQueLeDaSuCodigo(como.oferta)
            : 'Código de vendedor'}
      </span>
      <button type="button" onClick={alCambiar}>
        Cambiar
      </button>
    </div>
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
      paso={3}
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

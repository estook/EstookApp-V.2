import { useEffect, useId, useState, type FormEvent } from 'react';
import { porQueNoValeLaClave } from '@estook/dominio';
import { Avatar, ErrorEnCristiano, RequisitosDeLaClave } from '@estook/ui';
import { crearCliente, type ErrorDeLaApi } from '@estook/cliente-api';
import { DIRECCION_DE_LA_API, elAparato, guardarToken } from '../datos/cliente.ts';
import { BotonDeLaPuerta, CampoDeLaPuerta, MarcoDeLaPuerta } from './Formas.tsx';
import { recordarComoEntro } from './laUltimaVez.ts';
import { Dibujo } from './PiezasDelPin.tsx';

interface Invitacion {
  readonly negocio: string;
  readonly deQuien: string;
  readonly nombre: string;
  readonly correo: string;
  readonly puesto: string;
  /** Vacío si es de toda la empresa. */
  readonly locales: readonly string[];
  readonly conCuenta: boolean;
}

/** A Estook, sin el enlace en la dirección: si se recargara, no se repetiría nada. */
function aEstook() {
  window.location.replace(window.location.pathname);
}

const cliente = () => crearCliente({ base: DIRECCION_DE_LA_API, token: null });

const enLista = (trozos: readonly string[]) =>
  trozos.length < 2
    ? (trozos[0] ?? '')
    : `${trozos.slice(0, -1).join(', ')} y ${trozos.at(-1) ?? ''}`;

/**
 * **La invitación a llevar la empresa**, abierta desde el correo (0284). Igual que su maqueta, la pantalla 12 de
 * `docs/maquetas/locales-y-planes.html`: quién invita, a qué puesto, y la contraseña dos veces. A quien ya tiene
 * cuenta no se le pide ninguna: acepta, y entra con la suya.
 *
 * **Abrirla no la acepta**: hay que pulsar, que los antivirus de algunos correos abren los enlaces solos.
 */
export function LaInvitacion({ token }: { readonly token: string }) {
  const [la, setLa] = useState<Invitacion | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [aceptada, setAceptada] = useState(false);

  useEffect(() => {
    let sigue = true;
    void cliente()
      .ejecutar<Invitacion>('mirar_invitacion', { invitacion: token })
      .then((respuesta) => {
        if (!sigue) return;
        if (respuesta.ok) setLa(respuesta.datos);
        else setError(respuesta.error);
      });
    return () => {
      sigue = false;
    };
  }, [token]);

  if (la === null) {
    return (
      <MarcoDeLaPuerta
        titulo={error === null ? 'Tu invitación' : 'No se puede abrir la invitación'}
        aspecto="corta"
        encima={<Dibujo que={error === null ? 'sobre' : 'candado'} />}
      >
        {error === null ? (
          <p className="bajada centro" role="status">
            Abriéndola…
          </p>
        ) : (
          <>
            <ErrorEnCristiano error={error} />
            <BotonDeLaPuerta onClick={aEstook}>Ir a Estook</BotonDeLaPuerta>
          </>
        )}
      </MarcoDeLaPuerta>
    );
  }

  // Ya tenía cuenta: aceptada, y a entrar con lo suyo.
  if (aceptada) {
    return (
      <MarcoDeLaPuerta
        titulo={`Ya llevas ${la.negocio}`}
        frase={
          <>
            Entra como siempre, con <strong>{la.correo}</strong>.
          </>
        }
        aspecto="corta"
        encima={<Dibujo que="sobre" />}
      >
        <BotonDeLaPuerta onClick={aEstook}>Entrar en Estook</BotonDeLaPuerta>
      </MarcoDeLaPuerta>
    );
  }

  return (
    <MarcoDeLaPuerta titulo={`Hola, ${la.nombre}`} aspecto="corta">
      <div className="quien-invita">
        <Avatar nombre={la.deQuien} tamano={44} />
        <p>
          <strong>{la.deQuien}</strong> te invita a llevar <strong>{la.negocio}</strong>
          <small>
            {la.locales.length === 0 ? la.puesto : `${la.puesto} · ${enLista(la.locales)}`}
          </small>
        </p>
      </div>
      <p className="su-correo">
        <small>Tu correo</small>
        {la.correo}
      </p>
      {la.conCuenta ? (
        <ConSuCuenta
          token={token}
          alAceptar={() => {
            recordarComoEntro('contrasena', { correo: la.correo, nombre: la.nombre });
            setAceptada(true);
          }}
        />
      ) : (
        <ConContrasenaNueva token={token} de={la} />
      )}
    </MarcoDeLaPuerta>
  );
}

/** Lo que dice la ley, en una frase: aceptar es unirse, sin casillas (0278). */
function LasCondiciones() {
  return (
    <p className="al-unirte">
      Al unirte aceptas las{' '}
      <a href="https://estook.com/condiciones/" target="_blank" rel="noreferrer">
        condiciones de uso
      </a>{' '}
      y la{' '}
      <a href="https://estook.com/privacidad/" target="_blank" rel="noreferrer">
        política de privacidad
      </a>
      .
    </p>
  );
}

interface Aceptada {
  readonly sesion: { readonly token: string } | null;
}

function ConSuCuenta({
  token,
  alAceptar,
}: {
  readonly token: string;
  readonly alAceptar: () => void;
}) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  async function aceptar() {
    setEnviando(true);
    setError(null);
    const respuesta = await cliente().ejecutar<Aceptada>('aceptar_invitacion', {
      invitacion: token,
    });
    setEnviando(false);
    if (respuesta.ok) alAceptar();
    else setError(respuesta.error);
  }

  return (
    <>
      <p className="bajada">
        Ya tienes cuenta en Estook con este correo. Entra con la contraseña de siempre.
      </p>
      <LasCondiciones />
      {error !== null && <ErrorEnCristiano error={error} />}
      <BotonDeLaPuerta
        cargando={enviando}
        textoCargando="Aceptando"
        onClick={() => {
          void aceptar();
        }}
      >
        Aceptar y entrar
      </BotonDeLaPuerta>
    </>
  );
}

function ConContrasenaNueva({ token, de }: { readonly token: string; readonly de: Invitacion }) {
  const [clave, setClave] = useState('');
  const [repetida, setRepetida] = useState('');
  const [falta, setFalta] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const idDeLosRequisitos = useId();
  const noCoinciden = repetida !== '' && repetida !== clave;

  async function unirse(evento: FormEvent) {
    evento.preventDefault();
    const porque = porQueNoValeLaClave(clave);
    setFalta(porque);
    if (enviando || noCoinciden || porque !== null) return;
    setEnviando(true);
    setError(null);
    const aparato = elAparato();
    const respuesta = await cliente().ejecutar<Aceptada>('aceptar_invitacion', {
      invitacion: token,
      contrasena: clave,
      ...(aparato === null ? {} : { aparato }),
    });
    if (!respuesta.ok) {
      setEnviando(false);
      setError(respuesta.error);
      return;
    }
    recordarComoEntro('contrasena', { correo: de.correo, nombre: de.nombre });
    if (respuesta.datos.sesion !== null) guardarToken(respuesta.datos.sesion.token);
    aEstook();
  }

  return (
    <form
      className="caja-formulario"
      onSubmit={(evento) => {
        void unirse(evento);
      }}
    >
      {/* Para que el gestor de contraseñas la guarde con su correo. */}
      <input type="hidden" name="correo" autoComplete="username" value={de.correo} readOnly />
      <CampoDeLaPuerta
        etiqueta="Tu contraseña"
        name="contrasena"
        tipo="contrasena"
        autoComplete="new-password"
        value={clave}
        onChange={(evento) => {
          setClave(evento.target.value);
          setFalta(null);
        }}
        descritoPor={idDeLosRequisitos}
        obligatorio
      />
      <RequisitosDeLaClave id={idDeLosRequisitos} clave={clave} falta={falta} />
      <CampoDeLaPuerta
        etiqueta="Repítela"
        name="repetida"
        tipo="contrasena"
        autoComplete="new-password"
        value={repetida}
        onChange={(evento) => {
          setRepetida(evento.target.value);
        }}
        {...(noCoinciden ? { error: 'No es igual que la de arriba.' } : {})}
        obligatorio
      />
      <LasCondiciones />
      {error !== null && <ErrorEnCristiano error={error} />}
      <BotonDeLaPuerta type="submit" cargando={enviando} textoCargando="Entrando">
        Unirme
      </BotonDeLaPuerta>
    </form>
  );
}

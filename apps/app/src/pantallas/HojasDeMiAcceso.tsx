import { useId, useState, type FormEvent } from 'react';
import { porQueNoValeLaClave } from '@estook/dominio';
import { Boton, Campo, CampoDeClaveNueva, ErrorEnCristiano } from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { AlPie } from '../ajustes/piezas.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * Cambiar la contraseña, y poner y quitar el doble factor (M4): lo de dentro de sus hojas de Ajustes › Tu
 * cuenta (0272). Su botón va al pie de la hoja.
 */

// ── Cambiar mi contraseña ────────────────────────────────────────────────────

export function CambiarMiClave({
  yaTiene,
  conPin = false,
  alHecho,
}: {
  yaTiene: boolean;
  /** Quien entró con su PIN y todavía no tiene contraseña dice su PIN (0083). */
  conPin?: boolean;
  alHecho: () => void;
}) {
  const { cliente } = usarSesion();
  const suFormulario = useId();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [pin, setPin] = useState('');
  // «Pedir dos veces la contraseña, para estar seguros y que no se falle» (0083).
  const noCoinciden = repetida !== '' && nueva !== repetida;
  const [falta, setFalta] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    const porque = porQueNoValeLaClave(nueva);
    setFalta(porque);
    if (nueva !== repetida || porque !== null) return;
    setEnviando(true);
    setError(null);

    const respuesta = await cliente.ejecutar('cambiar_mi_clave', {
      ...(yaTiene ? { actual } : {}),
      ...(conPin ? { pin } : {}),
      nueva,
    });

    if (!respuesta.ok) {
      setError(respuesta.error);
      setEnviando(false);
      return;
    }
    alHecho();
  }

  return (
    <form
      id={suFormulario}
      onSubmit={(evento) => {
        void alEnviar(evento);
      }}
      className="flex flex-col gap-e4"
    >
      {yaTiene && (
        <Campo
          etiqueta="La de ahora"
          tipo="contrasena"
          autoComplete="current-password"
          // Se pide **siempre** que ya haya una. Sin esto, a quien se dejara la
          // sesión abierta en la tablet del pase le podrían cambiar la
          // contraseña de un clic y quedarse con la cuenta.
          ayuda="Se pide para que nadie pueda cambiarla desde una sesión que te dejaste abierta."
          value={actual}
          onChange={(evento) => {
            setActual(evento.target.value);
          }}
          obligatorio
        />
      )}

      {conPin && (
        <Campo
          etiqueta="Tu PIN"
          tipo="contrasena"
          inputMode="numeric"
          autoComplete="one-time-code"
          ayuda="El de Estook TPV y fichar. Así nadie puede ponerte una contraseña desde un móvil que te dejaste abierto."
          value={pin}
          onChange={(evento) => {
            setPin(evento.target.value);
          }}
          obligatorio
        />
      )}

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

      <p className="text-secundario text-texto-suave">
        Al cambiarla se cierran <strong>todas tus demás sesiones</strong>. Si alguien la sabía, deja
        de valerle.
      </p>

      <AlPie>
        <Boton
          type="submit"
          form={suFormulario}
          tono="principal"
          cargando={enviando}
          disabled={nueva === '' || nueva !== repetida}
        >
          Guardar
        </Boton>
      </AlPie>
    </form>
  );
}

// ── Activar el doble factor ──────────────────────────────────────────────────

export function ActivarDobleFactor({
  empezadoSinTerminar,
  alHecho,
}: {
  /** Si ya lo empezó otro día: el botón lo dice. */
  empezadoSinTerminar: boolean;
  alHecho: () => void;
}) {
  const { cliente } = usarSesion();
  const suFormulario = useId();
  const [alta, setAlta] = useState<{ enlace: string; secreto: string } | null>(null);
  const [codigo, setCodigo] = useState('');
  const [respaldo, setRespaldo] = useState<readonly string[] | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function empezar() {
    setError(null);
    const respuesta = await cliente.ejecutar<{ enlace: string; secreto: string }>(
      'activar_doble_factor',
      {},
    );
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    setAlta(respuesta.datos);
  }

  async function confirmar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setError(null);

    const respuesta = await cliente.ejecutar<{ codigosDeRespaldo: string[] }>(
      'confirmar_doble_factor',
      { codigo },
    );
    if (!respuesta.ok) {
      setError(respuesta.error);
      setCodigo('');
      setEnviando(false);
      return;
    }
    setRespaldo(respuesta.datos.codigosDeRespaldo);
    setEnviando(false);
  }

  // Los códigos de respaldo, que es lo último y lo que no se puede volver a ver.
  if (respaldo) {
    return (
      <>
        <h3 className="mb-e1 text-cuerpo font-semibold">Tus códigos de respaldo</h3>
        <p className="text-secundario text-texto-suave">
          Para cuando pierdas el móvil. <strong>Se enseñan una sola vez.</strong> Apúntalos donde
          los encuentres sin el teléfono; cada uno vale una vez.
        </p>
        <ul className="my-e4 grid grid-cols-2 gap-e2 font-mono text-cuerpo">
          {respaldo.map((uno) => (
            <li key={uno} className="rounded-medio border border-borde bg-fondo px-e2 py-e1">
              {uno}
            </li>
          ))}
        </ul>
        <AlPie>
          <Boton tono="principal" onClick={alHecho}>
            Ya los tengo apuntados
          </Boton>
        </AlPie>
      </>
    );
  }

  return (
    <>
      {alta === null ? (
        <div className="flex flex-col gap-e3">
          <p className="text-secundario text-texto-suave">
            Un código de seis dígitos que cambia cada treinta segundos, desde una aplicación de
            autenticación. Funciona sin cobertura y no cuesta nada.
          </p>
          <p className="text-secundario text-texto-suave">
            Necesitas esa aplicación en el móvil. Te enseñaremos una clave para meter en ella, y
            luego el código que salga.
          </p>
          {error && <ErrorEnCristiano error={error} />}
          <AlPie>
            <Boton
              tono="principal"
              onClick={() => {
                void empezar();
              }}
            >
              {empezadoSinTerminar ? 'Terminar de activarlo' : 'Activarlo'}
            </Boton>
          </AlPie>
        </div>
      ) : (
        <form
          id={suFormulario}
          onSubmit={(evento) => {
            void confirmar(evento);
          }}
          className="flex flex-col gap-e4"
        >
          <div>
            <p className="text-secundario text-texto-suave">
              Mete esta clave en tu aplicación de autenticación:
            </p>
            <p className="my-e2 select-all rounded-medio border border-borde bg-fondo px-e3 py-e2 text-center font-mono text-seccion tracking-widest">
              {alta.secreto}
            </p>
            <p className="text-secundario text-texto-suave">
              O abre este enlace desde el móvil, y la aplicación se configura sola:{' '}
              <a href={alta.enlace} className="break-all underline">
                {alta.enlace.slice(0, 48)}…
              </a>
            </p>
          </div>

          <Campo
            etiqueta="El código que enseña ahora"
            tipo="pin"
            value={codigo}
            onChange={(evento) => {
              setCodigo(evento.target.value.replace(/[^0-9]/g, '').slice(0, 6));
            }}
            ayuda="Con esto comprobamos que la aplicación ha quedado bien configurada antes de exigírtelo."
            obligatorio
          />

          {error && <ErrorEnCristiano error={error} />}

          <AlPie>
            <Boton type="submit" form={suFormulario} tono="principal" cargando={enviando}>
              Confirmar
            </Boton>
          </AlPie>
        </form>
      )}
    </>
  );
}

// ── Quitar el doble factor ───────────────────────────────────────────────────

/**
 * **Se podía poner y no quitar.**
 *
 * `quitar_doble_factor` estaba escrito, registrado y probado desde M4, y no lo
 * llamaba ninguna pantalla. Peor: «Mi acceso» decía, cuando la organización lo
 * exige, «Tu negocio lo exige, así que **no se puede quitar**» — dando a entender
 * que cuando no lo exige sí se puede. No había botón.
 *
 * Una puerta de un solo sentido que además se anuncia como de dos.
 *
 * Pide la contraseña, igual que el servidor: sin eso, a quien se dejara la sesión
 * abierta en la tablet del pase le quitarían el segundo factor de un clic, que es
 * justo de lo que el segundo factor protege.
 */
export function QuitarDobleFactor({ alHecho }: { alHecho: () => void }) {
  const { cliente } = usarSesion();
  const suFormulario = useId();
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setError(null);

    const respuesta = await cliente.ejecutar('quitar_doble_factor', { contrasena });
    if (!respuesta.ok) {
      setError(respuesta.error);
      setEnviando(false);
      return;
    }
    alHecho();
  }

  return (
    <form
      id={suFormulario}
      onSubmit={(evento) => {
        void alEnviar(evento);
      }}
      className="flex flex-col gap-e4"
    >
      <p className="text-secundario text-texto-suave">
        Dejarás de necesitar el código de seis dígitos para entrar. Tus códigos de respaldo dejarán
        de valer.
      </p>

      <Campo
        etiqueta="Tu contraseña"
        tipo="contrasena"
        name="contrasena"
        autoComplete="current-password"
        ayuda="Se pide para que nadie pueda quitarlo desde una sesión que te dejaste abierta."
        value={contrasena}
        onChange={(evento) => {
          setContrasena(evento.target.value);
        }}
        obligatorio
      />

      {error && <ErrorEnCristiano error={error} />}

      <AlPie>
        <Boton
          type="submit"
          form={suFormulario}
          tono="peligro"
          cargando={enviando}
          textoCargando="Quitando"
        >
          Quitarlo
        </Boton>
      </AlPie>
    </form>
  );
}

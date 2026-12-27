import { useState, type FormEvent, type ReactNode } from 'react';
import { ErrorEnCristiano } from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { BotonDeLaPuerta, CampoDeLaPuerta, MarcoDeLaPuerta } from './Formas.tsx';
import { Dibujo } from './PiezasDelPin.tsx';
import { usarSesion } from './Sesion.tsx';

/**
 * **«He olvidado mi contraseña»** (0109) y **«He olvidado mi PIN»** (0200): el mismo camino.
 *
 * Se escribe el correo y llega uno con un botón, de un uso: para la contraseña, ponerse una
 * nueva; para el PIN, sacar otro. La pantalla dice **lo mismo exista o no el correo**: si no,
 * cualquiera podría averiguar quién usa Estook probando direcciones. A un correo sin cuenta
 * le llega uno que lo dice, que es donde se entera el dueño de verdad.
 */
const LO_DE: Record<
  'pin' | 'contrasena',
  { comando: string; titulo: string; frase: string; boton: string }
> = {
  pin: {
    comando: 'pedir_pin_para_entrar',
    titulo: '¿Has olvidado tu PIN?',
    frase: 'Te mandamos un correo para sacar uno nuevo.',
    boton: 'Mandarme un PIN nuevo',
  },
  contrasena: {
    comando: 'pedir_enlace_de_contrasena',
    titulo: '¿Has olvidado tu contraseña?',
    frase: 'Te mandamos un correo para poner una nueva.',
    boton: 'Mandarme el correo',
  },
};

export function HeOlvidado({
  que,
  correoDeAntes,
  alVolver,
  alAcabar,
  otrasFormas,
}: {
  readonly que: 'pin' | 'contrasena';
  readonly correoDeAntes: string;
  readonly alVolver: () => void;
  /** Con el correo ya mandado, «Atrás» es volver a empezar. */
  readonly alAcabar: () => void;
  readonly otrasFormas?: ReactNode;
}) {
  const { cliente } = usarSesion();
  const [correo, setCorreo] = useState(correoDeAntes);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [mandadoA, setMandadoA] = useState<string | null>(null);
  const suyo = LO_DE[que];

  async function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setError(null);
    const respuesta = await cliente.ejecutar(suyo.comando, { correo });
    setEnviando(false);
    if (!respuesta.ok) setError(respuesta.error);
    else setMandadoA(correo.trim());
  }

  if (mandadoA !== null)
    return <MiraTuCorreo correo={mandadoA} alVolver={alAcabar} otrasFormas={otrasFormas} />;

  return (
    <MarcoDeLaPuerta titulo={suyo.titulo} frase={suyo.frase} aspecto="corta" alVolver={alVolver}>
      <form
        onSubmit={(evento) => {
          void alEnviar(evento);
        }}
        className="caja-formulario"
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
          }}
          obligatorio
        />
        {error && <ErrorEnCristiano error={error} />}
        <BotonDeLaPuerta type="submit" cargando={enviando} textoCargando="Mandando">
          {suyo.boton}
        </BotonDeLaPuerta>
      </form>
    </MarcoDeLaPuerta>
  );
}

/** El correo con el botón ya está mandado. */
export function MiraTuCorreo({
  correo,
  alVolver,
  otrasFormas,
}: {
  readonly correo: string;
  readonly alVolver: () => void;
  /** Por si no llega nada: la contraseña y Google. */
  readonly otrasFormas?: ReactNode;
}) {
  return (
    <MarcoDeLaPuerta
      titulo="Mira tu correo"
      frase={
        <>
          Si <strong>{correo}</strong> está en Estook, en un minuto tendrás un correo con un botón.
          Púlsalo y listo.
        </>
      }
      aspecto="corta"
      alVolver={alVolver}
      encima={<Dibujo que="sobre" />}
    >
      <p className="pequeno">¿No llega? Mira en el correo no deseado.</p>
      {otrasFormas}
    </MarcoDeLaPuerta>
  );
}

import { useState } from 'react';
import { ErrorEnCristiano } from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarSesion } from './Sesion.tsx';
import { BotonDeLaPuerta, MarcoDeLaPuerta } from './Formas.tsx';
import { BotonSegundo, ParaQueSirve } from './PiezasDelPin.tsx';

/**
 * **El PIN de quien se ha unido por correo** (0284): se crea con un botón, es el mismo en todos sus restaurantes y
 * se enseña una vez. Sale al entrar la primera vez, antes que nada; con «Ahora no» se queda en Ajustes › Tu PIN, y
 * no se vuelve a ofrecer. Igual que su maqueta, la pantalla 12 de `docs/maquetas/locales-y-planes.html`.
 */
export function MiPrimerPin({
  alCrearlo,
}: {
  /** Mientras se enseña, la puerta no pasa a otra cosa: el PIN solo sale una vez. */
  readonly alCrearlo: (viendolo: boolean) => void;
}) {
  const { cliente, refrescar } = usarSesion();
  const [pin, setPin] = useState<string | null>(null);
  const [haciendo, setHaciendo] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  async function crear() {
    setHaciendo(true);
    setError(null);
    const respuesta = await cliente.ejecutar<{ pin: string }>('crear_mi_pin', {});
    setHaciendo(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    alCrearlo(true);
    setPin(respuesta.datos.pin);
  }

  async function seguir() {
    setHaciendo(true);
    setError(null);
    if (pin === null) {
      const respuesta = await cliente.ejecutar('dejar_mi_pin_para_luego', {});
      if (!respuesta.ok) {
        setHaciendo(false);
        setError(respuesta.error);
        return;
      }
    }
    await refrescar();
    alCrearlo(false);
  }

  if (pin === null) {
    return (
      <MarcoDeLaPuerta
        titulo="Crea tu PIN"
        frase="Seis cifras para los aparatos del restaurante. El mismo en todos los tuyos."
        aspecto="corta"
        sinVolver
        centrado
      >
        <ParaQueSirve enEstook />
        {error !== null && <ErrorEnCristiano error={error} />}
        <BotonDeLaPuerta
          cargando={haciendo}
          textoCargando="Creándolo"
          onClick={() => {
            void crear();
          }}
        >
          Crear mi PIN
        </BotonDeLaPuerta>
        <BotonSegundo
          onClick={() => {
            void seguir();
          }}
        >
          Ahora no
        </BotonSegundo>
      </MarcoDeLaPuerta>
    );
  }

  return (
    <MarcoDeLaPuerta
      titulo="Este es tu PIN"
      frase="Apúntalo: solo sale esta vez. Si lo pierdes, creas otro en Ajustes."
      aspecto="corta"
      sinVolver
      centrado
    >
      <p className="el-pin" role="status" aria-label={`Tu PIN es ${Array.from(pin).join(' ')}`}>
        {Array.from(pin).map((cifra, n) => (
          <b key={n} aria-hidden="true">
            {cifra}
          </b>
        ))}
      </p>
      <ParaQueSirve enEstook />
      <BotonDeLaPuerta
        cargando={haciendo}
        textoCargando="Entrando"
        onClick={() => {
          void seguir();
        }}
      >
        Ya lo tengo apuntado
      </BotonDeLaPuerta>
    </MarcoDeLaPuerta>
  );
}

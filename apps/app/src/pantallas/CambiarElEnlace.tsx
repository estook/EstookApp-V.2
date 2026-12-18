import { useEffect, useState } from 'react';
import { comoEnlace, LARGO_DEL_ENLACE } from '@estook/dominio';
import { Boton, Botones, Campo, ErrorEnCristiano, Hoja } from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * **Cambiar el enlace de la carta** (la 0196): Carta › Carta online › QR › «Cambiar el enlace».
 *
 * Se escribe como se quiera («Casa Pepe Sevilla») y sale como enlace (`casa-pepe-sevilla`). Mientras se
 * escribe, Estook mira si está libre en todo Estook. **El enlace de antes sigue llevando a la carta**: los
 * QR ya impresos siguen valiendo.
 */

interface ComoEsta {
  readonly enlace: string;
  readonly libre: boolean;
  readonly porque: string | null;
}

export function CambiarElEnlace({
  ahora,
  alCerrar,
}: {
  /** El enlace de hoy: `ikatz`. */
  readonly ahora: string;
  readonly alCerrar: () => void;
}) {
  const { cliente, refrescar } = usarSesion();
  const [escrito, setEscrito] = useState(ahora);
  const [como, setComo] = useState<ComoEsta | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  // El de verdad: sin el guion que queda al final mientras se escribe la palabra siguiente.
  const enlace = comoEnlace(escrito).replace(/-+$/, '');

  // Se pregunta cuando se deja de escribir un momento, no a cada letra.
  useEffect(() => {
    if (enlace === ahora || enlace.length < LARGO_DEL_ENLACE.minimo) return;
    let vigente = true;
    const espera = window.setTimeout(() => {
      void cliente
        .consultar<{ libre: boolean; porque: string | null }>('el_enlace_esta_libre', {
          direccion: enlace,
        })
        .then((r) => {
          if (!vigente) return;
          setComo(
            r.ok
              ? { enlace, libre: r.datos.libre, porque: r.datos.porque }
              : { enlace, libre: false, porque: 'No se ha podido mirar. Prueba otra vez.' },
          );
        });
    }, 400);
    return () => {
      vigente = false;
      window.clearTimeout(espera);
    };
  }, [enlace, ahora, cliente]);

  const mirado = como !== null && como.enlace === enlace ? como : null;
  const corto = enlace.length < LARGO_DEL_ENLACE.minimo;
  const nota =
    enlace === ahora
      ? 'Es el que tienes ahora.'
      : corto
        ? `Al menos ${String(LARGO_DEL_ENLACE.minimo)} letras.`
        : mirado === null
          ? 'Mirando si está libre…'
          : mirado.libre
            ? 'Libre: puedes quedártelo.'
            : (mirado.porque ?? 'Ese no se puede usar.');
  const puedeGuardar = mirado?.libre === true && enlace !== ahora;

  async function guardar() {
    setGuardando(true);
    setError(null);
    const hecho = await cliente.ejecutar('cambiar_el_enlace_de_la_carta', { direccion: enlace });
    if (!hecho.ok) {
      setGuardando(false);
      setError(hecho.error);
      return;
    }
    await refrescar();
    setGuardando(false);
    alCerrar();
  }

  return (
    <Hoja
      abierta
      titulo="Cambiar el enlace"
      alCerrar={alCerrar}
      pie={
        <Botones>
          <Boton tono="texto" onClick={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            tono="principal"
            disabled={!puedeGuardar}
            cargando={guardando}
            textoCargando="Guardando…"
            onClick={() => {
              void guardar();
            }}
          >
            Guardar
          </Boton>
        </Botones>
      }
    >
      <div className="flex flex-col gap-e3">
        <Campo
          etiqueta="Tu enlace"
          value={escrito}
          maxLength={LARGO_DEL_ENLACE.maximo + 10}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            setEscrito(e.target.value);
          }}
          {...(mirado !== null && !mirado.libre && enlace !== ahora
            ? { error: nota }
            : { ayuda: nota })}
        />
        <p className="rounded-medio border border-borde bg-fondo px-e3 py-e2 text-cuerpo font-semibold [overflow-wrap:anywhere]">
          estook.com/carta/{enlace === '' ? '…' : enlace}
        </p>
        <p className="text-secundario text-texto-suave">
          El enlace de antes seguirá llevando a tu carta: los QR que ya tienes impresos siguen
          valiendo. Para que tu QR lleve el enlace nuevo, imprímelo otra vez.
        </p>
        {error !== null && <ErrorEnCristiano error={error} />}
      </div>
    </Hoja>
  );
}
